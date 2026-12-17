# Corta a folha de elementos em sprites com alfa (componentes conexas numa máscara reduzida) e grava WebP.
# Rodar da raiz do projeto (lê de gerado/, grava em public/img/ ou src/motion/).
import numpy as np, json
from collections import deque
from PIL import Image, ImageFilter
im = Image.open('gerado/04-decor.png'); W, H = im.size
S = 8
mask = im.getchannel('A').filter(ImageFilter.MaxFilter(9)).resize((W // S, H // S), Image.BOX)
m = np.asarray(mask) > 20
lab = np.zeros(m.shape, int); n = 0; boxes = []
for y in range(m.shape[0]):
    for x in range(m.shape[1]):
        if m[y, x] and not lab[y, x]:
            n += 1; q = deque([(y, x)]); lab[y, x] = n; pts = []
            while q:
                cy, cx = q.popleft(); pts.append((cy, cx))
                for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    ny, nx = cy + dy, cx + dx
                    if 0 <= ny < m.shape[0] and 0 <= nx < m.shape[1] and m[ny, nx] and not lab[ny, nx]:
                        lab[ny, nx] = n; q.append((ny, nx))
            if len(pts) > 40:
                ys, xs = zip(*pts); boxes.append((min(xs) * S, min(ys) * S, (max(xs) + 1) * S, (max(ys) + 1) * S, len(pts)))
boxes.sort(key=lambda b: (b[1] > H * 0.45, b[0]))  # linha de cima, depois a de baixo, da esquerda para a direita
nomes = ['capim', 'arbusto', 'pedras', 'pinheiro', 'samambaia', 'faixa']
meta = {}
for nome, (x0, y0, x1, y1, _) in zip(nomes, boxes):
    sp = im.crop((max(x0 - 4, 0), max(y0 - 4, 0), min(x1 + 4, W), min(y1 + 4, H)))
    sp.save(f'public/img/d-{nome}.webp', 'WEBP', quality=86, method=6)
    meta[nome] = sp.size
print(len(boxes), json.dumps(meta))
