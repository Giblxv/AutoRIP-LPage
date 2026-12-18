"""Sobe o painel real do AutoRIP com dados de demonstração, só para capturar telas.

Uso: python tools/capture/app.py <caminho do repositório Giblxv/Autorip>
Imprime uma linha JSON com a URL e o token e espera até o stdin fechar.
Nenhum RIP é executado: o worker e o observador ficam parados.
"""
import json
import os
from pathlib import Path
import sys
import tempfile
import threading
from http.server import ThreadingHTTPServer

repo = Path(sys.argv[1]).resolve()
sys.path.insert(0, str(repo))

from PIL import Image, ImageDraw  # noqa: E402
import numpy as np  # noqa: E402
from autorip import server  # noqa: E402
from autorip.prt import PrtWriter  # noqa: E402

TOKEN = 'landing-capture-token'
PALETTE = [(0, 245, 212), (255, 42, 133), (255, 230, 0), (167, 139, 250), (57, 255, 20)]


class IdleApp(server.App):
    def _worker(self):
        pass

    def _watch(self):
        pass


def art(path, size, seed, dpi=300):
    """Arte RGBA simples (anéis e gota) com fundo transparente, como uma arte DTF real."""
    w, h = size
    im = Image.new('RGBA', size, (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    cx, cy, r = w / 2, h / 2, min(w, h) * .46
    for i in range(5):
        color = PALETTE[(i + seed) % len(PALETTE)]
        rr = r * (1 - i * .17)
        d.ellipse((cx - rr, cy - rr, cx + rr, cy + rr), fill=color + (255,), outline=(5, 2, 10, 255), width=max(2, w // 60))
    tip = r * .42
    d.polygon([(cx, cy - tip), (cx - tip * .55, cy + tip * .2), (cx + tip * .55, cy + tip * .2)], fill=(255, 253, 247, 255))
    d.ellipse((cx - tip * .58, cy - tip * .15, cx + tip * .58, cy + tip * .7), fill=(255, 253, 247, 255))
    im.save(path, dpi=(dpi, dpi))
    return im


def main():
    with tempfile.TemporaryDirectory(prefix='autorip-landing-') as folder:
        os.environ['AUTORIP_HOME'] = folder
        Path(folder, 'autorip.json').write_text(json.dumps(dict(
            auto_mode=True, auto_update=False, offline_mode=True, label_enabled=False)))
        app = IdleApp()
        app.tokens.add(TOKEN)
        thumbs = Path(app.home) / 'thumbs'
        (thumbs / 'by_name').mkdir(parents=True, exist_ok=True)

        # A fila aparece da mais nova para a mais antiga: o trabalho em processamento entra por último.
        jobs = [
            ('uniforme-escola-costas.png', (3307, 3307), dict(status='pronto', progress=1.0), 0),
            ('kit-evento-corrida.png', (3543, 2362), dict(status='pronto', progress=1.0), 4),
            ('bone-bordado-uv.png', (1417, 945), {}, 3),
            ('estampa-infantil-dino.png', (2835, 2126), {}, 2),
            ('logo-manga-esquerda.png', (1181, 709), {}, 1),
            ('camiseta-banda-frente.png', (2362, 2362), dict(status='processando', progress=.64, eta=48), 0),
        ]
        for name, size, extra, seed in jobs:
            path = Path(app.processing_folder, name)
            im = art(path, size, seed)
            job = app.enqueue(str(path))
            thumb = im.copy()
            thumb.thumbnail((160, 160))
            bg = Image.new('RGB', thumb.size, (255, 255, 255))
            bg.paste(thumb, mask=thumb.split()[3])
            key = 'demo-' + str(seed) + '-' + str(len(name))
            (thumbs / (key + '.jpg')).write_bytes(server._encode_thumbnail(bg))
            with app.lock:
                job['thumb'] = '/api/thumb?id=' + key
                job['operator'] = 'Gabriel' if seed % 2 == 0 else 'Thomas'
                job['size'] = dict(width_cm=round(size[0] / 300 * 2.54, 2), height_cm=round(size[1] / 300 * 2.54, 2),
                                   source_dpi_x=300, source_dpi_y=300)
                job.update(extra)

        # Hot folder com artes para o planejador de folha.
        for i, (name, size) in enumerate([('adesivo-redondo.png', (1181, 1181)), ('patch-retangular.png', (1772, 1063)),
                                          ('nome-costas.png', (2953, 709))]):
            art(Path(app.s.hot_folder) / name, size, i)

        # Fila de impressão: PRTs prontos esperando o PrintExp.
        for i, name in enumerate(['kit-evento-corrida', 'uniforme-escola-costas']):
            writer = PrtWriter(Path(app.s.output_folder) / (name + '.PRT'), 720, 2400, 1, 32)
            writer.write_block([np.zeros((1, 32), np.uint8)] * 12)
            writer.close()

        server.APP = app
        with ThreadingHTTPServer(('127.0.0.1', 0), server.H) as http:
            threading.Thread(target=http.serve_forever, daemon=True).start()
            print(json.dumps(dict(url=f'http://127.0.0.1:{http.server_port}', token=TOKEN,
                                  version=getattr(sys.modules['autorip'], '__version__', ''))), flush=True)
            for _ in sys.stdin:
                pass
            http.shutdown()


if __name__ == '__main__':
    main()
