"""Static proof export. No project root, API client or live integration is published."""
from pathlib import Path
from shutil import copyfile
import sys
root=Path(__file__).parent
one=root/'one'
src=root/'cinematic'
preview='--draft' in sys.argv
out=root/('draft4' if preview else 'dist4')
(out/'sequence').mkdir(parents=True,exist_ok=True)
for name in 'engine.mjs film.css service.css service.js anton.ttf OFL.txt'.split():
    copyfile(src/name,out/name)
for name in 'scrub.mjs hybrid.mjs proof.mjs proof.css'.split():
    copyfile(one/name,out/name)
(out/'hybrid.mjs').write_text((one/'hybrid.mjs').read_text().replace('../cinematic/engine.mjs','./engine.mjs'))
(out/'positions.mjs').write_text('export default '+(one/'path.json').read_text())
step=10 if preview else 1
for n,frame in enumerate(range(0,121,step)):
    copyfile(one/f'sequence/{frame:03}.webp',out/f'sequence/{n:03}.webp')
copyfile(one/('sequence/000.webp' if preview else 'poster.webp'),out/'poster.webp')
template=(src/'film.html').read_text().split('<section id="film"')[0]
template=template.replace('Through the Machine 3.0','ONE SHOT 4.0 • Proof of Cinema').replace('car.webp','poster.webp').replace('src="film.mjs"','src="proof.mjs"').replace('</head>','<link rel="stylesheet" href="proof.css"></head>')
html=template+(one/'proof.html').read_text().replace('COUNT',str(n+1))+(src/'service.html').read_text()+'</main></body></html>'
(out/'index.html').write_text(html)
