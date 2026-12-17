// Municípios do Brasil (public/cidades.txt, ~28 KB com gzip), carregados uma vez, quando a inscrição abre.
// Busca sem acento e sem diferença de maiúscula; serve para sugerir a cidade e preencher o estado sozinho.
let carga = null;
export const semAcento = (s) => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

export function carregarCidades() {
  if (!carga) {
    carga = fetch('./cidades.txt').then((r) => (r.ok ? r.text() : '')).then((txt) => {
      const lista = [];
      for (const linha of txt.split('\n')) {
        if (!linha || linha.startsWith('#')) continue;
        const [uf, nomes] = linha.split('|');
        for (const nome of nomes.split(';')) lista.push({ nome, uf, chave: semAcento(nome) });
      }
      return lista;
    }).catch(() => { carga = null; return []; });
  }
  return carga;
}

// até `max` sugestões: primeiro as que começam com o texto, depois as que contêm; capitais e SP primeiro no empate
export function buscarCidades(lista, texto, max = 6) {
  const t = semAcento(texto);
  if (t.length < 2) return [];
  const comeca = [], contem = [];
  for (const c of lista) {
    if (c.chave.startsWith(t)) comeca.push(c);
    else if (t.length >= 3 && c.chave.includes(t)) contem.push(c);
  }
  const ordem = (a, b) => a.chave.length - b.chave.length || (a.uf === 'SP' ? -1 : b.uf === 'SP' ? 1 : 0);
  return [...comeca.sort(ordem), ...contem.sort(ordem)].slice(0, max);
}

// as cidades com exatamente este nome (pode haver mais de uma, em estados diferentes)
export const cidadesComNome = (lista, texto) => { const t = semAcento(texto); return t ? lista.filter((c) => c.chave === t) : []; };
