from pathlib import Path
from shutil import copyfile,copytree
base=Path(__file__).parent
src=base/'cinematic'
out=base/'dist'
out.mkdir(exist_ok=True)
for name in ('engine.mjs film.mjs service.js service.css film.css car.webp lens.webp anton.ttf OFL.txt '
             'three.mjs three.core.min.js THREE-LICENSE.txt mechanics.mjs optics.mjs scene.mjs '
             'transitions.mjs runtime.mjs atlas.webp journey.mjs route.mjs shots.mjs engine.webp exhaust.webp rear.webp side.webp garage.webp floor.webp').split():
    copyfile(src/name,out/name)
copytree(src/'frames',out/'frames',dirs_exist_ok=True)
(out/'index.html').write_text((src/'film.html').read_text().replace('<!--service-->',(src/'service.html').read_text()))
