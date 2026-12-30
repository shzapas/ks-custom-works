from pathlib import Path
from shutil import copyfile
base=Path(__file__).parent
src=base/'cinematic'
out=base/'dist'
out.mkdir(exist_ok=True)
for name in 'engine.mjs film.mjs service.js service.css film.css car.webp lens.webp bore.webp anton.ttf OFL.txt'.split():
    copyfile(src/name,out/name)
(out/'index.html').write_text((src/'film.html').read_text().replace('<!--service-->',(src/'service.html').read_text()))
