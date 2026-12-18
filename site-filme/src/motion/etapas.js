// As etapas: cada cartão abre uma janela lateral com o carrossel de fotos (a casa de verdade e a pintura) e o texto
// da fase (o que é e o que se pede). A página por trás fica parada e inerte enquanto a janela está aberta.
export function createEtapas({ lenis }) {
  const painel = document.getElementById('painel');
  if (!painel) return;
  // a janela vive direto no <body>: ao abrir, todo o resto da página fica inerte
  document.body.append(painel);
  const caixa = painel.querySelector('.painel__caixa');
  const texto = painel.querySelector('.painel__texto');
  const carrossel = painel.querySelector('.carrossel');
  const trilho = painel.querySelector('.carrossel__trilho');
  const pontos = painel.querySelector('.carrossel__pontos');
  const ant = painel.querySelector('.carrossel__seta--ant');
  const prox = painel.querySelector('.carrossel__seta--prox');
  let origem = null;
  let fotos = 0;

  const atual = () => Math.round(trilho.scrollLeft / Math.max(1, trilho.clientWidth));
  function marcar() {
    const k = atual();
    [...pontos.children].forEach((b, i) => b.setAttribute('aria-current', String(i === k)));
    ant.disabled = k <= 0;
    prox.disabled = k >= fotos - 1;
  }
  const ir = (k) => trilho.scrollTo({ left: k * trilho.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });

  function montar(li) {
    const casa = li.querySelector('.fase__casa');
    const pintura = li.querySelector('.fase__img');
    const leg = li.querySelector('.fase__casa-leg')?.textContent.replace('A casa de verdade', '').trim();
    const lista = [];
    if (casa) lista.push({ src: casa.currentSrc || casa.src, alt: casa.alt, rot: 'A casa de verdade', leg, cls: '' });
    lista.push({ src: pintura.currentSrc || pintura.src, alt: pintura.alt, rot: 'Pintura ilustrativa', leg: '', cls: ' carrossel__foto--pintura' });
    fotos = lista.length;
    trilho.innerHTML = '';
    pontos.innerHTML = '';
    lista.forEach((f, i) => {
      const fig = document.createElement('figure');
      fig.className = 'carrossel__foto' + f.cls;
      fig.setAttribute('aria-roledescription', 'foto');
      fig.setAttribute('aria-label', `${i + 1} de ${lista.length}`);
      const img = document.createElement('img');
      img.src = f.src; img.alt = f.alt; img.decoding = 'async';
      const cap = document.createElement('figcaption');
      cap.innerHTML = `<b>${f.rot}</b>${f.leg ? f.leg : ''}`;
      fig.append(img, cap);
      trilho.append(fig);
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('aria-label', `Foto ${i + 1}`);
      b.addEventListener('click', () => ir(i));
      pontos.append(b);
    });
    carrossel.classList.toggle('carrossel--uma', lista.length < 2);
    texto.innerHTML = li.querySelector('.fase__painel').innerHTML;
    texto.querySelector('.painel__nome').id = 'painel-titulo';
    trilho.scrollLeft = 0;
    marcar();
  }

  function fixar(sim) {
    for (const el of document.body.children) if (el !== painel && el.tagName !== 'SCRIPT') el.inert = sim;
    if (lenis) (sim ? lenis.stop() : lenis.start());
    document.documentElement.style.overflow = sim ? 'hidden' : '';
  }

  function abrir(li, botao) {
    origem = botao;
    montar(li);
    painel.hidden = false;
    fixar(true);
    requestAnimationFrame(() => requestAnimationFrame(() => painel.classList.add('is-aberto')));
    caixa.scrollTop = 0;
    painel.querySelector('.painel__fechar').focus({ preventScroll: true });
  }
  function fechar() {
    if (painel.hidden) return;
    painel.classList.remove('is-aberto');
    fixar(false);
    const fim = () => { painel.hidden = true; };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) fim(); else setTimeout(fim, 420);
    origem?.focus({ preventScroll: true });
  }

  document.querySelectorAll('.fase').forEach((li) => {
    const b = li.querySelector('.fase__abrir');
    b.addEventListener('click', () => abrir(li, b));
  });
  // sem mouse (celular, iPad): a etapa que para inteira na tela mostra, depois de um instante, a foto da casa de verdade
  if (!matchMedia('(hover: hover)').matches && 'IntersectionObserver' in window) {
    const tempo = new Map();
    const io = new IntersectionObserver((es) => {
      for (const e of es) {
        clearTimeout(tempo.get(e.target));
        if (e.intersectionRatio >= 0.9) tempo.set(e.target, setTimeout(() => e.target.classList.add('is-vista'), 700));
        else e.target.classList.remove('is-vista');
      }
    }, { root: document.querySelector('.etapas__lista'), threshold: [0, 0.9] });
    document.querySelectorAll('.fase').forEach((li) => { if (li.querySelector('.fase__casa')) io.observe(li); });
  }
  painel.querySelectorAll('[data-fechar]').forEach((el) => el.addEventListener('click', fechar));
  ant.addEventListener('click', () => ir(atual() - 1));
  prox.addEventListener('click', () => ir(atual() + 1));
  trilho.addEventListener('scroll', () => requestAnimationFrame(marcar), { passive: true });
  document.addEventListener('keydown', (e) => {
    if (painel.hidden) return;
    if (e.key === 'Escape') fechar();
    if (e.key === 'ArrowRight') ir(atual() + 1);
    if (e.key === 'ArrowLeft') ir(atual() - 1);
    // o foco fica dentro da janela
    if (e.key === 'Tab') {
      const f = [...caixa.querySelectorAll('button:not([disabled]), a[href]')].filter((x) => x.offsetParent);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f.at(-1).focus(); }
      else if (!e.shiftKey && document.activeElement === f.at(-1)) { e.preventDefault(); f[0].focus(); }
    }
  });
}
