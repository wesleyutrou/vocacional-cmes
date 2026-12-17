# Acha o eixo da trilha de terra na faixa montada (cor de terra: R > G > B, R - B alto) e grava
# (a trilha.py lê gerado/faixa-completa.jpg: rodar antes "python3 arquivos/fonte/montagem.py gerado/faixa-completa.jpg 1.0")
# os pontos em coordenadas da faixa (1672 de largura) para o caminho vetorial da página.
# Rodar da raiz do projeto (lê gerado/faixa-completa.jpg, grava src/motion/trilha-pontos.json).
import numpy as np, json
from PIL import Image
im = np.asarray(Image.open('gerado/faixa-completa.jpg').convert('RGB')).astype(int)
H, W, _ = im.shape
R, G, B = im[..., 0], im[..., 1], im[..., 2]
Rf = np.maximum(R, 1)
dirt = (R > 140) & (B / Rf > 0.33) & (B / Rf < 0.68) & (G / Rf > 0.6) & (G / Rf < 0.88)
y0, y1 = 560, None  # y onde a trilha começa na faixa (logo abaixo da mesa) e, abaixo, o x inicial: ajuste à sua colina
xs = []; prev = 860
for y in range(y0, H, 4):
    row = dirt[y]
    # janela em volta do x anterior
    lo, hi = max(prev - 90, 0), min(prev + 90, W)
    seg = row[lo:hi].astype(float)
    if seg.sum() < 6:
        xs.append((y, None)); continue
    k = np.convolve(seg, np.ones(41) / 41, mode='same')
    x = lo + int(np.argmax(k))
    prev = int(prev * 0.3 + x * 0.7)
    xs.append((y, x))
# onde a trilha acaba (portão): procurar o último trecho contínuo
pts = [(y, x) for y, x in xs if x is not None]
ys = np.array([p[0] for p in pts]); xv = np.array([p[1] for p in pts], float)
# suaviza
sm = np.convolve(np.pad(xv, 12, mode='edge'), np.ones(25) / 25, mode='valid')
out = [[int(sm[i]), int(ys[i])] for i in range(0, len(ys), 10)]
print(len(out), out[:5], out[-5:])
json.dump(out, open('src/motion/trilha-pontos.json', 'w'))
# prévia
prev_im = Image.open('gerado/faixa-completa.jpg').convert('RGB')
from PIL import ImageDraw
d = ImageDraw.Draw(prev_im)
d.line([tuple(p) for p in out], fill=(40, 90, 240), width=8)
prev_im.resize((W // 4, H // 4)).save('gerado/trilha-previa.jpg', quality=85)
