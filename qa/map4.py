"""Camera, comparison and proof frames from the archived Blender path and browser renders."""
import json,sys,math
from pathlib import Path
from reportlab.pdfgen.canvas import Canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
for name,weight in [('R',''),('B','-Bold')]:
    pdfmetrics.registerFont(TTFont(name,'/usr/share/fonts/truetype/dejavu/DejaVuSans'+weight+'.ttf'))
doc=Canvas(sys.argv[1],pagesize=(1056,768))
doc.setTitle('ONE SHOT   /   Proof of Cinema')
white='#f3f5f5'
red='#ff5146'
soft='#a4b8b8'
def label(x,y,t,size=13,color=white,font='R'):
    doc.setFillColor(color); doc.setFont(font,size); doc.drawString(x,y,t)
def page(title):
    doc.setFillColor('#090d0e');doc.rect(0,0,1056,768,fill=1,stroke=0)
    label(38,728,'KS     /     CUSTOM WORKS      •      ONE SHOT      /      PROOF OF CINEMA',11,red,'B')
    label(38,680,title,30,white,'B')
    label(38,22,'CINEMATIC EDITION    /    4.0                                  БРАТСК     •     КОНТРОЛЬНЫЙ ПРОЛЁТ',10,soft)
    label(985,22,'%02d'%doc.getPageNumber(),11,red,'B')
samples=json.loads(Path('../one/path.json').read_text())
length=sum(math.dist(a['pos'],b['pos']) for a,b in zip(samples,samples[1:]))
page('Камера   /   путь за 10 секунд')
xy=lambda x,y,z:(104+62*x,244-62*y)
doc.setLineWidth(1)
doc.setStrokeColor('#495a5b')
doc.roundRect(46,102,116,284,42,fill=0)
for y in [168,320]:
    doc.line(46,y,162,y)
doc.setLineWidth(2)
doc.setStrokeColor(red)
for a,b in zip(samples,samples[1:]):doc.line(*xy(*a['pos']),*xy(*b['pos']))
label(47,405,'НОС',11,soft)
label(47,78,'КОРМА',11,soft)
for i,n in enumerate([0,24,48,72,93,110,130,150,170,194,214,240]):
    p=samples[n]['pos']
    x,y=xy(*p)
    doc.setFillColor(white);doc.circle(x,y,3,fill=1,stroke=0)
    if i in (0,1,2,4,6,8,11):label(x+7,y-3,str(n),10)
    label(428,611-i*29,f'{n:03}     {n/24:5.2f} с',13)
    for j,q in enumerate([*p,samples[n]['fov']]):label(599+j*106,611-i*29,f'{q:.3f}',13,soft)
for x,t in [(428,'ШАГ     ВРЕМЯ'),(599,'X  /  м'),(705,'Y  /  м'),(811,'Z  /  м'),(917,'УГОЛ  /  °')]:label(x,641,t,11,red,'B')
for j,t in enumerate([f'Длина пути {length:.2f} м. Вид сверху. X к левому борту, Y к корме, Z вверх.', 'Начало координат на полу между осями. Интервал между шагами 1/24 с.', 'На отрезке 93 камера проходит через прозрачное стекло ближней фары.', 'Разрез и пропорции постановочные. Ряд цилиндров за задней осью.', 'Одна камера и фиксированная геометрия на протяжении всего фрагмента.']):
    label(428,224-j*24,t,13,soft)
doc.showPage()
page('Три способа визуализации')
for i,name in enumerate(['A   /   THREE.JS','B   /   CYCLES','C   /   ГИБРИД']):
    label(38,626-174*i,name,12,red,'B')
    for j,k in enumerate([0,30,60,100,120]):
        doc.drawImage(f'artifacts/abc4/{"ABC"[i]}480-{k}.jpg',38+j*197,505-i*174,190,107)
label(38,95,'Один мир, пять одинаковых положений камеры. Слева направо — общий план, стекло, канал, двигатель и цилиндр.',13)
label(38,65,'Вариант C добавляет оптическое покрытие и блики на основе проекции фары. Масштаб и путь задаются общей камерой.',13,soft)
doc.showPage()
for group in [0,1]:
    page(['Кузов и оптика','От днища к цилиндру'][group])
    for n in range(6):
        k=group*6+n+(1 if group else 0)
        x=38+495*(n%2);y=462-205*(n//2)
        doc.drawImage(f'artifacts/proof/d{k:02}.jpg',x,y,324,182)
        doc.drawImage(f'artifacts/proof/m{k:02}.jpg',x+331,y,84,182)
        label(x+423,y+86,f'{k/1.2:.1f} с',11,soft)
    doc.showPage()
doc.save()
