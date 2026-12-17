# Receitas: como as imagens da Trilha foram feitas

Todas as imagens do site foram geradas por IA, a partir destes prompts. Aqui estão eles, na ordem em que foram feitos, para você refazer o cenário com o **seu** lugar. Os prompts estão em inglês porque os geradores entendem melhor; o que muda de um site para outro está marcado em cada passo.

A Trilha não tem vídeo nem 3D. A peça pesada é o **mundo**: uma montanha pintada em seis trechos que se emendam, mais o céu, a cordilheira e os elementos de primeiro plano. Nenhuma IA de código "repinta" essa montanha: para um cenário diferente (praia, cidade, floresta), é preciso gerar os trechos de novo, um a partir do outro, e medir de novo o caminho por onde a trilha azul passa. Se a montanha serve para a sua marca, mantenha a da demo e troque só os textos e os portfólios.

## Do que você precisa

- **Um gerador de imagem que aceite imagem de referência** e edite uma imagem anexada (completar uma área vazia): ChatGPT (imagens), Gemini, Midjourney (com referência de imagem) ou outro.
- Python 3 com `numpy` e `Pillow` para os scripts de `arquivos/fonte/` (a IA do seu editor instala). Rode todos da raiz do projeto, com as imagens geradas numa pasta `gerado/` também na raiz.
- Custo: são cerca de 14 imagens, sem vídeo. Num plano mensal de gerador de imagem cabe sem custo extra; por API, de alguns centavos a US$ 0,20 por imagem. Conte com refazer algumas.

## Passo a passo

1. **Estilo** (`_estilo.txt`). A luz, as cores (com os códigos hex) e o grão de toda a série. Para outro cenário, reescreva aqui: hora do dia, céu, cor do chão, do caminho e das pedras. Esse bloco aparece igual dentro de cada prompt; troque em todos.
2. **Conceito do hero** (`00-conceito`). Uma imagem só, a cena inteira do topo: céu, montanhas ao fundo, a colina com o caminho e a mesa no alto. Gere até gostar. Ela vira a referência de todas as outras: anexe-a em cada passo seguinte.
3. **Céu** (`01-ceu` → `public/img/ceu.webp`). Só o céu, sem terra. O lado esquerdo e o centro ficam calmos porque o título do hero fica ali.
4. **Cordilheira** (`02-cordilheira` → `cordilheira.webp`). As montanhas do fundo sobre um magenta liso (`#FF00FF`). Tire o magenta com `python3 arquivos/fonte/recorte.py gerado/02-cordilheira-chroma.png gerado/02-cordilheira.png`.
5. **Colina** (`03-colina` → `colina.webp`). O morro do hero com a mesa no topo, com fundo transparente. Se o gerador não devolver transparência, peça o fundo magenta como na cordilheira e use o mesmo `recorte.py`. Guarde em `gerado/03-colina.png`.
6. **Os cinco trechos da descida** (`10-encosta`, `11-campo`, `12-vale`, `13-lago`, `14-base` → `encosta.webp` … `base.webp`). Cada trecho nasce do pé do anterior:
   - `python3 arquivos/fonte/tela.py gerado/03-colina.png gerado/10-encosta-tela.png 0.28` monta a "tela": os 263 px de baixo da imagem anterior no topo e o resto cinza.
   - No gerador, anexe a tela (primeiro), o conceito do hero e o trecho anterior, e cole o prompt do trecho. Ele completa a parte cinza continuando o caminho de terra.
   - Salve como `gerado/10-encosta.png` e repita para o próximo, partindo dele.
   - Para outro lugar, use `_faixa.txt` como molde: troque `__CENA__` pelo que aparece no trecho, `__SAIDA__` pela posição (em % da largura) em que o caminho sai embaixo e `__BAND__` por 263. O que cada trecho mostra precisa casar com a seção que fica em cima dele (passos, portfólios, vagas, depoimentos, preço, final).
7. **Confira a emenda**: `python3 arquivos/fonte/montagem.py gerado/faixa-completa.jpg 1.0` monta a faixa inteira como o site monta. Se alguma emenda aparecer (luz ou escala mudando de repente), refaça só aquele trecho.
8. **Caminho da trilha azul**: `python3 arquivos/fonte/trilha.py` acha o caminho de terra pela cor e grava `src/motion/trilha-pontos.json`. Ajuste no script o início (`y0` e `prev`: logo abaixo da mesa) e, se o seu caminho não for cor de terra, a regra de cor (`dirt`). Confira em `gerado/trilha-previa.jpg` que a linha azul segue o caminho.
9. **Primeiro plano** (`04-decor` → `d-capim.webp`, `d-arbusto.webp`, `d-pedras.webp`, `d-pinheiro.webp`, `d-samambaia.webp`, `d-faixa.webp`). Seis elementos soltos sobre magenta. `recorte.py gerado/04-decor-chroma.png gerado/04-decor.png` e depois `python3 arquivos/fonte/sprites.py`, que corta e grava os seis em `public/img/`. A ordem na folha importa: linha de cima capim, arbusto, pedras; de baixo pinheiro, samambaia, faixa.
10. **Portfólios** (`05-portfolios` → `pf-1.webp` … `pf-6.webp`). Uma folha 3 × 2 com seis capas. `python3 arquivos/fonte/portfolios.py` corta em seis imagens 4:3. Se você tem trabalhos reais para mostrar, pule este passo e use as suas imagens.

Depois dos trechos, peça à IA do seu editor para converter `gerado/*.png` em WebP com 1672 px de largura (a colina com alfa) em `public/img/`, com os nomes acima, e para remarcar em `src/motion/cena.js` o `FOCO` de cada seção (o y do cenário que fica no centro da tela com ela), os três `MARCOS` dos passos, as posições do `DECOR` e o `DESK_Y` de `world.js` (a altura da mesa na colina).

## Formatos que o site espera

- Céu, cordilheira e os seis trechos: WebP 1672 × 941 (16:9). A colina e a cordilheira com fundo transparente.
- Os trechos se sobrepõem 263 px: os 263 px de cima de cada um repetem os de baixo do anterior.
- Primeiro plano: WebP com alfa, cerca de 400 a 700 px de largura.
- Portfólios: 4:3; a demo usa 475 × 356, e 950 × 712 fica nítido em tela retina.

## Sem cenário novo

O site não tem uma versão sem o mundo. A saída mais simples é manter a montanha da demo, que não mostra produto nem marca, e trocar textos, cores, logo e portfólios. O que é da Trilha dentro do cenário é a pessoa na mesa do topo e a porteira no fim: se a história de "descer a trilha até quem contrata" não serve para o seu negócio, troque os textos que falam disso (o "Desça a trilha" do hero, "Lá embaixo, no vale", "Quem desceu a trilha") antes de pensar em gerar tudo de novo.
