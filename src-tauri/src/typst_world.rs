//! In-process Typst 0.15.1 compiler for Penwright iPad.
//!
//! Avoids spawning a subprocess (forbidden on iOS) and avoids reading user
//! project files directly via `std::fs` (blocked by iOS File Provider security
//! scopes). Instead, the TypeScript iPad bridge mirrors the active project's
//! files into `TypstEngine`'s in-memory store, while bundled OFL fonts and
//! `@preview` packages are loaded directly from the read-only app bundle.

use std::collections::HashMap;
use std::collections::hash_map::DefaultHasher;
use std::fs;
use std::hash::{Hash, Hasher};
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex, OnceLock};
use std::time::Instant;

use base64::Engine as _;
use chrono::Datelike;
use serde::{Deserialize, Serialize};
use typst::diag::{FileError, FileResult, PackageError, SourceDiagnostic};
use typst::foundations::{Bytes, Datetime, Duration};
use typst::syntax::{DiagSpanKind, FileId, RootedPath, Source, VirtualPath, VirtualRoot};
use typst::text::{Font, FontBook};
use typst::utils::LazyHash;
use typst::{Library, LibraryExt, World, WorldExt};
use typst_layout::PagedDocument;
use typst_pdf::PdfOptions;

/// Single file pushed from the iPad bridge into the in-memory project mirror.
#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FilePayload {
    pub rel: String,
    #[serde(default)]
    pub text: Option<String>,
    #[serde(default)]
    pub base64: Option<String>,
}

/// Structured compile outcome returned to the TypeScript host.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CompileResponse {
    pub ok: bool,
    pub pdf_base64: Option<String>,
    pub error: Option<String>,
    pub warnings: Vec<String>,
    pub page_count: usize,
    pub elapsed_ms: u64,
}

/// Immutable font bank initialized once on first compile.
struct FontBank {
    book: LazyHash<FontBook>,
    fonts: Vec<Font>,
}

impl FontBank {
    fn load(fonts_dir: Option<&Path>) -> Self {
        let mut book = FontBook::new();
        let mut fonts = Vec::new();

        // 1. Penwright's bundled OFL font families (Inter, Spectral, IBM Plex,
        //    Crimson Pro, JetBrains Mono) — read from the read-only app bundle.
        if let Some(dir) = fonts_dir {
            if dir.is_dir() {
                load_fonts_from_dir(dir, &mut book, &mut fonts);
            }
        }

        // 2. Typst's built-in fallback & math fonts (Libertinus Serif, New
        //    Computer Modern, DejaVu Sans Mono) compiled into the binary.
        for data in typst_assets::fonts() {
            let bytes = Bytes::new(data);
            for font in Font::iter(bytes) {
                book.push(font.info().clone());
                fonts.push(font);
            }
        }

        Self {
            book: LazyHash::new(book),
            fonts,
        }
    }
}

fn load_fonts_from_dir(dir: &Path, book: &mut FontBook, fonts: &mut Vec<Font>) {
    let Ok(entries) = fs::read_dir(dir) else {
        return;
    };
    let mut paths: Vec<PathBuf> = entries.flatten().map(|e| e.path()).collect();
    paths.sort();
    for path in paths {
        if path.is_dir() {
            load_fonts_from_dir(&path, book, fonts);
            continue;
        }
        let Some(ext) = path.extension().and_then(|e| e.to_str()) else {
            continue;
        };
        if !matches!(
            ext.to_ascii_lowercase().as_str(),
            "ttf" | "otf" | "ttc" | "otc"
        ) {
            continue;
        }
        if let Ok(raw) = fs::read(&path) {
            let bytes = Bytes::new(raw);
            for font in Font::iter(bytes) {
                book.push(font.info().clone());
                fonts.push(font);
            }
        }
    }
}

#[derive(Clone)]
struct CachedSource {
    hash: u64,
    source: Source,
}

#[derive(Clone)]
struct ProjectMirror {
    /// Normalized relative path (`"chapters/01.typ"`) -> raw bytes.
    files: HashMap<String, Bytes>,
    /// Parsed `Source` cache keyed by `FileId` so unchanged files keep the
    /// same `Arc` / `LazyHash` across incremental recompiles.
    sources: HashMap<FileId, CachedSource>,
    /// Cached bundled package files (`@preview/...`).
    package_bytes: HashMap<FileId, Bytes>,
    package_sources: HashMap<FileId, Source>,
}

impl Default for ProjectMirror {
    fn default() -> Self {
        Self {
            files: HashMap::new(),
            sources: HashMap::new(),
            package_bytes: HashMap::new(),
            package_sources: HashMap::new(),
        }
    }
}

/// Long-lived Tauri-managed Typst engine state.
pub struct TypstEngine {
    fonts_dir: Option<PathBuf>,
    packages_dir: Option<PathBuf>,
    library: LazyHash<Library>,
    font_bank: OnceLock<FontBank>,
    mirror: Mutex<ProjectMirror>,
}

impl TypstEngine {
    pub fn new(resource_dir: Option<PathBuf>) -> Self {
        let fonts_dir = resolve_resource_subdir(resource_dir.as_deref(), "fonts");
        let packages_dir = resolve_resource_subdir(resource_dir.as_deref(), "typst-packages");
        Self {
            fonts_dir,
            packages_dir,
            library: LazyHash::new(Library::default()),
            font_bank: OnceLock::new(),
            mirror: Mutex::new(ProjectMirror::default()),
        }
    }

    fn fonts(&self) -> &FontBank {
        self.font_bank
            .get_or_init(|| FontBank::load(self.fonts_dir.as_deref()))
    }

    pub fn sync_files(&self, payloads: Vec<FilePayload>) -> Result<usize, String> {
        let mut guard = self
            .mirror
            .lock()
            .map_err(|_| "Typst file store lock poisoned".to_string())?;
        guard.files.clear();
        guard.sources.clear();
        let mut count = 0;
        for payload in payloads {
            let rel = normalize_rel(&payload.rel);
            if rel.is_empty() {
                continue;
            }
            let bytes = decode_payload(payload)?;
            guard.files.insert(rel, bytes);
            count += 1;
        }
        Ok(count)
    }

    pub fn update_file(
        &self,
        rel: String,
        text: Option<String>,
        base64_data: Option<String>,
    ) -> Result<(), String> {
        let norm = normalize_rel(&rel);
        if norm.is_empty() {
            return Err("Empty relative path".to_string());
        }
        let bytes = decode_payload(FilePayload {
            rel: norm.clone(),
            text,
            base64: base64_data,
        })?;
        let mut guard = self
            .mirror
            .lock()
            .map_err(|_| "Typst file store lock poisoned".to_string())?;
        guard.files.insert(norm.clone(), bytes);
        if let Ok(vpath) = VirtualPath::new(&norm) {
            let id = RootedPath::new(VirtualRoot::Project, vpath).intern();
            guard.sources.remove(&id);
        }
        Ok(())
    }

    pub fn remove_file(&self, rel: String) -> Result<(), String> {
        let norm = normalize_rel(&rel);
        let mut guard = self
            .mirror
            .lock()
            .map_err(|_| "Typst file store lock poisoned".to_string())?;
        guard.files.remove(&norm);
        if let Ok(vpath) = VirtualPath::new(&norm) {
            let id = RootedPath::new(VirtualRoot::Project, vpath).intern();
            guard.sources.remove(&id);
        }
        Ok(())
    }

    pub fn clear_files(&self) -> Result<(), String> {
        let mut guard = self
            .mirror
            .lock()
            .map_err(|_| "Typst file store lock poisoned".to_string())?;
        guard.files.clear();
        guard.sources.clear();
        typst::comemo::evict(0);
        Ok(())
    }

    pub fn compile(&self, root_rel: &str) -> CompileResponse {
        let started = Instant::now();
        let norm_root = normalize_rel(root_rel);
        let vpath = match VirtualPath::new(&norm_root) {
            Ok(vp) => vp,
            Err(err) => {
                return CompileResponse {
                    ok: false,
                    pdf_base64: None,
                    error: Some(format!("Invalid root path `{root_rel}`: {err:?}")),
                    warnings: vec![],
                    page_count: 0,
                    elapsed_ms: started.elapsed().as_millis() as u64,
                };
            }
        };
        let main_id = RootedPath::new(VirtualRoot::Project, vpath).intern();

        // Ensure fonts are loaded before locking the world snapshot.
        let _ = self.fonts();

        let world = IpadWorld {
            engine: self,
            main: main_id,
            now: chrono::Local::now(),
        };

        let warned = typst::compile::<PagedDocument>(&world);
        let warnings: Vec<String> = warned
            .warnings
            .iter()
            .map(|d| format_diagnostic(&world, d))
            .collect();

        let response = match warned.output {
            Ok(document) => {
                let page_count = document.pages().len();
                match typst_pdf::pdf(&document, &PdfOptions::default()) {
                    Ok(pdf_bytes) => {
                        let pdf_base64 =
                            base64::engine::general_purpose::STANDARD.encode(&pdf_bytes);
                        CompileResponse {
                            ok: true,
                            pdf_base64: Some(pdf_base64),
                            error: None,
                            warnings,
                            page_count,
                            elapsed_ms: started.elapsed().as_millis() as u64,
                        }
                    }
                    Err(errors) => {
                        let msg = errors
                            .iter()
                            .map(|d| format_diagnostic(&world, d))
                            .collect::<Vec<_>>()
                            .join("\n");
                        CompileResponse {
                            ok: false,
                            pdf_base64: None,
                            error: Some(msg),
                            warnings,
                            page_count: 0,
                            elapsed_ms: started.elapsed().as_millis() as u64,
                        }
                    }
                }
            }
            Err(errors) => {
                let msg = errors
                    .iter()
                    .map(|d| format_diagnostic(&world, d))
                    .collect::<Vec<_>>()
                    .join("\n");
                CompileResponse {
                    ok: false,
                    pdf_base64: None,
                    error: Some(msg),
                    warnings,
                    page_count: 0,
                    elapsed_ms: started.elapsed().as_millis() as u64,
                }
            }
        };

        // Keep incremental memoization memory bounded on iPad.
        typst::comemo::evict(10);
        response
    }
}

struct IpadWorld<'a> {
    engine: &'a TypstEngine,
    main: FileId,
    now: chrono::DateTime<chrono::Local>,
}

impl World for IpadWorld<'_> {
    fn library(&self) -> &LazyHash<Library> {
        &self.engine.library
    }

    fn book(&self) -> &LazyHash<FontBook> {
        &self.engine.fonts().book
    }

    fn main(&self) -> FileId {
        self.main
    }

    fn source(&self, id: FileId) -> FileResult<Source> {
        match id.root() {
            VirtualRoot::Project => {
                let rel = normalize_rel(id.vpath().get_without_slash());
                let mut guard = self
                    .engine
                    .mirror
                    .lock()
                    .map_err(|_| FileError::Other(Some("lock poisoned".into())))?;
                let bytes = guard
                    .files
                    .get(&rel)
                    .cloned()
                    .ok_or_else(|| FileError::NotFound(PathBuf::from(&rel)))?;
                let h = hash_bytes(bytes.as_slice());
                if let Some(cached) = guard.sources.get(&id) {
                    if cached.hash == h {
                        return Ok(cached.source.clone());
                    }
                }
                let text = std::str::from_utf8(bytes.as_slice())
                    .map_err(|_| FileError::InvalidUtf8)?
                    .to_string();
                let source = Source::new(id, text);
                guard.sources.insert(
                    id,
                    CachedSource {
                        hash: h,
                        source: source.clone(),
                    },
                );
                Ok(source)
            }
            VirtualRoot::Package(spec) => {
                {
                    let guard = self
                        .engine
                        .mirror
                        .lock()
                        .map_err(|_| FileError::Other(Some("lock poisoned".into())))?;
                    if let Some(src) = guard.package_sources.get(&id) {
                        return Ok(src.clone());
                    }
                }
                let bytes = self.read_package_bytes(spec, id)?;
                let text = std::str::from_utf8(bytes.as_slice())
                    .map_err(|_| FileError::InvalidUtf8)?
                    .to_string();
                let source = Source::new(id, text);
                if let Ok(mut guard) = self.engine.mirror.lock() {
                    guard.package_sources.insert(id, source.clone());
                }
                Ok(source)
            }
        }
    }

    fn file(&self, id: FileId) -> FileResult<Bytes> {
        match id.root() {
            VirtualRoot::Project => {
                let rel = normalize_rel(id.vpath().get_without_slash());
                let guard = self
                    .engine
                    .mirror
                    .lock()
                    .map_err(|_| FileError::Other(Some("lock poisoned".into())))?;
                guard
                    .files
                    .get(&rel)
                    .cloned()
                    .ok_or_else(|| FileError::NotFound(PathBuf::from(&rel)))
            }
            VirtualRoot::Package(spec) => self.read_package_bytes(spec, id),
        }
    }

    fn font(&self, index: usize) -> Option<Font> {
        self.engine.fonts().fonts.get(index).cloned()
    }

    fn today(&self, offset: Option<Duration>) -> Option<Datetime> {
        let dt = match offset {
            None => self.now.date_naive(),
            Some(dur) => {
                let secs = dur.seconds().round() as i64;
                (self.now.to_utc() + chrono::Duration::seconds(secs)).date_naive()
            }
        };
        Datetime::from_ymd(dt.year(), dt.month() as u8, dt.day() as u8)
    }
}

impl IpadWorld<'_> {
    fn read_package_bytes(
        &self,
        spec: &typst::syntax::package::PackageSpec,
        id: FileId,
    ) -> FileResult<Bytes> {
        {
            let guard = self
                .engine
                .mirror
                .lock()
                .map_err(|_| FileError::Other(Some("lock poisoned".into())))?;
            if let Some(cached) = guard.package_bytes.get(&id) {
                return Ok(cached.clone());
            }
        }
        let Some(pkg_root) = self.engine.packages_dir.as_deref() else {
            return Err(FileError::Package(PackageError::NotFound(spec.clone())));
        };
        let pkg_dir = pkg_root
            .join(spec.namespace.as_str())
            .join(spec.name.as_str())
            .join(spec.version.to_string());
        if !pkg_dir.is_dir() {
            return Err(FileError::Package(PackageError::NotFound(spec.clone())));
        }
        let path = id.vpath().realize(&pkg_dir).map_err(FileError::Realize)?;
        let raw = fs::read(&path).map_err(|e| FileError::from_io(e, &path))?;
        let bytes = Bytes::new(raw);
        if let Ok(mut guard) = self.engine.mirror.lock() {
            guard.package_bytes.insert(id, bytes.clone());
        }
        Ok(bytes)
    }
}

fn format_diagnostic(world: &IpadWorld<'_>, diag: &SourceDiagnostic) -> String {
    let location = diag_location(world, &diag.span);
    let mut out = if let Some(loc) = location {
        format!("{loc}: {}", diag.message)
    } else {
        diag.message.to_string()
    };
    for hint in &diag.hints {
        out.push_str("\n  hint: ");
        out.push_str(&hint.v);
    }
    out
}

fn diag_location(world: &IpadWorld<'_>, span: &typst::syntax::DiagSpan) -> Option<String> {
    let id = match span.get() {
        DiagSpanKind::Detached => return None,
        DiagSpanKind::Number { id, .. } => id,
        DiagSpanKind::Range { id, .. } => id,
    };
    let label = match id.root() {
        VirtualRoot::Project => id.vpath().get_without_slash().to_string(),
        VirtualRoot::Package(spec) => format!(
            "@{}/{}:{}/{}",
            spec.namespace,
            spec.name,
            spec.version,
            id.vpath().get_without_slash()
        ),
    };
    if let (Ok(source), Some(range)) = (world.source(id), world.range(*span)) {
        if let (Some(line), Some(col)) = (
            source.lines().byte_to_line(range.start),
            source.lines().byte_to_column(range.start),
        ) {
            return Some(format!("{label}:{}:{}", line + 1, col + 1));
        }
    }
    Some(label)
}

fn normalize_rel(raw: &str) -> String {
    let trimmed = raw.replace('\\', "/");
    let stripped = trimmed.trim_start_matches("./").trim_start_matches('/');
    stripped.to_string()
}

fn decode_payload(payload: FilePayload) -> Result<Bytes, String> {
    if let Some(text) = payload.text {
        return Ok(Bytes::from_string(text));
    }
    if let Some(b64) = payload.base64 {
        let raw = base64::engine::general_purpose::STANDARD
            .decode(b64.as_bytes())
            .map_err(|e| format!("Invalid base64 for `{}`: {e}", payload.rel))?;
        return Ok(Bytes::new(raw));
    }
    Ok(Bytes::from_string(String::new()))
}

fn hash_bytes(bytes: &[u8]) -> u64 {
    let mut hasher = DefaultHasher::new();
    bytes.hash(&mut hasher);
    hasher.finish()
}

fn resolve_resource_subdir(resource_dir: Option<&Path>, subdir: &str) -> Option<PathBuf> {
    if let Some(base) = resource_dir {
        for candidate in [
            base.join(subdir),
            base.join("assets").join(subdir),
            base.join("resources").join(subdir),
        ] {
            if candidate.is_dir() {
                return Some(candidate);
            }
        }
    }
    // Dev / `cargo test` fallback: `<repo>/resources/<subdir>`.
    let manifest_fallback = Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("..")
        .join("resources")
        .join(subdir);
    if manifest_fallback.is_dir() {
        return Some(manifest_fallback);
    }
    None
}

/// Wrapper shared across Tauri async commands (`Arc<TypstEngine>`).
pub type SharedTypstEngine = Arc<TypstEngine>;

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn compiles_multifile_typst_with_bundled_font_to_pdf() {
        let engine = TypstEngine::new(None);
        engine
            .sync_files(vec![
                FilePayload {
                    rel: "main.typ".to_string(),
                    text: Some(
                        r#"#set text(font: "Inter", size: 11pt)
= Penwright iPad Live PDF
#include "chapters/01-intro.typ"
"#
                        .to_string(),
                    ),
                    base64: None,
                },
                FilePayload {
                    rel: "chapters/01-intro.typ".to_string(),
                    text: Some("Hallo aus dem *In-Process* Compiler: $a^2 + b^2 = c^2$.".to_string()),
                    base64: None,
                },
            ])
            .expect("sync_files should succeed");

        let res = engine.compile("main.typ");
        assert!(res.ok, "compile failed: {:?}", res.error);
        assert_eq!(res.page_count, 1);
        let b64 = res.pdf_base64.expect("expected pdf_base64");
        let pdf = base64::engine::general_purpose::STANDARD
            .decode(b64.as_bytes())
            .expect("valid base64");
        assert!(pdf.starts_with(b"%PDF-"), "output should start with %PDF-");
    }

    #[test]
    fn compiles_bundled_preview_package_offline() {
        let engine = TypstEngine::new(None);
        assert!(
            engine.packages_dir.is_some(),
            "expected dev fallback resources/typst-packages to exist"
        );
        engine
            .sync_files(vec![FilePayload {
                rel: "main.typ".to_string(),
                text: Some(
                    r#"#import "@preview/gentle-clues:1.3.1": info
= Hinweis
#info[Offline-Paket auf dem iPad gerendert.]
"#
                    .to_string(),
                ),
                base64: None,
            }])
            .expect("sync_files");

        let res = engine.compile("main.typ");
        assert!(res.ok, "package compile failed: {:?}", res.error);
        assert_eq!(res.page_count, 1);
    }

    #[test]
    fn reports_line_and_column_on_syntax_error() {
        let engine = TypstEngine::new(None);
        engine
            .sync_files(vec![FilePayload {
                rel: "main.typ".to_string(),
                text: Some("= Titel\n\n#let x = (1 +\n".to_string()),
                base64: None,
            }])
            .expect("sync_files");

        let res = engine.compile("main.typ");
        assert!(!res.ok);
        let err = res.error.expect("expected error message");
        assert!(
            err.contains("main.typ:"),
            "expected file:line:col in error, got: {err}"
        );
    }
}
