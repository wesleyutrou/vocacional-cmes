import { NavLink } from 'react-router-dom';
import { useAuth } from '../lib/auth.jsx';
import { PAPEIS } from '../lib/config.js';

const I = {
  casa: <path d="M3 10.5L12 3l9 7.5V20a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z" />,
  pessoas: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0113 0M16 4.5a3.5 3.5 0 010 7M18.5 20a6.5 6.5 0 00-2.5-5.1" /></>,
  fichas: <><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M8 8h8M8 12h8M8 16h5" /></>,
  cal: <><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></>,
  grafico: <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />,
  trilha: <><circle cx="12" cy="12" r="9" /><path d="M10 8.5l5 3.5-5 3.5z" /></>,
  plug: <path d="M9 2v6M15 2v6M6 8h12v3a6 6 0 01-12 0zM12 17v5" />,
  equipe: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0116 0" /></>,
};
const Ic = ({ n }) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{I[n]}</svg>;

export default function Layout({ children }) {
  const { perfil, gestor, admin, sair } = useAuth();
  const links = admin
    ? [['/', 'Início', 'casa'], ['/encontros', 'Encontros', 'cal'], ['/numeros', 'Números', 'grafico'], ['/equipe', 'Equipe', 'equipe']]
    : gestor
      ? [['/', 'Início', 'casa'], ['/fichas', 'Fichas', 'fichas'], ['/vocacionados', 'Vocacionados', 'pessoas'], ['/trilha', 'Trilha', 'trilha'], ['/encontros', 'Encontros', 'cal'], ['/numeros', 'Números', 'grafico'], ['/integracoes', 'Integrações', 'plug']]
      : [['/', 'Encontros', 'casa'], ['/vocacionados', 'Vocacionados', 'pessoas']];
  return (
    <>
      <header className="topbar">
        <div className="in">
          <img className="escudo" src="./escudo.png" alt="Escudo dos Carmelitas Mensageiros do Espírito Santo" />
          <div style={{ flex: 1 }}>
            <div style={{ fontFamily: 'Lora, serif', fontWeight: 600, fontSize: 18 }}>Vocacional CMES</div>
            <div className="small muted">{perfil?.nome} · {PAPEIS[perfil?.papel] || ''}</div>
          </div>
          <button className="btn sm" onClick={sair}>Sair</button>
        </div>
      </header>
      <main className="wrap">{children}</main>
      <nav className={'nav' + (links.length > 6 ? ' nav--muitos' : '')} aria-label="Menu principal">
        {links.map(([to, rot, ic]) => (
          <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => (isActive ? 'active' : '')}>
            <Ic n={ic} />{rot}
          </NavLink>
        ))}
      </nav>
    </>
  );
}
