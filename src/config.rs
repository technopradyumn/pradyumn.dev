use std::path::Path;

pub const DEFAULT_PORT: u16 = 8000;
pub const DEFAULT_PUBLIC_DIR: &str = "public";
pub const DEFAULT_GZ_CACHE_DIR: &str = ".cache/gz";

pub fn mime_type(path: &Path) -> &'static str {
    match path
        .extension()
        .and_then(|e| e.to_str())
        .map(|s| s.to_ascii_lowercase())
        .as_deref()
    {
        Some("html") | Some("htm") => "text/html; charset=utf-8",
        Some("css") => "text/css; charset=utf-8",
        Some("js") | Some("mjs") => "application/javascript; charset=utf-8",
        Some("json") => "application/json; charset=utf-8",
        Some("xml") => "application/xml; charset=utf-8",
        Some("txt") => "text/plain; charset=utf-8",
        Some("svg") => "image/svg+xml",
        Some("webp") => "image/webp",
        Some("avif") => "image/avif",
        Some("png") => "image/png",
        Some("jpg") | Some("jpeg") => "image/jpeg",
        Some("gif") => "image/gif",
        Some("ico") => "image/x-icon",
        Some("woff2") => "font/woff2",
        Some("woff") => "font/woff",
        Some("ttf") => "font/ttf",
        Some("mp3") => "audio/mpeg",
        Some("wav") => "audio/wav",
        Some("ogg") => "audio/ogg",
        Some("mp4") => "video/mp4",
        Some("webm") => "video/webm",
        Some("gz") => "application/gzip",
        Some("bin") => "application/octet-stream",
        _ => "application/octet-stream",
    }
}

pub fn is_compressible(path: &Path) -> bool {
    matches!(
        path.extension()
            .and_then(|e| e.to_str())
            .map(|s| s.to_ascii_lowercase())
            .as_deref(),
        Some("html" | "htm" | "css" | "js" | "mjs" | "json" | "xml" | "txt" | "svg" | "bin")
    )
}

pub fn is_media(path: &Path) -> bool {
    matches!(
        path.extension()
            .and_then(|e| e.to_str())
            .map(|s| s.to_ascii_lowercase())
            .as_deref(),
        Some("mp3" | "wav" | "ogg" | "mp4" | "webm")
    )
}

pub fn cache_control(route: &str, path: &Path) -> &'static str {
    let ext = path
        .extension()
        .and_then(|e| e.to_str())
        .map(|s| s.to_ascii_lowercase());
    if matches!(ext.as_deref(), Some("html" | "htm" | "css" | "js" | "mjs")) && !route.starts_with("/assets/vendor/") {
        "public, max-age=0, must-revalidate"
    } else if route.starts_with("/assets/") {
        "public, max-age=31536000, immutable"
    } else {
        "public, max-age=86400, must-revalidate"
    }
}
