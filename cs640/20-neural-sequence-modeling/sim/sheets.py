"""Make thumbnail sheets for a 1440 x 900 browser sweep."""
from PIL import Image
from pathlib import Path
import sys
folder=Path('review')/sys.argv[1]
out=folder/'sheets'
out.mkdir(exist_ok=True)
for mode in ['light','night','extras']:
    files=sorted((folder/mode if mode!='extras' else folder).glob('*.jpg'),key=lambda f:(not f.name.startswith('step'),f.name))
    assert len(files)==(17 if mode=='extras' else 37)
    for j in range(0,len(files),20):
        group=files[j:j+20]
        sheet=Image.new('RGB',(4*360,225*((len(group)+3)//4)), '#928F89')
        for k,p in enumerate(group):
            a=Image.open(p)
            assert a.size==(1440,900)
            sheet.paste(a.resize((360,225),Image.Resampling.LANCZOS),(360*(k%4),225*(k//4)))
        sheet.save(out/f'{mode}-{j//20+1}.jpg',quality=93)
