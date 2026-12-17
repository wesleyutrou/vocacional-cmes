# O filme vocacional — roteiro e prompts (teste 2, modelo Uvra)

O site inteiro é um filme pintado, como um quadro a óleo que ganha vida, e anda conforme a pessoa rola a página.
Ele começa numa capela escura com um quadro iluminado, entra no quadro e sobe o monte pelas fases da formação.
No fim volta à capela, com o convite e o único botão de inscrição.

São **8 imagens** (k0 a k7) e **7 vídeos de 5 segundos** (c1 a c7). Cada vídeo vai de uma imagem até a seguinte.

> Tudo é pintura gerada por IA: fica claro que é ilustração, não foto real (regra do documento da pastoral).
> Os rostos ficam de costas, de perfil ou pequenos, para ninguém confundir com um frei ou um jovem de verdade.

---

## Passo 1 — As imagens (ChatGPT)

1. Abra o ChatGPT. O plano grátis gera poucas imagens por dia; o pago gera mais.
2. Cole o prompt da **k0** e baixe a imagem.
3. Para cada imagem seguinte, **anexe a imagem anterior** (e a outra que o prompt pedir) e cole o prompt.
   É isso que mantém tudo no mesmo "mundo".
4. Peça sempre no formato **16:9 (paisagem)**. Se vier quadrada, peça: "refaça em 16:9 horizontal, 1920x1080".
5. Mande as imagens para mim à medida que forem saindo. Eu confiro se o personagem principal está no terço do meio
   (o celular só mostra a faixa do centro) e se sobrou espaço vazio para as frases.

Os prompts estão em inglês de propósito: os geradores obedecem melhor. Pode colar como está.

O parágrafo **Style** vai igual em todas as imagens (menos na k0 e na k7, que são "fotos" da capela).

### k0 — A capela (a primeira tela do site)

```
Photograph, 16:9 landscape, 1920x1080. A dim, simple Catholic chapel at dusk, shot at eye level from behind a few young people sitting in plain wooden pews.

Center: a single vertical oil painting (portrait orientation, about 3:4) in a worn gilded frame with a dark inner liner, hanging on a bare warm-brown stone and plaster wall (#140d09 to #261b15). The framed painting is centered horizontally; the top of the frame sits at about 24% of the image height and its bottom at about 86%; the frame is about 22% of the image width. One warm light from above lights the painting and leaves a soft, uneven pool of light on the wall around it; everything else falls off into near-black (#0a0704). A small simple wooden cross may hang high on the wall, out of focus, but no other images.

The painting: a luminous classical academic oil painting in the manner of 19th-century painters. A young man in simple plain clothes, seen from behind and slightly in profile, stands at the foot of a tall green mountain at dawn and looks up toward the summit, where a tiny stone chapel catches the first golden light. A narrow dirt path climbs the mountain. Above the sea at the horizon, one small bright cloud. Warm golden morning light, soft blue sky. Visible brushwork and fine craquelure. The painting is the brightest thing in the photo, a window of light in a dark room.

Foreground: the backs of heads and shoulders of young people in the pews, heavily out of focus (shallow depth of field, f/1.4), dark and soft, filling the bottom third of the image and overlapping the lower part of the frame; bigger, closer heads at the far left and far right edges. Generous empty dark wall to the left and to the right of the painting.

A real photograph, not a render: fine film grain, a faint haze in the light, soft focus falloff, natural imperfections, nothing symmetrical or perfect.
No text, no wall label, no signage, no logos, no watermark.
```

### k1 — Dentro do quadro: o jovem ao pé do monte (anexe a k0)

```
Image 1 is a photograph of a classical oil painting hanging in a dark chapel.

Create the world inside that painting as one full-bleed 16:9 image, 1920x1080, as if the camera had flown through the gilded frame and is now inside the painted scene: no frame, no wall, no chapel interior, no people in pews.

Keep the same painting: the same young man in plain clothes seen from behind, the same tall green mountain at dawn, the same tiny stone chapel catching the first light on the summit, the same narrow dirt path climbing up, the same small bright cloud over the sea, the same warm golden light and palette.

Compose for 16:9: the young man stands slightly left of center, seen from behind from the waist up, small against the mountain; the summit with the chapel high in the upper middle; leave the sky in the upper left third smooth and empty.

Style: 19th-century academic oil painting with cinematic depth, visible brush strokes and canvas texture, the subject crisp and the far mountain soft. It must read as a painting come alive, not as a photo and not as a 3D render.
No text, no logos, no signature.
```

### k2 — Vocacionado: o caminho começa (anexe a k1)

```
Image 1 is a still from inside a classical oil painting: a young man at the foot of a green mountain at dawn looks up at a tiny chapel on the summit.

Create the next shot of the same painted world as one full-bleed 16:9 image, 1920x1080. The camera has risen above the young man and now looks up the mountainside: the narrow dirt path winds up between wild grass, rocks and small trees toward the summit. The same young man, now small and seen from behind, has taken the first steps on the path. The summit with the tiny stone chapel is far away at the top center, in golden light. The sky fills the top third, soft and empty, with the same small bright cloud.

Style: the same 19th-century academic oil painting as the reference, come alive and filmed with a cinema camera: real lens depth of field, visible brush strokes and canvas texture, the subject crisp and the background soft, the same warm palette. It must read as a painting come alive, not as a photo and not as a 3D render.
Compose for 16:9 and keep the main subject inside the middle third of the width: phones show only a vertical strip from the center.
No text, no letters, no logos, no signature, no frame, no border.
```

### k3 — Aspirantado: a casa no caminho (anexe a k2)

```
Image 1 is a still from inside a classical oil painting: a dirt path climbs a green mountainside toward a tiny chapel on the summit.

Create the next shot of the same painted world as one full-bleed 16:9 image, 1920x1080. Further up the path, on a gentle slope, stands a simple rural house of the community: whitewashed walls, rough stone arches, a red clay tile roof, a vegetable garden and a few fruit trees in front. Three or four young men in plain work clothes with short-cropped hair, seen from behind or far away, small, tend the garden and carry a basket together. A bell hangs under one arch. Warm late-morning light; the mountain and the summit chapel are still visible behind, higher up.

Style: the same 19th-century academic oil painting as the reference, come alive and filmed with a cinema camera: real lens depth of field, visible brush strokes and canvas texture, the subject crisp and the background soft, the same warm palette. It must read as a painting come alive, not as a photo and not as a 3D render.
Compose for 16:9 and keep the main subject inside the middle third of the width: phones show only a vertical strip from the center. Leave the lower part of the image calm and uncluttered.
No text, no letters, no logos, no signature, no frame, no border.
```

### k4 — Postulantado: estudo e missão (anexe a k3)

```
Image 1 is a still from inside a classical oil painting: a simple rural house with stone arches and a red tile roof on a mountain slope, young men working in the garden.

Create the next shot of the same painted world as one full-bleed 16:9 image, 1920x1080. The camera is now inside the house: a simple room with thick whitewashed walls, a heavy wooden table near an open window. On the table: open books, a notebook, a simple wooden rosary and a lit candle. A young man with short-cropped hair, seen from behind and slightly in profile, reads at the table. Through the window, the mountain path and the valley below in warm afternoon light. The right third of the image is a calm dark wall in soft shadow.

Style: the same 19th-century academic oil painting as the reference, come alive and filmed with a cinema camera: real lens depth of field, visible brush strokes and canvas texture, the subject crisp and the background soft, the same warm palette. It must read as a painting come alive, not as a photo and not as a 3D render.
Compose for 16:9 and keep the main subject inside the middle third of the width: phones show only a vertical strip from the center.
No text, no letters, no logos, no signature, no frame, no border.
```

### k5 — Noviciado: o silêncio do claustro (anexe a k4)

```
Image 1 is a still from inside a classical oil painting: a young man reads at a wooden table by a window, with a candle and open books.

Create the next shot of the same painted world as one full-bleed 16:9 image, 1920x1080. A quiet cloister of rough stone arches at dusk, a tiled floor, a small garden in the middle. A young novice in a plain brown religious habit, seen from behind, walks slowly away along the arcade, alone. Long warm shadows, the last golden light falling between the arches, deep calm shade everywhere else (#0c0705). The left third of the image is a dark smooth wall in shadow.

Style: the same 19th-century academic oil painting as the reference, come alive and filmed with a cinema camera: real lens depth of field, visible brush strokes and canvas texture, the subject crisp and the background soft, the same warm palette. It must read as a painting come alive, not as a photo and not as a 3D render.
Compose for 16:9 and keep the main subject inside the middle third of the width: phones show only a vertical strip from the center.
No text, no letters, no logos, no signature, no frame, no border.
```

### k6 — Frei: o cume (anexe a k5 e a k1)

```
Image 1 is a still from inside a classical oil painting: a novice in a brown habit walks along a stone cloister at dusk. Image 2 is the same painted world at the foot of the mountain, with a tiny chapel on the summit.

Create the next shot as one full-bleed 16:9 image, 1920x1080: the summit of the mountain from image 2 at sunrise. The tiny stone chapel stands at the top, its door open. A friar in a plain brown religious habit, seen from behind, stands beside the chapel and looks down at the wide valley below, where a small town wakes up in the morning mist. Golden sunrise light, a vast soft sky filling the top half, the same small bright cloud over the far sea.

Style: the same 19th-century academic oil painting as the reference, come alive and filmed with a cinema camera: real lens depth of field, visible brush strokes and canvas texture, the subject crisp and the background soft, the same warm palette. It must read as a painting come alive, not as a photo and not as a 3D render.
Compose for 16:9 and keep the main subject inside the middle third of the width: phones show only a vertical strip from the center.
No text, no letters, no logos, no signature, no frame, no border.
```

### k7 — De volta à capela (anexe a k0 e a k6)

```
Image 1 is a photograph of a dim chapel: a framed classical painting lit from above, seen from behind young people in wooden pews. Image 2 is another painting: a friar in a brown habit on a mountain summit beside a tiny chapel at sunrise.

Create the same photograph again as one full-bleed 16:9 image, 1920x1080, with image 2 hanging in place of the painting: the same dark warm-brown wall, the same uneven pool of light, the same out-of-focus heads and shoulders of young people filling the bottom third, the same camera height and lens. The painting is image 2, unchanged and in its landscape 16:9 proportions, in a worn gilded frame, centered horizontally, about 40% of the image width, with its top at about 26% of the image height. It is the brightest thing in the photo.

A real photograph, not a render: fine film grain, a faint haze in the light, soft focus falloff, natural imperfections.
No text, no wall label, no signage, no logos, no watermark.
```

---

## Passo 2 — O movimento (Kling, Veo, Runway ou Luma)

Use um gerador de vídeo que aceite **quadro inicial e quadro final** (no Kling: "Image to Video" → "Start and End frames").

Configure assim:
- **5 segundos**;
- **1080p**;
- **16:9**;
- **sem som**.

**Faça primeiro só o c1** e me mande. Se ficar bom, faça os outros. O vídeo é o que custa crédito.

| vídeo | quadro inicial → final |
|---|---|
| c1 | k0 → k1 |
| c2 | k1 → k2 |
| c3 | k2 → k3 |
| c4 | k3 → k4 |
| c5 | k4 → k5 |
| c6 | k5 → k6 |
| c7 | k6 → k7 |

Todos os prompts terminam igual (isso evita cortes e clarões no meio). Cole cada um inteiro.

**c1**
```
Slow, steady dolly-in from behind the young people in the pews toward the framed painting. The camera glides forward between the blurred heads, the gilded frame grows until it slips past the edges of the picture, and the camera keeps moving into the painted world. In the last second the painting comes alive: the grass moves in a light breeze, the small cloud drifts, the young man's clothes stir slightly. One continuous camera move, no cuts, no flash, no white frames, no zoom blur, no text, no letters, no logos.
```

**c2**
```
The camera rises gently above the young man and tilts up the mountainside, following the narrow dirt path as it winds up between grass and rocks; the young man takes his first steps on the path. The painted world is alive: grass and small trees sway in a light breeze, the cloud drifts slowly. One continuous camera move, no cuts, no flash, no white frames, no zoom blur, no text, no letters, no logos.
```

**c3**
```
The camera glides forward and up along the winding path until a simple house with stone arches and a red tile roof comes into view on the slope, with young men tending the garden in front of it. Leaves move in the breeze, the young men work slowly. One continuous camera move, no cuts, no flash, no white frames, no zoom blur, no text, no letters, no logos.
```

**c4**
```
The camera moves slowly toward the house and passes through an open window into a simple whitewashed room, where a young man reads at a wooden table with open books and a lit candle. The candle flame flickers softly, a page turns. One continuous camera move, no cuts, no flash, no white frames, no zoom blur, no text, no letters, no logos.
```

**c5**
```
The camera drifts past the candle flame toward the dark doorway of the room and comes out into a quiet stone cloister at dusk, where a young novice in a brown habit walks slowly away along the arcade. Golden light moves between the arches. One continuous camera move, no cuts, no flash, no white frames, no zoom blur, no text, no letters, no logos.
```

**c6**
```
The camera follows the novice through the last arch of the cloister into open air and rises high up the mountain to its summit at sunrise, where a friar in a brown habit stands beside a tiny stone chapel looking down at the valley. Mist drifts in the valley, the friar's habit moves slightly in the wind. One continuous camera move, no cuts, no flash, no white frames, no zoom blur, no text, no letters, no logos.
```

**c7**
```
The camera slowly pulls back from the summit at sunrise: the scene becomes a painting, its worn gilded frame comes into view, then the dark chapel wall around it and the out-of-focus heads and shoulders of the young people in the pews in front of it. One continuous camera move, no cuts, no flash, no white frames, no zoom blur, no text, no letters, no logos.
```

Salve como `c1.mp4` … `c7.mp4` e me mande. Eu transformo em quadros e encaixo as frases.

---

## As frases (onde cada uma vai entrar)

| cena | frase (rascunho) | linha de apoio |
|---|---|---|
| capela (k0) | **Você já pensou sobre a sua *vocação*?** | Discernimento vocacional com os Carmelitas Mensageiros do Espírito Santo. |
| c1 → k1 | **Quem chama é *Deus*.** | A vocação não começa com um plano seu, mas com um chamado. |
| c2 → k2 | **Vocacionado: *escutar*.** | Conversar com um frei, sem compromisso, e dar tempo a Deus. |
| c3 → k3 | **Aspirantado: *viver junto*.** | 1 ano em Parelheiros, São Paulo: a rotina da casa e a vida fraterna. |
| c4 → k4 | **Postulantado: *a missão*.** | 1 ano em Barretos/SP: compreender o carisma e aprender a ser mensageiro. |
| c5 → k5 | **Noviciado: *o silêncio*.** | O ano canônico, para o sim de se tornar frei. |
| c6 → k6 | **Frei: *o cume*.** | Os votos de castidade, pobreza e obediência, a serviço da Igreja. |
| c7 → k7 | **Toda subida começa com *um sim*.** | [Fazer a inscrição], o único botão do site. |

Os fatos das fases vêm do site atual (seção "As etapas"). O hábito marrom é o que já usamos no outro cenário; se o hábito da CMES for diferente (cor, capa, escapulário), me diga para eu ajustar a k5, a k6 e os vídeos antes de gerar.
