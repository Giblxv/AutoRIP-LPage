"""Acerta width/height das <img> do index.html com o tamanho real dos arquivos.

As capturas mudam de altura conforme o painel do programa muda; com o
tamanho certo no HTML o navegador reserva o espaço exato e nada pula.
Uso: python tools/capture/dims.py index.html
"""
from pathlib import Path
import re
import sys

from PIL import Image

page = Path(sys.argv[1] if len(sys.argv) > 1 else 'index.html')
root = page.parent
html = page.read_text(encoding='utf-8')


def fix(match):
    tag = match.group(0)
    src = re.search(r'\ssrc="(images/[^"]+)"', tag)
    if not src or not (root / src.group(1)).exists():
        return tag
    with Image.open(root / src.group(1)) as image:
        width, height = image.size
    if 'brand-mark' in src.group(1):  # ícone: o tamanho no HTML é o de exibição
        return tag
    tag = re.sub(r'\swidth="\d+"', f' width="{width}"', tag)
    return re.sub(r'\sheight="\d+"', f' height="{height}"', tag)


new = re.sub(r'<img\b[^>]*>', fix, html)
if new != html:
    page.write_text(new, encoding='utf-8')
    print('Dimensões das imagens atualizadas.')
