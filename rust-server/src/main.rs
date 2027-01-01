mod cache;
mod config;
mod http;

use std::env;
use std::net::{TcpListener, TcpStream};
use std::path::PathBuf;
use std::sync::{mpsc, Arc, Mutex};
use std::thread;
use std::time::Instant;

use cache::SiteCache;

fn main() {
    let args: Vec<String> = env::args().collect();
    let public_dir = args
        .get(1)
        .map(PathBuf::from)
        .unwrap_or_else(|| PathBuf::from(config::DEFAULT_PUBLIC_DIR));
    let port: u16 = args
        .get(2)
        .and_then(|s| s.parse().ok())
        .unwrap_or(config::DEFAULT_PORT);
    let gz_cache_dir = PathBuf::from(config::DEFAULT_GZ_CACHE_DIR);

    let t0 = Instant::now();
    let site = Arc::new(SiteCache::load(&public_dir, &gz_cache_dir));
    let load_ms = t0.elapsed().as_secs_f64() * 1000.0;

    println!(
        "pradyumn-portfolio server ready in {:.1} ms — {} routes cached from '{}' ({:.2} MB raw, {:.2} MB gzip)",
        load_ms,
        site.files.len(),
        public_dir.display(),
        site.total_raw_bytes as f64 / (1024.0 * 1024.0),
        site.total_gz_bytes as f64 / (1024.0 * 1024.0),
    );

    let addr = format!("127.0.0.1:{port}");
    let listener = TcpListener::bind(&addr).expect("Failed to bind TCP listener");
    println!("Listening on http://localhost:{port}");

    let workers = thread::available_parallelism()
        .map(|n| n.get().saturating_mul(4).clamp(8, 64))
        .unwrap_or(16);
    let (tx, rx) = mpsc::channel::<TcpStream>();
    let rx = Arc::new(Mutex::new(rx));

    for _ in 0..workers {
        let rx = Arc::clone(&rx);
        let site = Arc::clone(&site);
        thread::spawn(move || loop {
            let stream = {
                let Ok(guard) = rx.lock() else { break };
                let Ok(stream) = guard.recv() else { break };
                stream
            };
            http::handle_connection(stream, &site);
        });
    }

    for incoming in listener.incoming().flatten() {
        if tx.send(incoming).is_err() {
            break;
        }
    }
}
