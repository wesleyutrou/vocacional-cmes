# Monta a faixa contínua como a página monta (cada faixa entra por cima da anterior com degradê na sobreposição)
# e grava uma prévia reduzida. uso (da raiz do projeto): python3 arquivos/fonte/montagem.py <saida.jpg> [escala]
import sys, numpy as np
from PIL import Image
out = sys.argv[1]; esc = float(sys.argv[2]) if len(sys.argv) > 2 else 0.35
W, SH, BAND = 1672, 941, 263
nomes = ['03-colina', '10-encosta', '11-campo', '12-vale', '13-lago', '14-base']
Ht = SH + (len(nomes) - 1) * (SH - BAND)
can = Image.new('RGBA', (W, Ht), (141, 182, 230, 255))
for i, n in enumerate(nomes):
    im = Image.open(f'gerado/{n}.png').convert('RGBA').resize((W, SH))
    top = i * (SH - BAND)
    if i:
        g = np.ones((SH, W), np.float32)
        ramp = np.linspace(0, 1, int(BAND * 0.9))
        ramp = ramp * ramp * (3 - 2 * ramp)
        g[:len(ramp)] = ramp[:, None]
        al = np.asarray(im)[..., 3].astype(np.float32) / 255 * g
        arr = np.asarray(im).copy(); arr[..., 3] = (al * 255).astype(np.uint8); im = Image.fromarray(arr)
    can.alpha_composite(im, (0, top))
can = can.convert('RGB').resize((round(W * esc), round(Ht * esc)), Image.LANCZOS)
can.save(out, quality=88); print(out, can.size)
