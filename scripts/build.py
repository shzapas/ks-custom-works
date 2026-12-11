from pathlib import Path
import base64, shutil
out=Path('dist'); out.mkdir(exist_ok=True)
shutil.copyfile('index.html',out/'index.html')
(out/'assets').mkdir(exist_ok=True)
for p in Path('assets').glob('*.b64'):
    (out/'assets'/p.stem).write_bytes(base64.b64decode(p.read_text(),validate=True))
assert len(list((out/'assets').iterdir())) == 29
