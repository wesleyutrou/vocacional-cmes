# Corta a folha de capas (3x2 com calhas off-white) em seis WebP 4:3.
# Rodar da raiz do projeto (lê de gerado/, grava em public/img/ ou src/motion/).
import numpy as np
from PIL import Image
im = Image.open('gerado/05-portfolios.png').convert('RGB'); a = np.asarray(im).astype(int)
off = (np.abs(a - np.array([244, 242, 236])).sum(-1) < 30)
colgut = off.mean(0) > 0.9; rowgut = off.mean(1) > 0.9
def runs(v):
    out, s = [], None
    for i, g in enumerate(list(v) + [True]):
        if not g and s is None: s = i
        if g and s is not None: out.append((s, i)); s = None
    return [r for r in out if r[1] - r[0] > 100]
cs, rs = runs(colgut), runs(rowgut)
print('colunas', cs, 'linhas', rs)
k = 0
for (y0, y1) in rs:
    for (x0, x1) in cs:
        k += 1
        t = im.crop((x0 + 2, y0 + 2, x1 - 2, y1 - 2))
        w, h = t.size; th = round(w * 3 / 4)
        if th <= h: t = t.crop((0, (h - th) // 2, w, (h - th) // 2 + th))
        t.save(f'public/img/pf-{k}.webp', 'WEBP', quality=84, method=6)
        print(k, t.size)
