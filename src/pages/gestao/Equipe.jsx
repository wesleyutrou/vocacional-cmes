import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase.js';
import { PAPEIS } from '../../lib/config.js';

// Só o administrador. Os logins são criados no painel do Supabase (Authentication › Users › Invite).
export default function Equipe() {
  const [lista, setLista] = useState([]);
  const [msg, setMsg] = useState('');
  const carregar = () => supabase.from('profiles').select('*').order('nome').then(({ data }) => setLista(data || []));
  useEffect(() => { carregar(); }, []);

  async function salvar(p, patch) {
    const { error } = await supabase.from('profiles').update(patch).eq('id', p.id);
    setMsg(error ? 'Não foi possível salvar.' : 'Salvo.'); carregar();
  }

  return (
    <div className="stack">
      <h1>Equipe</h1>
      <div className="note info">Para incluir alguém: no painel do Supabase, vá em <b>Authentication › Users › Invite user</b> e digite o e-mail. A pessoa recebe um link para criar a senha e aparece aqui. Depois, defina o nome e o papel.</div>
      {msg && <div className="note ok">{msg}</div>}
      {lista.map((p) => (
        <div key={p.id} className="card stack">
          <div className="grid2">
            <label className="f">Nome<input className="i" defaultValue={p.nome} onBlur={(e) => e.target.value !== p.nome && salvar(p, { nome: e.target.value })} /></label>
            <label className="f">Papel
              <select className="i" value={p.papel} onChange={(e) => salvar(p, { papel: e.target.value })}>
                {Object.entries(PAPEIS).map(([k, r]) => <option key={k} value={k}>{r}</option>)}
              </select>
            </label>
          </div>
          <label className="check"><input type="checkbox" checked={p.ativo} onChange={(e) => salvar(p, { ativo: e.target.checked })} />Acesso liberado</label>
        </div>
      ))}
    </div>
  );
}
