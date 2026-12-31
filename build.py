"""Build only the static demo. Never copy production forms or integrations."""
from pathlib import Path
from shutil import copyfile
base=Path(__file__).parent
src=base/'cinematic'
out=base/'dist'
assets=('engine.mjs depart.mjs side.webp depart-bay.webp depart-rear.webp '
        'film.mjs service.js service.css film.css car.webp lens.webp bore.webp anton.ttf ks.svg OFL.txt').split()
assets += [f'heart/{i}.webp' for i in range(48)]
missing=[name for name in assets if not (src/name).is_file()]
if missing:
    raise SystemExit('Missing source files: '+', '.join(missing))
(out/'heart').mkdir(parents=True,exist_ok=True)
for name in assets:
    copyfile(src/name,out/name)
html=(src/'film.html').read_text().replace('<!--service-->',(src/'service.html').read_text())
assert "connect-src 'none'" in html and "form-action 'none'" in html
assert html.count('data-price-category=')==15
(out/'index.html').write_text(html)
