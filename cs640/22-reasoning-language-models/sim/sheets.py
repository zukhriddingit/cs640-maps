"""Expand a desktop capture archive and pair light/night views by stop."""
from pathlib import Path
from PIL import Image
import sys,zipfile
p=Path('review')/sys.argv[1]
p.mkdir(exist_ok=True)
with zipfile.ZipFile('review/lecture22.zip') as z:
    for member in z.namelist():
        assert member==Path(member).name and member.endswith(('.jpg','.txt'))
        z.extract(member,p)
print((p/'review.txt').read_text())
steps=[f'step-{n:02d}' for n in range(1,36)]+[f'orbit-{i}' for i in range(3)]
shots=[p/(m+'-'+f+'.jpg') for f in steps for m in ('light','night')]
other=sorted(set(p.glob('*.jpg'))-set(shots))
for j in range(0,len(shots+other),12):
    group=(shots+other)[j:j+12]
    im=Image.new('RGB',(4*455,((len(group)+3)//4)*286),'#bbb')
    for i,f in enumerate(group):
        a=Image.open(f);assert a.size==(1440,900)
        a.thumbnail((452,283));im.paste(a,(i%4*455,i//4*286))
    im.save(p/f'sheet-{j//12+1}.jpeg',quality=94)
print(len(shots),len(other))
