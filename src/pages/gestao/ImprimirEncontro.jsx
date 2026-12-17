// Imprimir de uma vez as folhas de acompanhamento de todos que vão a um encontro:
// quem confirmou presença na Ficha 2 (encontro atual) e quem foi marcado como presente na lista de presença.
// Saem agrupadas por acompanhador, para cada frei pegar o seu bloco.
import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { supabase, urlArquivo } from '../../lib/supabase.js';
import { encontroDasConfirmacoes } from '../../lib/encontros.js';
import { dt } from '../../lib/config.js';
import Voltar from '../../components/Voltar.jsx';
import { Folhas, css } from './ImprimirFolha.jsx';
import { jaPassaramDoPrimeiro } from '../../lib/seguimento.js';

export default function ImprimirEncontro() {
  const { encontroId } = useParams();
  const [enc, setEnc] = useState(null);
  const [lista, setLista] = useState(null);
  const [fotos, setFotos] = useState({});
  const [fora, setFora] = useState({});
  const [livres, setLivres] = useState(new Set()); // já passaram do 1º encontro: verso com resumo livre // desmarcados: não imprimir

  useEffect(() => {
    (async () => {
      const { data: e } = await supabase.from('encontros').select('*').eq('id', encontroId).single();
      if (!e) return setLista([]);
      const ano = e.data_inicio.slice(0, 4);
      const { count } = await supabase.from('encontros').select('id', { count: 'exact', head: true })
        .eq('tipo', 'encontro').gte('data_inicio', ano + '-01-01').lte('data_inicio', e.data_inicio);
      setEnc({ ...e, numero: e.tipo === 'encontro' ? count || 1 : null });
      const atual = await encontroDasConfirmacoes();
      const { data: pres } = await supabase.from('presencas').select('vocacionado_id').eq('encontro_id', encontroId).eq('presente', true);
      const presentes = new Set((pres || []).map((p) => p.vocacionado_id));
      const [{ data: vs0 }, { data: equipe }] = await Promise.all([
        supabase.from('vocacionados').select('*').in('status', ['ativo', 'espera']),
        supabase.from('profiles').select('id,nome'),
      ]);
      const nomeAc = Object.fromEntries((equipe || []).map((x) => [x.id, x.nome]));
      const vs = (vs0 || []).map((v) => ({ ...v, profiles: v.acompanhador_id ? { nome: nomeAc[v.acompanhador_id] } : null }));
      // a confirmação da Ficha 2 vale para o encontro aberto mais próximo (ou o próximo, se fechado); a lista de presença vale para qualquer encontro
      const vao = (vs || []).filter((v) => presentes.has(v.id) || (atual?.id === encontroId && v.presenca_confirmada));
      vao.sort((a, b) => (a.profiles?.nome || 'zz').localeCompare(b.profiles?.nome || 'zz') || a.nome.localeCompare(b.nome));
      setLivres(await jaPassaramDoPrimeiro(vao.map((v) => v.id), e));
      setLista(vao);
      const fs = {};
      await Promise.all(vao.filter((v) => v.foto_path).map(async (v) => { fs[v.id] = await urlArquivo('fotos', v.foto_path); }));
      setFotos(fs);
    })();
  }, [encontroId]);

  const escolhidos = useMemo(() => (lista || []).filter((v) => !fora[v.id]), [lista, fora]);
  const grupos = useMemo(() => {
    const g = {};
    (lista || []).forEach((v) => { (g[v.profiles?.nome || 'Sem acompanhador'] ||= []).push(v); });
    return Object.entries(g);
  }, [lista]);

  if (lista === null) return <p className="muted">Carregando…</p>;
  const semFicha = escolhidos.filter((v) => !v.pre_ficha_em).length;

  return (
    <div>
      <style>{css}</style>
      <div className="noprint stack" style={{ marginBottom: 16 }}>
        <Voltar para="/fichas" />
        <h1>Imprimir fichas do encontro</h1>
        {enc && <p className="muted">{enc.numero ? `${enc.numero}º ` : ''}{enc.titulo.replace(/^\d+º\s*/, '')} · {dt(enc.data_inicio)} a {dt(enc.data_fim)}</p>}
        {lista.length === 0 ? (
          <div className="card muted">Ninguém confirmou presença neste encontro ainda.</div>
        ) : (
          <>
            <p className="small muted">Quem confirmou presença na Ficha 2 ou foi marcado como presente. Saem em ordem de acompanhador; cada jovem tem frente e verso (no 1º encontro, o verso traz os 9 blocos; depois dele, um resumo livre). Desmarque quem não quiser imprimir.</p>
            {grupos.map(([ac, vs]) => (
              <div key={ac} className="card stack" style={{ gap: 6 }}>
                <b>{ac} <span className="small muted">· {vs.length}</span></b>
                {vs.map((v) => (
                  <label key={v.id} className="check">
                    <input type="checkbox" checked={!fora[v.id]} onChange={(e) => setFora((f) => ({ ...f, [v.id]: !e.target.checked }))} />
                    <span>{v.nome} <span className="small muted">· verso: {livres.has(v.id) ? 'resumo livre' : '9 blocos (1º encontro)'}</span>{!v.pre_ficha_em && <span className="small muted"> · sem Ficha 2 (sai só com os dados da inscrição)</span>}</span>
                    <Link className="small" style={{ marginLeft: 'auto' }} to={`/vocacionado/${v.id}?editar=1`} onClick={(e) => e.stopPropagation()}>✎ editar</Link>
                  </label>
                ))}
              </div>
            ))}
            {semFicha > 0 && <div className="note warn small">{semFicha} {semFicha === 1 ? 'jovem ainda não enviou' : 'jovens ainda não enviaram'} a Ficha 2.</div>}
            <button className="btn primary" disabled={!escolhidos.length} onClick={() => window.print()}>
              Imprimir {escolhidos.length} {escolhidos.length === 1 ? 'ficha' : 'fichas'} ({escolhidos.length * 2} páginas)
            </button>
          </>
        )}
      </div>
      {escolhidos.map((v) => <Folhas key={v.id} v={v} ac={v.profiles?.nome || ''} foto={fotos[v.id]} enc={enc} livre={livres.has(v.id)} />)}
    </div>
  );
}
