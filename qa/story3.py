"""Generate the visual inspection booklet from the actual Playwright frames."""
from reportlab.pdfgen.canvas import Canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from pathlib import Path
import subprocess,json,sys
for name,weight in [('R',''),('B','-Bold')]:
    pdfmetrics.registerFont(TTFont(name,'/usr/share/fonts/truetype/dejavu/DejaVuSans'+weight+'.ttf'))
doc=Canvas(sys.argv[1],pagesize=(1056,768))
doc.setTitle('Through the Machine  /  KS Custom Works 3.0')
white='#f3f5f5'
red='#ff5146'
soft='#a4b8b8'
def label(x,y,t,size=13,color=white,font='R'):
    doc.setFillColor(color); doc.setFont(font,size); doc.drawString(x,y,t)
def page(title):
    doc.setFillColor('#090d0e');doc.rect(0,0,1056,768,fill=1,stroke=0)
    label(38,728,'KS     /     CUSTOM WORKS      •      THROUGH THE MACHINE      /      03',11,red,'B')
    label(38,680,title,30,white,'B')
    label(38,22,'CINEMATIC WEB ENGINE    /    3.0                                    PORSCHE 911     •     БРАТСК',10,soft)
    label(985,22,'%02d'%doc.getPageNumber(),11,red,'B')
def pic(i,x,y,w):
    doc.drawImage(f'artifacts/boards/d{i:02}.jpg',x,y,w,w*9/16)
rows=[r.split('|')[1:4] for r in Path('../reports/story3.md').read_text().splitlines() if r.startswith('|') and r[1].isdigit()]
for n,title in enumerate(['Пробуждение','Внутри автомобиля','Возвращение']):
    page(title)
    for j in range(4):
        k=4*n+j
        x=38+j%2*498;y=409-j//2*305
        pic(k+1,x,y,420)
        label(x,y-20,rows[k][0]+'    /    '+rows[k][1],14,white,'B')
        label(x,y-40,rows[k][2],10,soft)
    doc.showPage()
page('Маршрут камеры в координатах мастерской')
code="""import {camera} from '../cinematic/route.mjs';import {path} from '../cinematic/journey.mjs';console.log(JSON.stringify(Array.from({length:481},(_,i)=>path(camera,i/480))))"""
samples=json.loads(subprocess.check_output(['node','--input-type=module','-e',code]))
xy=lambda x,y,z:(240+46*x,350-46*y)
doc.setLineWidth(1)
doc.setStrokeColor('#495a5b')
doc.roundRect(197,244,86,212,31,fill=0)
for y in [293,407]:
    doc.line(197,y,283,y)
doc.setLineWidth(2)
doc.setStrokeColor(red)
for a,b in zip(samples,samples[1:]):doc.line(*xy(*a),*xy(*b))
label(40,623,'ВОРОТА   ↑',12,soft)
label(40,451,'ПЕРЕД',11,soft)
label(40,239,'КОРМА',11,soft)
for i,p in enumerate(samples[::40]):
    x,y=xy(*p)
    doc.setFillColor(white);doc.circle(x,y,3,fill=1,stroke=0)
    if i<12:
        label(x+5,y+5,f'{i+1:02}',10)
        label(484,620-i*34,f'{i+1:02}   '+rows[i][1],13)
        for j,q in enumerate(p):label(760+j*85,620-i*34,f'{q:.3f}',13,soft)
label(484,648,'НАЧАЛО ГЛАВЫ',11,red,'B')
for j,t in enumerate('XYZ'):label(760+j*85,648,t+'  /  м',11,red,'B')
for j,t in enumerate(['Вид сверху. X направлен к левому борту, Y к корме, Z вверх.','Начало координат на полу между осями. В финале камера стоит.','Линия показывает опорный путь. Плановые склейки и масштаб','в кадрах задаются отдельно. Геометрия механизма условная.']):
    label(484,177-j*21,t,12,soft)
doc.showPage()
for n in range(3):
    page('Стыки    /    до, в центре и после')
    for j in range(4):
        k=n*4+j
        if k>=11:
            label(38,143,'Шаг между кадрами составляет 1% полной длины прокрутки.',15)
            label(38,112,'Контрольные точки выбраны по моменту смены опоры. Режим Lite, Chromium, 960 × 540.',13,soft)
            break
        y=505-149*j
        for z in range(3):pic(16+3*k+z,38+z*250,y,240)
        label(807,y+78,f'{k+1:02}    /    {k+2:02}',15,red,'B')
        label(807,y+50,rows[k][1],13)
        label(807,y+30,'→  '+rows[k+1][1],13,soft)
    doc.showPage()
doc.save()
