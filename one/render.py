import bpy,sys,os
from pathlib import Path
sc=bpy.context.scene
output,width,spp,*frames=sys.argv[sys.argv.index('--')+1:]
sc.render.resolution_x=int(width);sc.render.resolution_y=int(width)*9//16
sc.cycles.samples=int(spp);sc.render.image_settings.file_format='PNG'
sc.render.image_settings.color_depth='8';sc.render.image_settings.compression=8
Path(output).mkdir(exist_ok=True,parents=True)
for f in map(int,frames):
    sc.frame_set(1+f)
    sc.render.filepath=str(Path(output)/('%03d.png'%f))
    bpy.ops.render.render(write_still=True)
