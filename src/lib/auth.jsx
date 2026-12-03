import { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from './supabase.js';

const Ctx = createContext(null);

export function AuthProvider({ children }) {
  const [sessao, setSessao] = useState(undefined);
  const [perfil, setPerfil] = useState(null);
  // Link de convite ou de "esqueci a senha": pedir para criar a senha
  const [definirSenha, setDefinirSenha] = useState(() => /type=(recovery|invite|signup)/.test(window.location.hash));

  useEffect(() => {
    if (!supabase) { setSessao(null); return; }
    supabase.auth.getSession().then(({ data }) => setSessao(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((ev, s) => {
      if (ev === 'PASSWORD_RECOVERY') setDefinirSenha(true);
      setSessao(s);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!sessao) { setPerfil(null); return; }
    supabase.from('profiles').select('*').eq('id', sessao.user.id).single()
      .then(({ data }) => setPerfil(data || { id: sessao.user.id, nome: '', papel: 'acompanhador', ativo: false }));
  }, [sessao]);

  const papel = perfil?.papel;
  const valor = {
    sessao, perfil, carregando: sessao === undefined || (sessao && !perfil),
    gestor: papel === 'superior' || papel === 'secretario',
    admin: papel === 'admin',
    acompanhador: papel === 'acompanhador',
    sair: () => supabase.auth.signOut(),
    definirSenha, senhaDefinida: () => setDefinirSenha(false),
  };
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);
