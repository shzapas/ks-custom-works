from reportlab.pdfgen.canvas import Canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
import sys
pdfmetrics.registerFont(TTFont('KS','/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'))
doc=Canvas(sys.argv[1],pagesize=(1152,816))
doc.setTitle('KS Custom Works · Premium Polish 1.1')
def text(x,y,t,size=14,color='#f7f8f6'):
 doc.setFillColor(color);doc.setFont('KS',size);doc.drawString(x,y,t)
rows=[
 (0,'Пробуждение','Мягкий свет на капоте. Силуэт и отражение в мастерской.'),
 (18,'Внутри света','Приближение к правой части кадра. Оптика в центре.'),
 (32,'Инженерия','Кромки линзы и цилиндра совпадают в проекции.'),
 (47,'Сердце Porsche','Художественный разрез. Шатуны следуют за коленвалом.'),
 (61,'Динамика','Выход через обод на переднее колесо и красный суппорт.'),
 (72,'Преображение','Боковой профиль и чистое отражение на мокром полу.'),
 (88,'Выезд','Смена ракурса за стойкой. Автомобиль покидает гараж.'),
 (100,'Ваша очередь','Ворота закрыты. Переход к записи и каталогу услуг.')]
for page in range(4):
 doc.setFillColor('#090c0c');doc.rect(0,0,1152,816,fill=1)
 text(40,765,'KS CUSTOM WORKS     /     PREMIUM POLISH                                         1.1',19)
 text(1012,766,'0%d   /   04'%(page+1),14,'#fe5547')
 for i in [0,1]:
  j=page*2+i
  n,label,caption=rows[j];y=417-i*360
  text(40,y+266,f'0{j+1}',22,'#ff4538')
  text(99,y+266,label,22)
  text(40,y+216,str(n)+'%   /   ПРОКРУТКА',12,'#97aaa5')
  words=caption.split();line=''
  for word in words:
   if len(line+word)>32:
    text(40,y+166,line);line='';y-=22
   line+=word+' '
  text(40,y+166,line)
  y=417-i*360
  doc.drawImage(f'artifacts/premium/1440-{n}.jpg',346,y,512,320)
  doc.drawImage(f'artifacts/premium/390-{n}.jpg',904,y,148,320)
 doc.showPage()
doc.save()
