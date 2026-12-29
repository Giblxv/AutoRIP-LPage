"""Sobe o AutoRIP de verdade, com o RIP rodando, para gravar a demonstração da página.

Uso: python tools/capture/video_app.py <caminho do repositório Giblxv/Autorip>
Imprime uma linha JSON com a URL e o token. Cada linha recebida no stdin salva uma arte
de exemplo na pasta de entrada, como faria quem trabalha na oficina.
"""
import json
import os
from pathlib import Path
import sys
import tempfile
import threading
import time

repo = Path(sys.argv[1]).resolve()
sys.path[:0] = [str(repo), str(Path(__file__).resolve().parent)]
sys.argv = [sys.argv[0], str(repo)]

from app import TOKEN, art  # noqa: E402
from autorip import server  # noqa: E402

ARTS = [('camiseta-banda-frente.png', (4200, 4200), 0), ('logo-manga-esquerda.png', (1900, 1200), 1),
        ('estampa-infantil-dino.png', (3600, 2700), 2)]


def main():
    with tempfile.TemporaryDirectory(prefix='autorip-video-') as folder:
        os.environ['AUTORIP_HOME'] = folder
        Path(folder, 'autorip.json').write_text(json.dumps(dict(
            auto_mode=True, auto_update=False, offline_mode=True, label_enabled=False, poll_seconds=.5)))
        threading.Thread(target=lambda: server.serve(open_browser=False, port=0), daemon=True).start()
        while server.HTTP_SERVER is None:
            time.sleep(.05)
        server.APP.tokens.add(TOKEN)
        staged = []
        for name, size, seed in ARTS:
            path = Path(folder, name)
            art(path, size, seed)
            staged.append(path)
        print(json.dumps(dict(url=f'http://127.0.0.1:{server.HTTP_SERVER.server_address[1]}', token=TOKEN,
                              version=sys.modules['autorip'].__version__)), flush=True)
        for _ in sys.stdin:
            if staged:
                path = staged.pop(0)
                os.replace(path, Path(server.APP.s.hot_folder, path.name))
        server.shutdown_server()


if __name__ == '__main__':
    main()
