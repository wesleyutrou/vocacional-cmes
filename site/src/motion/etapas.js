// As etapas da subida (Interactive Selector, passado de React para cá): um grupo de opções (radiogroup).
// Clique ou setas trocam a etapa aberta; Home e End vão às pontas; o painel de baixo mostra o texto dela.
// A faixa entra (fatias da esquerda, uma depois da outra) quando aparece na tela.
export function etapas() {
  const root = document.querySelector('[data-isel]');
  if (!root) return;
  const items = [...root.querySelectorAll('.isel__option')];
  const textos = [...document.querySelectorAll('.etapas__item')];
  let ativo = Math.max(0, items.findIndex((b) => b.getAttribute('aria-checked') === 'true'));

  const escolher = (i, foco) => {
    if (i !== ativo) {
      ativo = i;
      items.forEach((b, k) => { b.setAttribute('aria-checked', String(k === i)); b.tabIndex = k === i ? 0 : -1; });
      textos.forEach((t) => { t.hidden = Number(t.dataset.etapa) !== i; });
    }
    if (foco) items[i].focus();
  };

  items.forEach((b, i) => b.addEventListener('click', () => escolher(i)));
  root.querySelector('.isel__list').addEventListener('keydown', (e) => {
    const n = items.length;
    const prox = { ArrowRight: (ativo + 1) % n, ArrowDown: (ativo + 1) % n, ArrowLeft: (ativo - 1 + n) % n, ArrowUp: (ativo - 1 + n) % n, Home: 0, End: n - 1 }[e.key];
    if (prox === undefined) return;
    e.preventDefault();
    escolher(prox, true);
  });

  if (!('IntersectionObserver' in window)) { root.dataset.shown = ''; return; }
  const io = new IntersectionObserver((es) => {
    if (es.some((x) => x.isIntersecting)) { root.dataset.shown = ''; io.disconnect(); }
  }, { threshold: 0.15 });
  io.observe(root);
}
