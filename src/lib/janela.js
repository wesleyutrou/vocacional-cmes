// Janela de chegada e saída do encontro, pela origem do vocacionado (cidade/estado da Ficha 1).
// Aprovada pelo Frei Douglas em 17/12/2026:
// - quem mora em SP (estado): chega na sexta-feira do encontro e sai no domingo, nada fora disso;
// - quem vem de outro estado: pode chegar na quinta (por causa das passagens) ou na sexta, e sai no domingo ou,
//   no máximo, na segunda-feira.
// A mesma conta está no banco (supabase/ficha2-janela.sql, public.janela_encontro), que recusa datas fora dela.
const deIso = (s) => { const [a, m, d] = s.split('-').map(Number); return new Date(a, m - 1, d); };
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const somar = (s, n) => { const d = deIso(s); d.setDate(d.getDate() + n); return iso(d); };
const dow = (s) => deIso(s).getDay();

// uf: a sigla do estado; undefined = o banco ainda não manda a origem (vale a janela mais larga, de quinta a segunda)
export function janelaEncontro(e, uf) {
  if (!e) return null;
  const sexta = somar(e.inicio, -((dow(e.inicio) - 5 + 7) % 7)); // a sexta-feira do encontro (ou o próprio início)
  const domingo = somar(e.fim, (7 - dow(e.fim)) % 7); // o domingo do encontro (ou o próprio fim)
  const conhecida = uf !== undefined;
  const perto = conhecida && String(uf || '').toUpperCase() === 'SP';
  return perto
    ? { perto, conhecida, chegadas: [sexta], saidas: [domingo] }
    : { perto, conhecida, chegadas: [somar(sexta, -1), sexta], saidas: [domingo, somar(domingo, 1)] };
}

export const dentroDaJanela = (j, chegada, saida) => !j || (j.chegadas.includes(chegada) && j.saidas.includes(saida));
