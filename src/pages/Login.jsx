import { useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { supabase } from '../lib/supabase.js';
import { useAuth } from '../lib/auth.jsx';

export default function Login() {
  const { sessao } = useAuth();
  const loc = useLocation();
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  if (sessao) return <Navigate to={loc.state?.de || '/'} replace />;

  async function entrar(e) {
    e.preventDefault(); setErro(''); setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: senha });
    setBusy(false);
    if (error) setErro('E-mail ou senha incorretos.');
  }
  async function esqueci() {
    if (!email.trim()) return setErro('Digite seu e-mail primeiro.');
    setErro('');
    await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin + window.location.pathname });
    setMsg('Se o e-mail estiver cadastrado, você vai receber um link para criar uma nova senha.');
  }

  return (
    <div className="center wrap">
      <form className="card stack narrow" style={{ width: '100%', maxWidth: 400, textAlign: 'left' }} onSubmit={entrar}>
        <div style={{ textAlign: 'center' }}>
          <img src="./logo-cmes.png" alt="Logo dos Carmelitas Mensageiros do Espírito Santo" style={{ width: 150, height: 150, objectFit: 'contain' }} />
          <h1 style={{ fontSize: 26 }}>Vocacional CMES</h1>
          <p className="muted small">Acesso da equipe vocacional</p>
        </div>
        <label className="f">E-mail<input className="i" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></label>
        <label className="f">Senha<input className="i" type="password" required value={senha} onChange={(e) => setSenha(e.target.value)} autoComplete="current-password" /></label>
        {erro && <div className="note warn" role="alert">{erro}</div>}
        {msg && <div className="note ok">{msg}</div>}
        <button className="btn primary block" disabled={busy}>{busy ? 'Entrando…' : 'Entrar'}</button>
        <button type="button" className="linkbtn" onClick={esqueci}>Esqueci minha senha</button>
      </form>
    </div>
  );
}
