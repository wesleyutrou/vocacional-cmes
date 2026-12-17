import { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../lib/auth.jsx';
import { supabase } from '../lib/supabase.js';
import { PAPEIS } from '../lib/config.js';

const I = {
  casa: <path d="M3 10.5L12 3l9 7.5V20a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z" />,
  pessoas: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0113 0M16 4.5a3.5 3.5 0 010 7M18.5 20a6.5 6.5 0 00-2.5-5.1" /></>,
  triagem: <path d="M3 4h18l-7 8.5V19l-4 2v-8.5z" />,
  fichas: <><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M8 8h8M8 12h8M8 16h5" /></>,
  cal: <><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></>,
  grafico: <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />,
  trilha: <><circle cx="12" cy="12" r="9" /><path d="M10 8.5l5 3.5-5 3.5z" /></>,
  plug: <path d="M9 2v6M15 2v6M6 8h12v3a6 6 0 01-12 0zM12 17v5" />,
  equipe: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0116 0" /></>,
  impressora: <><path d="M7 8V3h10v5" /><rect x="3" y="8" width="18" height="9" rx="2" /><path d="M7 14h10v7H7z" /></>,
  check: <><rect x="3" y="3" width="18" height="18" rx="3" /><path d="M8 12.5l3 3 5-6" /></>,
  mais: <><circle cx="5" cy="12" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="19" cy="12" r="1.6" /></>,
  sair: <path d="M15 4h3a2 2 0 012 2v12a2 2 0 01-2 2h-3M10 17l5-5-5-5M15 12H3" />,
};
const Ic = ({ n }) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{I[n]}</svg>;
const iniciais = (nome = '') => nome.split(' ').filter((p) => p && !/^(frei|fr\.?)$/i.test(p)).slice(0, 2).map((p) => p[0]).join('').toUpperCase();

export default function Layout({ children }) {
  const { perfil, gestor, admin, sair } = useAuth();
  const loc = useLocation();
  const [mais, setMais] = useState(false);
  const [novas, setNovas] = useState(0);
  // no celular cabem 4 itens + "Mais"; no computador, todos ficam no topo
  const links = admin
    ? [['/', 'Início', 'casa'], ['/encontros', 'Encontros', 'cal'], ['/numeros', 'Números', 'grafico'], ['/equipe', 'Equipe', 'equipe']]
    : gestor
      ? [['/', 'Início', 'casa'], ['/triagem', 'Triagem', 'triagem'], ['/inscricoes', 'Inscrições', 'fichas'], ['/fichas', 'Fichas', 'impressora'], ['/vocacionados', 'Vocacionados', 'pessoas'], ['/presenca', 'Presença', 'check'], ['/acompanhadores', 'Acompanhadores', 'equipe'], ['/trilha', 'Trilha', 'trilha'], ['/encontros', 'Encontros', 'cal'], ['/numeros', 'Números', 'grafico'], ['/integracoes', 'Integrações', 'plug']]
      : [['/', 'Encontros', 'casa'], ['/vocacionados', 'Vocacionados', 'pessoas']];
  const principais = links.length > 5 ? links.slice(0, 4) : links;
  const resto = links.length > 5 ? links.slice(4) : [];
  const ativo = (to) => (to === '/' ? loc.pathname === '/' : loc.pathname.startsWith(to));

  useEffect(() => { setMais(false); }, [loc.pathname]);
  useEffect(() => {
    if (!gestor) return;
    supabase.from('inscricoes').select('id', { count: 'exact', head: true }).eq('status', 'nova').then(({ count }) => setNovas(count || 0));
  }, [gestor, loc.pathname]);
  useEffect(() => {
    if (!mais) return;
    const esc = (e) => e.key === 'Escape' && setMais(false);
    window.addEventListener('keydown', esc); return () => window.removeEventListener('keydown', esc);
  }, [mais]);

  const item = ([to, rot, ic]) => (
    <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => (isActive ? 'active' : '')}>
      <Ic n={ic} /><span>{rot}</span>
      {to === '/triagem' && novas > 0 && <i className="nav-badge" aria-label={`${novas} novas`}>{novas}</i>}
    </NavLink>
  );
  return (
    <>
      <header className="topbar">
        <div className="in">
          <img className="escudo" src="./escudo.png" alt="Escudo dos Carmelitas Mensageiros do Espírito Santo" />
          <div className="topbar__marca">
            <b>Vocacional CMES</b>
            <span>Pastoral Vocacional · Carmelitas Mensageiros</span>
          </div>
          <div className="topbar__eu">
            <span className="topbar__avatar" aria-hidden="true">{iniciais(perfil?.nome)}</span>
            <span className="topbar__quem"><b>{perfil?.nome}</b><span>{PAPEIS[perfil?.papel] || ''}</span></span>
            <button className="topbar__sair" onClick={sair} aria-label="Sair"><Ic n="sair" /><span>Sair</span></button>
          </div>
        </div>
        <nav className="menu-topo" aria-label="Menu principal">
          <div className="in">{links.map(item)}</div>
        </nav>
      </header>
      <main className="wrap">{children}</main>
      <nav className="nav" aria-label="Menu principal">
        {principais.map(item)}
        {resto.length > 0 && (
          <button type="button" className={'nav-mais' + (resto.some(([to]) => ativo(to)) ? ' active' : '')} aria-expanded={mais} onClick={() => setMais(!mais)}>
            <Ic n="mais" /><span>Mais</span>
          </button>
        )}
      </nav>
      {mais && (
        <div className="mais-fundo" onClick={() => setMais(false)}>
          <div className="mais-folha" role="dialog" aria-label="Mais opções" onClick={(e) => e.stopPropagation()}>
            {resto.map(item)}
          </div>
        </div>
      )}
    </>
  );
}
