use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Arc;

use crate::config;

#[derive(Clone)]
pub struct CachedFile {
    pub raw: Arc<[u8]>,
    pub gzip: Option<Arc<[u8]>>,
    pub content_type: &'static str,
    pub cache_control: &'static str,
    pub etag: String,
    pub is_compressible: bool,
    pub accept_ranges: bool,
}

pub struct SiteCache {
    pub files: HashMap<String, CachedFile>,
    pub not_found: Option<CachedFile>,
    pub total_raw_bytes: usize,
    pub total_gz_bytes: usize,
}

fn fnv1a_64(bytes: &[u8]) -> u64 {
    let mut hash: u64 = 0xcbf2_9ce4_8422_2325;
    for &b in bytes {
        hash ^= b as u64;
        hash = hash.wrapping_mul(0x0000_0100_0000_01b3);
    }
    hash
}

fn walk_dir(root: &Path, dir: &Path, out: &mut Vec<PathBuf>) {
    let Ok(entries) = fs::read_dir(dir) else {
        return;
    };
    for entry in entries.flatten() {
        let path = entry.path();
        let Ok(rel) = path.strip_prefix(root) else {
            continue;
        };
        if let Some(first) = rel.components().next() {
            if first.as_os_str().to_string_lossy().starts_with('.') {
                continue;
            }
        }
        if path.is_dir() {
            walk_dir(root, &path, out);
        } else if path.is_file() {
            out.push(path);
        }
    }
}

impl SiteCache {
    pub fn load(public_dir: &Path, gz_cache_dir: &Path) -> Self {
        let mut paths = Vec::new();
        walk_dir(public_dir, public_dir, &mut paths);

        let mut files = HashMap::with_capacity(paths.len() * 2);
        let mut total_raw_bytes = 0usize;
        let mut total_gz_bytes = 0usize;

        for full in paths {
            let Ok(rel_path) = full.strip_prefix(public_dir) else {
                continue;
            };
            let route = format!("/{}", rel_path.to_string_lossy().replace('\\', "/"));

            let Ok(raw_vec) = fs::read(&full) else {
                continue;
            };
            total_raw_bytes += raw_vec.len();
            let etag = format!("\"{:016x}-{}\"", fnv1a_64(&raw_vec), raw_vec.len());
            let raw: Arc<[u8]> = Arc::from(raw_vec);

            let compressible = config::is_compressible(&full);
            let gzip = if compressible {
                let sibling_gz = PathBuf::from(format!("{}.gz", full.display()));
                let cached_gz = gz_cache_dir.join(format!("{}.gz", rel_path.display()));
                fs::read(&cached_gz)
                    .ok()
                    .or_else(|| fs::read(&sibling_gz).ok())
                    .filter(|gz| gz.len() < raw.len())
                    .map(|gz| {
                        total_gz_bytes += gz.len();
                        Arc::from(gz)
                    })
            } else {
                None
            };

            files.insert(
                route.clone(),
                CachedFile {
                    raw,
                    gzip,
                    content_type: config::mime_type(&full),
                    cache_control: config::cache_control(&route, &full),
                    etag,
                    is_compressible: compressible,
                    accept_ranges: config::is_media(&full),
                },
            );
        }

        // Register clean-URL aliases so /projects and /projects/<slug> serve HTTP 200 directly
        let aliases: Vec<(String, String)> = files
            .keys()
            .filter_map(|k| {
                if k == "/index.html" {
                    Some(("/".to_string(), k.clone()))
                } else {
                    k.strip_suffix("/index.html")
                        .map(|prefix| (prefix.to_string(), k.clone()))
                }
            })
            .collect();

        for (alias, target) in aliases {
            if let Some(cf) = files.get(&target).cloned() {
                files.insert(alias.clone(), cf.clone());
                if target != "/index.html" {
                    files.insert(format!("{alias}/"), cf);
                }
            }
        }

        let not_found = files.get("/404.html").cloned().map(|mut cf| {
            cf.cache_control = "no-cache";
            cf.accept_ranges = false;
            cf
        });

        Self {
            files,
            not_found,
            total_raw_bytes,
            total_gz_bytes,
        }
    }
}
