"""Bake the row-major, seekable fallback. Requires ImageMagick 6."""
from pathlib import Path
import subprocess
src=Path(__file__).resolve().parents[1]/'cinematic'
files=[src/'frames'/f'{kind}{i}.webp' for kind,n in [('lamp',9),('piston',33),('turbo',24),('brake',20)] for i in range(n)]
assert all(f.is_file() for f in files)
subprocess.run(['montage',*files,'-background','black','-tile','10x9','-geometry','288x288+0+0','-quality','83',src/'atlas.webp'],check=True)
