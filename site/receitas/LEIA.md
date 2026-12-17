# Cenário novo: a Subida do Monte Carmelo

O site está no ar com a montanha da demo (seis imagens que se emendam, com a mesa de designer no topo). Este roteiro troca o cenário por um inspirado no **Monte de Perfeição** de São João da Cruz, o desenho que abre a *Subida do Monte Carmelo*: um caminho estreito no meio, que sobe reto até o cume, e dois caminhos largos dos lados, que se perdem antes de chegar.

O site rola de cima para baixo, então a câmera começa **no cume** (a meta) e desce pelo caminho estreito até a **porteira** do pé do monte, onde a pessoa começa a subir: é ali que fica o botão de inscrição.

| trecho | o que mostra | seção do site em cima |
|---|---|---|
| `colina` (hero) | cume com uma pequena ermida de pedra e uma cruz simples; um frei de hábito marrom, de costas, sentado num banco de pedra olhando o vale | hero |
| `encosta` | o caminho estreito desce reto; dos lados, dois caminhos largos e fáceis que se abrem e somem no mato | O caminho (3 passos) |
| `campo` | oliveiras e flores do monte, o caminho estreito atravessa | A comunidade (fotos) |
| `vale` | o sítio: casa de retiro simples, caiada, telhado de barro, uma capela pequena, horta; riacho com ponte de madeira | Encontros |
| `lago` | uma fonte de água limpa (a fonte de Elias) virando um lago calmo com pedras na margem | Depoimentos |
| `base` | a porteira de madeira no pé do monte, cerca baixa, pasto escuro | Como participar, final e rodapé |

## Como fazer

Siga o passo a passo de `demo/LEIA.md` (é o mesmo processo), com estas trocas:

1. **Estilo**: use o bloco abaixo no lugar do `SHARED STYLE` de todos os prompts.
2. **Conceito, colina e trechos**: use os prompts abaixo no lugar de `00-conceito`, `03-colina` e `10-encosta` a `14-base`. Céu (`01`), cordilheira (`02`) e primeiro plano (`04`) podem ficar como estão, só com o estilo novo.
3. **Portfólios** (`05`): pule. As seis vagas da seção "A comunidade" são para **fotos reais** da comunidade (4:3, 950 × 712 ou mais).
4. Os scripts estão em `fonte/`. Rode-os de dentro de `site/` (`python3 receitas/fonte/tela.py …`). Depois de trocar as imagens, peça à IA para medir de novo a trilha (`trilha.py`), o `FOCO` e os `MARCOS` em `src/motion/cena.js` e o `DESK_Y` em `src/motion/world.js` (a altura do banco do frei no cume).

### Estilo (`_estilo`)

```
SHARED STYLE (identical across the whole series): soft cinematic surreal-real landscape photography of a Mediterranean holy mountain inspired by Mount Carmel, early-morning golden light just after dawn from the upper right, hazy pale sky (#A9C6E8 to #6F9BD6) with thin warm clouds lit gold at the edges, distant mountain ridges in layered atmospheric blue-violet (#7C8FBF, #9FB0D6) with a silver sea far away, dry Mediterranean grass and scrub in olive and sage greens (#8A9A4B, #A7B46A, #5E6E30) with warm golden highlights, narrow warm sandy footpath (#C9A27A), pale limestone rocks, olive trees, fine analog film grain and a subtle paper texture, gentle contrast, quiet, contemplative and hopeful. Photographic, not illustrated. No text, no letters, no logos, no UI, no watermark.
```

### `00-conceito` (a cena do hero)

```
Subject: the hero scene of a landing page, landscape 16:9 (1920 x 1080). A wide quiet landscape at dawn: soft hazy sky with thin golden clouds, distant blue-violet mountain ridges and a silver sea far away, and in the lower third a smooth hill of dry Mediterranean grass and limestone with a single narrow footpath climbing straight to the top. On the summit, tiny in scale: a very small stone hermitage chapel with a simple wooden cross beside it, and a friar in a brown habit seen from behind, sitting on a stone bench and looking at the valley. Leave the left and center of the sky calm and open: a large headline will sit there.
```

### `03-colina`

Igual ao `demo/03-colina.prompt.txt`, trocando a frase do topo por:

```
On the summit, small in scale: a very small stone hermitage chapel with a simple wooden cross beside it, and a friar in a brown habit seen from behind, sitting on a low stone bench, looking at the valley. A small olive tree next to the chapel.
```

### Trechos (molde `demo/_faixa.txt`, `__BAND__` = 263)

Troque no molde, além do estilo, `no people, no animals` por `no people, no animals, no religious statues`.

- **10-encosta**, `__SAIDA__` = 50: `the mountainside keeps descending: ONE NARROW sandy footpath goes down almost straight through dry grass, sage scrub and pale limestone. On both sides, two much WIDER and easier dirt tracks branch off from it, curve away toward the left and right edges and fade into the scrub before reaching anywhere. Along the narrow path, from top to bottom, three small resting spots: a flat limestone slab, a small wooden cross planted in a cairn of stones, a low stone step.`
- **11-campo**, `__SAIDA__` = 50: `the slope softens into terraces of old olive trees with silver-green leaves and wild thyme, rosemary and small purple and yellow flowers; low dry-stone walls follow the contour lines; the narrow footpath crosses the terraces in one gentle curve.`
- **12-vale**, `__SAIDA__` = 50: `the path reaches a green valley floor: on the right side, a simple whitewashed retreat house with a terracotta tile roof and a small chapel with a bell gable, a vegetable garden and a few fruit trees, connected to the path by a short gravel lane; on the left, a small wooden shed and a stone bench under a tree; a narrow clear creek crosses the frame diagonally under a small wooden footbridge where the path crosses it.`
- **13-lago**, `__SAIDA__` = 45: `a clear spring flows out from between limestone rocks on the right and opens into a calm, still pond reflecting the pale sky; smooth pebbles and reeds along the shore, a flat stone where someone could sit; the path runs along the left shore; at the bottom of the frame the far shore returns as grass so the path can continue down. (Here the path may run in the left third of the frame.)`
- **14-base**, `__SAIDA__` = 50: igual ao `demo/14-base.prompt.txt` (porteira de madeira, cerca baixa, placa de madeira em branco e o pasto escuro no último quarto), com o estilo novo.
