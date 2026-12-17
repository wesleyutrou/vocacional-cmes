// Resumo no alto do histórico do jovem: números, presença em cada encontro e andamento da trilha.
import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase.js';
import { diasDesde, quando } from '../lib/painel.js';

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const mes = (d) => `${MESES[Number(d.slice(5, 7)) - 1]}/${d.slice(2, 4)}`;

export default function ResumoVocacionado({ v, dados }) {
  const [encs, setEncs] = useState([]);
  const [trilha, setTrilha] = useState(null);
  useEffect(() => {
    supabase.from('encontros').select('id,titulo,data_inicio,data_fim').eq('tipo', 'encontro').lte('data_inicio', new Date().toISOString().slice(0, 10)).order('data_inicio')
      .then(({ data }) => setEncs(data || []));
    Promise.all([
      supabase.from('trilha_liberacoes').select('assistido_em,enviado_em,liberado_em').eq('vocacionado_id', v.id),
      supabase.from('trilha_videos').select('id', { count: 'exact', head: true }).eq('ativo', true),
    ]).then(([l, t]) => setTrilha(l.error ? null : { ultimoEnvio: (l.data || []).map((x) => x.enviado_em || x.liberado_em).sort().pop() || null, liberados: (l.data || []).length, assistidos: (l.data || []).filter((x) => x.assistido_em).length, total: t.count || 0 }));
  }, [v.id]);

  const desde = (v.criado_em || '').slice(0, 10);
  const pres = dados.presencas;
  const lista = encs.filter((e) => e.data_fim >= desde || pres.some((p) => p.encontro_id === e.id)).map((e) => {
    const p = pres.find((x) => x.encontro_id === e.id);
    return { ...e, sit: p ? (p.presente ? 'presente' : 'faltou') : 'sem', motivo: p?.motivo };
  });
  const presentes = lista.filter((e) => e.sit === 'presente').length;
  const finais = dados.atendimentos.filter((a) => a.finalizado);
  const ultimo = finais.map((a) => a.data).sort().pop();
  const contato = [ultimo, trilha?.ultimoEnvio?.slice(0, 10)].filter(Boolean).sort().pop();
  const dias = diasDesde(contato);

  return (
    <div className="card stack" style={{ gap: 14 }}>
      <h3 style={{ margin: 0 }}>Resumo</h3>
      <div className="stats">
        <div className="stat"><b>{lista.length ? `${presentes}/${lista.length}` : '—'}</b><span className="small muted">encontros com presença</span></div>
        <div className="stat"><b>{finais.length}</b><span className="small muted">atendimentos registrados</span></div>
        <div className="stat"><b>{quando(contato)}</b><span className="small muted">último contato (trilha ou atendimento){dias != null && dias >= 30 ? ' ⚠' : ''}</span></div>
        <div className="stat"><b>{trilha ? `${trilha.assistidos}/${trilha.total || trilha.liberados}` : '—'}</b><span className="small muted">vídeos da trilha assistidos</span></div>
      </div>

      {lista.length > 0 && (
        <div className="stack" style={{ gap: 6 }}>
          <span className="small"><b>Presença nos encontros</b> <span className="muted">· ✓ presente · ✗ faltou · – sem registro</span></span>
          <div className="pres-faixa" role="list">
            {lista.map((e) => {
              const txt = e.sit === 'presente' ? 'presente' : e.sit === 'faltou' ? `faltou${e.motivo ? ` (${e.motivo})` : ''}` : 'sem registro';
              return (
                <span key={e.id} role="listitem" className={e.sit} title={`${e.titulo} · ${new Date(e.data_inicio + 'T12:00:00').toLocaleDateString('pt-BR')}: ${txt}`} aria-label={`${e.titulo}: ${txt}`}>
                  <b>{e.sit === 'presente' ? '✓' : e.sit === 'faltou' ? '✗' : '–'}</b>{mes(e.data_inicio)}
                </span>
              );
            })}
          </div>
        </div>
      )}

      {trilha && (trilha.total || trilha.liberados) > 0 && (
        <div className="stack" style={{ gap: 6 }}>
          <span className="small"><b>Trilha</b> <span className="muted">· {trilha.liberados} liberados, {trilha.assistidos} assistidos{trilha.total ? ` de ${trilha.total} vídeos` : ''}</span></span>
          <div className="progresso" role="img" aria-label={`${trilha.assistidos} de ${trilha.total || trilha.liberados} vídeos assistidos`}>
            <i style={{ width: `${(trilha.assistidos / (trilha.total || trilha.liberados)) * 100}%` }} />
          </div>
        </div>
      )}
    </div>
  );
}
