import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase.js';

function Barras({ titulo, dados }) {
  const itens = Object.entries(dados || {}).sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...itens.map(([, n]) => n));
  return (
    <div className="card stack">
      <h3>{titulo}</h3>
      {itens.length === 0 && <span className="muted">Sem dados ainda.</span>}
      {itens.map(([k, n]) => (
        <div key={k} style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto', gap: '4px 10px', alignItems: 'center' }}>
          <span className="small">{k}</span><b className="small">{n}</b>
          <div style={{ gridColumn: '1 / -1', height: 8, background: 'var(--gold-soft)', borderRadius: 9 }}>
            <div style={{ width: `${(n / max) * 100}%`, height: 8, background: 'var(--gold)', borderRadius: 9 }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function Numeros() {
  const [ano, setAno] = useState(new Date().getFullYear());
  const [n, setN] = useState(undefined);
  useEffect(() => { setN(undefined); supabase.rpc('numeros_processo', { p_ano: ano }).then(({ data }) => setN(data)); }, [ano]);

  const funil = n ? [
    ['Inscrições recebidas', n.inscricoes], ['Pré-aprovadas na triagem', n.pre_aprovadas], ['Aprovadas pela equipe', n.aprovadas],
    ['Vocacionados ativos hoje', n.vocacionados_ativos], ['Ingressos', n.ingressos],
  ] : [];
  const topo = Math.max(1, ...funil.map(([, v]) => v || 0));
  return (
    <div className="stack">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h1>Números do processo</h1>
        <select className="i" style={{ width: 'auto' }} value={ano} onChange={(e) => setAno(Number(e.target.value))} aria-label="Ano">
          {[0, 1, 2].map((d) => <option key={d}>{new Date().getFullYear() - d}</option>)}
        </select>
      </div>
      <p className="muted">Sem dados pessoais. O indicador principal do plano é o número de vocacionados oficiais por ano.</p>
      {n === undefined && <p className="muted">Carregando…</p>}
      {n === null && <div className="card">Sem permissão para ver os números.</div>}
      {n && <>
        <div className="card stack">
          <h3>Do contato ao ingresso</h3>
          {funil.map(([k, v]) => (
            <div key={k} style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto', gap: '4px 10px' }}>
              <span>{k}</span><b>{v}</b>
              <div style={{ gridColumn: '1 / -1', height: 14, background: 'var(--gold-soft)', borderRadius: 9 }}>
                <div style={{ width: `${((v || 0) / topo) * 100}%`, height: 14, background: 'var(--gold)', borderRadius: 9 }} />
              </div>
            </div>
          ))}
        </div>
        <div className="stats">
          <div className="stat"><b>{n.pre_reprovadas}</b><span className="small muted">reprovadas na triagem</span></div>
          <div className="stat"><b>{n.em_espera}</b><span className="small muted">em espera</span></div>
        </div>
        <Barras titulo="Como conheceram o Instituto" dados={n.origem} />
        <Barras titulo="Motivos da triagem" dados={n.motivos_triagem} />
        <Barras titulo="Motivos de saída" dados={n.saidas} />
      </>}
    </div>
  );
}
