// Integrações (só superior/secretário): hoje, a Groq, que transcreve o áudio-resumo do frei
// e organiza nos 9 blocos da ficha para ele revisar. A chave é colada aqui uma vez,
// vai para o Vault do Supabase e nunca mais volta para o navegador.
import { useEffect, useState } from 'react';
import { estadoGroq, guardarChave, removerChave, testarGroq } from '../../lib/groq.js';

const quando = (t) => (t ? new Date(t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '');

export default function Integracoes() {
  const [est, setEst] = useState(undefined);
  const [chave, setChave] = useState('');
  const [ocupado, setOcupado] = useState('');
  const [msg, setMsg] = useState(null); // { tipo, texto }

  const carregar = () => estadoGroq().then((d) => setEst(d || null));
  useEffect(() => { carregar(); }, []);

  async function testar() {
    setOcupado('testar'); setMsg(null);
    try {
      const r = await testarGroq();
      setMsg(r.conectado ? { tipo: 'ok', texto: 'Conexão com a Groq funcionando.' } : { tipo: 'warn', texto: r.erro || 'A conexão não funcionou.' });
    } catch (e) { setMsg({ tipo: 'warn', texto: e.message }); }
    await carregar(); setOcupado('');
  }

  async function guardar(e) {
    e.preventDefault();
    if (!chave.trim()) return;
    setOcupado('guardar'); setMsg(null);
    try {
      await guardarChave(chave.trim());
      setChave('');
      await carregar();
      setOcupado('');
      return testar();
    } catch (err) { setMsg({ tipo: 'warn', texto: err.message }); setOcupado(''); }
  }

  async function remover() {
    if (!window.confirm('Remover a chave da Groq? O áudio-resumo deixa de aparecer para os freis até uma nova chave ser guardada.')) return;
    setOcupado('remover'); setMsg(null);
    try { await removerChave(); setMsg({ tipo: 'info', texto: 'Chave removida.' }); } catch (e) { setMsg({ tipo: 'warn', texto: e.message }); }
    await carregar(); setOcupado('');
  }

  const temChave = Boolean(est?.final_chave);
  const estado = !temChave ? ['gray', 'Não conectado']
    : est.conectado ? ['ok', 'Conectado']
      : est.erro ? ['warn', 'Com problema']
        : ['info', 'Chave guardada, falta testar'];

  return (
    <div className="stack narrow">
      <h1>Integrações</h1>
      <p className="muted">Serviços de fora que o sistema usa. Só o Frei Douglas e o Frei Alex veem esta tela.</p>

      <section className="in-card">
        <div className="in-topo">
          <span className="in-marca" aria-hidden="true">G</span>
          <div style={{ flex: 1 }}>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <h2>Groq</h2>
              {est !== undefined && <span className={'pill ' + estado[0]} data-teste="estado">{estado[1]}</span>}
            </div>
            <p className="small">Transcreve o áudio-resumo que o frei grava depois do atendimento e organiza nos 9 blocos da ficha, para ele revisar.</p>
          </div>
        </div>

        <div className="in-corpo stack">
          {est === undefined ? <p className="muted">Carregando…</p> : (
            <>
              {temChave && (
                <dl className="in-dados">
                  <div><dt>Chave</dt><dd>guardada, termina em <code>…{est.final_chave}</code></dd></div>
                  <div><dt>Último teste</dt><dd>{est.testado_em ? quando(est.testado_em) : 'ainda não testada'}</dd></div>
                  {est.erro && <div><dt>Problema</dt><dd>{est.erro}</dd></div>}
                </dl>
              )}

              <form className="stack" style={{ gap: 10 }} onSubmit={guardar}>
                <label className="f">{temChave ? 'Trocar a chave' : 'Colar a chave da Groq'}
                  <input className="i" type="password" value={chave} onChange={(e) => setChave(e.target.value)} placeholder="gsk_…"
                    autoComplete="off" autoCapitalize="none" spellCheck={false} aria-describedby="in-ajuda" />
                </label>
                <span id="in-ajuda" className="small muted">Crie a chave em console.groq.com, em <b>API Keys</b>. Depois de guardada, ela não aparece mais aqui: fica no cofre do servidor.</span>
                <div className="row">
                  <button className="btn primary" type="submit" disabled={!chave.trim() || !!ocupado}>{ocupado === 'guardar' ? 'Guardando…' : 'Guardar chave'}</button>
                  <button className="btn" type="button" onClick={testar} disabled={!temChave || !!ocupado}>{ocupado === 'testar' ? 'Testando…' : 'Testar conexão'}</button>
                  {temChave && <button className="btn danger" type="button" onClick={remover} disabled={!!ocupado}>Remover</button>}
                </div>
              </form>

              {msg && <div className={'note ' + msg.tipo} role="status">{msg.texto}</div>}
            </>
          )}
        </div>
      </section>

      <section className="card stack" style={{ gap: 8 }}>
        <h3>Como funciona para o frei</h3>
        <ol className="in-passos">
          <li>Termina o atendimento e o jovem já saiu.</li>
          <li>Na ficha, toca em <b>Gravar meu áudio-resumo</b> (ou envia um áudio do celular) e fala bloco por bloco.</li>
          <li>A Groq transcreve e organiza nos 9 blocos.</li>
          <li>O frei lê, corrige e só então finaliza a ficha.</li>
        </ol>
        <p className="small muted">Nunca se grava a conversa com o jovem: só o resumo do frei, depois. O sistema não guarda o áudio, só o texto que o frei aprovar. A Groq não decide nada: ela só passa a limpo o que o frei falou.</p>
      </section>
    </div>
  );
}
