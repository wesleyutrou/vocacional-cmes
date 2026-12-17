// Ficha 2 (pré-ficha), pelo link pessoal, no mesmo clima da Ficha 1: um bloco por tela, letra calma, barra discreta,
// fotos reais das casas como respiro. As perguntas e os dados gravados são os mesmos de antes (enviar_pre_ficha).
// O rascunho fica só nesta aba (sessionStorage), para voltar ou recarregar sem perder nada; some ao enviar.
import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { supabase, enviarArquivo } from '../../lib/supabase.js';
import { CHEGADAS, PASTORAL, dt } from '../../lib/config.js';
import { reduzir, lerComoUrl, paraArquivo } from '../../lib/arquivo.js';

const ESC = ['Completo', 'Cursando', 'Desistiu', 'Não fez'];
const SACR = ['Batismo', '1ª Comunhão', 'Crisma'];
const digitos = (s) => (s || '').replace(/\D/g, '');
// os marcadores de config.js só aparecem depois de trocados pelo valor de verdade
const definido = (v) => v && !/TROCAR|0000-0000/.test(v);

function mascaraCpf(v) {
  const d = digitos(v).slice(0, 11);
  return d.replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d{1,2})$/, '.$1-$2');
}

const CASAS = {
  postulantado: { src: './img/casas/postulantado.webp', leg: 'Convento Santa Teresa · Barretos, SP', alt: 'Convento Santa Teresa, casa do postulantado, em Barretos, São Paulo' },
  noviciado: { src: './img/casas/noviciado.webp', leg: 'Casa do noviciado · Parelheiros, SP', alt: 'Casa do noviciado, com alpendre em arcos de pedra, em Parelheiros, São Paulo' },
};

export default function PreFicha() {
  const { token } = useParams();
  const chave = `cmes-ficha2-${token}`;
  const salvo = useRef((() => { try { return JSON.parse(sessionStorage.getItem(chave) || 'null'); } catch { return null; } })()).current;
  const [info, setInfo] = useState(undefined);
  const [f, setF] = useState(() => ({ presenca: '', sacramentos: [], ...(salvo?.f || {}) }));
  const [i, setI] = useState(() => salvo?.i || 0);
  // o comprovante: { nome, url } (data URL), guardado no rascunho; um PDF grande demais fica só em memória (arquivo)
  const [comp, setComp] = useState(() => salvo?.comp || null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');
  const [ok, setOk] = useState(false);
  const topo = useRef(null);

  useEffect(() => {
    supabase.rpc('pre_ficha_info', { p_token: token }).then(({ data, error }) => setInfo(error ? null : data));
  }, [token]);
  useEffect(() => { setErro(''); window.scrollTo(0, 0); }, [i]);
  useEffect(() => {
    if (ok) return;
    const c = comp?.url ? { nome: comp.nome, url: comp.url } : null;
    try { sessionStorage.setItem(chave, JSON.stringify({ f, i, comp: c })); }
    catch { try { sessionStorage.setItem(chave, JSON.stringify({ f, i })); } catch { /* sem rascunho */ } }
  }, [f, i, comp, ok, chave]);

  async function escolherComprovante(ev) {
    const fl = ev.target.files?.[0];
    ev.target.value = '';
    if (!fl) return;
    try {
      if (/^image\//.test(fl.type)) setComp({ nome: fl.name, url: await reduzir(fl, 1600) });
      else setComp(fl.size <= 3e6 ? { nome: fl.name, url: await lerComoUrl(fl) } : { nome: fl.name, arquivo: fl });
      setErro('');
    } catch { setErro('Não conseguimos abrir esse arquivo. Tente uma foto ou um PDF.'); }
  }

  const put = (k, v) => { setF((x) => ({ ...x, [k]: v })); setErro(''); };
  const set = (k) => (e) => put(k, e.target.type === 'checkbox' ? e.target.checked : e.target.value);
  const toggleSac = (s) => put('sacramentos', f.sacramentos.includes(s) ? f.sacramentos.filter((x) => x !== s) : [...f.sacramentos, s]);
  const chegada = CHEGADAS.find((c) => c.id === f.como_chega);

  const txt = (k, rot, props = {}) => (
    <label className="fx-campo">{rot}<input className="fx-i fx-i--m" value={f[k] || ''} onChange={set(k)} enterKeyHint="next" {...props} /></label>
  );
  const chips = (k, rot, ops) => (
    <div className="fx-campo" role="group" aria-label={rot}>{rot}
      <div className="fx-chips">{ops.map((o) => <button type="button" key={o} className={'fx-chip' + (f[k] === o ? ' on' : '')} aria-pressed={f[k] === o} onClick={() => put(k, f[k] === o ? '' : o)}>{o}</button>)}</div>
    </div>
  );

  if (info === undefined) return <Moldura><p className="tr-leve">Abrindo a sua ficha…</p></Moldura>;
  if (!info) return (
    <Moldura>
      <h1 className="fx-titulo">Este link não está mais ativo.</h1>
      <p className="fx-texto">{definido(PASTORAL.whatsappVocacional) ? `Fale com a equipe vocacional pelo WhatsApp ${PASTORAL.whatsappVocacional}.` : 'Fale com a equipe vocacional pelo WhatsApp em que você recebeu este link.'}</p>
    </Moldura>
  );

  const e = info.encontro;
  const vem = f.presenca === 'sim';
  const passos = [
    { abertura: true },
    { bloco: 'O encontro', pergunta: 'Você vem ao encontro?', valida: () => (f.presenca === '' ? 'Escolha uma das respostas.' : ''),
      corpo: (
        <div className="fx-opcoes" role="group" aria-label="Presença no encontro">
          {[['sim', 'Vou participar'], ['nao', 'Não poderei ir']].map(([v, t]) => (
            <button type="button" key={v} className={'fx-opcao' + (f.presenca === v ? ' on' : '')} aria-pressed={f.presenca === v} onClick={() => { put('presenca', v); setTimeout(() => setI((x) => x + 1), 220); }}>{t}</button>
          ))}
        </div>
      ), sozinho: true },
    vem && { bloco: 'O encontro', pergunta: 'A sua chegada', corpo: (
      <>
        <div className="fx-nota">Contribuição{e?.valor ? `: R$ ${Number(e.valor).toFixed(2).replace('.', ',')}` : ''}, para hospedagem e alimentação{definido(PASTORAL.pix) ? ` · PIX: ${PASTORAL.pix}` : ''}.</div>
        <label className="fx-campo">Comprovante do PIX
          <span className="fx-arquivo">
            <input type="file" accept="image/*,application/pdf" onChange={escolherComprovante} />
            <span>{comp ? `✓ ${comp.nome} · toque para trocar` : 'Toque para anexar (foto ou PDF)'}</span>
          </span>
        </label>
        <div className="fx-dupla">
          {txt('chegada', 'Dia e horário de chegada', { placeholder: 'Ex.: sexta, 16h' })}
          {txt('saida', 'Dia e horário de saída', { placeholder: 'Ex.: domingo, 15h' })}
        </div>
        <div className="fx-campo" role="group" aria-label="Como você vai chegar ao sítio?">Como você vai chegar ao sítio?
          <div className="fx-chips">{CHEGADAS.map((c) => <button type="button" key={c.id} className={'fx-chip' + (f.como_chega === c.id ? ' on' : '')} aria-pressed={f.como_chega === c.id} onClick={() => put('como_chega', f.como_chega === c.id ? '' : c.id)}>{c.nome}</button>)}</div>
        </div>
        {chegada && (chegada.video
          ? <a className="fx-seguir fx-link" href={chegada.video} target="_blank" rel="noreferrer">▶ Vídeo: como chegar a partir de {chegada.nome}</a>
          : <div className="fx-nota">O vídeo com o trajeto a partir de {chegada.nome} estará aqui em breve. Endereço: {PASTORAL.enderecoSitio}</div>)}
        <div className="fx-nota fx-nota--aviso">Evite chegar à noite na rodoviária: pode não haver transporte até o sítio. O retiro é exclusivo para os vocacionados.</div>
      </>
    ) },
    { pausa: 'postulantado', frase: 'Agora, um pouco de quem você é: estudos, família e fé.' },
    { bloco: 'Estudos e trabalho', pergunta: 'Sobre os seus estudos e o trabalho', corpo: (
      <>
        {chips('ens_fundamental', 'Ensino fundamental', ESC)}
        {chips('ens_medio', 'Ensino médio', ESC)}
        {chips('ens_superior', 'Ensino superior', ESC)}
        {txt('graduacao', 'Curso de graduação')}
        {txt('cursos', 'Cursos extracurriculares')}
        {chips('trabalha', 'Trabalha ou já trabalhou com carteira?', ['Sim', 'Não'])}
        {f.trabalha === 'Sim' && txt('trabalho', 'Profissão e por quanto tempo')}
      </>
    ) },
    { bloco: 'Família', pergunta: 'Sobre a sua família', corpo: (
      <>
        {txt('pai_nome', 'Nome do pai', { autoCapitalize: 'words' })}
        <div className="fx-dupla">{txt('pai_idade', 'Idade do pai', { inputMode: 'numeric' })}{txt('pai_profissao', 'Formação e profissão do pai')}</div>
        {txt('mae_nome', 'Nome da mãe', { autoCapitalize: 'words' })}
        <div className="fx-dupla">{txt('mae_idade', 'Idade da mãe', { inputMode: 'numeric' })}{txt('mae_profissao', 'Formação e profissão da mãe')}</div>
        <div className="fx-dupla">{txt('irmaos', 'Quantos irmãos (0 se filho único)', { inputMode: 'numeric' })}{txt('posicao', 'Posição entre os irmãos', { placeholder: 'Ex.: 1º' })}</div>
        {txt('pratica_familia', 'A família frequenta a Igreja ou alguma pastoral?')}
      </>
    ) },
    { bloco: 'Vida cristã', pergunta: 'Sobre a sua caminhada na fé', corpo: (
      <>
        <div className="fx-dupla">{txt('paroquia', 'Paróquia')}{txt('diocese', 'Diocese')}</div>
        <div className="fx-campo" role="group" aria-label="Sacramentos que já recebeu">Sacramentos que já recebeu
          <div className="fx-chips">{SACR.map((s) => <button type="button" key={s} className={'fx-chip' + (f.sacramentos.includes(s) ? ' on' : '')} aria-pressed={f.sacramentos.includes(s)} onClick={() => toggleSac(s)}>{s}</button>)}</div>
        </div>
        <div className="fx-dupla">{txt('caminhada', 'Tempo de caminhada na Igreja')}{txt('pastoral', 'Pastoral ou movimento')}</div>
        {chips('outra_religiao', 'Já pertenceu a outra religião?', ['Não', 'Sim'])}
        {f.outra_religiao === 'Sim' && txt('outra_religiao_qual', 'Qual religião?')}
        {chips('acomp_outra', 'Já fez acompanhamento vocacional em outra congregação?', ['Não', 'Sim'])}
        {f.acomp_outra === 'Sim' && txt('acomp_outra_qual', 'Qual congregação?')}
        {chips('deseja_padre', 'Deseja ser padre?', ['Sim', 'Não', 'Ainda não sei'])}
      </>
    ) },
    { pausa: 'noviciado', frase: 'Quase lá. Só o que precisamos para cuidar bem de você no retiro.' },
    { bloco: 'Para o retiro', pergunta: 'Para cuidarmos bem de você', corpo: (
      <>
        {txt('medicamento', 'Usa algum medicamento contínuo? Qual?')}
        {txt('alergias', 'Alergias ou restrições alimentares')}
        {txt('hobbies', 'Esportes e hobbies')}
      </>
    ) },
    { bloco: 'Termo de consentimento', pergunta: `Falta só isto, ${info.nome}.`, ultimo: true,
      valida: () => (digitos(f.cpf).length !== 11 ? 'Confira o CPF: são 11 números.' : !f.consentimento ? 'Para enviar, é preciso autorizar o uso dos dados no acompanhamento vocacional.' : ''),
      corpo: (
        <>
          <label className="fx-campo">CPF<input className="fx-i fx-i--m" inputMode="numeric" autoComplete="off" value={f.cpf || ''} onChange={(ev) => put('cpf', mascaraCpf(ev.target.value))} placeholder="000.000.000-00" /></label>
          <label className="fx-check"><input type="checkbox" checked={!!f.consentimento} onChange={set('consentimento')} /><span>Fui orientado sobre o tratamento dos meus dados pessoais e autorizo seu uso para o acompanhamento vocacional, conforme a LGPD (Lei 13.709/18).</span></label>
          <label className="fx-check"><input type="checkbox" checked={!!f.autoriza_imagem} onChange={set('autoriza_imagem')} /><span>(Opcional) Autorizo o uso da minha imagem em materiais e redes sociais do Instituto.</span></label>
        </>
      ) },
  ].filter(Boolean);
  const p = passos[Math.min(i, passos.length - 1)];
  const n = Math.min(i, passos.length - 1);

  async function enviar() {
    setEnviando(true);
    try {
      const arquivo = comp?.arquivo || (comp?.url ? paraArquivo(comp.url, /pdf/.test(comp.url.slice(0, 40)) ? 'comprovante.pdf' : 'comprovante.jpg') : null);
      const comprovante_path = arquivo ? await enviarArquivo('comprovantes', arquivo, 'pre-ficha/') : null;
      const dados = { ...f, presenca: f.presenca === 'sim', comprovante_path };
      const { data, error } = await supabase.rpc('enviar_pre_ficha', { p_token: token, p_dados: dados });
      if (error || !data) throw error || new Error('link');
      try { sessionStorage.removeItem(chave); } catch { /* nada a limpar */ }
      setOk(true); window.scrollTo(0, 0);
    } catch { setErro('Não foi possível enviar agora. Suas respostas continuam aqui: confira a conexão e tente de novo.'); }
    finally { setEnviando(false); }
  }
  function seguir(ev) {
    ev?.preventDefault();
    const msg = p.valida?.();
    if (msg) return setErro(msg);
    if (p.ultimo) return enviar();
    setI(n + 1);
  }

  if (ok) return (
    <Moldura>
      <figure className="fx-casa fx-casa--fim"><img src={CASAS.noviciado.src} alt={CASAS.noviciado.alt} /></figure>
      <h1 className="fx-titulo">Obrigado, {info.nome}.</h1>
      <p className="fx-texto">{vem ? 'Sua presença está confirmada. Esperamos você com alegria!' : 'Recebemos sua resposta. A equipe vocacional vai falar com você.'}</p>
      {vem && chegada?.video && <a className="fx-seguir fx-link" href={chegada.video} target="_blank" rel="noreferrer">Ver o vídeo: como chegar a partir de {chegada.nome}</a>}
      {vem && <p className="fx-texto fx-texto--leve">Endereço: {PASTORAL.enderecoSitio}</p>}
    </Moldura>
  );

  const casa = p.pausa && CASAS[p.pausa];
  return (
    <Moldura progresso={n / (passos.length - 1)}>
      <form key={n} ref={topo} className={'fx-passo' + (casa ? ' fx-passo--pausa' : '')} onSubmit={seguir} noValidate>
        {p.abertura ? (
          <>
            <p className="fx-bloco">Ficha 2 · antes do encontro</p>
            <h1 className="fx-pergunta">Olá, {info.nome}.</h1>
            <p className="fx-texto">Sua inscrição foi aprovada. Agora, algumas perguntas para o frei conhecer você melhor antes do encontro, um bloco de cada vez.</p>
            {e && <div className="fx-nota"><b>{e.titulo}</b><br />{dt(e.inicio)} a {dt(e.fim)}</div>}
            {info.ja_enviou && <div className="fx-nota">Você já enviou esta ficha. Se enviar de novo, as respostas serão atualizadas.</div>}
          </>
        ) : casa ? (
          <>
            <figure className="fx-casa"><img src={casa.src} alt={casa.alt} /><figcaption><b>A casa de verdade</b> {casa.leg}</figcaption></figure>
            <p className="fx-pergunta">{p.frase}</p>
          </>
        ) : (
          <>
            <p className="fx-bloco">{p.bloco}</p>
            <h1 className="fx-pergunta">{p.pergunta}</h1>
            <div className="fx-grupo">{p.corpo}</div>
          </>
        )}
        <div className="fx-aviso" role="alert" aria-live="polite">{erro}</div>
        <div className="fx-acoes">
          {n > 0 && !enviando ? <button type="button" className="fx-voltar" onClick={() => setI(n - 1)}>← Voltar</button> : <span />}
          {p.ultimo
            ? <button className="fx-seguir" disabled={enviando}>{enviando ? 'Enviando…' : 'Enviar minha ficha'}</button>
            : !p.sozinho || f.presenca ? <button className="fx-seguir">{p.abertura ? 'Começar' : 'Seguir'}</button> : null}
        </div>
      </form>
    </Moldura>
  );
}

function Moldura({ children, progresso }) {
  return (
    <div className="fx">
      <header className="fx-topo">
        <img src="./escudo.png" alt="" width="22" height="30" />
        <span>Vocacional CMES</span>
      </header>
      {progresso != null && (
        <div className="fx-progresso" role="progressbar" aria-label="Progresso da ficha" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progresso * 100)}>
          <i style={{ transform: `scaleX(${Math.max(0.04, progresso)})` }} />
        </div>
      )}
      <main className="fx-palco">{children}</main>
    </div>
  );
}
