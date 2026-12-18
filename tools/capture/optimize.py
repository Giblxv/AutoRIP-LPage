"""Converte as capturas PNG em WebP (com versões menores para telas estreitas)
e gera a imagem de compartilhamento og.jpg."""
from pathlib import Path
import sys

from PIL import Image

# Larguras extras usadas no srcset da página (index.html).
VARIANTS = {
    'painel-desktop': (720,),
    'planejador': (560,),
    'painel-celular': (400,),
}

folder = Path(sys.argv[1])
for png in sorted(folder.glob('*.png')):
    if png.name == 'brand-mark.png':
        continue
    with Image.open(png) as image:
        rgb = image.convert('RGB')
        rgb.save(png.with_suffix('.webp'), 'WEBP', quality=86, method=6)
        for width in VARIANTS.get(png.stem, ()):
            height = round(rgb.height * width / rgb.width)
            small = rgb.resize((width, height), Image.LANCZOS)
            small.save(folder / f'{png.stem}-{width}.webp', 'WEBP', quality=84, method=6)
        if png.stem == 'painel-desktop':
            og = rgb.crop((0, 0, 1440, 756)).resize((1200, 630), Image.LANCZOS)
            og.save(folder / 'og.jpg', 'JPEG', quality=86, optimize=True, progressive=True)
    png.unlink()
print('Capturas otimizadas em', folder)
