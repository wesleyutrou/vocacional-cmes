import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase, enviarArquivo } from '../../lib/supabase.js';
import Voltar from '../../components/Voltar.jsx';

// Cadastro manual (jovem que apareceu no encontro sem ficha, ou vocacionados de antes do sistema)
export default function Cadastrar() {
  const nav = useNavigate();
  const [f, setF] = useState({ status: 'ativo' });
  const [foto, setFoto] = useState(null);
  const [equipe, setEquipe] = useState([]);
  const [erro, setErro] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  useEffect(() => { supabase.from('profiles').select('id,nome,papel').eq('ativo', true).neq('papel', 'admin').order('nome').then(({ data }) => setEquipe(data || [])); }, []);

  async function salvar(e) {
    e.preventDefault(); setErro(''); setBusy(true);
    try {
      const foto_path = foto ? await enviarArquivo('fotos', foto, 'cadastro/') : null;
      const { data, error } = await supabase.from('vocacionados').insert({
        nome: f.nome.trim(), nascimento: f.nascimento || null, cidade: f.cidade || null, uf: f.uf || null,
        whatsapp: f.whatsapp || null, email: f.email || null, acompanhador_id: f.acompanhador_id || null, status: f.status, foto_path,
      }).select('id').single();
      if (error) throw error;
      nav(`/vocacionado/${data.id}`, { replace: true });
    } catch { setErro('Não foi possível salvar.'); } finally { setBusy(false); }
  }

  return (
    <form className="stack narrow" onSubmit={salvar}>
      <Voltar para="/vocacionados" />
      <h1>Cadastrar vocacionado</h1>
      <p className="muted">Use para quem chegou sem a ficha de inscrição. O link da pré-ficha pode ser enviado depois, pela ficha do vocacionado.</p>
      <div className="card stack">
        <label className="f">Nome completo<input className="i" required value={f.nome || ''} onChange={set('nome')} /></label>
        <div className="grid2">
          <label className="f">Nascimento<input className="i" type="date" value={f.nascimento || ''} onChange={set('nascimento')} /></label>
          <label className="f">WhatsApp<input className="i" type="tel" value={f.whatsapp || ''} onChange={set('whatsapp')} /></label>
        </div>
        <div className="grid2">
          <label className="f">Cidade<input className="i" value={f.cidade || ''} onChange={set('cidade')} /></label>
          <label className="f">UF<input className="i" maxLength={2} value={f.uf || ''} onChange={set('uf')} /></label>
        </div>
        <label className="f">E-mail<input className="i" type="email" value={f.email || ''} onChange={set('email')} /></label>
        <div className="grid2">
          <label className="f">Acompanhador<select className="i" value={f.acompanhador_id || ''} onChange={set('acompanhador_id')}><option value="">Definir depois</option>{equipe.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}</select></label>
          <label className="f">Situação<select className="i" value={f.status} onChange={set('status')}><option value="ativo">Vocacionado oficial</option><option value="espera">Em espera</option></select></label>
        </div>
        <label className="f">Foto do rosto<input className="i" type="file" accept="image/*" onChange={(e) => setFoto(e.target.files?.[0] || null)} /></label>
      </div>
      {erro && <div className="note warn">{erro}</div>}
      <button className="btn primary block" disabled={busy}>{busy ? 'Salvando…' : 'Salvar'}</button>
    </form>
  );
}
