import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import Publico from '../../components/Publico.jsx';
import { supabase, enviarArquivo } from '../../lib/supabase.js';
import { CHEGADAS, PASTORAL, dt } from '../../lib/config.js';

const ESC = ['Completo', 'Cursando', 'Desistiu', 'Não fez'];
const SACR = ['Batismo', '1ª Comunhão', 'Crisma'];

export default function PreFicha() {
  const { token } = useParams();
  const [info, setInfo] = useState(undefined);
  const [f, setF] = useState({ presenca: '', sacramentos: [] });
  const [comp, setComp] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');
  const [ok, setOk] = useState(false);

  useEffect(() => {
    supabase.rpc('pre_ficha_info', { p_token: token }).then(({ data, error }) => setInfo(error ? null : data));
  }, [token]);

  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const toggleSac = (s) => setF({ ...f, sacramentos: f.sacramentos.includes(s) ? f.sacramentos.filter((x) => x !== s) : [...f.sacramentos, s] });
  const chegada = CHEGADAS.find((c) => c.id === f.como_chega);
  const txt = (k, rot, props = {}) => <label className="f">{rot}<input className="i" value={f[k] || ''} onChange={set(k)} {...props} /></label>;
  const sel = (k, rot, ops) => <label className="f">{rot}<select className="i" value={f[k] || ''} onChange={set(k)}><option value="">Selecione</option>{ops.map((o) => <option key={o}>{o}</option>)}</select></label>;

  async function enviar(e) {
    e.preventDefault();
    setErro('');
    if (f.presenca === '') return setErro('Confirme se você vem ao encontro.');
    if (!f.consentimento) return setErro('Para enviar, é preciso autorizar o uso dos dados no acompanhamento vocacional.');
    setEnviando(true);
    try {
      const comprovante_path = comp ? await enviarArquivo('comprovantes', comp, 'pre-ficha/') : null;
      const dados = { ...f, presenca: f.presenca === 'sim', comprovante_path };
      const { data, error } = await supabase.rpc('enviar_pre_ficha', { p_token: token, p_dados: dados });
      if (error || !data) throw error || new Error('link');
      setOk(true); window.scrollTo(0, 0);
    } catch { setErro('Não foi possível enviar agora. Confira sua conexão e tente de novo.'); }
    finally { setEnviando(false); }
  }

  if (info === undefined) return <Publico titulo="Sua ficha"><p className="muted">Carregando…</p></Publico>;
  if (!info) return <Publico titulo="Link inválido"><div className="card">Este link não está mais ativo. Fale com a equipe vocacional pelo WhatsApp {PASTORAL.whatsappVocacional}.</div></Publico>;
  if (ok) return (
    <Publico titulo="Ficha enviada!">
      <div className="card stack">
        <h2>Obrigado, {info.nome}! 🙏</h2>
        <p>{f.presenca === 'sim' ? 'Sua presença está confirmada. Esperamos você com alegria!' : 'Recebemos sua resposta. A equipe vocacional vai falar com você.'}</p>
        {chegada?.video && <a className="btn primary" href={chegada.video} target="_blank" rel="noreferrer">Ver o vídeo: como chegar a partir de {chegada.nome}</a>}
        <p className="muted small">Endereço: {PASTORAL.enderecoSitio}</p>
      </div>
    </Publico>
  );

  const e = info.encontro;
  return (
    <Publico titulo={`Olá, ${info.nome}!`} sub={e ? `${e.titulo} · ${dt(e.inicio)} a ${dt(e.fim)}` : 'Próximo encontro vocacional'}>
      {info.ja_enviou && <div className="note info" style={{ marginBottom: 12 }}>Você já enviou esta ficha. Se enviar de novo, as respostas serão atualizadas.</div>}
      <form className="stack" onSubmit={enviar}>
        <section className="card stack">
          <h3>Sua presença no encontro</h3>
          <div className="seg">
            <button type="button" className={f.presenca === 'sim' ? 'on-ok' : ''} onClick={() => setF({ ...f, presenca: 'sim' })}>Vou participar</button>
            <button type="button" className={f.presenca === 'nao' ? 'on-warn' : ''} onClick={() => setF({ ...f, presenca: 'nao' })}>Não poderei ir</button>
          </div>
          {f.presenca === 'sim' && <>
            <div className="note info">Contribuição{e?.valor ? `: R$ ${Number(e.valor).toFixed(2).replace('.', ',')}` : ''}, para hospedagem e alimentação · PIX: {PASTORAL.pix}</div>
            <label className="f">Comprovante do PIX<input className="i" type="file" accept="image/*,application/pdf" onChange={(ev) => setComp(ev.target.files?.[0] || null)} /></label>
            <div className="grid2">
              {txt('chegada', 'Dia e horário de chegada', { placeholder: 'Ex.: sexta, 16h' })}
              {txt('saida', 'Dia e horário de saída', { placeholder: 'Ex.: domingo, 15h' })}
            </div>
            <label className="f">Como você vai chegar ao sítio?
              <select className="i" value={f.como_chega || ''} onChange={set('como_chega')}><option value="">Selecione</option>{CHEGADAS.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select>
            </label>
            {chegada && (chegada.video
              ? <a className="btn blue" href={chegada.video} target="_blank" rel="noreferrer">▶ Vídeo: como chegar a partir de {chegada.nome}</a>
              : <div className="note info">O vídeo com o trajeto a partir de {chegada.nome} estará aqui em breve. Endereço: {PASTORAL.enderecoSitio}</div>)}
            <div className="note warn">Evite chegar à noite na rodoviária: pode não haver transporte até o sítio. O retiro é exclusivo para os vocacionados.</div>
          </>}
        </section>

        <section className="card stack">
          <h3>Escolaridade e trabalho</h3>
          <div className="grid2">{sel('ens_fundamental', 'Ensino fundamental', ESC)}{sel('ens_medio', 'Ensino médio', ESC)}</div>
          <div className="grid2">{sel('ens_superior', 'Ensino superior', ESC)}{txt('graduacao', 'Curso de graduação')}</div>
          {txt('cursos', 'Cursos extracurriculares')}
          {sel('trabalha', 'Trabalha ou já trabalhou com carteira?', ['Sim', 'Não'])}
          {f.trabalha === 'Sim' && txt('trabalho', 'Profissão e por quanto tempo')}
        </section>

        <section className="card stack">
          <h3>Família</h3>
          {txt('pai_nome', 'Nome do pai')}
          <div className="grid2">{txt('pai_idade', 'Idade do pai', { inputMode: 'numeric' })}{txt('pai_profissao', 'Formação e profissão do pai')}</div>
          {txt('mae_nome', 'Nome da mãe')}
          <div className="grid2">{txt('mae_idade', 'Idade da mãe', { inputMode: 'numeric' })}{txt('mae_profissao', 'Formação e profissão da mãe')}</div>
          <div className="grid2">{txt('irmaos', 'Quantos irmãos (0 se filho único)', { inputMode: 'numeric' })}{txt('posicao', 'Posição entre os irmãos', { placeholder: 'Ex.: 1º' })}</div>
          {txt('pratica_familia', 'A família frequenta a Igreja ou alguma pastoral?')}
        </section>

        <section className="card stack">
          <h3>Vida cristã</h3>
          <div className="grid2">{txt('paroquia', 'Paróquia')}{txt('diocese', 'Diocese')}</div>
          <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
            <legend style={{ fontSize: 14, fontWeight: 500, marginBottom: 6 }}>Sacramentos que já recebeu</legend>
            <div className="row">{SACR.map((s) => <label key={s} className="check"><input type="checkbox" checked={f.sacramentos.includes(s)} onChange={() => toggleSac(s)} />{s}</label>)}</div>
          </fieldset>
          <div className="grid2">{txt('caminhada', 'Tempo de caminhada na Igreja')}{txt('pastoral', 'Pastoral ou movimento')}</div>
          {sel('outra_religiao', 'Já pertenceu a outra religião?', ['Não', 'Sim'])}
          {f.outra_religiao === 'Sim' && txt('outra_religiao_qual', 'Qual?')}
          {sel('acomp_outra', 'Já fez acompanhamento vocacional em outra congregação?', ['Não', 'Sim'])}
          {f.acomp_outra === 'Sim' && txt('acomp_outra_qual', 'Qual?')}
          {sel('deseja_padre', 'Deseja ser padre?', ['Sim', 'Não', 'Ainda não sei'])}
        </section>

        <section className="card stack">
          <h3>Para o retiro</h3>
          {txt('medicamento', 'Usa algum medicamento contínuo? Qual?')}
          {txt('alergias', 'Alergias ou restrições alimentares')}
          {txt('hobbies', 'Esportes e hobbies')}
        </section>

        <section className="card stack">
          <h3>Termo de consentimento</h3>
          {txt('cpf', 'CPF', { required: true, inputMode: 'numeric', placeholder: '000.000.000-00' })}
          <label className="check"><input type="checkbox" checked={!!f.consentimento} onChange={set('consentimento')} />Fui orientado sobre o tratamento dos meus dados pessoais e autorizo seu uso para o acompanhamento vocacional, conforme a LGPD (Lei 13.709/18).</label>
          <label className="check"><input type="checkbox" checked={!!f.autoriza_imagem} onChange={set('autoriza_imagem')} />(Opcional) Autorizo o uso da minha imagem em materiais e redes sociais do Instituto.</label>
        </section>

        {erro && <div className="note warn" role="alert">{erro}</div>}
        <button className="btn primary block" disabled={enviando}>{enviando ? 'Enviando…' : 'Enviar minha ficha'}</button>
      </form>
    </Publico>
  );
}
