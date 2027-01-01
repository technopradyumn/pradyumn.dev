use std::env;
use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};

use flate2::write::GzEncoder;
use flate2::Compression;

fn is_compressible(path: &Path) -> bool {
    matches!(
        path.extension()
            .and_then(|e| e.to_str())
            .map(|s| s.to_ascii_lowercase())
            .as_deref(),
        Some("html" | "htm" | "css" | "js" | "mjs" | "json" | "xml" | "txt" | "svg" | "bin")
    )
}

fn walk_dir(dir: &Path, out: &mut Vec<PathBuf>) {
    let Ok(entries) = fs::read_dir(dir) else {
        return;
    };
    for entry in entries.flatten() {
        let p = entry.path();
        if p.is_dir() {
            walk_dir(&p, out);
        } else if p.is_file() {
            out.push(p);
        }
    }
}

fn main() {
    let args: Vec<String> = env::args().collect();
    let public_dir = PathBuf::from(args.get(1).map(String::as_str).unwrap_or("public"));
    let gz_dir = PathBuf::from(args.get(2).map(String::as_str).unwrap_or(".cache/gz"));

    if gz_dir.exists() {
        let _ = fs::remove_dir_all(&gz_dir);
    }
    fs::create_dir_all(&gz_dir).expect("Failed to create gzip cache dir");

    let mut files = Vec::new();
    walk_dir(&public_dir, &mut files);

    let mut count = 0usize;
    let mut raw_total = 0usize;
    let mut gz_total = 0usize;

    for path in files {
        if !is_compressible(&path) {
            continue;
        }
        let Ok(rel) = path.strip_prefix(&public_dir) else {
            continue;
        };

        // Reuse pre-existing sibling .gz (e.g. assets/lab/rock.bin.gz)
        let sibling_gz = PathBuf::from(format!("{}.gz", path.display()));
        if sibling_gz.exists() {
            if let (Ok(rm), Ok(gm)) = (fs::metadata(&path), fs::metadata(&sibling_gz)) {
                raw_total += rm.len() as usize;
                gz_total += gm.len() as usize;
                count += 1;
            }
            continue;
        }

        let Ok(raw) = fs::read(&path) else {
            continue;
        };
        if raw.len() < 256 {
            continue;
        }

        let mut enc = GzEncoder::new(Vec::with_capacity(raw.len() / 2), Compression::best());
        if enc.write_all(&raw).is_err() {
            continue;
        }
        let Ok(gz) = enc.finish() else {
            continue;
        };

        if gz.len() < raw.len() {
            let out_path = gz_dir.join(format!("{}.gz", rel.display()));
            if let Some(parent) = out_path.parent() {
                let _ = fs::create_dir_all(parent);
            }
            if fs::write(&out_path, &gz).is_ok() {
                raw_total += raw.len();
                gz_total += gz.len();
                count += 1;
            }
        }
    }

    let saved = if raw_total > 0 {
        (1.0 - (gz_total as f64 / raw_total as f64)) * 100.0
    } else {
        0.0
    };
    println!(
        "Rust gzip-9 compressed {} assets: {:.2} MB -> {:.2} MB ({:.1}% saved)",
        count,
        raw_total as f64 / (1024.0 * 1024.0),
        gz_total as f64 / (1024.0 * 1024.0),
        saved
    );
}
