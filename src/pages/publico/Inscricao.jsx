import { useState } from 'react';
import Publico from '../../components/Publico.jsx';
import { supabase, enviarArquivo } from '../../lib/supabase.js';
import { COMO_CONHECEU, PASTORAL } from '../../lib/config.js';

const UFS = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ');

export default function Inscricao() {
  const [f, setF] = useState({ ensino_medio: '', vocacao_regressa: '', uf: '', como_conheceu: '' });
  const [foto, setFoto] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');
  const [ok, setOk] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  async function enviar(e) {
    e.preventDefault();
    setErro('');
    if (f.vocacao_regressa === '') return setErro('Responda se já fez parte de seminário, instituto, nova comunidade ou ordem religiosa.');
    if (!f.consentimento) return setErro('Para continuar, é preciso autorizar o uso dos dados no processo vocacional.');
    setEnviando(true);
    try {
      const foto_path = foto ? await enviarArquivo('fotos', foto, 'inscricoes/') : null;
      const { error } = await supabase.from('inscricoes').insert({
        nome: f.nome.trim(), nascimento: f.nascimento, cidade: f.cidade.trim(), uf: f.uf,
        whatsapp: f.whatsapp.trim(), email: f.email?.trim() || null, redes_sociais: f.redes?.trim() || null,
        ensino_medio: f.ensino_medio, vocacao_regressa: f.vocacao_regressa === 'sim',
        regressa_detalhe: f.vocacao_regressa === 'sim' ? f.regressa_detalhe || null : null,
        como_conheceu: f.como_conheceu || null, ciente_sao_paulo: !!f.ciente, consentimento: true, foto_path,
      });
      if (error) throw error;
      setOk(true);
      window.scrollTo(0, 0);
    } catch (err) {
      setErro('Não foi possível enviar agora. Confira sua conexão e tente de novo.');
    } finally { setEnviando(false); }
  }

  if (ok) return (
    <Publico titulo="Inscrição recebida!">
      <div className="card stack" style={{ marginTop: 8 }}>
        <h2>Que alegria, {f.nome.split(' ')[0]}! 🙏</h2>
        <p>Recebemos sua inscrição para o Vocacional CMES. Em breve um frei da equipe vocacional entrará em contato com você pelo WhatsApp <b>{f.whatsapp}</b>.</p>
        <p className="muted">Se precisar falar conosco, o WhatsApp vocacional é {PASTORAL.whatsappVocacional}. Estamos rezando por você.</p>
      </div>
    </Publico>
  );

  return (
    <Publico titulo="Quero fazer o discernimento" sub="Preencha sua inscrição para o Vocacional CMES. Leva uns 3 minutos.">
      <form className="stack" onSubmit={enviar} style={{ marginTop: 8 }}>
        <section className="card stack">
          <h3>Seus dados</h3>
          <label className="f">Nome completo<input className="i" required value={f.nome || ''} onChange={set('nome')} autoComplete="name" /></label>
          <div className="grid2">
            <label className="f">Data de nascimento<input className="i" type="date" required value={f.nascimento || ''} onChange={set('nascimento')} /></label>
            <label className="f">WhatsApp<input className="i" type="tel" required placeholder="(11) 99999-9999" value={f.whatsapp || ''} onChange={set('whatsapp')} autoComplete="tel" /></label>
          </div>
          <div className="grid2">
            <label className="f">Cidade<input className="i" required value={f.cidade || ''} onChange={set('cidade')} /></label>
            <label className="f">Estado<select className="i" required value={f.uf} onChange={set('uf')}><option value="">Selecione</option>{UFS.map((u) => <option key={u}>{u}</option>)}</select></label>
          </div>
          <label className="f">E-mail<input className="i" type="email" value={f.email || ''} onChange={set('email')} autoComplete="email" /></label>
          <label className="f">Redes sociais (opcional)<input className="i" placeholder="@seuinstagram" value={f.redes || ''} onChange={set('redes')} /></label>
          <label className="f">Foto atual do seu rosto
            <input className="i" type="file" accept="image/*" onChange={(e) => setFoto(e.target.files?.[0] || null)} />
          </label>
        </section>

        <section className="card stack">
          <h3>Sua caminhada</h3>
          <label className="f">Ensino médio
            <select className="i" required value={f.ensino_medio} onChange={set('ensino_medio')}>
              <option value="">Selecione</option><option value="completo">Completo</option><option value="cursando">Cursando</option><option value="incompleto">Não concluí</option>
            </select>
          </label>
          <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0 }}>
            <legend style={{ fontSize: 14, fontWeight: 500, marginBottom: 6 }}>Já fez parte de seminário diocesano, instituto religioso, nova comunidade ou ordem religiosa?</legend>
            <div className="row">
              <label className="check"><input type="radio" name="reg" value="nao" checked={f.vocacao_regressa === 'nao'} onChange={set('vocacao_regressa')} />Não</label>
              <label className="check"><input type="radio" name="reg" value="sim" checked={f.vocacao_regressa === 'sim'} onChange={set('vocacao_regressa')} />Sim</label>
            </div>
            {f.vocacao_regressa === 'sim' && <label className="f">Qual e por quanto tempo?<input className="i" value={f.regressa_detalhe || ''} onChange={set('regressa_detalhe')} /></label>}
          </fieldset>
          <label className="f">Como você conheceu os Carmelitas Mensageiros?
            <select className="i" value={f.como_conheceu} onChange={set('como_conheceu')}><option value="">Selecione</option>{COMO_CONHECEU.map((c) => <option key={c}>{c}</option>)}</select>
          </label>
          <label className="check"><input type="checkbox" checked={!!f.ciente} onChange={set('ciente')} required />Estou ciente de que os encontros vocacionais acontecem em São Paulo, no sítio dos freis em Parelheiros.</label>
        </section>

        <section className="card stack">
          <label className="check"><input type="checkbox" checked={!!f.consentimento} onChange={set('consentimento')} />Autorizo o Instituto Carmelitas Mensageiros do Espírito Santo a tratar meus dados pessoais para o acompanhamento vocacional, conforme a LGPD (Lei 13.709/18). Os dados são vistos apenas pela equipe vocacional.</label>
        </section>

        {erro && <div className="note warn" role="alert">{erro}</div>}
        <button className="btn primary block" disabled={enviando}>{enviando ? 'Enviando…' : 'Enviar inscrição'}</button>
      </form>
    </Publico>
  );
}
