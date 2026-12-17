# Guia do projeto — site da Pastoral Vocacional CMES (feito sobre o kit Trilha)

## Adaptações para o Vocacional CMES (valem por cima do guia do kit abaixo)
- O site fica em `site/` e é publicado em `…/vocacional-cmes/site/` pelo workflow `publicar.yml`; o sistema (inscrição, login) fica na raiz do repositório.
- **Dois botões de inscrição** (`../#/inscricao`), pedido da pastoral em 17/12/2026: o da abertura ("Quero ser acompanhado", primeira tela) e o do fim da descida, na seção "O primeiro passo". Nenhum outro botão, link da nav ou do rodapé leva à inscrição; a nav só ancora nas seções. Tom de convite e discernimento, nunca de venda (nada de "3 min pelo celular", "1 frei acompanha você").
- Jornada, de cima para baixo (com o `data-scene` de cada uma): abertura, o convite "Faça um acompanhamento vocacional" com o botão de inscrição (`abertura`, `abertura.css`) → hero, apresentado por "Conheça o processo vocacional", com a pergunta "Você já pensou sobre a sua vocação?" (`hero`) → O sinal, reconhecer-se (`como`, com os marcos que acendem) → Quem somos, o carisma (`quem`) → As etapas da subida (`portfolios`) → O encontro no vale, a única seção sobre o encontro (`vagas`) → Perguntas de quem está pensando (`depoimentos`) → O primeiro passo (`final`) → rodapé. Os focos de cada uma ficam em `FOCO`, em `cena.js`; abertura e hero não têm foco: o mundo fica parado no topo nas duas (âncoras em y = 0 em `world.js`), e o título do hero e o cursor entram quando o hero chega na tela (`heroEntra`, em `intro.js`).
- Sem seção de depoimentos enquanto não houver depoimento autorizado (a seção, o CSS e o `multiplayer.js` saíram; voltam do kit se um dia houver).
- Perguntas: idade 17–32 e ensino médio concluído (critérios do sistema e da análise de 17/12/2026); custo responde só que existe contribuição para hospedagem e alimentação, sem valor, combinada com o frei pelo WhatsApp.
- Cor de interface: marrom CMES `#7e5a2a` (a variável continua se chamando `--blue` em `tokens.css`, como no kit). A trilha vai em creme com contorno marrom (`world.css`), porque marrom sumia sobre a terra.
- Marca: escudo CMES (`public/escudo.png`) + "Vocacional CMES". Sem tela de carregamento (o bloco `[data-ld]` não existe; `carregamento.js` termina na hora).
- Seções do kit reaproveitadas: "Como funciona" → O sinal (`como.css`), portfólios → As etapas (`comunidade.css` + `etapas.css`), vagas → O encontro (`encontros.css`). Novas: Quem somos (`quem.css`) e Perguntas (`faq.css`).
- O site não mostra valores: não é venda de curso. A única menção a custo é a resposta da pergunta "Tem algum custo?", sem número.
- Nada inventado: o que a pastoral não informou está como `[preencher]` no `index.html`. Fatos usados vêm do sistema e do documento da pastoral: inscrição em ~3 min, encontro no sítio em Parelheiros, vídeo de como chegar, acompanhamento por um frei.
- As etapas da subida usam o Interactive Selector (ProfitizeBuild) passado para HTML: marcação em `index.html` (`[data-isel]`), estilo em `src/sections/etapas.css`, comportamento em `src/motion/etapas.js`. A faixa abre no aspirantado (etapa 2) porque vocacionado e frei ainda não têm figura; com a figura, passe o `aria-checked="true"`/`tabindex="0"` e o `hidden` do texto para a etapa 1.
- SEO: título, descrição, `canonical`, Open Graph (`public/og.jpg`, 1200 × 630, o topo do site) e JSON-LD (organização, site e o encontro de 13–14/02/2027) no `<head>`. O endereço usado é `https://wesleyutrou.github.io/vocacional-cmes/site/`: troque nos três lugares se o site ganhar domínio próprio, e atualize o Event a cada novo encontro.
- Cenário novo inspirado na Subida do Monte Carmelo: roteiro e prompts em `receitas/LEIA.md`; os scripts do kit estão em `receitas/fonte/`.

# Guia do kit — Trilha

(Salve como `CLAUDE.md` na raiz do projeto se você usa o Claude Code, ou como `AGENTS.md` se usa o Codex, o Cursor ou outro agente. O conteúdo é o mesmo.)

Landing page da Trilha, plataforma de portfólio para designers, em Vite sem framework. Uma montanha ensolarada pintada numa faixa contínua fica fixa atrás do conteúdo e desce com o scroll mais devagar que o texto; uma trilha de caneta de editor se desenha pelo caminho de terra. A linguagem de interface é a de um editor de design: caixas de seleção com alças, cursores, frames com nome. A régua é site de premiação: cada movimento tem motivo, nenhum texto cortado, nenhuma imagem estalando.

## Design system
- **Cores** (variáveis em `tokens.css`): céu `--sky #8db6e6`, azul de seleção `--blue #2f5bea`, tinta selecionada `--blue-ink #1240c8`, papel `--paper #f8f7f2`, vidro de papel `--paper-glass rgba(250,249,245,.84)`, tinta `--ink #10151e`, cinzas `--ink-2 #4a5261` e `--ink-3 #7a8291`, linhas `rgba(16,21,30,.1)`. O azul é o único de interface: botão principal, trilha, nós, marcos, alças, seleção. Verde, terra e água só nas imagens.
- **Fonte:** Satoshi 300/400/500 (Fontshare, licença FFL em `arquivos/fontes/`). Hero `clamp(3rem, 5.4vw, 6rem)` com -0,045em e entrelinha 0,96; títulos de seção `clamp(2.5rem, 4.6vw, 4.75rem)` com -0,035em e 0,98; texto 1rem/1,5; pequenos 0,875rem; micro 0,75rem. Rótulos e nomes em 500.
- **Forma:** botões com cantos de 12 px (10 px no pequeno), não pill; o principal é azul com brilho interno no topo, o secundário é branco. Frames com raio 16 px. Ilha do rodapé com raio 28 px.
- **Frames de editor:** painel de papel fosco com `backdrop-filter: blur(18px) saturate(1.25)`, borda branca a 65%, sombra longa azulada, e o nome do frame acima dele em micro branco. No hover, borda azul de seleção 5 px para fora.
- **Texto sobre o cenário:** branco com sombra azul difusa (`0 1px 24px rgba(24,52,104,.28)`) e um véu radial escuro e borrado atrás dos títulos (`::before`). O véu nunca pode passar do fim da página.
- **Marca:** símbolo (dois picos numa caixa de seleção com quatro alças quadradas) + "trilha" em minúsculas, Satoshi 500, -0,04em, a 0,364em de distância. Uma cor só, a do texto ao lado. Rodapé com "marca fictícia de demonstração".

## Regras de qualidade
- **Nada cortado nem estalando.** Máscaras de linha com folga `.12em` em cima e `.22em` embaixo (devolvida por margem negativa). As imagens que aparecem no hero carregam antes da entrada; as outras chegam em fila depois dela ou na hora em que o scroll se aproxima. Confira em 1456, 1280 e 390 px de largura, parado em cada seção.
- **Sem linha nas bordas.** O céu tem folga de 12 px acima do topo e a borda dele nunca desce abaixo de 0 (mouse no alto, entrada); a faixa termina 3 px abaixo do pé da tela no fim da rolagem (a última linha de uma imagem reamostrada sai semitransparente). Nenhum pseudo-elemento pode esticar a página além do rodapé.
- **Texto por tempo, mundo por scroll.** Títulos sobem linha a linha (1,15 s `expo.out`, stagger 0,085), blocos entram por opacidade + 34 px (1,1 s `expo.out`), uma vez. Só o mundo responde ao scroll, e só por `transform`. Nunca scrub em texto, nunca `power1`/`ease` genérico.
- **Uma suavização só:** o Lenis (`lerp 0.09`). O mundo lê `window.scrollY` a cada quadro no ticker do GSAP; nada de scrub com atraso por cima.
- **A tela de carregamento é a assinatura.** O traço de cada pico fica recortado pela própria forma e engrossa para dentro (nunca um contorno que apaga); o ponto vira a alça do canto; a caixa é arrastada do canto de baixo à direita para o de cima à esquerda. A marca final da tela tem que ser idêntica à da nav, para o pouso não pular. Uma cor só, sem azul.
- **Entrada sem engasgo.** Por trás da tela de carregamento o cenário e os textos do hero ficam desenhados com opacidade 0,001 (nunca 0, que faz o primeiro quadro visível rasterizar tudo de uma vez). A fila de imagens só começa quando a entrada termina.
- **O cursor do hero não cobre texto.** No desktop ele descansa sob a alça de baixo da seleção (a etiqueta fica no céu); no celular "ser visto" fica sozinho na linha e ele descansa ao lado.
- Console limpo; imagens em WebP; 60 fps rolando (mediana ≤ 17 ms entre quadros).

## Como checar
1. `npm run dev`. A tela de carregamento: o ponto cruza os picos, eles se enchem por dentro, o ponto vira a alça, a caixa é arrastada, "trilha" aparece por trás e o logo pousa na nav sem pulo.
2. O hero entra em camadas; 1,55 s depois o cursor da Bia seleciona "ser visto" e descansa sob a caixa, sem cobrir "por".
3. Role devagar: a trilha azul acompanha o caminho de terra, a caneta vai na ponta, os nós acendem, e cada passo do "Como funciona" acende quando a trilha passa pelo marco dele.
4. Portfólios, vagas, depoimentos (os cursores chegam e tocam cada citação), preço e o final caem sobre o cenário certo; a trilha termina na borda de cima da ilha do rodapé.
5. Com o mouse no topo da tela e no fim da página, nenhuma linha de pixels nas bordas.
6. Em 390 × 844 (DevTools): a câmera segue a trilha, tudo em uma coluna, carrossel dos portfólios com snap.
7. DevTools → Rendering → `prefers-reduced-motion: reduce`: sem tela de carregamento nem Lenis, seleção pronta, tudo visível.
8. `npm run build` sem erro e `npm run preview` igual ao dev.

## Personalizar

O site chega como a demo da Trilha, uma marca inventada. Esta seção vale sempre que a pessoa pedir uma mudança, hoje ou daqui a meses: trocar a marca, um texto, uma imagem, o cenário, ou levar uma peça para outro site.

### Antes de mexer
- Se ainda não sabe o objetivo, pergunte qual destes é (uma pergunta por vez, em linguagem simples):
  1. **Ver a demo funcionando** como está, para trocar depois.
  2. **O site da minha marca**, com esta estrutura e estas animações.
  3. **Só algumas peças** (o mundo com a trilha, a seleção do hero, os cursores dos depoimentos, a tela de carregamento) para um site que já existe.
- Para o caminho 2, pergunte o que ainda não sabe: nome da marca, o que oferece e para quem, preços e planos, números reais, cores e logo (se tiver), e **que material a pessoa já tem** (imagens de trabalhos, fotos, depoimentos). Não peça tudo de uma vez.
- Para o caminho 3, pergunte quais peças e onde fica o site de destino. Leia o código do destino antes: se for React, Next ou outro framework, adapte o módulo de `src/motion/` ao framework em vez de colar o HTML desta página.
- Diga com clareza o que muda só com texto e o que depende de material novo (tabela abaixo). A montanha é uma pintura feita de seis imagens que se emendam, e a trilha azul segue o caminho de terra medido nelas: nenhum prompt "transforma a montanha" numa praia ou numa cidade. Outro cenário é um conjunto novo de imagens, gerado como em `arquivos/receitas/LEIA.md`.

### O que muda e onde
| o quê | onde | precisa de material novo? |
|---|---|---|
| Nome, títulos, textos, links, rodapé, `<title>` e descrição | `index.html` | não |
| Frase selecionada no hero ("ser visto") | `index.html`: o texto vai duas vezes, em `.sel__txt` e `.sel__ink`; `selecao.js` mede a caixa sozinho. Duas ou três palavras curtas | não |
| Cursor do hero ("Bia · recrutadora") | `index.html` (`.cursor__tag`) | não |
| Passos do "Como funciona" | `index.html` (`.step` com `data-step` 1 a 3); o momento em que cada número acende vem de `MARCOS` em `src/motion/cena.js` | não |
| Vagas (cargo, estúdio, faixa, cor do logo) | `index.html` (`.jobs li`, cor em `--c`) | não |
| Depoimentos e cursores | `index.html` (`.quote`: cor em `--cc`, nome no `<i>` do `.mp`) | não |
| Planos e preços | `index.html` (seção `.preco`) | não |
| Cores da marca | `src/styles/tokens.css` (`--blue`, `--blue-ink`, `--blue-fill`, `--paper`, `--ink`); fora dos tokens: o hover das vagas em `src/sections/vagas.css` e o favicon inline no `<head>` | não |
| Fonte | `@font-face` em `tokens.css`, arquivos em `public/fonts/` e os `<link rel="preload">` do `<head>`; o carregamento espera `400` e `500` da Satoshi em `src/main.js` (`document.fonts.load`) | não, se for fonte livre |
| Logo | três lugares: o SVG da nav (`.nav__mark` no `index.html`), a tela de carregamento (`[data-ld]` no começo do `<body>`, com os picos desenhados por `carregamento.js`) e o favicon | logo da pessoa em SVG |
| Tela de carregamento | anima o símbolo de dois picos da Trilha. Com outro logo: apague o bloco `[data-ld]` e o `<script>` que liga `ld-on` no `<head>`; `carregamento.js` termina na hora e a entrada do hero segue normal | não |
| Imagens dos portfólios | `public/img/pf-1.webp` … `pf-6.webp`, 4:3 | imagens da pessoa |
| Tirar uma seção | apague o HTML e o import do CSS em `src/main.js`. O `FOCO` dela em `cena.js` é ignorado sozinho; se tirar o "Como funciona", esvazie `MARCOS` | não |
| Cenário (céu, cordilheira, colina, os seis trechos, primeiro plano) | `public/img/` + `SEGMENTOS`, `FOCO`, `DECOR`, `MARCOS` em `cena.js`, `DESK_Y` em `world.js` e o eixo em `src/motion/trilha-pontos.json` | sim: imagens novas (receitas) |

### Material da pessoa
Para cada peça visual, ofereça estes caminhos, do mais simples para o mais trabalhoso, e deixe a pessoa escolher:
1. **Manter as imagens da demo** e trocar o resto. A montanha não mostra marca nem produto, e serve para qualquer negócio cuja história seja "um caminho até o resultado". O site fica pronto hoje.
2. **Usar imagens que ela já tem** onde a vaga aceita: os seis portfólios (4:3; a demo usa 475 × 356, use 950 × 712 ou mais) viram trabalhos, produtos ou clientes dela. Corte em 4:3 sem esticar e converta para WebP. Foto dela não entra no cenário: ele é uma pintura contínua, e uma foto colada no meio quebra a emenda. Diga isso e proponha o caminho 3.
3. **Gerar com IA** seguindo `arquivos/receitas/LEIA.md`: são os prompts que fizeram cada imagem da demo, na ordem certa. Reescreva o `_estilo.txt` com o lugar e a luz dela e adapte cada prompt; a pessoa roda no gerador de imagem que usar e devolve os arquivos. Você monta as telas de continuação (`arquivos/fonte/tela.py`), confere a emenda (`montagem.py`), recorta o fundo magenta (`recorte.py`, `sprites.py`), corta os portfólios (`portfolios.py`) e mede o caminho de novo (`trilha.py`).
4. **Sem cenário novo e sem tela de carregamento**: não existe versão do site sem o mundo. A saída é o caminho 1 para as imagens; com outro logo, desligue a tela de carregamento como na tabela.

### Regras ao trocar
- As regras de qualidade acima continuam valendo: texto entra por tempo, só o mundo responde ao scroll, nada cortado nem estalando, nenhuma linha de pixels nas bordas.
- Trecho novo do cenário: 1672 × 941, com os 263 px de cima iguais aos 263 de baixo do anterior. Depois de trocar os trechos, gere de novo `trilha-pontos.json` e confira rolando devagar que a trilha azul não sai do caminho de terra e que cada seção cai sobre a parte certa do cenário (`FOCO`).
- A colina do hero precisa da mesa (ou do ponto de partida) mais ou menos no mesmo lugar: `DESK_Y` diz a altura dela na faixa, e a trilha começa ali.
- Logo novo: a marca da tela de carregamento e a da nav têm que ser idênticas, senão o pouso pula. Se não der para refazer a animação dos picos com o logo dela, desligue a tela.
- Nada de texto, número, preço ou depoimento inventado como se fosse da marca: o que a pessoa não informou fica marcado como `[preencher]` e entra na lista do fim. Os números da demo (2.300 estúdios, 41 mil portfólios, 418 vagas, 9 dias) são da Trilha.
- Tire "marca fictícia de demonstração" do rodapé quando a marca for dela.
- Depois de cada troca, rode o "Como checar" de novo nos trechos que mudaram, e no fim liste para a pessoa o que ficou da demo (imagens, textos) e o que falta ela mandar.
