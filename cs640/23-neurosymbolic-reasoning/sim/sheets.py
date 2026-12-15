"""Rebuild QA contact sheets inside review/ from a Chrome export."""
from pathlib import Path
from PIL import Image, ImageDraw
import sys
root=Path(__file__).resolve().parents[1]/'review'
path=root/sys.argv[1]
dest=root/(sys.argv[2] if len(sys.argv)>2 else 'sheets')
dest.mkdir(exist_ok=True)
for name,files in [('light',sorted((path/'light').glob('step-*.jpg'))),('night',sorted((path/'night').glob('step-*.jpg'))),('extra',sorted(x for x in path.glob('*/*.jpg') if not x.name.startswith('step-')))]:
 for i in range(0,len(files),9):
  group=files[i:i+9]
  canvas=Image.new('RGB',(1920,422*((len(group)+2)//3)), '#f3efe6')
  draw=ImageDraw.Draw(canvas)
  for j,f in enumerate(group):
   im=Image.open(f)
   assert im.size==(1440,900)
   x=j%3*640;y=j//3*422
   draw.text((x+6,y+3),str(f.relative_to(path)),fill='#1C1B19')
   canvas.paste(im.resize((640,400),Image.Resampling.LANCZOS),(x,y+20))
  canvas.save(dest/(name+'-%02d.jpg'%(1+i//9)),quality=92)

