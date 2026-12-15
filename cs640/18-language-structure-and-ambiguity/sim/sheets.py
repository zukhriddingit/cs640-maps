from pathlib import Path
from zipfile import ZipFile
from PIL import Image, ImageDraw
import sys
root=Path(__file__).resolve().parents[1]/'review'
out=root/sys.argv[1]
out.mkdir(exist_ok=True)
with ZipFile(root/'syntax18.zip') as z:
 for p in z.namelist():
  assert Path(p).name==p and (p.endswith('.jpg') or p=='review.txt')
  (out/p).write_bytes(z.read(p))
(root/'syntax18.zip').rename(out/'captures.zip')
files=sorted(out.glob('*.jpg'))
print(len(files),(out/'review.txt').read_text()[:1500])
dest=root/(sys.argv[1]+'-sheets')
dest.mkdir(exist_ok=True)
for start in range(0,len(files),8):
 batch=files[start:start+8]
 sheet=Image.new('RGB',(1200,398*((len(batch)+1)//2)),(32,45,60))
 for k,p in enumerate(batch):
  im=Image.open(p);assert im.size==(1440,900)
  im.thumbnail((600,375))
  x,y=k%2*600,k//2*398
  sheet.paste(im,(x,y))
  ImageDraw.Draw(sheet).text((x+6,y+377),p.stem,fill='white')
 sheet.save(dest/(str(start//8)+'.jpg'),quality=92)
