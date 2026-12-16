"""Package only the public page and its original media."""
import base64
import hashlib
from pathlib import Path

root = Path(__file__).resolve().parents[1]
out = root / 'dist'
assets = out / 'assets'
assets.mkdir(parents=True, exist_ok=False)
html = (root / 'index.html').read_text()
for src in (root / 'assets').glob('frame-*.b64'):
    (assets / src.stem).write_bytes(base64.b64decode(src.read_bytes()))
for src in (root / 'cinema').glob('cinema-*'):
    stem, digest, ext = src.name.split('.')
    content = src.read_bytes()
    if hashlib.sha256(content).hexdigest()[:16] != digest or ext not in ('webm', 'mp4'):
        raise ValueError(src)
    html = html.replace(f'assets/{stem}.{ext}', 'assets/' + src.name)
    (assets / src.name).write_bytes(content)
assert len(list(assets.glob('cinema-*'))) == 20
assert len(list(assets.glob('frame-*'))) == 29
(out / 'index.html').write_text(html)
(out / '404.html').write_text('<!doctype html><title>404</title>404')
(out / '_headers').write_text("""/*
  Referrer-Policy: no-referrer
  X-Content-Type-Options: nosniff
  Content-Security-Policy: default-src 'self'; connect-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self' blob:; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'none'
""")
