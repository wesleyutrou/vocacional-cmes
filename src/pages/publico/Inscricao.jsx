// Inscrição (Ficha 1) em formato de conversa: uma pergunta por vez, para o jovem responder sem medo e
// sem cansar. Os dados gravados são os mesmos de antes (tabela inscricoes) e caem na pré-triagem da equipe.
import { useEffect, useRef, useState } from 'react';
import Publico from '../../components/Publico.jsx';
import { ConfettiSubmitButton } from '../../components/ui/confetti-submit-button.jsx';
import { supabase, enviarArquivo, idade } from '../../lib/supabase.js';
import { COMO_CONHECEU, PASTORAL } from '../../lib/config.js';

const UFS = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ');
const primeiro = (n) => (n || '').trim().split(/\s+/)[0] || '';
const digitos = (s) => (s || '').replace(/\D/g, '');
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
// confete nas cores da casa: marrom CMES, dourado, terra e o laranja do fogo do Espírito
const CONFETE = ['#7e5a2a', '#a07a45', '#d9b77a', '#5c4220', '#c2611f'];

export default function Inscricao() {
  const [f, setF] = useState({ ensino_medio: '', vocacao_regressa: '', uf: '', como_conheceu: '' });
  const [foto, setFoto] = useState(null);
  const [fotoUrl, setFotoUrl] = useState('');
  const [i, setI] = useState(0);
  const [erro, setErro] = useState('');
  const [envio, setEnvio] = useState('idle'); // idle · loading · success · error (o botão mostra cada um)
  const [ok, setOk] = useState(false);
  const campo = useRef(null);
  const put = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const set = (k) => (e) => put(k, e.target.type === 'checkbox' ? e.target.checked : e.target.value);
  const nome1 = primeiro(f.nome);
  const anos = idade(f.nascimento);

  useEffect(() => { setErro(''); const t = setTimeout(() => campo.current?.focus(), 60); return () => clearTimeout(t); }, [i]);
  useEffect(() => () => fotoUrl && URL.revokeObjectURL(fotoUrl), [fotoUrl]);

  // cada passo: a pergunta, o campo e a checagem antes de seguir
  const passos = [
    {
      pergunta: 'Que bom ter você aqui. Para começar, qual é o seu nome completo?',
      campo: <input ref={campo} className="i" value={f.nome || ''} onChange={set('nome')} autoComplete="name" placeholder="Seu nome completo" />,
      checa: () => ((f.nome || '').trim().split(/\s+/).length < 2 ? 'Escreva o nome e o sobrenome.' : ''),
    },
    {
      pergunta: `Prazer, ${nome1}! Qual é a sua data de nascimento?`,
      campo: (
        <>
          <input ref={campo} className="i" type="date" value={f.nascimento || ''} onChange={set('nascimento')} max={new Date().toISOString().slice(0, 10)} />
          {anos != null && anos > 0 && anos < 100 && <p className="muted" style={{ margin: 0 }}>Você tem {anos} anos.</p>}
        </>
      ),
      checa: () => (!f.nascimento || anos == null || anos < 1 || anos > 99 ? 'Confira a data de nascimento.' : ''),
    },
    {
      pergunta: 'Em que cidade você mora?',
      campo: (
        <div className="grid2" style={{ gridTemplateColumns: '1fr 110px' }}>
          <input ref={campo} className="i" value={f.cidade || ''} onChange={set('cidade')} placeholder="Cidade" autoComplete="address-level2" />
          <select className="i" value={f.uf} onChange={set('uf')} aria-label="Estado"><option value="">UF</option>{UFS.map((u) => <option key={u}>{u}</option>)}</select>
        </div>
      ),
      checa: () => (!(f.cidade || '').trim() ? 'Escreva a sua cidade.' : !f.uf ? 'Escolha o estado.' : ''),
    },
    {
      pergunta: 'Qual é o seu e-mail?',
      campo: <input ref={campo} className="i" type="email" value={f.email || ''} onChange={set('email')} autoComplete="email" placeholder="voce@exemplo.com" />,
      checa: () => (f.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim()) ? 'Confira o e-mail.' : ''),
      pular: true,
    },
    {
      pergunta: 'E o seu WhatsApp? É por ele que um frei da equipe vocacional vai falar com você.',
      campo: <input ref={campo} className="i" type="tel" inputMode="tel" value={f.whatsapp || ''} onChange={set('whatsapp')} autoComplete="tel" placeholder="(11) 99999-9999" />,
      checa: () => (digitos(f.whatsapp).length < 10 ? 'Escreva o número com DDD.' : ''),
    },
    {
      pergunta: 'Agora uma foto atual do seu rosto. Pode ser uma selfie.',
      campo: (
        <div className="stack" style={{ gap: 10 }}>
          {fotoUrl && <img src={fotoUrl} alt="Sua foto" style={{ width: 120, height: 120, objectFit: 'cover', borderRadius: 14 }} />}
          <label className="btn" style={{ alignSelf: 'flex-start' }}>
            {foto ? 'Trocar a foto' : 'Escolher foto'}
            <input ref={campo} type="file" accept="image/*" style={{ position: 'absolute', opacity: 0, width: 1, height: 1 }}
              onChange={(e) => { const fl = e.target.files?.[0] || null; setFoto(fl); if (fotoUrl) URL.revokeObjectURL(fotoUrl); setFotoUrl(fl ? URL.createObjectURL(fl) : ''); }} />
          </label>
        </div>
      ),
      checa: () => '',
      pular: true,
    },
    {
      pergunta: 'Você tem Instagram ou outra rede social?',
      campo: <input ref={campo} className="i" value={f.redes || ''} onChange={set('redes')} placeholder="@seuinstagram" />,
      checa: () => '',
      pular: true,
    },
    {
      pergunta: 'Você já fez parte de seminário diocesano, instituto religioso, nova comunidade ou ordem religiosa?',
      opcoes: [['nao', 'Não'], ['sim', 'Sim']],
      chave: 'vocacao_regressa',
      extra: f.vocacao_regressa === 'sim' && (
        <label className="f">Qual e por quanto tempo?<input ref={campo} className="i" value={f.regressa_detalhe || ''} onChange={set('regressa_detalhe')} /></label>
      ),
      checa: () => (f.vocacao_regressa === '' ? 'Escolha uma resposta.' : ''),
    },
    {
      pergunta: 'Sobre os estudos: como está o seu ensino médio?',
      opcoes: [['completo', 'Concluí'], ['cursando', 'Estou cursando'], ['incompleto', 'Não concluí']],
      chave: 'ensino_medio',
      checa: () => (!f.ensino_medio ? 'Escolha uma resposta.' : ''),
    },
    {
      pergunta: 'Como você conheceu os Carmelitas Mensageiros?',
      opcoes: COMO_CONHECEU.map((c) => [c, c]),
      chave: 'como_conheceu',
      checa: () => '',
      pular: true,
    },
    {
      pergunta: `Falta pouco, ${nome1}. Antes de enviar:`,
      campo: (
        <div className="stack">
          <label className="check"><input type="checkbox" checked={!!f.ciente} onChange={set('ciente')} />Estou ciente de que os encontros vocacionais acontecem em São Paulo, no sítio dos freis em Parelheiros.</label>
          <label className="check"><input type="checkbox" checked={!!f.consentimento} onChange={set('consentimento')} />Autorizo o Instituto Carmelitas Mensageiros do Espírito Santo a tratar meus dados pessoais para o acompanhamento vocacional, conforme a LGPD (Lei 13.709/18). Os dados são vistos apenas pela equipe vocacional.</label>
        </div>
      ),
      checa: () => (!f.ciente ? 'Marque que está ciente de que os encontros são em São Paulo.' : !f.consentimento ? 'Para continuar, é preciso autorizar o uso dos dados no processo vocacional.' : ''),
      ultimo: true,
    },
  ];
  const p = passos[i];

  async function enviar() {
    if (envio === 'loading' || envio === 'success') return;
    setEnvio('loading');
    setErro('');
    try {
      const gravar = (async () => {
        const foto_path = foto ? await enviarArquivo('fotos', foto, 'inscricoes/') : null;
        const { error } = await supabase.from('inscricoes').insert({
          nome: f.nome.trim(), nascimento: f.nascimento, cidade: f.cidade.trim(), uf: f.uf,
          whatsapp: f.whatsapp.trim(), email: f.email?.trim() || null, redes_sociais: f.redes?.trim() || null,
          ensino_medio: f.ensino_medio, vocacao_regressa: f.vocacao_regressa === 'sim',
          regressa_detalhe: f.vocacao_regressa === 'sim' ? f.regressa_detalhe || null : null,
          como_conheceu: f.como_conheceu || null, ciente_sao_paulo: !!f.ciente, consentimento: true, foto_path,
        });
        if (error) throw error;
      })();
      // os pontinhos ficam pelo menos 0,9 s, para o envio não piscar
      await Promise.all([gravar, espera(900)]);
      setEnvio('success');
      // tempo de ver o confete e o ✓ antes de trocar pela mensagem de recebido
      await espera(1900);
      setOk(true);
      window.scrollTo(0, 0);
    } catch (err) {
      setEnvio('error');
      setErro('Não foi possível enviar agora. Confira sua conexão e tente de novo.');
    }
  }

  function seguir(e) {
    e?.preventDefault();
    const msg = p.checa();
    if (msg) return setErro(msg);
    if (p.ultimo) return enviar();
    setI(i + 1);
  }
  function escolher(v) {
    put(p.chave, v);
    setErro('');
    // a resposta de botão já segue sozinha (menos o "Sim" do seminário, que pede o detalhe)
    if (!(p.chave === 'vocacao_regressa' && v === 'sim')) setTimeout(() => setI((x) => x + 1), 180);
  }

  if (ok) return (
    <Publico titulo="Inscrição recebida!">
      <div className="card stack" style={{ marginTop: 8 }}>
        <h2>Que alegria, {nome1}! 🙏</h2>
        <p>Recebemos a sua inscrição. Um frei da equipe vocacional vai ler com calma e responder pessoalmente pelo WhatsApp <b>{f.whatsapp}</b>.</p>
        {/* o número só aparece depois de trocado o marcador em config.js */}
        <p className="muted">{!/0000-0000|TROCAR/.test(PASTORAL.whatsappVocacional) && <>Se precisar falar conosco, o WhatsApp vocacional é {PASTORAL.whatsappVocacional}. </>}Estamos rezando por você.</p>
      </div>
    </Publico>
  );

  return (
    <Publico titulo="Quero fazer o discernimento" sub="Algumas perguntas, uma por vez, como numa conversa. Um frei lê cada inscrição e responde pessoalmente.">
      <div className="conversa" style={{ marginTop: 8 }}>
        <div className="conversa__barra" aria-hidden="true"><i style={{ width: `${((i + 1) / passos.length) * 100}%` }} /></div>
        <p className="small muted" style={{ margin: '0 0 10px' }}>Pergunta {i + 1} de {passos.length}</p>
        <form key={i} className="card stack conversa__passo" onSubmit={seguir} noValidate>
          <p className="conversa__pergunta" id={`p${i}`}>{p.pergunta}</p>
          {p.campo}
          {p.opcoes && (
            <div className="conversa__opcoes" role="group" aria-labelledby={`p${i}`}>
              {p.opcoes.map(([v, t]) => (
                <button type="button" key={v} className={'btn' + (f[p.chave] === v ? ' primary' : '')} aria-pressed={f[p.chave] === v} onClick={() => escolher(v)}>{t}</button>
              ))}
            </div>
          )}
          {p.extra}
          {erro && <div className="note warn" role="alert">{erro}</div>}
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
            {i > 0 && envio !== 'loading' && envio !== 'success' ? <button type="button" className="linkbtn" onClick={() => setI(i - 1)}>Voltar</button> : <span />}
            <div className="row" style={{ gap: 8 }}>
              {p.pular && !p.ultimo && <button type="button" className="btn" onClick={() => setI(i + 1)}>Pular</button>}
              {p.ultimo ? (
                <ConfettiSubmitButton
                  type="submit" className="csb-cmes" status={envio} onStatusChange={setEnvio}
                  loadingLabel="Enviando" successLabel="Inscrição enviada" errorLabel="Tentar de novo"
                  successDuration={Infinity} confettiColors={CONFETE}
                >Enviar inscrição</ConfettiSubmitButton>
              ) : (!p.opcoes || p.extra) && (
                <button className="btn primary">Continuar</button>
              )}
            </div>
          </div>
        </form>
      </div>
    </Publico>
  );
}
