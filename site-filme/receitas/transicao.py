# Gera c5 (postulante -> noviço) e c6 (noviço -> frei) a partir das imagens paradas, sem vídeo novo:
# cortina de luz (véu dourado), dissolve longo, Ken Burns sutil e uma poeira de luz leve. Sem flash, sem corte seco.
# Quando chegarem os vídeos de verdade, basta trocar filme/c5.mp4 e filme/c6.mp4 e rodar npm run frames.
# uso (de site-filme): python3 receitas/transicao.py <ffmpeg>
import subprocess, sys, random, math
import numpy as np
from PIL import Image

FF = sys.argv[1]
W, H, FPS, SEC = 1920, 1080, 24, 8
N = FPS * SEC

def last_frame(mp4):
    raw = subprocess.run([FF, '-v', 'error', '-sseof', '-0.1', '-i', mp4, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-'], capture_output=True, check=True).stdout
    return Image.frombytes('RGB', (W, H), raw[-W * H * 3:])

def load(p):
    return Image.open(p).convert('RGB').resize((W, H), Image.LANCZOS)

ease = lambda u: 0.0 if u <= 0 else 1.0 if u >= 1 else u * u * (3 - 2 * u)
span = lambda t, a, b: ease((t - a) / (b - a))

def kb(img, z, cx, cy):
    z = max(z, 1.0); cw, ch = W / z, H / z
    x = max(0.0, min(cx - cw / 2, W - cw)); y = max(0.0, min(cy - ch / 2, H - ch))
    return np.asarray(img.resize((W, H), Image.BICUBIC, box=(x, y, x + cw, y + ch)), dtype=np.float32)

yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
def radial(cx, cy, r):
    d = np.sqrt((xx - cx) ** 2 + (yy - cy) ** 2) / r
    return np.clip(1 - d, 0, 1) ** 1.6

rng = random.Random(7)
dust = [(rng.uniform(0, W), rng.uniform(0, H), rng.uniform(1.2, 3.2), rng.uniform(8, 26), rng.uniform(0, 6.28)) for _ in range(70)]
def add_dust(f, t, amount):
    if amount <= 0: return f
    for (x0, y0, s, v, ph) in dust:
        x = (x0 + 30 * math.sin(ph + t * 3)) % W
        y = (y0 - v * t * SEC) % H
        r = int(s * 3)
        xi, yi = int(x), int(y)
        if r < 1 or xi - r < 0 or yi - r < 0 or xi + r >= W or yi + r >= H: continue
        g = np.exp(-(((xx[yi-r:yi+r, xi-r:xi+r] - x) ** 2 + (yy[yi-r:yi+r, xi-r:xi+r] - y) ** 2) / (2 * s * s)))
        a = (g * amount * (0.35 + 0.65 * (0.5 + 0.5 * math.sin(ph + t * 9))))[..., None]
        f[yi-r:yi+r, xi-r:xi+r] = f[yi-r:yi+r, xi-r:xi+r] * (1 - a) + np.array([255, 226, 170], np.float32) * a
    return f

def render(name, frame):
    p = subprocess.Popen([FF, '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                          '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-pix_fmt', 'yuv420p', f'filme/{name}.mp4'], stdin=subprocess.PIPE)
    for i in range(N):
        p.stdin.write(np.clip(frame(i / (N - 1)), 0, 255).astype(np.uint8).tobytes())
    p.stdin.close(); p.wait()
    print(name, 'ok')

GOLD = np.array([255, 205, 130], np.float32)
CREAM = np.array([246, 230, 200], np.float32)

# c5: a vela do postulantado vira luz dourada, e a luz se abre no claustro do noviciado
A5, B5 = last_frame('filme/c4.mp4'), load('receitas/quadros/k5-noviciado.png')
def c5(t):
    u = span(t, 0, 0.6)
    a = kb(A5, 1 + 0.32 * u, 960 + (420 - 960) * u, 540 + (690 - 540) * u)
    b = kb(B5, 1.14 - 0.14 * span(t, 0.35, 1), 940, 560)
    m = span(t, 0.42, 0.66)
    f = a * (1 - m) + b * m
    veil = (0.74 * span(t, 0.14, 0.5) * (1 - span(t, 0.6, 0.9)))
    mask = ((0.35 + 0.65 * radial(560 + 400 * span(t, 0.3, 0.7), 640 - 80 * span(t, 0.3, 0.7), 1600)) * veil)[..., None]
    f = f * (1 - mask) + GOLD * mask
    return add_dust(f, t, 0.55 * math.sin(math.pi * t))

# c6: o noviço caminha para a luz do arco; a névoa creme se abre no alto do monte, já frei
A6, B6 = B5, load('receitas/quadros/k6-frei.png')
def c6(t):
    u = span(t, 0, 0.6)
    a = kb(A6, 1 + 0.18 * u, 940 + (1500 - 940) * u, 560 + (420 - 560) * u)
    b = kb(B6, 1.12 - 0.12 * span(t, 0.35, 1), 1040, 600)
    m = span(t, 0.44, 0.68)
    f = a * (1 - m) + b * m
    veil = (0.72 * span(t, 0.16, 0.52) * (1 - span(t, 0.62, 0.92)))
    mask = ((0.4 + 0.6 * radial(1300 - 260 * span(t, 0.3, 0.7), 420 + 120 * span(t, 0.3, 0.7), 1800)) * veil)[..., None]
    f = f * (1 - mask) + CREAM * mask
    return add_dust(f, t, 0.5 * math.sin(math.pi * t))

which = sys.argv[2:] or ['c5', 'c6']
if 'c5' in which: render('c5', c5)
if 'c6' in which: render('c6', c6)
