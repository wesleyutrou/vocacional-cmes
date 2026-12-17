// Resumo para a reunião geral: cada acompanhador, os números e as pendências dos jovens. Feito para imprimir.
import { useEffect, useState } from 'react';
import { carregarPainel, quando, META_TRILHAS, SEM_CONTATO_DIAS } from '../../lib/painel.js';
import { dt } from '../../lib/config.js';
import Voltar from '../../components/Voltar.jsx';

export default function Reuniao() {
  const [d, setD] = useState(null);
  useEffect(() => { carregarPainel().then(setD); }, []);
  if (!d) return <p className="muted">Carregando…</p>;
  const hoje = new Date().toLocaleDateString('pt-BR');
  const comPend = d.jovens.filter((j) => j.pendencias.length).length;
  return (
    <div className="stack reuniao">
      <div className="noprint stack">
        <Voltar para="/acompanhadores" rotulo="Acompanhadores" />
        <button className="btn primary" style={{ alignSelf: 'flex-start' }} onClick={() => window.print()}>🖨 Imprimir</button>
      </div>
      <header className="reuniao__topo">
        <img src="./escudo.png" alt="" width="30" height="40" />
        <div>
          <h1 style={{ margin: 0 }}>Reunião geral · Pastoral Vocacional</h1>
          <span className="small muted">Resumo de {hoje}{d.ultimoEnc ? ` · último encontro: ${d.ultimoEnc.titulo} (${dt(d.ultimoEnc.data_inicio)})` : ''}{d.proximo ? ` · próximo: ${dt(d.proximo.data_inicio)}` : ''}</span>
        </div>
      </header>
      <p className="small">{d.jovens.length} vocacionados ativos ou em espera · {d.acompanhadores.length} acompanhadores · <b>{comPend} com pendência</b>. Pendência: {SEM_CONTATO_DIAS} dias sem contato (trilha ou atendimento), menos de {META_TRILHAS} trilhas entre um encontro e outro, encontro sem ficha, assuntos ou observações em aberto, trilha parada.</p>
      {d.semAcompanhador.length > 0 && <p className="small"><b>Sem acompanhador:</b> {d.semAcompanhador.map((j) => j.nome).join(', ')}.</p>}

      <table className="tbl reuniao__tbl">
        <thead><tr><th>Acompanhador</th><th>Jovens</th><th>Último atendimento</th><th>Última trilha</th><th>Com as {META_TRILHAS} trilhas</th><th>Com pendência</th></tr></thead>
        <tbody>
          {d.acompanhadores.map((a) => (
            <tr key={a.id}>
              <td><b>{a.nome}</b></td><td>{a.jovens.length}</td><td>{quando(a.ultimoAtendimento)}</td><td>{quando(a.ultimaTrilha)}</td>
              <td>{a.jovens.filter((j) => j.trilha.noCiclo >= META_TRILHAS).length}/{a.jovens.length}</td><td><b>{a.comPendencia}</b></td>
            </tr>
          ))}
        </tbody>
      </table>

      {d.acompanhadores.map((a) => {
        const pend = a.jovens.filter((j) => j.pendencias.length);
        return (
          <section key={a.id} className="reuniao__frei">
            <h3>{a.nome} <span className="small muted">· {a.jovens.length} {a.jovens.length === 1 ? 'jovem' : 'jovens'} · {pend.length ? `${pend.length} com pendência` : 'todos em dia'}</span></h3>
            {pend.length > 0 && (
              <table className="tbl">
                <thead><tr><th>Jovem</th><th>Último contato</th><th>Trilhas desde o último encontro</th><th>Pendências</th></tr></thead>
                <tbody>
                  {pend.map((j) => (
                    <tr key={j.id}><td>{j.nome}</td><td>{quando(j.ultimoContato)}</td><td>{j.trilha.noCiclo} de {META_TRILHAS}</td><td>{j.pendencias.join(' · ')}</td></tr>
                  ))}
                </tbody>
              </table>
            )}
            {a.jovens.length > pend.length && <p className="small muted">Em dia: {a.jovens.filter((j) => !j.pendencias.length).map((j) => j.nome).join(', ')}.</p>}
          </section>
        );
      })}
    </div>
  );
}
