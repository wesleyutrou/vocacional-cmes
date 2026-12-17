import './styles/tokens.css';
import './styles/base.css';
import './styles/buttons.css';
import './sections/world.css';
import './sections/nav.css';
import './sections/hero.css';
import './sections/como.css';
import './sections/comunidade.css';
import './sections/etapas.css';
import './sections/encontros.css';
import './sections/depoimentos.css';
import './sections/preco.css';
import './sections/final.css';
import './sections/rodape.css';

import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { createWorld } from './motion/world.js';
import { carregamento } from './motion/carregamento.js';
import { intro } from './motion/intro.js';
import { selecao } from './motion/selecao.js';
import { multiplayer } from './motion/multiplayer.js';
import { reveals } from './motion/reveals.js';
import { nav } from './motion/nav.js';
import { etapas } from './motion/etapas.js';
import { smoothScroll } from './motion/smooth.js';

gsap.registerPlugin(ScrollTrigger);
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
window.scrollTo(0, 0);

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

async function boot() {
  const world = createWorld({ reduced });
  const timeout = (ms) => new Promise((r) => setTimeout(r, ms));
  const assets = Promise.race([
    Promise.all([
      document.fonts.load('400 1em Satoshi'),
      document.fonts.load('500 1em Satoshi'),
      ...world.firstImages.map((img) => img.decode().catch(() => {})),
    ]),
    timeout(4000),
  ]);

  // sem tela de carregamento (bloco [data-ld] removido): o módulo termina na hora
  const ld = carregamento({ target: '.nav__brand', ready: assets });
  await assets;

  reveals({ reduced });
  etapas();
  multiplayer({ reduced });
  const sel = selecao({ reduced });
  const lenis = reduced ? null : smoothScroll();
  if (lenis) { lenis.stop(); ld.done.then(() => lenis.start()); }
  const navUpdate = nav();
  world.measure();
  gsap.ticker.add(() => { world.tick(); navUpdate(); });
  ScrollTrigger.refresh();

  await ld.reveal;
  const tl = intro({ world, reduced });
  if (!reduced) {
    tl.add(() => sel.play(), 1.55);
    tl.eventCallback('onComplete', () => world.loadAll());
  } else {
    world.loadAll();
  }
}

boot();
