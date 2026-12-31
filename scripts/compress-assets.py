"""Pre-compress compressible assets under public/ into .cache/gz/ using gzip level 9."""

import gzip
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "public"
GZ_CACHE = ROOT / ".cache" / "gz"
COMPRESSIBLE = {".html", ".htm", ".css", ".js", ".mjs", ".json", ".xml", ".txt", ".svg", ".bin"}


def main() -> None:
    count = 0
    raw_total = 0
    gz_total = 0

    for path in sorted(PUBLIC.rglob("*")):
        if not path.is_file() or path.suffix.lower() not in COMPRESSIBLE:
            continue

        rel = path.relative_to(PUBLIC)
        sibling_gz = Path(f"{path}.gz")
        if sibling_gz.exists():
            raw_total += path.stat().st_size
            gz_total += sibling_gz.stat().st_size
            count += 1
            continue

        raw = path.read_bytes()
        if len(raw) < 256:
            continue

        gz = gzip.compress(raw, compresslevel=9, mtime=0)
        if len(gz) < len(raw):
            out = GZ_CACHE / f"{rel}.gz"
            out.parent.mkdir(parents=True, exist_ok=True)
            out.write_bytes(gz)
            raw_total += len(raw)
            gz_total += len(gz)
            count += 1

    saved = (1.0 - gz_total / raw_total) * 100.0 if raw_total else 0.0
    print(
        f"Pre-compressed {count} assets: "
        f"{raw_total / 1024 / 1024:.2f} MB -> {gz_total / 1024 / 1024:.2f} MB ({saved:.1f}% saved)"
    )


if __name__ == "__main__":
    main()
