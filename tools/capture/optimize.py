"""Converte as capturas PNG em WebP (página) e gera a imagem de compartilhamento og.jpg."""
from pathlib import Path
import sys

from PIL import Image

folder = Path(sys.argv[1])
for png in sorted(folder.glob('*.png')):
    if png.name == 'brand-mark.png':
        continue
    with Image.open(png) as image:
        image.convert('RGB').save(png.with_suffix('.webp'), 'WEBP', quality=86, method=6)
        if png.stem == 'painel-desktop':
            og = image.convert('RGB').crop((0, 0, 1440, 756)).resize((1200, 630), Image.LANCZOS)
            og.save(folder / 'og.jpg', 'JPEG', quality=86, optimize=True, progressive=True)
    png.unlink()
print('Capturas otimizadas em', folder)
