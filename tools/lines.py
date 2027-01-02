# 선 그림(art/l*.png)을 벡터(art/l*.svg)로 옮긴다. 앱은 svg를 쓰고, png는 원본으로 남긴다. 필요한 것: potrace, Pillow
import re,subprocess,sys,tempfile
from pathlib import Path
from PIL import Image,ImageFilter
art=Path(__file__).parent.parent/'art'
for png in sorted(art.glob('l*.png')):
    # 두 배로 키워 살짝 고르면 점의 계단이 선에 남지 않는다
    im=Image.open(png).convert('L').resize((4800,3584),Image.BICUBIC).filter(ImageFilter.GaussianBlur(2)).point(lambda v:255 if v>127 else 0).convert('1')
    with tempfile.NamedTemporaryFile(suffix='.pbm') as f:
        im.save(f.name)
        s=subprocess.run(['potrace','-s','-t','60','-a','1.2','-O','0.8','-W','1200pt','-H','896pt','-o','-',f.name],check=True,capture_output=True,text=True).stdout
    s=re.sub(r'<\?xml.*?<svg.*?>','<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="896" viewBox="0 0 1200 896">',s,flags=re.S)
    s=re.sub(r'<metadata>.*?</metadata>\n','',s,flags=re.S)
    png.with_suffix('.svg').write_text(s);print(png.stem,len(s)//1024,'KB')
