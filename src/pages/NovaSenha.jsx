import { useState } from 'react';
import { supabase } from '../lib/supabase.js';
import { useAuth } from '../lib/auth.jsx';

export default function NovaSenha() {
  const { senhaDefinida } = useAuth();
  const [s1, setS1] = useState('');
  const [s2, setS2] = useState('');
  const [erro, setErro] = useState('');
  const [busy, setBusy] = useState(false);

  async function salvar(e) {
    e.preventDefault();
    if (s1.length < 8) return setErro('Use pelo menos 8 caracteres.');
    if (s1 !== s2) return setErro('As senhas não são iguais.');
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: s1 });
    setBusy(false);
    if (error) return setErro('Não foi possível salvar. O link pode ter expirado: peça um novo.');
    window.location.hash = '#/';
    senhaDefinida();
  }

  return (
    <div className="center wrap">
      <form className="card stack" style={{ width: '100%', maxWidth: 400, textAlign: 'left' }} onSubmit={salvar}>
        <h2>Crie sua senha</h2>
        <p className="muted small">Você vai usar esta senha para entrar no Vocacional CMES.</p>
        <label className="f">Nova senha<input className="i" type="password" value={s1} onChange={(e) => setS1(e.target.value)} autoComplete="new-password" /></label>
        <label className="f">Repita a senha<input className="i" type="password" value={s2} onChange={(e) => setS2(e.target.value)} autoComplete="new-password" /></label>
        {erro && <div className="note warn" role="alert">{erro}</div>}
        <button className="btn primary block" disabled={busy}>{busy ? 'Salvando…' : 'Salvar senha'}</button>
      </form>
    </div>
  );
}
