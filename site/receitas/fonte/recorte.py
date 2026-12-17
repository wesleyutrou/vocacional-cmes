# Recorte por chave magenta (#FF00FF) com descontaminação da borda.
# alfa pela "magentice" m = min(R,B) - G: fundo puro ~255, grama e montanha < 0.
# Cor real da borda: F = (I - (1-a)K) / a (desfaz a mistura com o magenta), depois tira o rosa
# que sobra só nos pixels semitransparentes (flores lilás opacas ficam intactas).
# uso (da raiz do projeto): python3 arquivos/fonte/recorte.py <chroma.png> <saida.png> [--contrai 0.0]
import sys
import numpy as np
from PIL import Image, ImageFilter

src, out = sys.argv[1], sys.argv[2]
im = np.asarray(Image.open(src).convert('RGB')).astype(np.float32)
R, G, B = im[..., 0], im[..., 1], im[..., 2]
m = np.minimum(R, B) - G
# alfa local: a mistura é m = a*m_fg + (1-a)*255, e m_fg (o quanto o objeto é "anti-magenta")
# vem do pixel mais verde da vizinhança (9 px). Grama amarelada tem m_fg ~ -140, pedra cinza ~ 0.
mi = Image.fromarray(np.clip((m + 255) / 2, 0, 255).astype(np.uint8))
mf = np.asarray(mi.filter(ImageFilter.MinFilter(9))).astype(np.float32) * 2 - 255
mf = np.minimum(mf, 0)
a = np.clip((226 - m) / np.maximum(226 - mf, 1) * 1.08, 0, 1)
a = np.where(m < 20, 1.0, a)  # nada com m < 20 é mistura: textura do próprio objeto
A = Image.fromarray((a * 255).astype(np.uint8)).filter(ImageFilter.MedianFilter(3))
a = np.asarray(A).astype(np.float32) / 255
K = np.array([255, 0, 255], np.float32)
safe = np.maximum(a, 0.05)[..., None]
F = (im - (1 - a)[..., None] * K) / safe
F = np.clip(F, 0, 255)
# despill: rosa que sobrou (R e B acima de G, com R >= 0.85 B) é mistura com o fundo, não cor real.
# lilás/azul de flor (B bem acima de R) fica intacto. Onde é rosa, a cor volta para G e o alfa cai junto.
r, g, b = F[..., 0], F[..., 1], F[..., 2]
spill = np.minimum(r, b) - g
pink = (spill > 0) & (r >= 0.85 * b)
s = np.where(pink, spill, 0)
F[..., 0] = r - s
F[..., 2] = b - s
a = a * (1 - np.clip(s / 140, 0, 0.85))
out_im = np.dstack([F, a * 255]).astype(np.uint8)
Image.fromarray(out_im).save(out)
print(out, 'transparente', round(float((a < 0.02).mean()), 3), 'parcial', round(float(((a > 0.02) & (a < 0.98)).mean()), 4))
