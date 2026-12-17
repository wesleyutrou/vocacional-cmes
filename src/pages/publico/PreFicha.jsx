// Ficha 2 (pré-ficha), pelo link pessoal: UMA pergunta por tela, no clima da Ficha 1.
// Respostas de escolha avançam sozinhas; as de escrever são opcionais (Pular), menos CPF e termo.
// Chegada: contribuição (pagar agora ou depois), "sabe chegar?", de onde vem, calendário de chegada e saída
// e o horário previsto de cada um. O rascunho fica só nesta aba (sessionStorage) e some ao enviar.
import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { supabase, enviarArquivo } from '../../lib/supabase.js';
import { CHEGADAS, PASTORAL, dt } from '../../lib/config.js';
import { reduzir, lerComoUrl, paraArquivo } from '../../lib/arquivo.js';

const ESC = ['Completo', 'Cursando', 'Desistiu', 'Não fez'];
const SACR = ['Batismo', '1ª Comunhão', 'Crisma'];
const HORAS = ['7h', '8h', '9h', '10h', '11h', '12h', '13h', '14h', '15h', '16h', '17h', '18h', '19h', '20h', '21h'];
const digitos = (s) => (s || '').replace(/\D/g, '');
// os marcadores de config.js só aparecem depois de trocados pelo valor de verdade
const definido = (v) => v && !/TROCAR|0000-0000/.test(v);
const reais = (v) => `R$ ${Number(v).toFixed(2).replace('.', ',')}`;

function mascaraCpf(v) {
  const d = digitos(v).slice(0, 11);
  return d.replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d{1,2})$/, '.$1-$2');
}

// datas como 'AAAA-MM-DD', sempre no fuso local
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const deIso = (s) => { const [a, m, d] = s.split('-').map(Number); return new Date(a, m - 1, d); };
const somar = (s, n) => { const d = deIso(s); d.setDate(d.getDate() + n); return iso(d); };
const semana = (s) => deIso(s).toLocaleDateString('pt-BR', { weekday: 'long' }).replace('-feira', '');
const diaCurto = (s) => `${semana(s)}, ${deIso(s).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}`;
const noDia = (s) => (deIso(s).getDay() % 6 === 0 ? 'no ' : 'na ') + diaCurto(s); // no sábado / na sexta

const CASAS = {
  postulantado: { src: './img/casas/postulantado.webp', leg: 'Convento Santa Teresa · Barretos, SP', alt: 'Convento Santa Teresa, casa do postulantado, em Barretos, São Paulo' },
  noviciado: { src: './img/casas/noviciado.webp', leg: 'Casa do noviciado · Parelheiros, SP', alt: 'Casa do noviciado, com alpendre em arcos de pedra, em Parelheiros, São Paulo' },
};

export default function PreFicha() {
  const { token } = useParams();
  const chave = `cmes-ficha2b-${token}`;
  const salvo = useRef((() => { try { return JSON.parse(sessionStorage.getItem(chave) || 'null'); } catch { return null; } })()).current;
  const [info, setInfo] = useState(undefined);
  const [f, setF] = useState(() => ({ presenca: '', sacramentos: [], ...(salvo?.f || {}) }));
  const [i, setI] = useState(() => salvo?.i || 0);
  // o comprovante: { nome, url } (data URL), guardado no rascunho; um PDF grande demais fica só em memória (arquivo)
  const [comp, setComp] = useState(() => salvo?.comp || null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');
  const [ok, setOk] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const indo = useRef(false);

  useEffect(() => {
    supabase.rpc('pre_ficha_info', { p_token: token }).then(({ data, error }) => setInfo(error ? null : data));
  }, [token]);
  useEffect(() => { setErro(''); indo.current = false; window.scrollTo(0, 0); }, [i]);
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
  // escolha única: marca e passa para a próxima pergunta
  const escolher = (k, v) => {
    put(k, v);
    if (indo.current) return;
    indo.current = true;
    setTimeout(() => setI((x) => x + 1), 240);
  };

  if (info === undefined) return <Moldura><p className="tr-leve">Abrindo a sua ficha…</p></Moldura>;
  if (!info) return (
    <Moldura>
      <h1 className="fx-titulo">Este link não está mais ativo.</h1>
      <p className="fx-texto">{definido(PASTORAL.whatsappVocacional) ? `Fale com a equipe vocacional pelo WhatsApp ${PASTORAL.whatsappVocacional}.` : 'Fale com a equipe vocacional pelo WhatsApp em que você recebeu este link.'}</p>
    </Moldura>
  );

  const e = info.encontro;
  const vem = f.presenca === 'sim';
  const valor = e?.valor || PASTORAL.contribuicao.valor;
  const origem = CHEGADAS.find((c) => c.id === f.como_chega);
  const pix = definido(PASTORAL.pix) ? PASTORAL.pix : '';

  // cada passo = uma pergunta. tipo: opcoes (avança sozinho) | texto | multi | livre
  const T = (sec, k, pergunta, props = {}) => ({ sec, k, pergunta, tipo: 'texto', opcional: true, ...props });
  const O = (sec, k, pergunta, ops, props = {}) => ({ sec, k, pergunta, tipo: 'opcoes', ops: ops.map((o) => (Array.isArray(o) ? o : [o, o])), ...props });
  const passos = [
    { abertura: true },
    O('Seu encontro', 'presenca', 'Você vem ao encontro?', [['sim', 'Vou participar'], ['nao', 'Não poderei ir']],
      { ajuda: e ? `${e.titulo} · ${dt(e.inicio)} a ${dt(e.fim)}` : '' }),

    vem && O('Contribuição', 'pagar_agora', 'Você gostaria de fazer o pagamento agora?', [['sim', 'Sim, quero pagar agora'], ['nao', 'Vou pagar depois']], {
      antes: (
        <div className="fx-valor">
          <span className="fx-valor__rot">Contribuição do encontro</span>
          <b>{reais(valor)}</b>
          <p>{PASTORAL.contribuicao.texto}</p>
          {PASTORAL.contribuicao.video && <a className="fx-link" href={PASTORAL.contribuicao.video} target="_blank" rel="noreferrer">▶ Ver o vídeo sobre a contribuição</a>}
        </div>
      ),
    }),
    vem && f.pagar_agora === 'sim' && {
      sec: 'Contribuição', pergunta: pix ? 'Faça o PIX e anexe o comprovante.' : 'Anexe o comprovante do PIX.', tipo: 'livre', opcional: !comp, rotuloPular: 'Envio depois',
      corpo: (
        <>
          {pix ? (
            <div className="fx-pix">
              <span className="fx-valor__rot">Chave PIX · {reais(valor)}</span>
              <code>{pix}</code>
              <button type="button" className="fx-chip" onClick={() => navigator.clipboard?.writeText(pix).then(() => { setCopiado(true); setTimeout(() => setCopiado(false), 2000); })}>{copiado ? 'Copiada ✓' : 'Copiar a chave'}</button>
            </div>
          ) : <p className="fx-texto fx-texto--leve">Se ainda não tem a chave PIX, peça no mesmo WhatsApp que te enviou este link.</p>}
          <label className="fx-arquivo">
            <input type="file" accept="image/*,application/pdf" onChange={escolherComprovante} />
            <span>{comp ? `✓ ${comp.nome} · toque para trocar` : 'Toque para anexar o comprovante (foto ou PDF)'}</span>
          </label>
        </>
      ),
    },
    vem && f.pagar_agora === 'nao' && {
      sec: 'Contribuição', pergunta: 'Tudo bem.', tipo: 'livre',
      corpo: <p className="fx-texto">Quando fizer o pagamento, envie o comprovante para o <b>mesmo WhatsApp do vocacional</b> que te mandou este link. A equipe confirma o recebimento.</p>,
    },

    vem && O('Como chegar', 'sabe_chegar', 'Você sabe chegar ao nosso sítio?', [['sim', 'Sei, sim'], ['nao', 'Não, preciso de ajuda']],
      { ajuda: `O sítio fica em ${PASTORAL.enderecoSitio}.` }),
    vem && f.sabe_chegar === 'nao' && O('Como chegar', 'como_chega', 'De onde você está vindo?', CHEGADAS.map((c) => [c.id, c.nome]),
      { ajuda: 'Assim a gente te orienta certinho a partir daí.' }),
    vem && f.sabe_chegar === 'nao' && origem && {
      sec: 'Como chegar', pergunta: `Vamos te orientar a partir de ${origem.id === 'carro' ? 'São Paulo' : origem.nome}.`, tipo: 'livre',
      corpo: (
        <>
          {origem.video
            ? <a className="fx-seguir fx-link" href={origem.video} target="_blank" rel="noreferrer">▶ Ver o vídeo do caminho</a>
            : <p className="fx-texto">O vídeo com o caminho a partir daí vai aparecer aqui em breve.</p>}
          <p className="fx-texto fx-texto--leve">Endereço: {PASTORAL.enderecoSitio}</p>
          {origem.id !== 'carro' && <div className="fx-nota fx-nota--aviso">Evite chegar à noite na rodoviária ou no aeroporto: pode não haver transporte até o sítio.</div>}
        </>
      ),
    },

    vem && {
      sec: 'Datas', pergunta: 'Em que dia você chega e em que dia vai embora?', tipo: 'livre',
      valida: () => (!f.chegada_data ? 'Toque no dia em que você chega.' : !f.saida_data ? 'Agora toque no dia em que você vai embora.' : ''),
      corpo: <Calendario e={e} chegada={f.chegada_data} saida={f.saida_data} onChange={(c, s) => { setF((x) => ({ ...x, chegada_data: c, saida_data: s })); setErro(''); }} />,
    },
    vem && f.chegada_data && O('Datas', 'hora_chegada', `Que horas, mais ou menos, você chega ${noDia(f.chegada_data)}?`, [...HORAS, 'Ainda não sei'],
      { grade: true, ajuda: 'É só uma previsão, para os freis se organizarem.' }),
    vem && f.saida_data && O('Datas', 'hora_saida', `E que horas, mais ou menos, você sai ${noDia(f.saida_data)}?`, [...HORAS, 'Ainda não sei'], { grade: true }),

    { pausa: 'postulantado', frase: 'Agora, um pouco de quem você é: estudos, família e fé.' },
    O('Estudos e trabalho', 'ens_fundamental', 'Ensino fundamental', ESC),
    O('Estudos e trabalho', 'ens_medio', 'Ensino médio', ESC),
    O('Estudos e trabalho', 'ens_superior', 'Ensino superior', ESC),
    ['Completo', 'Cursando', 'Desistiu'].includes(f.ens_superior) && T('Estudos e trabalho', 'graduacao', 'Qual curso de graduação?'),
    T('Estudos e trabalho', 'cursos', 'Fez algum curso extracurricular?', { placeholder: 'Ex.: informática, música…' }),
    O('Estudos e trabalho', 'trabalha', 'Você trabalha ou já trabalhou com carteira assinada?', ['Sim', 'Não']),
    f.trabalha === 'Sim' && T('Estudos e trabalho', 'trabalho', 'Qual profissão, e por quanto tempo?'),

    T('Família', 'pai_nome', 'Qual o nome do seu pai?', { autoCapitalize: 'words' }),
    T('Família', 'pai_idade', 'Qual a idade dele?', { inputMode: 'numeric' }),
    T('Família', 'pai_profissao', 'Qual a formação e a profissão dele?'),
    T('Família', 'mae_nome', 'Qual o nome da sua mãe?', { autoCapitalize: 'words' }),
    T('Família', 'mae_idade', 'Qual a idade dela?', { inputMode: 'numeric' }),
    T('Família', 'mae_profissao', 'Qual a formação e a profissão dela?'),
    T('Família', 'irmaos', 'Quantos irmãos você tem?', { inputMode: 'numeric', placeholder: '0 se for filho único' }),
    digitos(f.irmaos) && f.irmaos !== '0' && T('Família', 'posicao', 'Qual a sua posição entre os irmãos?', { placeholder: 'Ex.: 1º, o mais velho' }),
    T('Família', 'pratica_familia', 'Sua família frequenta a Igreja ou alguma pastoral?'),

    T('Vida cristã', 'paroquia', 'Qual a sua paróquia?'),
    T('Vida cristã', 'diocese', 'E a diocese?'),
    { sec: 'Vida cristã', k: 'sacramentos', pergunta: 'Quais sacramentos você já recebeu?', tipo: 'multi', ops: SACR, opcional: true },
    T('Vida cristã', 'caminhada', 'Há quanto tempo você caminha na Igreja?'),
    T('Vida cristã', 'pastoral', 'Participa de alguma pastoral ou movimento?'),
    O('Vida cristã', 'outra_religiao', 'Você já pertenceu a outra religião?', ['Não', 'Sim']),
    f.outra_religiao === 'Sim' && T('Vida cristã', 'outra_religiao_qual', 'Qual religião?'),
    O('Vida cristã', 'acomp_outra', 'Já fez acompanhamento vocacional em outra congregação?', ['Não', 'Sim']),
    f.acomp_outra === 'Sim' && T('Vida cristã', 'acomp_outra_qual', 'Em qual congregação?'),
    O('Vida cristã', 'deseja_padre', 'Você deseja ser padre?', ['Sim', 'Não', 'Ainda não sei']),

    { pausa: 'noviciado', frase: 'Quase lá. Só o que precisamos para cuidar bem de você no retiro.' },
    T('Para o retiro', 'medicamento', 'Usa algum medicamento contínuo? Qual?'),
    T('Para o retiro', 'alergias', 'Tem alguma alergia ou restrição alimentar?'),
    T('Para o retiro', 'hobbies', 'Quais são seus esportes e hobbies?'),

    T('Termo', 'cpf', 'Qual o seu CPF?', { opcional: false, inputMode: 'numeric', autoComplete: 'off', placeholder: '000.000.000-00', mascara: mascaraCpf,
      valida: () => (digitos(f.cpf).length !== 11 ? 'Confira o CPF: são 11 números.' : '') }),
    { sec: 'Termo', pergunta: `Falta só isto, ${info.nome}.`, tipo: 'livre', ultimo: true,
      valida: () => (!f.consentimento ? 'Para enviar, é preciso autorizar o uso dos dados no acompanhamento vocacional.' : ''),
      corpo: (
        <>
          <label className="fx-check"><input type="checkbox" checked={!!f.consentimento} onChange={(ev) => put('consentimento', ev.target.checked)} /><span>Fui orientado sobre o tratamento dos meus dados pessoais e autorizo seu uso para o acompanhamento vocacional, conforme a LGPD (Lei 13.709/18).</span></label>
          <label className="fx-check"><input type="checkbox" checked={!!f.autoriza_imagem} onChange={(ev) => put('autoriza_imagem', ev.target.checked)} /><span>(Opcional) Autorizo o uso da minha imagem em materiais e redes sociais do Instituto.</span></label>
        </>
      ) },
  ].filter(Boolean);
  const n = Math.min(i, passos.length - 1);
  const p = passos[n];
  const daSecao = passos.filter((x) => x.sec && x.sec === p.sec);
  const posSecao = daSecao.indexOf(p) + 1;

  async function enviar() {
    setEnviando(true);
    try {
      const pagaAgora = vem && f.pagar_agora === 'sim';
      const arquivo = !pagaAgora ? null : comp?.arquivo || (comp?.url ? paraArquivo(comp.url, /pdf/.test(comp.url.slice(0, 40)) ? 'comprovante.pdf' : 'comprovante.jpg') : null);
      const comprovante_path = arquivo ? await enviarArquivo('comprovantes', arquivo, 'pre-ficha/') : null;
      const quando = (d, h) => (d ? `${diaCurto(d)}${h && h !== 'Ainda não sei' ? `, por volta das ${h}` : ', horário a confirmar'}` : null);
      const dados = {
        ...f,
        presenca: vem,
        como_chega: vem && f.sabe_chegar === 'nao' ? f.como_chega || null : null,
        chegada: vem ? quando(f.chegada_data, f.hora_chegada) : null,
        saida: vem ? quando(f.saida_data, f.hora_saida) : null,
        comprovante_path,
      };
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
  function pular() { if (p.k && p.tipo === 'texto') put(p.k, ''); setI(n + 1); }

  if (ok) return (
    <Moldura>
      <figure className="fx-casa fx-casa--fim"><img src={CASAS.noviciado.src} alt={CASAS.noviciado.alt} /></figure>
      <h1 className="fx-titulo">Obrigado, {info.nome}.</h1>
      <p className="fx-texto">{vem ? 'Sua presença está confirmada. Esperamos você com alegria!' : 'Recebemos sua resposta. A equipe vocacional vai falar com você.'}</p>
      {vem && f.pagar_agora === 'nao' && <p className="fx-texto fx-texto--leve">Lembre de enviar o comprovante da contribuição pelo WhatsApp do vocacional.</p>}
      {vem && f.sabe_chegar === 'nao' && origem?.video && <a className="fx-seguir fx-link" href={origem.video} target="_blank" rel="noreferrer">Ver o vídeo do caminho</a>}
      {vem && <p className="fx-texto fx-texto--leve">Endereço: {PASTORAL.enderecoSitio}</p>}
    </Moldura>
  );

  const casa = p.pausa && CASAS[p.pausa];
  const vazio = p.tipo === 'texto' ? !(f[p.k] || '').trim() : p.tipo === 'multi' ? !(f[p.k] || []).length : !!p.opcional;
  const temPular = p.opcional && vazio;
  // escolha única sem resposta ainda: sem botão "Seguir" (tocar na opção já avança)
  const semSeguir = p.tipo === 'opcoes' && !f[p.k];

  return (
    <Moldura progresso={n / (passos.length - 1)}>
      <form key={n} className={'fx-passo' + (casa ? ' fx-passo--pausa' : '')} onSubmit={seguir} noValidate>
        {p.abertura ? (
          <>
            <p className="fx-bloco">Ficha 2 · antes do encontro</p>
            <h1 className="fx-pergunta">Olá, {info.nome}.</h1>
            <p className="fx-texto">Sua inscrição foi aprovada. Agora, algumas perguntas rápidas, uma de cada vez, para cuidarmos da sua chegada e o frei conhecer você melhor.</p>
            {info.ja_enviou && <div className="fx-nota">Você já enviou esta ficha. Se enviar de novo, as respostas serão atualizadas.</div>}
          </>
        ) : casa ? (
          <>
            <figure className="fx-casa"><img src={casa.src} alt={casa.alt} /><figcaption><b>A casa de verdade</b> {casa.leg}</figcaption></figure>
            <p className="fx-pergunta">{p.frase}</p>
          </>
        ) : (
          <>
            <p className="fx-bloco">{p.sec}{daSecao.length > 1 ? ` · ${posSecao} de ${daSecao.length}` : ''}</p>
            {p.antes}
            <h1 className="fx-pergunta">{p.pergunta}</h1>
            {p.ajuda && <p className="fx-ajuda">{p.ajuda}</p>}
            {p.tipo === 'opcoes' && (
              <div className={p.grade ? 'fx-horas' : 'fx-opcoes'} role="group" aria-label={p.pergunta}>
                {p.ops.map(([v, t]) => <button type="button" key={v} className={(p.grade ? 'fx-chip' : 'fx-opcao') + (f[p.k] === v ? ' on' : '')} aria-pressed={f[p.k] === v} onClick={() => escolher(p.k, v)}>{t}</button>)}
              </div>
            )}
            {p.tipo === 'texto' && (
              <input className="fx-i" autoFocus value={f[p.k] || ''} aria-label={p.pergunta} enterKeyHint="next"
                onChange={(ev) => put(p.k, p.mascara ? p.mascara(ev.target.value) : ev.target.value)}
                inputMode={p.inputMode} autoCapitalize={p.autoCapitalize} autoComplete={p.autoComplete || 'off'} placeholder={p.placeholder || ''} />
            )}
            {p.tipo === 'multi' && (
              <div className="fx-chips" role="group" aria-label={p.pergunta}>
                {p.ops.map((o) => { const on = (f[p.k] || []).includes(o); return <button type="button" key={o} className={'fx-chip' + (on ? ' on' : '')} aria-pressed={on} onClick={() => put(p.k, on ? f[p.k].filter((x) => x !== o) : [...(f[p.k] || []), o])}>{o}</button>; })}
              </div>
            )}
            {p.tipo === 'livre' && <div className="fx-grupo">{p.corpo}</div>}
          </>
        )}
        <div className="fx-aviso" role="alert" aria-live="polite">{erro}</div>
        <div className="fx-acoes">
          {n > 0 && !enviando ? <button type="button" className="fx-voltar" onClick={() => setI(n - 1)}>← Voltar</button> : <span />}
          <div className="fx-acoes__dir">
            {temPular && <button type="button" className="fx-pular" onClick={pular}>{p.rotuloPular || 'Pular'}</button>}
            {p.ultimo
              ? <button className="fx-seguir" disabled={enviando}>{enviando ? 'Enviando…' : 'Enviar minha ficha'}</button>
              : !semSeguir && !temPular && <button className="fx-seguir">{p.abertura ? 'Começar' : 'Seguir'}</button>}
          </div>
        </div>
      </form>
    </Moldura>
  );
}

// Calendário de chegada e saída, como em app de hospedagem: toca o dia que chega, depois o dia que vai embora.
// Mostra os dias do encontro marcados e libera de 2 dias antes até 1 dia depois.
function Calendario({ e, chegada, saida, onChange }) {
  const hoje = iso(new Date());
  const de = e ? somar(e.inicio, -2) : hoje;
  const ate = e ? somar(e.fim, 1) : somar(hoje, 90);
  const [mes, setMes] = useState(() => (chegada || (e ? e.inicio : hoje)).slice(0, 7));
  const [a, m] = mes.split('-').map(Number);
  const primeiro = new Date(a, m - 1, 1);
  const dias = new Date(a, m, 0).getDate();
  const cel = [...Array(primeiro.getDay()).fill(null), ...Array.from({ length: dias }, (_, k) => iso(new Date(a, m - 1, k + 1)))];
  const mover = (d) => { const x = new Date(a, m - 1 + d, 1); setMes(iso(x).slice(0, 7)); };
  const podeVoltar = iso(new Date(a, m - 1, 0)) >= de;
  const podeIr = iso(new Date(a, m, 1)) <= ate;
  function tocar(d) {
    if (!chegada || saida || d < chegada) onChange(d, '');
    else onChange(chegada, d);
  }
  return (
    <div className="fx-cal">
      <div className="fx-cal__topo">
        <button type="button" onClick={() => mover(-1)} disabled={!podeVoltar} aria-label="Mês anterior">‹</button>
        <b>{(() => { const t = primeiro.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }); return t.charAt(0).toUpperCase() + t.slice(1); })()}</b>
        <button type="button" onClick={() => mover(1)} disabled={!podeIr} aria-label="Próximo mês">›</button>
      </div>
      <div className="fx-cal__grade" role="grid">
        {['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((d, k) => <span key={k} className="fx-cal__sem" aria-hidden="true">{d}</span>)}
        {cel.map((d, k) => {
          if (!d) return <span key={k} />;
          const fora = d < de || d > ate;
          const enc = e && d >= e.inicio && d <= e.fim;
          const dow = deIso(d).getDay();
          const cls = ['fx-cal__dia', enc && 'enc', dow === 0 && 'dom', dow === 6 && 'sab', d === chegada && 'ini', d === saida && 'fim', chegada && saida && d > chegada && d < saida && 'meio'].filter(Boolean).join(' ');
          return (
            <button type="button" key={k} className={cls} disabled={fora} onClick={() => tocar(d)}
              aria-pressed={d === chegada || d === saida} aria-label={`${diaCurto(d)}${enc ? ' (dia do encontro)' : ''}`}>
              {Number(d.slice(8))}
            </button>
          );
        })}
      </div>
      <div className="fx-cal__resumo">
        <div className={chegada ? 'on' : ''}><span>Chegada</span><b>{chegada ? diaCurto(chegada) : 'toque no dia'}</b></div>
        <div className={saida ? 'on' : ''}><span>Saída</span><b>{saida ? diaCurto(saida) : chegada ? 'toque no dia' : '—'}</b></div>
      </div>
      {e && <p className="fx-cal__leg"><i aria-hidden="true" /> dias do encontro</p>}
    </div>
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
