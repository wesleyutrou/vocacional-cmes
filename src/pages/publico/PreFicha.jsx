// Ficha 2 (pré-ficha), pelo link pessoal: UMA pergunta por tela, no clima da Ficha 1.
// Respostas de escolha avançam sozinhas. Todas as perguntas são obrigatórias (decisão do Frei Douglas, 17/12/2026):
// não há "Pular"; o Seguir avisa o que falta e o envio volta à primeira pergunta sem resposta.
// Chegada e saída: só os dias da janela da origem (src/lib/janela.js; o banco também confere).
// Chegada: contribuição (pagar agora ou depois), "sabe chegar?", de onde vem, calendário de chegada e saída
// e o horário previsto de cada um. O rascunho fica só nesta aba (sessionStorage) e some ao enviar.
import PixBox from '../../components/PixBox.jsx';
import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { supabase, enviarArquivo } from '../../lib/supabase.js';
import { CHEGADAS, PASTORAL, dt, primeiroNome } from '../../lib/config.js';
import { reduzir, lerComoUrl, paraArquivo } from '../../lib/arquivo.js';
import { janelaEncontro, dentroDaJanela } from '../../lib/janela.js';

const FALTA = 'Falta responder esta pergunta.';

const ESC = ['Completo', 'Cursando', 'Desistiu', 'Não fez'];
const HORAS = ['7h', '8h', '9h', '10h', '11h', '12h', '13h', '14h', '15h', '16h', '17h', '18h', '19h', '20h', '21h'];
const digitos = (s) => (s || '').replace(/\D/g, '');
// os marcadores de config.js só aparecem depois de trocados pelo valor de verdade
const definido = (v) => v && !/TROCAR|0000-0000/.test(v);
const TEMPO_LIVRE = ['Ler', 'Ouvir música', 'Tocar um instrumento', 'Cantar', 'Correr ou caminhar', 'Jogar bola', 'Academia', 'Filmes e séries', 'Videogame', 'Cozinhar', 'Desenhar ou pintar', 'Fotografar', 'Passear com os amigos', 'Natureza e trilhas', 'Outro'];
const reais = (v) => `R$ ${Number(v).toFixed(2).replace('.', ',')}`;

// CPF de verdade: os dois dígitos verificadores batem (e não é tudo igual, como 111.111.111-11)
export function cpfValido(v) {
  const d = digitos(v);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const dv = (n) => { let s = 0; for (let k = 0; k < n; k++) s += Number(d[k]) * (n + 1 - k); const r = (s * 10) % 11; return r === 10 ? 0 : r; };
  return dv(9) === Number(d[9]) && dv(10) === Number(d[10]);
}
// rota no Google Maps: com partida (aeroporto, rodoviária) ou, sem ela, a partir de onde o celular está
const rota = (destino, partida, modo) => `https://www.google.com/maps/dir/?api=1${partida ? `&origin=${encodeURIComponent(partida)}` : ''}&destination=${encodeURIComponent(destino)}${modo ? `&travelmode=${modo}` : ''}`;
const waze = (q) => `https://waze.com/ul?q=${encodeURIComponent(q)}&navigate=yes`;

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

  const nome = primeiroNome(info.nome_completo || info.nome);
  const e = info.encontro;
  const vespera = e ? somar(e.inicio, -1) : '';
  const janela = janelaEncontro(e, info.uf);
  // fora do período: chega depois da véspera (o ideal é chegar até a noite anterior) ou vai embora antes do fim
  // (se a janela da origem não permite chegar na véspera, chegar no 1º dia não é atraso)
  const vesperaPode = !janela || janela.chegadas.includes(vespera);
  const fora = !!(e && f.chegada_data && f.saida_data && ((vesperaPode && f.chegada_data > vespera) || f.saida_data < e.fim));
  const vem = f.presenca === 'sim';
  const valor = e?.valor || PASTORAL.contribuicao.valor;
  const origem = CHEGADAS.find((c) => c.id === f.como_chega);
  const pix = definido(PASTORAL.pix) ? PASTORAL.pix : '';

  // cada passo = uma pergunta. tipo: opcoes (avança sozinho) | texto | multi | livre
  const T = (sec, k, pergunta, props = {}) => ({ sec, k, pergunta, tipo: 'texto', ...props });
  const O = (sec, k, pergunta, ops, props = {}) => ({ sec, k, pergunta, tipo: 'opcoes', ops: ops.map((o) => (Array.isArray(o) ? o : [o, o])), ...props });
  const passos = [
    { abertura: true },
    O('Seu encontro', 'presenca', 'Você vem ao encontro?', [['sim', 'Vou participar'], ['nao', 'Não poderei ir']],
      { ajuda: e ? `${e.titulo} · ${dt(e.inicio)} a ${dt(e.fim)}` : '' }),
    f.presenca === 'nao' && O('Seu encontro', 'motivo_ausencia', 'Que pena! O que impede você de vir desta vez?', ['Trabalho', 'Estudos', 'Saúde', 'Família', 'Custo da viagem', 'Outro']),
    f.presenca === 'nao' && f.motivo_ausencia && T('Seu encontro', 'motivo_ausencia_detalhe', f.motivo_ausencia === 'Outro' ? 'Conte o motivo, por favor.' : 'Quer contar um pouco mais?', {
      valida: () => (!(f.motivo_ausencia_detalhe || '').trim() ? 'Escreva o motivo, mesmo que em poucas palavras.' : ''),
      ajuda: 'Assim a equipe entende e pode pensar com você no próximo encontro.' }),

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
      sec: 'Contribuição', pergunta: pix ? 'Faça o PIX e anexe o comprovante.' : 'Anexe o comprovante do PIX.', tipo: 'livre',
      valida: () => (!comp ? 'Anexe o comprovante. Se ainda não pagou, toque em Voltar e escolha “Vou pagar depois”.' : ''),
      corpo: (
        <>
          {pix ? <PixBox valor={valor} /> : <p className="fx-texto fx-texto--leve">Se ainda não tem a chave PIX, peça no mesmo WhatsApp que te enviou este link.</p>}
          <label className="fx-arquivo">
            <input type="file" accept="image/*,application/pdf" onChange={escolherComprovante} />
            <span>{comp ? `✓ ${comp.nome} · toque para trocar` : 'Toque para anexar o comprovante (foto ou PDF)'}</span>
          </label>
        </>
      ),
    },
    vem && f.pagar_agora === 'nao' && {
      sec: 'Contribuição', pergunta: 'Tudo bem.', tipo: 'livre',
      corpo: (
        <>
          <p className="fx-texto">Quando fizer o pagamento, envie o comprovante para o <b>mesmo WhatsApp do vocacional</b> que te mandou este link. A equipe confirma o recebimento.</p>
          {pix ? <><p className="fx-texto fx-texto--leve">Guarde os dados do Pix (a equipe também vai te mandar pelo WhatsApp):</p><PixBox valor={valor} /></> : <p className="fx-texto fx-texto--leve">A equipe vai te mandar a chave Pix pelo WhatsApp.</p>}
        </>
      ),
    },

    vem && O('Como chegar', 'sabe_chegar', 'Você sabe chegar ao nosso sítio?', [['sim', 'Sei, sim'], ['nao', 'Não, preciso de ajuda']],
      { ajuda: `O sítio fica em ${PASTORAL.enderecoSitio}.` }),
    vem && f.sabe_chegar === 'nao' && O('Como chegar', 'como_chega', 'De onde você está vindo?', CHEGADAS.map((c) => [c.id, c.nome]),
      { ajuda: 'Assim a gente te orienta certinho a partir daí.' }),
    vem && f.sabe_chegar === 'nao' && origem && {
      sec: 'Como chegar', pergunta: origem.id === 'carro' ? 'Vamos te orientar no caminho de carro.' : `Vamos te orientar a partir de ${origem.id === 'sp' ? 'São Paulo' : origem.nome}.`, tipo: 'livre',
      corpo: (
        <>
          <p className="fx-texto fx-texto--leve">Endereço: {PASTORAL.enderecoSitio}</p>
          {origem.partida && <p className="fx-texto fx-texto--leve">A rota já sai do {origem.nome.replace(/^Aeroporto/, 'aeroporto').replace(/^Rodoviária/, 'terminal')} até o sítio.</p>}
          <div className="fx-rotas">
            {origem.partida ? (
              <>
                <a className="fx-chip" href={rota(PASTORAL.enderecoMapa, origem.partida, 'transit')} target="_blank" rel="noreferrer">Rota de ônibus e metrô no Google Maps</a>
                <a className="fx-chip" href={rota(PASTORAL.enderecoMapa, origem.partida, 'driving')} target="_blank" rel="noreferrer">Rota de carro ou aplicativo</a>
              </>
            ) : (
              <>
                <a className="fx-chip" href={rota(PASTORAL.enderecoMapa, '', origem.id === 'sp' ? 'transit' : 'driving')} target="_blank" rel="noreferrer">Abrir a rota no Google Maps</a>
                <a className="fx-chip" href={waze(PASTORAL.enderecoMapa)} target="_blank" rel="noreferrer">Abrir no Waze</a>
              </>
            )}
          </div>
          {origem.video
            ? <a className="fx-seguir fx-link" href={origem.video} target="_blank" rel="noreferrer">▶ Ver o vídeo do caminho</a>
            : <p className="fx-texto fx-texto--leve">Em breve, aqui também vai ter um vídeo mostrando o caminho a partir daí.</p>}
          {!['carro', 'sp'].includes(origem.id) && <div className="fx-nota fx-nota--aviso">Evite chegar à noite na rodoviária ou no aeroporto: pode não haver transporte até o sítio.</div>}
        </>
      ),
    },

    vem && {
      sec: 'Datas', pergunta: 'Em que dia você chega e em que dia vai embora?', tipo: 'livre',
      ajuda: !janela ? '' : !janela.conhecida ? 'A chegada pode ser a partir da quinta-feira e a saída é até a segunda-feira.'
        : janela.perto ? 'Como você mora perto, a chegada é na sexta-feira e a saída no domingo, nos dias do encontro.'
          : 'Para quem vem de outro estado, a chegada pode ser na quinta-feira e a saída é até a segunda-feira.',
      valida: () => (!f.chegada_data ? 'Toque no dia em que você chega.' : !f.saida_data ? 'Agora toque no dia em que você vai embora.'
        : !dentroDaJanela(janela, f.chegada_data, f.saida_data) ? 'Escolha a chegada e a saída entre os dias liberados no calendário.' : ''),
      corpo: (
        <>
          <Calendario e={e} janela={janela} chegada={f.chegada_data} saida={f.saida_data} onChange={(c, s) => { setF((x) => ({ ...x, chegada_data: c, saida_data: s })); setErro(''); }} onAviso={setErro} />
          {fora && <div className="fx-nota fx-nota--aviso">{f.chegada_data > vespera ? 'Você vai chegar depois da véspera do encontro' : 'Você vai embora antes do fim do encontro'}. Tudo bem: o seu acompanhador vai ser avisado, para combinar com você.</div>}
        </>
      ),
    },
    vem && f.chegada_data && O('Datas', 'hora_chegada', `Que horas, mais ou menos, você chega ${noDia(f.chegada_data)}?`, [...HORAS, 'Ainda não sei'],
      { grade: true, ajuda: 'É só uma previsão, para os freis se organizarem.' }),
    vem && f.saida_data && O('Datas', 'hora_saida', `E que horas, mais ou menos, você sai ${noDia(f.saida_data)}?`, [...HORAS, 'Ainda não sei'], { grade: true }),

    O('Estudos e trabalho', 'ens_fundamental', 'Ensino fundamental', ESC),
    O('Estudos e trabalho', 'ens_medio', 'Ensino médio', ESC),
    O('Estudos e trabalho', 'ens_superior', 'Ensino superior', ESC),
    ['Completo', 'Cursando', 'Desistiu'].includes(f.ens_superior) && T('Estudos e trabalho', 'graduacao', 'Qual curso de graduação?'),
    T('Estudos e trabalho', 'cursos', 'Fez algum curso extracurricular?', { placeholder: 'Ex.: informática, música… ou “nenhum”' }),
    O('Estudos e trabalho', 'trabalha', 'Você trabalha ou já trabalhou com carteira assinada?', ['Sim', 'Não']),
    f.trabalha === 'Sim' && T('Estudos e trabalho', 'trabalho_profissao', 'Em qual profissão?', { placeholder: 'Ex.: auxiliar administrativo' }),
    f.trabalha === 'Sim' && T('Estudos e trabalho', 'trabalho_tempo', 'Por quanto tempo?', { placeholder: 'Ex.: 2 anos' }),

    T('Família', 'pai_nome', 'Qual o nome do seu pai?', { autoCapitalize: 'words' }),
    T('Família', 'pai_idade', 'Qual a idade dele?', { inputMode: 'numeric' }),
    T('Família', 'pai_profissao', 'Qual a formação e a profissão dele?'),
    T('Família', 'mae_nome', 'Qual o nome da sua mãe?', { autoCapitalize: 'words' }),
    T('Família', 'mae_idade', 'Qual a idade dela?', { inputMode: 'numeric' }),
    T('Família', 'mae_profissao', 'Qual a formação e a profissão dela?'),
    T('Família', 'irmaos', 'Quantos irmãos você tem?', { inputMode: 'numeric', placeholder: '0 se for filho único' }),
    digitos(f.irmaos) && f.irmaos !== '0' && T('Família', 'posicao', 'Qual a sua posição entre os irmãos?', { placeholder: 'Ex.: 1º, o mais velho' }),
    O('Família', 'familia_igreja', 'Sua família frequenta a Igreja?', ['Sim', 'Às vezes', 'Não']),
    ['Sim', 'Às vezes'].includes(f.familia_igreja) && O('Família', 'familia_participa', 'Eles participam de alguma pastoral ou movimento?', ['Sim', 'Não']),
    ['Sim', 'Às vezes'].includes(f.familia_igreja) && f.familia_participa === 'Sim' && T('Família', 'familia_pastorais', 'Qual pastoral ou movimento?', { placeholder: 'Ex.: catequese, ECC, RCC…' }),
    f.familia_igreja === 'Não' && O('Família', 'familia_fe', 'Sua família tem outra fé, ou nenhuma?', ['Outra religião', 'Nenhuma religião', 'Não sei dizer']),
    f.familia_igreja === 'Não' && f.familia_fe === 'Outra religião' && T('Família', 'familia_fe_qual', 'Qual religião?'),

    T('Vida cristã', 'paroquia', 'Qual a sua paróquia?'),
    T('Vida cristã', 'diocese', 'E a diocese?'),
    O('Vida cristã', 'sacr_batismo', 'Você é batizado?', ['Sim', 'Não']),
    O('Vida cristã', 'sacr_comunhao', 'Já fez a Primeira Comunhão?', ['Sim', 'Não']),
    O('Vida cristã', 'sacr_crisma', 'Já é crismado?', ['Sim', 'Não']),
    T('Vida cristã', 'caminhada_anos', 'Há quantos anos você caminha na Igreja?', { inputMode: 'numeric', placeholder: 'Ex.: 5', mascara: (v) => digitos(v).slice(0, 2), ajuda: 'Só o número de anos, mais ou menos.' }),
    O('Vida cristã', 'participa_pastoral', 'Você participa de alguma pastoral ou movimento?', ['Sim', 'Não']),
    f.participa_pastoral === 'Sim' && T('Vida cristã', 'pastoral_qual', 'Qual pastoral ou movimento?', { placeholder: 'Ex.: grupo de jovens, coroinhas, RCC…' }),
    O('Vida cristã', 'outra_religiao', 'Você já pertenceu a outra religião?', ['Não', 'Sim']),
    f.outra_religiao === 'Sim' && T('Vida cristã', 'outra_religiao_qual', 'Qual religião?'),
    O('Vida cristã', 'acomp_outra', 'Já fez acompanhamento vocacional em outra congregação?', ['Não', 'Sim']),
    f.acomp_outra === 'Sim' && T('Vida cristã', 'acomp_outra_qual', 'Em qual congregação?'),
    O('Vida cristã', 'deseja_padre', 'Você deseja ser padre?', ['Sim', 'Não', 'Ainda não sei']),

    O('Saúde', 'usa_medicamento', 'Você usa algum medicamento contínuo?', ['Não', 'Sim']),
    f.usa_medicamento === 'Sim' && T('Saúde', 'medicamento_qual', 'Qual medicamento?', { valida: () => (!(f.medicamento_qual || '').trim() ? 'Escreva qual medicamento, por favor.' : '') }),
    O('Saúde', 'tem_restricao', 'Tem alguma alergia ou restrição alimentar?', ['Não', 'Sim']),
    f.tem_restricao === 'Sim' && T('Saúde', 'restricao_qual', 'Quais?', { placeholder: 'Ex.: lactose, amendoim…', valida: () => (!(f.restricao_qual || '').trim() ? 'Escreva quais, por favor.' : '') }),
    O('Esporte e lazer', 'pratica_esporte', 'Você pratica algum esporte?', ['Sim', 'Não']),
    f.pratica_esporte === 'Sim' && T('Esporte e lazer', 'esporte', 'Qual esporte?', { placeholder: 'Ex.: futebol, vôlei, corrida…' }),
    { sec: 'Esporte e lazer', k: 'tempo_livre', pergunta: 'O que você gosta de fazer no seu tempo livre?', tipo: 'multi', ops: TEMPO_LIVRE,
      ajuda: 'Pode marcar quantas quiser.' },
    (f.tempo_livre || []).includes('Outro') && T('Esporte e lazer', 'tempo_livre_outro', 'O que mais você gosta de fazer?'),

    T('Termo', 'cpf', 'Qual o seu CPF?', { inputMode: 'numeric', autoComplete: 'off', placeholder: '000.000.000-00', mascara: mascaraCpf,
      valida: () => (digitos(f.cpf).length !== 11 ? 'Confira o CPF: são 11 números.' : !cpfValido(f.cpf) ? 'Esse CPF não existe. Confira os números, por favor.' : '') }),
    { sec: 'Termo', pergunta: nome ? `Falta só isto, ${nome}.` : 'Falta só isto.', tipo: 'livre', ultimo: true,
      valida: () => (!f.consentimento ? 'Para enviar, é preciso autorizar o uso dos dados no acompanhamento vocacional.'
        : !['sim', 'nao'].includes(f.imagem) ? 'Responda se autoriza ou não o uso da sua imagem.' : ''),
      corpo: (
        <>
          <label className="fx-check"><input type="checkbox" checked={!!f.consentimento} onChange={(ev) => put('consentimento', ev.target.checked)} /><span>Fui orientado sobre o tratamento dos meus dados pessoais e autorizo seu uso para o acompanhamento vocacional, conforme a LGPD (Lei 13.709/18).</span></label>
          <p className="fx-texto fx-texto--leve" style={{ marginTop: 6 }}>Você autoriza o uso da sua imagem em materiais e redes sociais do Instituto?</p>
          <div className="fx-opcoes" role="group" aria-label="Uso da imagem">
            {[['sim', 'Sim, autorizo'], ['nao', 'Não autorizo']].map(([v, t]) => <button type="button" key={v} className={'fx-opcao' + (f.imagem === v ? ' on' : '')} aria-pressed={f.imagem === v} onClick={() => setF((x) => ({ ...x, imagem: v, autoriza_imagem: v === 'sim' }))}>{t}</button>)}
          </div>
        </>
      ) },
  ].filter(Boolean);
  const n = Math.min(i, passos.length - 1);
  const p = passos[n];
  const daSecao = passos.filter((x) => x.sec && x.sec === p.sec);
  const posSecao = daSecao.indexOf(p) + 1;

  // o que falta responder num passo ('' = respondido). "Ainda não sei", "Não", "nenhum" contam como resposta.
  function falta(q) {
    if (!q || q.abertura) return '';
    const m = q.valida?.();
    if (m) return m;
    if (q.tipo === 'texto' && !(f[q.k] || '').trim()) return FALTA;
    if (q.tipo === 'multi' && !(f[q.k] || []).length) return 'Escolha pelo menos uma opção.';
    if (q.tipo === 'opcoes' && !f[q.k]) return FALTA;
    return '';
  }

  async function enviar() {
    // nunca envia ficha parcial: volta à primeira pergunta sem resposta
    const k = passos.findIndex((q) => falta(q));
    if (k >= 0 && k !== n) { setI(k); setTimeout(() => setErro(falta(passos[k])), 0); return; }
    setEnviando(true);
    try {
      const pagaAgora = vem && f.pagar_agora === 'sim';
      const arquivo = !pagaAgora ? null : comp?.arquivo || (comp?.url ? paraArquivo(comp.url, /pdf/.test(comp.url.slice(0, 40)) ? 'comprovante.pdf' : 'comprovante.jpg') : null);
      const comprovante_path = arquivo ? await enviarArquivo('comprovantes', arquivo, 'pre-ficha/') : null;
      const tempoLivre = [...(f.tempo_livre || []).filter((x) => x !== 'Outro'), (f.tempo_livre || []).includes('Outro') && (f.tempo_livre_outro || '').trim()].filter(Boolean).join(', ') || f.hobby || '';
      const quando = (d, h) => (d ? `${diaCurto(d)}${h && h !== 'Ainda não sei' ? `, por volta das ${h}` : ', horário a confirmar'}` : null);
      const dados = {
        ...f,
        presenca: vem,
        como_chega: vem && f.sabe_chegar === 'nao' ? f.como_chega || null : null,
        chegada: vem ? quando(f.chegada_data, f.hora_chegada) : null,
        saida: vem ? quando(f.saida_data, f.hora_saida) : null,
        comprovante_path,
        fora_periodo: vem ? fora : false,
        // resumos nos nomes de sempre (ficha do acompanhador e folha impressa)
        pratica_familia: [f.familia_igreja, f.familia_participa === 'Sim' ? f.familia_pastorais && `Pastoral: ${f.familia_pastorais}` : f.familia_participa === 'Não' && 'Sem pastoral ou movimento', f.familia_igreja === 'Não' && f.familia_fe, f.familia_fe === 'Outra religião' && f.familia_fe_qual].filter(Boolean).join(' · ') || null,
        sacramentos: [['Batismo', f.sacr_batismo], ['1ª Comunhão', f.sacr_comunhao], ['Crisma', f.sacr_crisma]].filter(([, r]) => r === 'Sim').map(([s]) => s),
        caminhada: f.caminhada_anos ? `${f.caminhada_anos} ${f.caminhada_anos === '1' ? 'ano' : 'anos'}` : null,
        medicamento: f.usa_medicamento === 'Sim' ? f.medicamento_qual : f.usa_medicamento || null,
        alergias: f.tem_restricao === 'Sim' ? f.restricao_qual : f.tem_restricao || null,
        trabalho: f.trabalha === 'Sim' ? [f.trabalho_profissao, f.trabalho_tempo && `por ${f.trabalho_tempo}`].filter(Boolean).join(', ') || f.trabalho || null : null,
        pastoral: f.participa_pastoral === 'Sim' ? f.pastoral_qual || 'Sim' : f.participa_pastoral === 'Não' ? 'Não' : f.pastoral || null,
        esporte: f.pratica_esporte === 'Sim' ? f.esporte || 'Sim' : f.pratica_esporte === 'Não' ? null : f.esporte || null,
        hobby: tempoLivre || null,
        hobbies: [f.pratica_esporte === 'Sim' && `Esporte: ${f.esporte || 'sim'}`, tempoLivre && `Tempo livre: ${tempoLivre}`].filter(Boolean).join(' · ') || null,
      };
      const { data, error } = await supabase.rpc('enviar_pre_ficha', { p_token: token, p_dados: dados });
      if (error || !data) throw error || new Error('link');
      try { sessionStorage.removeItem(chave); } catch { /* nada a limpar */ }
      setOk(true); window.scrollTo(0, 0);
    } catch (err) {
      if (/período permitido/.test(err?.message || '')) {
        const k = passos.findIndex((q) => q.sec === 'Datas');
        if (k >= 0) setI(k);
        setTimeout(() => setErro('As datas de chegada e saída estão fora dos dias permitidos. Escolha de novo no calendário.'), 0);
      } else setErro('Não foi possível enviar agora. Suas respostas continuam aqui: confira a conexão e tente de novo.');
    }
    finally { setEnviando(false); }
  }
  function seguir(ev) {
    ev?.preventDefault();
    const msg = falta(p);
    if (msg) return setErro(msg);
    if (p.ultimo) return enviar();
    setI(n + 1);
  }

  if (ok) return (
    <Moldura>
      <div className="fx-fim">
        <img className="fx-fim__logo" src="./logo-instituto.png" alt="Logo do Instituto Carmelitas Mensageiros do Espírito Santo" width="223" height="996" />
        {vem && <p className="fx-selo">✓ Presença confirmada</p>}
        <h1 className="fx-fim__titulo">{vem ? 'Esperamos você' : 'Obrigado'}{nome ? `, ${nome}` : ''}.</h1>
        <p className="fx-fim__texto">{vem ? (e ? `Até ${diaCurto(e.inicio)}, no sítio dos freis, em São Paulo.` : 'Até o encontro, no sítio dos freis, em São Paulo.') : 'Recebemos sua resposta. A equipe vocacional vai falar com você.'}<br /><span className="fx-fim__oracao">Estamos rezando por você!</span></p>
        {vem && (f.pagar_agora === 'nao' || (f.sabe_chegar === 'nao' && origem?.video)) && (
          <div className="fx-fim__rodape">
            {f.sabe_chegar === 'nao' && origem?.video && <a className="fx-link" href={origem.video} target="_blank" rel="noreferrer">▶ Ver o vídeo do caminho</a>}
            {f.pagar_agora === 'nao' && <p className="fx-fim__lembrete">Lembrete: envie o comprovante da contribuição pelo WhatsApp do vocacional.</p>}
            {f.pagar_agora === 'nao' && pix && <PixBox valor={valor} />}
          </div>
        )}
      </div>
    </Moldura>
  );

  // escolha única sem resposta ainda: sem botão "Seguir" (tocar na opção já avança)
  const semSeguir = p.tipo === 'opcoes' && !f[p.k];

  return (
    <Moldura progresso={n / (passos.length - 1)}>
      <form key={n} className="fx-passo" onSubmit={seguir} noValidate>
        {p.abertura ? (
          <>
            <p className="fx-bloco">Ficha 2 · antes do encontro</p>
            <h1 className="fx-pergunta">A Paz de Jesus{nome ? `, ${nome}` : ''}!</h1>
            <p className="fx-texto">Sua inscrição foi aprovada. Agora, algumas perguntas rápidas, uma de cada vez, para cuidarmos da sua chegada e o frei conhecer você melhor.</p>
            <div className="fx-nota fx-nota--aviso"><b>Lembre-se:</b> nossos encontros acontecem no <b>sítio dos freis, em São Paulo, capital</b> (Zona Sul). Esteja ciente disso antes de confirmar a sua presença.</div>
            {info.ja_enviou && <div className="fx-nota">Você já enviou esta ficha. Se enviar de novo, as respostas serão atualizadas.</div>}
          </>
        ) : (
          <>
            <p className="fx-bloco">{p.sec}{daSecao.length > 1 ? ` · ${posSecao} de ${daSecao.length}` : ''}</p>
            {p.antes}
            <h1 className="fx-pergunta">{p.pergunta}</h1>
            {p.ajuda && p.tipo !== 'texto' && <p className="fx-ajuda">{p.ajuda}</p>}
            {p.tipo === 'opcoes' && (
              <div className={(p.grade ? 'fx-horas' : 'fx-opcoes') + (erro ? ' fx-falta' : '')} role="group" aria-label={p.pergunta}>
                {p.ops.map(([v, t]) => <button type="button" key={v} className={(p.grade ? 'fx-chip' : 'fx-opcao') + (f[p.k] === v ? ' on' : '')} aria-pressed={f[p.k] === v} onClick={() => escolher(p.k, v)}>{t}</button>)}
              </div>
            )}
            {p.tipo === 'texto' && (
              <input className="fx-i" autoFocus aria-invalid={!!erro} value={f[p.k] || ''} aria-label={p.pergunta} enterKeyHint="next"
                onChange={(ev) => put(p.k, p.mascara ? p.mascara(ev.target.value) : ev.target.value)}
                inputMode={p.inputMode} autoCapitalize={p.autoCapitalize} autoComplete={p.autoComplete || 'off'} placeholder={p.placeholder || ''} />
            )}
            {p.ajuda && p.tipo === 'texto' && <p className="fx-ajuda">{p.ajuda}</p>}
            {p.tipo === 'multi' && (
              <div className={'fx-chips' + (erro ? ' fx-falta' : '')} role="group" aria-label={p.pergunta}>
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
            {p.ultimo
              ? <button className="fx-seguir" disabled={enviando}>{enviando ? 'Enviando…' : 'Enviar minha ficha'}</button>
              : !semSeguir && <button className="fx-seguir">{p.abertura ? 'Começar' : 'Seguir'}</button>}
          </div>
        </div>
      </form>
    </Moldura>
  );
}

// Calendário de chegada e saída, como em app de hospedagem: toca o dia que chega, depois o dia que vai embora.
// Mostra os dias do encontro marcados e libera só os dias da janela da origem (chegada e saída).
function Calendario({ e, janela, chegada, saida, onChange, onAviso }) {
  const hoje = iso(new Date());
  const pode = janela ? [...janela.chegadas, ...janela.saidas] : null;
  const de = pode ? pode.reduce((x, y) => (y < x ? y : x)) : hoje;
  const ate = pode ? pode.reduce((x, y) => (y > x ? y : x)) : somar(hoje, 90);
  const [mes, setMes] = useState(() => (chegada || (e ? e.inicio : hoje)).slice(0, 7));
  const [a, m] = mes.split('-').map(Number);
  const primeiro = new Date(a, m - 1, 1);
  const dias = new Date(a, m, 0).getDate();
  const cel = [...Array(primeiro.getDay()).fill(null), ...Array.from({ length: dias }, (_, k) => iso(new Date(a, m - 1, k + 1)))];
  const mover = (d) => { const x = new Date(a, m - 1 + d, 1); setMes(iso(x).slice(0, 7)); };
  const podeVoltar = iso(new Date(a, m - 1, 0)) >= de;
  const podeIr = iso(new Date(a, m, 1)) <= ate;
  // 1º toque: o dia que chega (só os de chegada); 2º toque: o dia que vai embora (só os de saída, depois da chegada)
  const ehChegada = (d) => !janela || janela.chegadas.includes(d);
  const ehSaida = (d) => !janela || janela.saidas.includes(d);
  function tocar(d) {
    if (chegada && !saida && d > chegada && ehSaida(d)) return onChange(chegada, d);
    if (ehChegada(d)) return onChange(d, '');
    onAviso?.('Primeiro toque no dia em que você chega.');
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
          const fora = pode ? !pode.includes(d) || d < hoje : d < de || d > ate;
          const enc = e && d >= e.inicio && d <= e.fim;
          const vesp = e && d === somar(e.inicio, -1);
          const dow = deIso(d).getDay();
          const cls = ['fx-cal__dia', enc && 'enc', vesp && 'vesp', dow === 0 && 'dom', dow === 6 && 'sab', d === chegada && 'ini', d === saida && 'fim', chegada && saida && d > chegada && d < saida && 'meio'].filter(Boolean).join(' ');
          return (
            <button type="button" key={k} className={cls} disabled={fora} onClick={() => tocar(d)}
              aria-pressed={d === chegada || d === saida} aria-label={`${diaCurto(d)}${enc ? ' (dia do encontro)' : vesp ? ' (véspera: o ideal é chegar até a noite)' : ''}`}>
              {Number(d.slice(8))}
            </button>
          );
        })}
      </div>
      <div className="fx-cal__resumo">
        <div className={chegada ? 'on' : ''}><span>Chegada</span><b>{chegada ? diaCurto(chegada) : 'toque no dia'}</b></div>
        <div className={saida ? 'on' : ''}><span>Saída</span><b>{saida ? diaCurto(saida) : chegada ? 'toque no dia' : '—'}</b></div>
      </div>
      {e && <p className="fx-cal__leg"><span><i aria-hidden="true" /> dias do encontro</span><span><i className="vesp" aria-hidden="true" /> chegada ideal, até a noite</span></p>}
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
