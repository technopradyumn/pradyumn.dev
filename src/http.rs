use std::io::{BufRead, BufReader, Read, Write};
use std::net::TcpStream;
use std::time::Duration;

use crate::cache::{CachedFile, SiteCache};

fn percent_decode(input: &str) -> String {
    let bytes = input.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' && i + 2 < bytes.len() {
            if let (Some(h), Some(l)) = (
                (bytes[i + 1] as char).to_digit(16),
                (bytes[i + 2] as char).to_digit(16),
            ) {
                out.push(((h << 4) | l) as u8);
                i += 3;
                continue;
            }
        }
        out.push(bytes[i]);
        i += 1;
    }
    String::from_utf8_lossy(&out).into_owned()
}

fn parse_range(header: &str, total: usize) -> Option<(usize, usize)> {
    let rest = header.strip_prefix("bytes=")?;
    let (start_s, end_s) = rest.split_once('-')?;
    if start_s.is_empty() {
        let suffix: usize = end_s.trim().parse().ok()?;
        if suffix == 0 || total == 0 {
            return None;
        }
        Some((total.saturating_sub(suffix), total - 1))
    } else {
        let start: usize = start_s.trim().parse().ok()?;
        if start >= total {
            return None;
        }
        let end = if end_s.trim().is_empty() {
            total - 1
        } else {
            end_s.trim().parse::<usize>().ok()?.min(total - 1)
        };
        (end >= start).then_some((start, end))
    }
}

#[allow(clippy::too_many_arguments)]
fn write_response(
    stream: &mut TcpStream,
    status: &str,
    cf: &CachedFile,
    is_head: bool,
    accept_gzip: bool,
    if_none_match: Option<&str>,
    range_hdr: Option<&str>,
    keep_alive: bool,
) -> std::io::Result<()> {
    let conn = if keep_alive { "keep-alive" } else { "close" };

    if let Some(inm) = if_none_match {
        if inm.trim() == cf.etag || inm.contains(&cf.etag) {
            let hdr = format!(
                "HTTP/1.1 304 Not Modified\r\nETag: {}\r\nCache-Control: {}\r\nConnection: {}\r\nContent-Length: 0\r\n\r\n",
                cf.etag, cf.cache_control, conn
            );
            return stream.write_all(hdr.as_bytes());
        }
    }

    if cf.accept_ranges && status.starts_with("200") {
        if let Some(rh) = range_hdr {
            if let Some((start, end)) = parse_range(rh, cf.raw.len()) {
                let len = end - start + 1;
                let hdr = format!(
                    "HTTP/1.1 206 Partial Content\r\nContent-Type: {}\r\nContent-Length: {}\r\nContent-Range: bytes {}-{}/{}\r\nAccept-Ranges: bytes\r\nCache-Control: {}\r\nETag: {}\r\nConnection: {}\r\n\r\n",
                    cf.content_type, len, start, end, cf.raw.len(), cf.cache_control, cf.etag, conn
                );
                stream.write_all(hdr.as_bytes())?;
                if !is_head {
                    stream.write_all(&cf.raw[start..=end])?;
                }
                return Ok(());
            }
        }
    }

    let (body, use_gz) = match (&cf.gzip, accept_gzip) {
        (Some(gz), true) => (gz.as_ref(), true),
        _ => (cf.raw.as_ref(), false),
    };

    let mut hdr = String::with_capacity(256);
    hdr.push_str("HTTP/1.1 ");
    hdr.push_str(status);
    hdr.push_str("\r\nContent-Type: ");
    hdr.push_str(cf.content_type);
    hdr.push_str("\r\nContent-Length: ");
    hdr.push_str(&body.len().to_string());
    hdr.push_str("\r\nCache-Control: ");
    hdr.push_str(cf.cache_control);
    hdr.push_str("\r\nETag: ");
    hdr.push_str(&cf.etag);
    if cf.is_compressible {
        hdr.push_str("\r\nVary: Accept-Encoding");
    }
    if use_gz {
        hdr.push_str("\r\nContent-Encoding: gzip");
    }
    if cf.accept_ranges {
        hdr.push_str("\r\nAccept-Ranges: bytes");
    }
    hdr.push_str("\r\nConnection: ");
    hdr.push_str(conn);
    hdr.push_str("\r\n\r\n");

    stream.write_all(hdr.as_bytes())?;
    if !is_head {
        stream.write_all(body)?;
    }
    Ok(())
}

pub fn handle_connection(stream: TcpStream, cache: &SiteCache) {
    let _ = stream.set_nodelay(true);
    let _ = stream.set_read_timeout(Some(Duration::from_secs(15)));
    let _ = stream.set_write_timeout(Some(Duration::from_secs(15)));

    let Ok(mut writer) = stream.try_clone() else {
        return;
    };
    let mut reader = BufReader::with_capacity(8192, stream);
    let mut line = String::with_capacity(256);

    loop {
        line.clear();
        let Ok(n) = reader.read_line(&mut line) else {
            break;
        };
        if n == 0 {
            break;
        }

        let (method, raw_target, version) = {
            let req_line = line.trim_end_matches(&['\r', '\n'][..]);
            if req_line.is_empty() {
                continue;
            }
            let mut parts = req_line.split_whitespace();
            (
                parts.next().unwrap_or("").to_string(),
                parts.next().unwrap_or("/").to_string(),
                parts.next().unwrap_or("HTTP/1.1").to_string(),
            )
        };

        let mut accept_gzip = false;
        let mut if_none_match: Option<String> = None;
        let mut range_hdr: Option<String> = None;
        let mut keep_alive = version.eq_ignore_ascii_case("HTTP/1.1");
        let mut content_length = 0usize;

        loop {
            line.clear();
            match reader.read_line(&mut line) {
                Ok(0) | Err(_) => return,
                Ok(_) => {}
            }
            let trimmed = line.trim_end_matches(&['\r', '\n'][..]);
            if trimmed.is_empty() {
                break;
            }
            if let Some((name, val)) = trimmed.split_once(':') {
                let name = name.trim();
                let val = val.trim();
                if name.eq_ignore_ascii_case("accept-encoding") {
                    accept_gzip = val.to_ascii_lowercase().contains("gzip");
                } else if name.eq_ignore_ascii_case("if-none-match") {
                    if_none_match = Some(val.to_string());
                } else if name.eq_ignore_ascii_case("range") {
                    range_hdr = Some(val.to_string());
                } else if name.eq_ignore_ascii_case("connection") {
                    if val.eq_ignore_ascii_case("close") {
                        keep_alive = false;
                    } else if val.eq_ignore_ascii_case("keep-alive") {
                        keep_alive = true;
                    }
                } else if name.eq_ignore_ascii_case("content-length") {
                    content_length = val.parse().unwrap_or(0);
                }
            }
        }

        if content_length > 0 && content_length <= 65536 {
            let mut drain = vec![0u8; content_length];
            let _ = reader.read_exact(&mut drain);
        }

        let is_head = method.eq_ignore_ascii_case("HEAD");
        if !is_head && !method.eq_ignore_ascii_case("GET") {
            let body = "Method Not Allowed";
            let resp = format!(
                "HTTP/1.1 405 Method Not Allowed\r\nContent-Type: text/plain\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                body.len(),
                body
            );
            let _ = writer.write_all(resp.as_bytes());
            break;
        }

        let path_part = raw_target
            .split('#')
            .next()
            .unwrap_or("/")
            .split('?')
            .next()
            .unwrap_or("/");
        let decoded = percent_decode(path_part);

        if decoded.contains("..") {
            let resp = "HTTP/1.1 403 Forbidden\r\nContent-Length: 0\r\nConnection: close\r\n\r\n";
            let _ = writer.write_all(resp.as_bytes());
            break;
        }

        let res = if let Some(cf) = cache.files.get(&decoded) {
            write_response(
                &mut writer,
                "200 OK",
                cf,
                is_head,
                accept_gzip,
                if_none_match.as_deref(),
                range_hdr.as_deref(),
                keep_alive,
            )
        } else if let Some(nf) = &cache.not_found {
            write_response(
                &mut writer,
                "404 Not Found",
                nf,
                is_head,
                accept_gzip,
                None,
                None,
                keep_alive,
            )
        } else {
            let body = "404 Not Found";
            let resp = format!(
                "HTTP/1.1 404 Not Found\r\nContent-Type: text/plain\r\nContent-Length: {}\r\nConnection: {}\r\n\r\n{}",
                body.len(),
                if keep_alive { "keep-alive" } else { "close" },
                if is_head { "" } else { body }
            );
            writer.write_all(resp.as_bytes())
        };

        if res.is_err() || !keep_alive {
            break;
        }
    }
}
