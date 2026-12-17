# Monta a "tela de continuação" para a próxima faixa do cenário: a faixa de baixo da imagem anterior
# vai para o topo de uma tela 1672x941 e o resto fica cinza liso para o gerador de imagem completar para baixo.
# uso (da raiz do projeto): python3 arquivos/fonte/tela.py <anterior.png> <saida.png> [fração da faixa=0.28]
import sys
from PIL import Image
src, out = sys.argv[1], sys.argv[2]
frac = float(sys.argv[3]) if len(sys.argv) > 3 else 0.28
W, H = 1672, 941
im = Image.open(src).convert('RGBA').resize((W, round(Image.open(src).height * W / Image.open(src).width)), Image.LANCZOS)
band_h = round(H * frac)
band = im.crop((0, im.height - band_h, W, im.height))
canvas = Image.new('RGBA', (W, H), (128, 128, 128, 255))
canvas.alpha_composite(band, (0, 0))
canvas.convert('RGB').save(out)
print(out, 'faixa', band_h, 'px')
