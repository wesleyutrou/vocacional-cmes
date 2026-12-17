// Inscrição (Ficha 1 do Frei Alex) no clima do filme: uma pergunta por tela, letra grande e calma, e fotos reais das
// casas como respiro entre os blocos. As perguntas são exatamente as da Ficha 1; "como conheceu" é opcional e fica no fim.
// Os dados gravados são os mesmos de antes (tabela inscricoes) e caem na pré-triagem da equipe. O rascunho fica só
// nesta aba (sessionStorage), para voltar ou recarregar sem perder nada; some ao enviar.
import { useEffect, useRef, useState } from 'react';
import { ConfettiSubmitButton } from '../../components/ui/confetti-submit-button.jsx';
import { supabase, enviarArquivo, idade } from '../../lib/supabase.js';
import { COMO_CONHECEU } from '../../lib/config.js';

const UFS = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ');
const primeiro = (n) => (n || '').trim().split(/\s+/)[0] || '';
const digitos = (s) => (s || '').replace(/\D/g, '');
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const CONFETE = ['#7e5a2a', '#a07a45', '#d9b77a', '#5c4220', '#c2611f'];
const RASCUNHO = 'cmes-ficha1';
const VAZIO = { nome: '', nascimento: '', cidade: '', uf: '', email: '', redes: '', vocacao_regressa: '', regressa_detalhe: '',
  ensino_medio: '', ciente: false, whatsapp: '', como_conheceu: '', consentimento: false, autoriza_imagem: false };

// (11) 98765-4321 ou (11) 3456-7890, enquanto digita
function mascaraWhats(v) {
  const d = digitos(v).slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : '';
  const ddd = d.slice(0, 2), r = d.slice(2);
  if (r.length <= 4) return `(${ddd}) ${r}`;
  const corte = r.length === 9 ? 5 : 4;
  return `(${ddd}) ${r.slice(0, corte)}-${r.slice(corte)}`;
}

// a foto escolhida vira um JPEG de até 1000 px: sobe leve no 4G e cabe no rascunho da aba
function reduzir(file) {
  return new Promise((ok, falha) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, 1000 / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      ok(c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => { URL.revokeObjectURL(url); falha(new Error('imagem')); };
    img.src = url;
  });
}
const paraArquivo = (dataUrl) => {
  const [cab, b64] = dataUrl.split(',');
  const bin = atob(b64), u = new Uint8Array(bin.length);
  for (let k = 0; k < bin.length; k++) u[k] = bin.charCodeAt(k);
  return new File([u], 'rosto.jpg', { type: cab.match(/:(.*?);/)?.[1] || 'image/jpeg' });
};

function lerRascunho() {
  try { const r = JSON.parse(sessionStorage.getItem(RASCUNHO) || 'null'); if (r && r.f) return r; } catch { /* rascunho ilegível: começa limpo */ }
  return null;
}

// as fotos reais das casas, entre um bloco e outro
const CASAS = {
  aspirantado: { src: './img/casas/aspirantado.webp', leg: 'Convento Santo Elias · Parelheiros, SP', alt: 'Convento Santo Elias, casa do aspirantado, em Parelheiros, São Paulo' },
  postulantado: { src: './img/casas/postulantado.webp', leg: 'Convento Santa Teresa · Barretos, SP', alt: 'Convento Santa Teresa, casa do postulantado, em Barretos, São Paulo' },
  noviciado: { src: './img/casas/noviciado.webp', leg: 'Casa do noviciado · Parelheiros, SP', alt: 'Casa do noviciado, com alpendre em arcos de pedra, em Parelheiros, São Paulo' },
};

export default function Inscricao() {
  const salvo = useRef(lerRascunho()).current;
  const [f, setF] = useState(() => ({ ...VAZIO, ...(salvo?.f || {}) }));
  const [i, setI] = useState(() => salvo?.i || 0);
  const [foto, setFoto] = useState(() => salvo?.foto || ''); // a foto, como data URL (JPEG reduzido)
  const [erro, setErro] = useState('');
  const [envio, setEnvio] = useState('idle');
  const [ok, setOk] = useState(false);
  const campo = useRef(null);
  const put = (k, v) => { setF((x) => ({ ...x, [k]: v })); setErro(''); };
  const set = (k) => (e) => put(k, e.target.type === 'checkbox' ? e.target.checked : e.target.value);
  const nome1 = primeiro(f.nome);
  const anos = idade(f.nascimento);

  useEffect(() => { setErro(''); const t = setTimeout(() => campo.current?.focus({ preventScroll: true }), 80); window.scrollTo(0, 0); return () => clearTimeout(t); }, [i]);
  useEffect(() => {
    if (ok) return;
    try { sessionStorage.setItem(RASCUNHO, JSON.stringify({ f, i, foto })); }
    catch { try { sessionStorage.setItem(RASCUNHO, JSON.stringify({ f, i })); } catch { /* sem armazenamento: segue sem rascunho */ } }
  }, [f, i, foto, ok]);

  async function escolherFoto(e) {
    const fl = e.target.files?.[0];
    e.target.value = '';
    if (!fl) return;
    if (!/^image\//.test(fl.type)) return setErro('Esse arquivo não parece uma foto. Escolha uma imagem do seu rosto.');
    try { setFoto(await reduzir(fl)); setErro(''); }
    catch { setErro('Não conseguimos abrir essa foto. Tente outra, de preferência JPG ou PNG.'); }
  }

  // cada passo: uma pergunta (ou uma pausa com a foto de uma casa), o campo e a checagem antes de seguir
  const passos = [
    { bloco: 'Sobre você', pergunta: 'Que bom ter você aqui. Para começar, qual é o seu nome completo?',
      campo: <input ref={campo} className="fx-i" value={f.nome} onChange={set('nome')} autoComplete="name" autoCapitalize="words" enterKeyHint="next" placeholder="Nome e sobrenome" aria-label="Nome completo" />,
      checa: () => (!f.nome.trim() ? 'Escreva o seu nome, por favor.' : f.nome.trim().split(/\s+/).length < 2 ? 'Falta o sobrenome. Pode escrever o nome completo?' : '') },
    { bloco: 'Sobre você', pergunta: `Prazer, ${nome1}. Quando você nasceu?`,
      campo: (
        <>
          <input ref={campo} className="fx-i" type="date" value={f.nascimento} onChange={set('nascimento')} autoComplete="bday" max={new Date().toISOString().slice(0, 10)} min="1930-01-01" aria-label="Data de nascimento" />
          {anos != null && anos > 0 && anos < 100 && <p className="fx-ajuda">Idade: <b>{anos} anos</b>.</p>}
        </>
      ),
      checa: () => (!f.nascimento ? 'Escolha a data de nascimento.' : anos == null || anos < 1 || anos > 99 ? 'Confira a data: parece que algo não bateu.' : '') },
    { bloco: 'Sobre você', pergunta: 'Em que cidade você mora?',
      campo: (
        <div className="fx-linha">
          <input ref={campo} className="fx-i" value={f.cidade} onChange={set('cidade')} placeholder="Cidade" autoComplete="address-level2" autoCapitalize="words" enterKeyHint="next" aria-label="Cidade" />
          <select className="fx-i fx-uf" value={f.uf} onChange={set('uf')} autoComplete="address-level1" aria-label="Estado (UF)"><option value="">UF</option>{UFS.map((u) => <option key={u}>{u}</option>)}</select>
        </div>
      ),
      checa: () => (!f.cidade.trim() ? 'Escreva a sua cidade.' : !f.uf ? 'Escolha o estado, ao lado da cidade.' : '') },
    { bloco: 'Sobre você', pergunta: 'Qual é o seu e-mail?',
      campo: <input ref={campo} className="fx-i" type="email" inputMode="email" autoCapitalize="none" spellCheck={false} value={f.email} onChange={set('email')} autoComplete="email" enterKeyHint="next" placeholder="voce@exemplo.com" aria-label="E-mail" />,
      checa: () => (f.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim()) ? 'Confira o e-mail: falta o @ ou o final (.com, .br…).' : ''),
      pular: true },
    { pausa: 'aspirantado', frase: 'Obrigado por chegar até aqui. Agora, um rosto para o nome.' },
    { bloco: 'Seu rosto', pergunta: 'Uma foto atual do seu rosto. Pode ser uma selfie.',
      campo: (
        <div className="fx-foto">
          <label className="fx-foto__alvo">
            {foto ? <img src={foto} alt="Prévia da sua foto" /> : <span aria-hidden="true">+</span>}
            <input ref={campo} type="file" accept="image/*" onChange={escolherFoto} aria-label={foto ? 'Trocar a foto' : 'Escolher a foto'} />
          </label>
          <div className="fx-foto__txt">
            <p>Ajuda o frei a reconhecer você na primeira conversa. Rosto de frente, com boa luz.</p>
            <p className="fx-foto__acao">{foto ? 'Toque na foto para trocar.' : 'Toque no círculo para escolher.'}</p>
          </div>
          {foto && (
            <label className="fx-check">
              <input type="checkbox" checked={f.autoriza_imagem} onChange={set('autoriza_imagem')} />
              <span>Autorizo o uso desta foto apenas pela equipe vocacional, para me reconhecer no acompanhamento. Ela não é publicada.</span>
            </label>
          )}
        </div>
      ),
      checa: () => (foto && !f.autoriza_imagem ? 'Para enviar a foto, marque a autorização de imagem. Se preferir, pode pular.' : ''),
      pular: true, aoPular: () => { setFoto(''); put('autoriza_imagem', false); } },
    { bloco: 'Seu rosto', pergunta: 'Você tem Instagram ou outra rede social?',
      campo: <input ref={campo} className="fx-i" value={f.redes} onChange={set('redes')} autoCapitalize="none" spellCheck={false} enterKeyHint="next" placeholder="@seuperfil" aria-label="Redes sociais" />,
      checa: () => '', pular: true },
    { pausa: 'postulantado', frase: 'Agora, um pouco da sua caminhada até aqui.' },
    { bloco: 'Sua caminhada', pergunta: 'Você já fez parte de seminário, instituto religioso, nova comunidade ou ordem religiosa?',
      opcoes: [['nao', 'Não'], ['sim', 'Sim']], chave: 'vocacao_regressa',
      extra: f.vocacao_regressa === 'sim' && (
        <label className="fx-campo">Qual e por quanto tempo?
          <input ref={campo} className="fx-i" value={f.regressa_detalhe} onChange={set('regressa_detalhe')} enterKeyHint="next" placeholder="Ex.: seminário diocesano, 1 ano" />
        </label>
      ),
      checa: () => (!f.vocacao_regressa ? 'Escolha uma das respostas.' : '') },
    { bloco: 'Sua caminhada', pergunta: 'Sobre os estudos: como está o seu ensino médio?',
      opcoes: [['completo', 'Concluí'], ['cursando', 'Estou cursando'], ['incompleto', 'Não concluí']], chave: 'ensino_medio',
      checa: () => (!f.ensino_medio ? 'Escolha uma das respostas.' : '') },
    { bloco: 'Sua caminhada', pergunta: 'Os encontros vocacionais acontecem em São Paulo, Capital.',
      campo: (
        <label className="fx-check">
          <input ref={campo} type="checkbox" checked={f.ciente} onChange={set('ciente')} />
          <span>Estou ciente de que os encontros vocacionais são em São Paulo, no sítio dos freis em Parelheiros.</span>
        </label>
      ),
      checa: () => (!f.ciente ? 'Marque que está ciente, por favor.' : '') },
    { pausa: 'noviciado', frase: 'Quase lá. Só falta o jeito de conversar com você.' },
    { bloco: 'Para conversar', pergunta: 'Qual é o seu WhatsApp? É por ele que um frei vai responder você.',
      campo: <input ref={campo} className="fx-i" type="tel" inputMode="tel" autoComplete="tel-national" enterKeyHint="next" value={f.whatsapp} onChange={(e) => put('whatsapp', mascaraWhats(e.target.value))} placeholder="(11) 98765-4321" aria-label="WhatsApp com DDD" />,
      checa: () => (digitos(f.whatsapp).length < 10 ? 'Escreva o número com DDD, só os números.' : '') },
    { bloco: 'Para conversar', pergunta: 'Como você conheceu os Carmelitas Mensageiros?', opcional: true,
      opcoes: COMO_CONHECEU.map((c) => [c, c]), chave: 'como_conheceu', checa: () => '', pular: true },
    { bloco: 'Para conversar', pergunta: `Falta só isto, ${nome1}.`,
      campo: (
        <label className="fx-check">
          <input ref={campo} type="checkbox" checked={f.consentimento} onChange={set('consentimento')} />
          <span>Autorizo o Instituto Carmelitas Mensageiros do Espírito Santo a tratar meus dados pessoais para o acompanhamento vocacional, conforme a LGPD (Lei 13.709/18). Os dados são vistos apenas pela equipe vocacional.</span>
        </label>
      ),
      checa: () => (!f.consentimento ? 'Para enviar, é preciso autorizar o uso dos dados no acompanhamento vocacional.' : ''),
      ultimo: true },
  ];
  const p = passos[Math.min(i, passos.length - 1)];
  const perguntas = passos.filter((x) => !x.pausa);
  const n = passos.slice(0, i + 1).filter((x) => !x.pausa).length;

  async function enviar() {
    if (envio === 'loading' || envio === 'success') return;
    setEnvio('loading');
    setErro('');
    try {
      const gravar = (async () => {
        // a foto só sobe com a autorização de imagem marcada
        const foto_path = foto && f.autoriza_imagem ? await enviarArquivo('fotos', paraArquivo(foto), 'inscricoes/') : null;
        const { error } = await supabase.from('inscricoes').insert({
          nome: f.nome.trim().replace(/\s+/g, ' '), nascimento: f.nascimento, cidade: f.cidade.trim(), uf: f.uf,
          whatsapp: f.whatsapp.trim(), email: f.email.trim() || null, redes_sociais: f.redes.trim() || null,
          ensino_medio: f.ensino_medio, vocacao_regressa: f.vocacao_regressa === 'sim',
          regressa_detalhe: f.vocacao_regressa === 'sim' ? f.regressa_detalhe.trim() || null : null,
          como_conheceu: f.como_conheceu || null, ciente_sao_paulo: !!f.ciente, consentimento: true, foto_path,
        });
        if (error) throw error;
      })();
      await Promise.all([gravar, espera(900)]);
      setEnvio('success');
      await espera(1700);
      try { sessionStorage.removeItem(RASCUNHO); } catch { /* nada a limpar */ }
      setOk(true);
      window.scrollTo(0, 0);
    } catch {
      setEnvio('error');
      setErro('Não foi possível enviar agora. Suas respostas continuam aqui: confira a conexão e tente de novo.');
    }
  }

  function seguir(e) {
    e?.preventDefault();
    if (p.pausa) return setI(i + 1);
    const msg = p.checa();
    if (msg) return setErro(msg);
    if (p.ultimo) return enviar();
    setI(i + 1);
  }
  function escolher(v) {
    put(p.chave, v);
    setErro('');
    if (!(p.chave === 'vocacao_regressa' && v === 'sim')) setTimeout(() => setI((x) => x + 1), 220);
  }

  if (ok) return (
    <div className="fx fx--fim">
      <Topo />
      <main className="fx-palco">
        <figure className="fx-casa fx-casa--fim">
          <img src={CASAS.noviciado.src} alt={CASAS.noviciado.alt} />
        </figure>
        <h1 className="fx-titulo">Recebemos, {nome1}.</h1>
        <p className="fx-texto">Um frei vai ler com calma e responder pessoalmente pelo WhatsApp <b>{f.whatsapp}</b>.</p>
        <p className="fx-texto fx-texto--leve">Enquanto isso, estamos rezando por você.</p>
      </main>
    </div>
  );

  const casa = p.pausa && CASAS[p.pausa];
  return (
    <div className="fx">
      <Topo />
      <div className="fx-progresso" role="progressbar" aria-label="Progresso da inscrição" aria-valuemin={0} aria-valuemax={perguntas.length} aria-valuenow={n}>
        <i style={{ transform: `scaleX(${n / perguntas.length})` }} />
      </div>
      <main className="fx-palco">
        <form key={i} className={'fx-passo' + (casa ? ' fx-passo--pausa' : '')} onSubmit={seguir} noValidate>
          {casa ? (
            <>
              <figure className="fx-casa">
                <img src={casa.src} alt={casa.alt} />
                <figcaption><b>A casa de verdade</b> {casa.leg}</figcaption>
              </figure>
              <p className="fx-pergunta">{p.frase}</p>
            </>
          ) : (
            <>
              <p className="fx-bloco">{p.bloco}{p.opcional ? ' · opcional' : ''}</p>
              <h1 className="fx-pergunta" id={`p${i}`}>{p.pergunta}</h1>
              {p.campo}
              {p.opcoes && (
                <div className="fx-opcoes" role="group" aria-labelledby={`p${i}`}>
                  {p.opcoes.map(([v, t]) => (
                    <button type="button" key={v} className={'fx-opcao' + (f[p.chave] === v ? ' on' : '')} aria-pressed={f[p.chave] === v} onClick={() => escolher(v)}>{t}</button>
                  ))}
                </div>
              )}
              {p.extra}
            </>
          )}
          <div className="fx-aviso" role="alert" aria-live="polite">{erro}</div>
          <div className="fx-acoes">
            {i > 0 && envio !== 'loading' && envio !== 'success'
              ? <button type="button" className="fx-voltar" onClick={() => setI(i - 1)}>← Voltar</button> : <span />}
            <div className="fx-acoes__dir">
              {p.pular && <button type="button" className="fx-pular" onClick={() => { p.aoPular?.(); if (p.chave) put(p.chave, ''); setI(i + 1); }}>Pular</button>}
              {p.ultimo ? (
                <ConfettiSubmitButton type="submit" className="csb-cmes csb-fx" status={envio} onStatusChange={setEnvio}
                  loadingLabel="Enviando" successLabel="Enviada" errorLabel="Tentar de novo" successDuration={Infinity} confettiColors={CONFETE}>
                  Enviar inscrição
                </ConfettiSubmitButton>
              ) : (!p.opcoes || p.extra) && <button className="fx-seguir">{casa ? 'Continuar' : 'Seguir'}</button>}
            </div>
          </div>
        </form>
      </main>
    </div>
  );
}

function Topo() {
  return (
    <header className="fx-topo">
      <img src="./escudo.png" alt="" width="22" height="30" />
      <span>Vocacional CMES</span>
    </header>
  );
}
