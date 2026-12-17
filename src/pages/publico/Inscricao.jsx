// Inscrição (Ficha 1 do Frei Alex) no clima do filme: uma pergunta por tela, letra grande e calma, sem fotos entre as
// perguntas (o fluxo não para). Começa com o aviso de que o vocacional é em São Paulo, capital; "como conheceu" é opcional.
// Os dados gravados são os mesmos de antes (tabela inscricoes) e caem na pré-triagem da equipe. O rascunho fica só
// nesta aba (sessionStorage), para voltar ou recarregar sem perder nada; some ao enviar.
import { useEffect, useMemo, useRef, useState } from 'react';
import { ConfettiSubmitButton } from '../../components/ui/confetti-submit-button.jsx';
import { supabase, enviarArquivo, idade } from '../../lib/supabase.js';
import { COMO_CONHECEU, primeiroNome } from '../../lib/config.js';
import { reduzir, paraArquivo } from '../../lib/arquivo.js';
import { carregarCidades, buscarCidades, cidadesComNome } from '../../lib/cidades.js';
import FotoRosto, { recortarRosto } from '../../components/FotoRosto.jsx';

const UFS = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ');
const digitos = (s) => (s || '').replace(/\D/g, '');
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const CONFETE = ['#7e5a2a', '#a07a45', '#d9b77a', '#5c4220', '#c2611f'];
const RASCUNHO = 'cmes-ficha1b';
const REDES = ['Instagram', 'Facebook', 'TikTok', 'YouTube', 'X (Twitter)', 'Outra'];
const VAZIO = { nome: '', nasc_txt: '', cidade: '', uf: '', email: '', sem_email: false, redes: [], perfis: {}, sem_redes: false,
  vocacao_regressa: '', regressa_qual: '', regressa_quando: '', ensino_medio: '', em_conclusao: '', em_motivo: '',
  ciente: false, whatsapp: '', como_conheceu: '', conheceu_outro: '', consentimento: false, autoriza_imagem: false };

// 15/03/2004 enquanto digita; vira 2004-03-15 quando a data existe de verdade
function mascaraData(v) {
  const d = digitos(v).slice(0, 8);
  return [d.slice(0, 2), d.slice(2, 4), d.slice(4)].filter(Boolean).join('/');
}
function dataIso(txt) {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(txt || '');
  if (!m) return '';
  const [, dd, mm, aa] = m.map(Number);
  const d = new Date(aa, mm - 1, dd);
  if (d.getFullYear() !== aa || d.getMonth() !== mm - 1 || d.getDate() !== dd || d > new Date()) return '';
  return `${aa}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
}

// (11) 98765-4321 ou (11) 3456-7890, enquanto digita
function mascaraWhats(v) {
  const d = digitos(v).slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : '';
  const ddd = d.slice(0, 2), r = d.slice(2);
  if (r.length <= 4) return `(${ddd}) ${r}`;
  const corte = r.length === 9 ? 5 : 4;
  return `(${ddd}) ${r.slice(0, corte)}-${r.slice(corte)}`;
}

function lerRascunho() {
  try { const r = JSON.parse(sessionStorage.getItem(RASCUNHO) || 'null'); if (r && r.f) return r; } catch { /* rascunho ilegível: começa limpo */ }
  return null;
}

export default function Inscricao() {
  const salvo = useRef(lerRascunho()).current;
  const [f, setF] = useState(() => ({ ...VAZIO, ...(salvo?.f || {}) }));
  const [i, setI] = useState(() => salvo?.i || 0);
  const [foto, setFoto] = useState(() => salvo?.foto || ''); // a foto original, como data URL (JPEG reduzido)
  const [enq, setEnq] = useState(() => salvo?.enq || { x: 0, y: 0, z: 1 }); // o enquadramento do rosto no círculo
  const [cidades, setCidades] = useState([]);
  const [erro, setErro] = useState('');
  const [envio, setEnvio] = useState('idle');
  const [ok, setOk] = useState(false);
  const campo = useRef(null);
  const put = (k, v) => { setF((x) => ({ ...x, [k]: v })); setErro(''); };
  const set = (k) => (e) => put(k, e.target.type === 'checkbox' ? e.target.checked : e.target.value);
  const nome1 = primeiroNome(f.nome);
  const nascimento = dataIso(f.nasc_txt);
  const anos = nascimento ? idade(nascimento) : null;
  const sugestoes = useMemo(() => {
    const exatas = cidadesComNome(cidades, f.cidade);
    if (exatas.length === 1 && exatas[0].uf === f.uf) return [];
    return buscarCidades(cidades, f.cidade);
  }, [cidades, f.cidade, f.uf]);

  // a lista de cidades (73 KB) vem uma vez; se o nome escrito só existe num estado e a UF está vazia, completa
  useEffect(() => { carregarCidades().then(setCidades).catch(() => {}); }, []);
  useEffect(() => {
    if (f.uf || !cidades.length) return;
    const exatas = cidadesComNome(cidades, f.cidade);
    if (exatas.length === 1) setF((x) => ({ ...x, uf: exatas[0].uf }));
  }, [cidades]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setErro(''); const t = setTimeout(() => campo.current?.focus({ preventScroll: true }), 80); window.scrollTo(0, 0); return () => clearTimeout(t); }, [i]);
  useEffect(() => {
    if (ok) return;
    try { sessionStorage.setItem(RASCUNHO, JSON.stringify({ f, i, foto, enq })); }
    catch { try { sessionStorage.setItem(RASCUNHO, JSON.stringify({ f, i })); } catch { /* sem armazenamento: segue sem rascunho */ } }
  }, [f, i, foto, enq, ok]);

  async function escolherFoto(e) {
    const fl = e.target.files?.[0];
    e.target.value = '';
    if (!fl) return;
    if (!/^image\//.test(fl.type)) return setErro('Esse arquivo não parece uma foto. Escolha uma imagem do seu rosto.');
    try { setFoto(await reduzir(fl, 1000)); setEnq({ x: 0, y: 0, z: 1 }); setErro(''); }
    catch { setErro('Não conseguimos abrir essa foto. Tente outra, de preferência JPG ou PNG.'); }
  }

  // a cidade: escreveu o nome de uma cidade que só existe num estado, o estado vem sozinho
  function escreverCidade(v) {
    const exatas = cidadesComNome(cidades, v);
    setF((x) => ({ ...x, cidade: v, uf: exatas.length === 1 ? exatas[0].uf : x.uf }));
    setErro('');
  }
  const perfil = (r) => f.perfis[r] || '';
  const putPerfil = (r, v) => put('perfis', { ...f.perfis, [r]: v });
  const marcaRede = (r) => setF((x) => ({ ...x, sem_redes: false, redes: x.redes.includes(r) ? x.redes.filter((y) => y !== r) : [...x.redes, r] }));

  // cada passo: uma pergunta, o campo e a checagem antes de seguir
  const passos = [
    { bloco: 'Antes de começar', pergunta: 'O vocacional dos Carmelitas Mensageiros é em São Paulo, capital.',
      campo: (
        <>
          <p className="fx-texto">Os encontros vocacionais acontecem no sítio dos freis, em Parelheiros, na Zona Sul de São Paulo. Para seguir no caminho, é preciso poder vir até aqui.</p>
          <label className="fx-check">
            <input ref={campo} type="checkbox" checked={f.ciente} onChange={set('ciente')} />
            <span>Estou ciente de que os encontros vocacionais são em São Paulo, capital.</span>
          </label>
        </>
      ),
      checa: () => (!f.ciente ? 'Marque que está ciente, por favor.' : ''), rotulo: 'Começar' },
    { bloco: 'Sobre você', pergunta: 'Que bom ter você aqui. Para começar, qual é o seu nome completo?',
      campo: <input ref={campo} className="fx-i" value={f.nome} onChange={set('nome')} autoComplete="name" autoCapitalize="words" enterKeyHint="next" placeholder="Nome e sobrenome" aria-label="Nome completo" />,
      checa: () => (!f.nome.trim() ? 'Escreva o seu nome, por favor.' : f.nome.trim().split(/\s+/).length < 2 ? 'Falta o sobrenome. Pode escrever o nome completo?' : '') },
    { bloco: 'Sobre você', pergunta: nome1 ? `Prazer, ${nome1}. Quando você nasceu?` : 'Prazer. Quando você nasceu?',
      campo: (
        <>
          <input ref={campo} className="fx-i" inputMode="numeric" autoComplete="bday" enterKeyHint="next" value={f.nasc_txt}
            onChange={(e) => put('nasc_txt', mascaraData(e.target.value))} placeholder="dd/mm/aaaa" aria-label="Data de nascimento (dia, mês e ano)" />
          {anos != null && anos > 0 && anos < 100 && <p className="fx-ajuda">Idade: <b>{anos} anos</b>.</p>}
        </>
      ),
      checa: () => (digitos(f.nasc_txt).length < 8 ? 'Escreva a data completa: dia, mês e ano (ex.: 15/03/2004).' : !nascimento || anos > 99 ? 'Confira a data: parece que algo não bateu.' : '') },
    { bloco: 'Sobre você', pergunta: 'Em que cidade você mora?',
      campo: (
        <>
          <div className="fx-linha">
            <input ref={campo} className="fx-i" value={f.cidade} onChange={(e) => escreverCidade(e.target.value)} placeholder="Cidade" autoComplete="off" autoCapitalize="words" enterKeyHint="next" aria-label="Cidade" />
            <select className="fx-i fx-uf" value={f.uf} onChange={set('uf')} aria-label="Estado (UF)"><option value="">UF</option>{UFS.map((u) => <option key={u}>{u}</option>)}</select>
          </div>
          {sugestoes.length > 0 && (
            <div className="fx-sugestoes" role="group" aria-label="Cidades encontradas">
              {sugestoes.map((c) => (
                <button type="button" key={c.nome + c.uf} className="fx-chip" onClick={() => { setF((x) => ({ ...x, cidade: c.nome, uf: c.uf })); setErro(''); }}>{c.nome} · {c.uf}</button>
              ))}
            </div>
          )}
        </>
      ),
      checa: () => (!f.cidade.trim() ? 'Escreva a sua cidade.' : !f.uf ? 'Escolha o estado, ao lado da cidade.' : '') },
    { bloco: 'Sobre você', pergunta: 'Qual é o seu e-mail?',
      campo: <input ref={campo} className="fx-i" type="email" inputMode="email" autoCapitalize="none" spellCheck={false} value={f.email} onChange={set('email')} autoComplete="email" enterKeyHint="next" placeholder="voce@exemplo.com" aria-label="E-mail" />,
      checa: () => (!f.email.trim() ? 'Escreva o seu e-mail, ou toque em “Não tenho e-mail”.' : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim()) ? 'Confira o e-mail: falta o @ ou o final (.com, .br…).' : ''),
      alternativa: { rotulo: 'Não tenho e-mail', faz: () => setF((x) => ({ ...x, email: '', sem_email: true })) } },
    { bloco: 'Seu rosto', pergunta: 'Uma foto atual do seu rosto. Pode ser uma selfie.',
      campo: (
        <div className="fx-foto">
          {foto ? <FotoRosto src={foto} enq={enq} onChange={setEnq} /> : (
            <label className="fx-foto__alvo">
              <span aria-hidden="true">+</span>
              <input ref={campo} type="file" accept="image/*" onChange={escolherFoto} aria-label="Escolher a foto" />
            </label>
          )}
          <div className="fx-foto__txt">
            <p>Ajuda o frei a reconhecer você na primeira conversa. Rosto de frente, com boa luz.</p>
            {foto ? (
              <label className="fx-foto__trocar">Escolher outra foto<input type="file" accept="image/*" onChange={escolherFoto} /></label>
            ) : <p className="fx-foto__acao">Toque no círculo para escolher.</p>}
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
    { bloco: 'Redes sociais', pergunta: 'Quais redes sociais você usa?',
      campo: (
        <>
          <div className="fx-chips" role="group" aria-label="Redes sociais que você usa">
            {REDES.map((r) => <button type="button" key={r} className={'fx-chip' + (f.redes.includes(r) ? ' on' : '')} aria-pressed={f.redes.includes(r)} onClick={() => marcaRede(r)}>{r}</button>)}
          </div>
          {f.redes.map((r) => (
            <label className="fx-campo" key={r}>{r === 'Outra' ? 'Qual rede, e o seu perfil nela' : `Seu perfil no ${r}`}
              <input className="fx-i fx-i--m" value={perfil(r)} onChange={(e) => putPerfil(r, e.target.value)} autoCapitalize="none" spellCheck={false} placeholder={r === 'Outra' ? 'Ex.: Threads, @seuperfil' : '@seuperfil'} />
            </label>
          ))}
        </>
      ),
      checa: () => (!f.redes.length ? 'Toque nas redes que você usa, ou em “Não uso redes sociais”.' : ''),
      alternativa: { rotulo: 'Não uso redes sociais', faz: () => setF((x) => ({ ...x, redes: [], perfis: {}, sem_redes: true })) } },
    { bloco: 'Sua caminhada', pergunta: 'Você já fez parte de seminário, instituto religioso, nova comunidade ou ordem religiosa?',
      opcoes: [['nao', 'Não'], ['sim', 'Sim']], chave: 'vocacao_regressa',
      checa: () => (!f.vocacao_regressa ? 'Escolha uma das respostas.' : '') },
    f.vocacao_regressa === 'sim' && { bloco: 'Sua caminhada', pergunta: 'Qual foi? Seminário, instituto, comunidade ou ordem.',
      campo: <input ref={campo} className="fx-i" value={f.regressa_qual} onChange={set('regressa_qual')} enterKeyHint="next" placeholder="Ex.: seminário diocesano de…" aria-label="Qual seminário, instituto, comunidade ou ordem" />,
      checa: () => (!f.regressa_qual.trim() ? 'Escreva qual foi, por favor.' : '') },
    f.vocacao_regressa === 'sim' && { bloco: 'Sua caminhada', pergunta: 'Quando foi, e por quanto tempo?',
      campo: <input ref={campo} className="fx-i" value={f.regressa_quando} onChange={set('regressa_quando')} enterKeyHint="next" placeholder="Ex.: de 2021 a 2022, 1 ano" aria-label="Quando e por quanto tempo" />,
      checa: () => (!f.regressa_quando.trim() ? 'Escreva quando foi, por favor.' : '') },
    { bloco: 'Sua caminhada', pergunta: 'Sobre os estudos: como está o seu ensino médio?',
      opcoes: [['completo', 'Concluí'], ['cursando', 'Estou cursando'], ['incompleto', 'Não concluí']], chave: 'ensino_medio',
      checa: () => (!f.ensino_medio ? 'Escolha uma das respostas.' : '') },
    f.ensino_medio === 'cursando' && { bloco: 'Sua caminhada', pergunta: 'Quando você conclui o ensino médio?',
      campo: <input ref={campo} className="fx-i" value={f.em_conclusao} onChange={set('em_conclusao')} enterKeyHint="next" placeholder="Ex.: dezembro de 2027" aria-label="Quando conclui o ensino médio" />,
      checa: () => (!f.em_conclusao.trim() ? 'Escreva quando você conclui, por favor.' : '') },
    f.ensino_medio === 'incompleto' && { bloco: 'Sua caminhada', pergunta: 'Você parou de estudar? Qual foi o motivo?',
      campo: <textarea ref={campo} className="fx-i fx-i--area" rows={3} value={f.em_motivo} onChange={set('em_motivo')} placeholder="Conte com as suas palavras" aria-label="Motivo de ter parado os estudos" />,
      checa: () => (!f.em_motivo.trim() ? 'Conte o motivo, por favor, mesmo que em poucas palavras.' : '') },
    { bloco: 'Para conversar', pergunta: 'Qual é o seu WhatsApp? É por ele que um frei vai responder você.',
      campo: <input ref={campo} className="fx-i" type="tel" inputMode="tel" autoComplete="tel-national" enterKeyHint="next" value={f.whatsapp} onChange={(e) => put('whatsapp', mascaraWhats(e.target.value))} placeholder="(11) 98765-4321" aria-label="WhatsApp com DDD" />,
      checa: () => (digitos(f.whatsapp).length < 10 ? 'Escreva o número com DDD, só os números.' : '') },
    { bloco: 'Para conversar', pergunta: 'Como você conheceu os Carmelitas Mensageiros?', opcional: true,
      opcoes: COMO_CONHECEU.map((c) => [c, c]), chave: 'como_conheceu', checa: () => '', pular: true },
    f.como_conheceu === 'Outro' && { bloco: 'Para conversar', pergunta: 'Onde você conheceu? Conte pra gente.', opcional: true,
      campo: <input ref={campo} className="fx-i" value={f.conheceu_outro || ''} onChange={set('conheceu_outro')} enterKeyHint="next" placeholder="Ex.: num retiro da minha paróquia" aria-label="Onde conheceu os Carmelitas Mensageiros" />,
      checa: () => '', pular: true, aoPular: () => put('conheceu_outro', '') },
    { bloco: 'Para conversar', pergunta: nome1 ? `Falta só isto, ${nome1}.` : 'Falta só isto.',
      campo: (
        <label className="fx-check">
          <input ref={campo} type="checkbox" checked={f.consentimento} onChange={set('consentimento')} />
          <span>Autorizo o Instituto Carmelitas Mensageiros do Espírito Santo a tratar meus dados pessoais para o acompanhamento vocacional, conforme a LGPD (Lei 13.709/18). Os dados são vistos apenas pela equipe vocacional.</span>
        </label>
      ),
      checa: () => (!f.consentimento ? 'Para enviar, é preciso autorizar o uso dos dados no acompanhamento vocacional.' : ''),
      ultimo: true },
  ].filter(Boolean);
  const p = passos[Math.min(i, passos.length - 1)];
  const n = Math.min(i, passos.length - 1) + 1;

  async function enviar() {
    if (envio === 'loading' || envio === 'success') return;
    setEnvio('loading');
    setErro('');
    try {
      const gravar = (async () => {
        // a foto só sobe com a autorização de imagem marcada
        const foto_path = foto && f.autoriza_imagem ? await enviarArquivo('fotos', paraArquivo(await recortarRosto(foto, enq)), 'inscricoes/') : null;
        const redes = f.redes.map((r) => (perfil(r).trim() ? `${r}: ${perfil(r).trim()}` : r)).join(' · ');
        const regressa = f.vocacao_regressa === 'sim';
        const linha = {
          nome: f.nome.trim().replace(/\s+/g, ' '), nascimento, cidade: f.cidade.trim(), uf: f.uf,
          whatsapp: f.whatsapp.trim(), email: f.email.trim() || null, redes_sociais: redes || (f.sem_redes ? 'Não usa redes sociais' : null),
          ensino_medio: f.ensino_medio, vocacao_regressa: regressa,
          regressa_detalhe: regressa ? `Qual: ${f.regressa_qual.trim()} · Quando: ${f.regressa_quando.trim()}` : null,
          como_conheceu: f.como_conheceu === 'Outro' && (f.conheceu_outro || '').trim() ? `Outro: ${f.conheceu_outro.trim()}` : f.como_conheceu || null, ciente_sao_paulo: !!f.ciente, consentimento: true, foto_path,
          ensino_medio_detalhe: f.ensino_medio === 'cursando' ? `Conclui em: ${f.em_conclusao.trim()}` : f.ensino_medio === 'incompleto' ? `Parou. Motivo: ${f.em_motivo.trim()}` : null,
        };
        let { error } = await supabase.from('inscricoes').insert(linha);
        // banco ainda sem a coluna nova (supabase/ficha1-detalhes.sql não rodado): grava o resto, sem perder a inscrição
        if (error && /ensino_medio_detalhe/.test(error.message || '')) {
          const { ensino_medio_detalhe, ...resto } = linha; // eslint-disable-line no-unused-vars
          ({ error } = await supabase.from('inscricoes').insert(resto));
        }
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
    const msg = p.checa();
    if (msg) return setErro(msg);
    if (p.ultimo) return enviar();
    setI(i + 1);
  }
  function escolher(v) {
    put(p.chave, v);
    setErro('');
    setTimeout(() => setI((x) => x + 1), 220);
  }

  if (ok) return (
    <div className="fx fx--fim">
      <Topo />
      <main className="fx-palco">
        <div className="fx-fim">
          <img className="fx-fim__logo" src="./logo-instituto.png" alt="Logo do Instituto Carmelitas Mensageiros do Espírito Santo" width="223" height="996" />
          <h1 className="fx-fim__titulo">Recebemos{nome1 ? `, ${nome1}` : ''}.</h1>
          <p className="fx-fim__texto">Um frei vai ler com calma e responder pessoalmente pelo WhatsApp <b style={{ whiteSpace: 'nowrap' }}>{f.whatsapp}</b>.<br /><span className="fx-fim__oracao">Enquanto isso, estamos rezando por você.</span></p>
        </div>
      </main>
    </div>
  );

  return (
    <div className="fx">
      <Topo />
      <div className="fx-progresso" role="progressbar" aria-label="Progresso da inscrição" aria-valuemin={0} aria-valuemax={passos.length} aria-valuenow={n}>
        <i style={{ transform: `scaleX(${n / passos.length})` }} />
      </div>
      <main className="fx-palco">
        <form key={i} className="fx-passo" onSubmit={seguir} noValidate>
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
          <div className="fx-aviso" role="alert" aria-live="polite">{erro}</div>
          <div className="fx-acoes">
            {i > 0 && envio !== 'loading' && envio !== 'success'
              ? <button type="button" className="fx-voltar" onClick={() => setI(i - 1)}>← Voltar</button> : <span />}
            <div className="fx-acoes__dir">
              {p.pular && <button type="button" className="fx-pular" onClick={() => { p.aoPular?.(); if (p.chave) put(p.chave, ''); setI(i + 1); }}>Pular</button>}
              {p.alternativa && <button type="button" className="fx-pular" onClick={() => { p.alternativa.faz(); setErro(''); setI(i + 1); }}>{p.alternativa.rotulo}</button>}
              {p.ultimo ? (
                <ConfettiSubmitButton type="submit" className="csb-cmes csb-fx" status={envio} onStatusChange={setEnvio}
                  loadingLabel="Enviando" successLabel="Enviada" errorLabel="Tentar de novo" successDuration={Infinity} confettiColors={CONFETE}>
                  Enviar inscrição
                </ConfettiSubmitButton>
              ) : (!p.opcoes || f[p.chave]) && <button className="fx-seguir">{p.rotulo || 'Seguir'}</button>}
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
