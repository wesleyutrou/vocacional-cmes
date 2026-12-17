import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { configurado } from './lib/supabase.js';
import { useAuth } from './lib/auth.jsx';
import Layout from './components/Layout.jsx';
import Inscricao from './pages/publico/Inscricao.jsx';
import PreFicha from './pages/publico/PreFicha.jsx';
import Trilha from './pages/publico/Trilha.jsx';
import Login from './pages/Login.jsx';
import NovaSenha from './pages/NovaSenha.jsx';
import Inicio from './pages/acomp/Inicio.jsx';
import Vocacionados from './pages/acomp/Vocacionados.jsx';
import Vocacionado from './pages/acomp/Vocacionado.jsx';
import Atendimento from './pages/acomp/Atendimento.jsx';
import Fichas from './pages/gestao/Fichas.jsx';
import Encontros from './pages/gestao/Encontros.jsx';
import Numeros from './pages/gestao/Numeros.jsx';
import Equipe from './pages/gestao/Equipe.jsx';
import ImprimirFolha from './pages/gestao/ImprimirFolha.jsx';
import Cadastrar from './pages/gestao/Cadastrar.jsx';
import TrilhaGestao from './pages/gestao/TrilhaGestao.jsx';
import Integracoes from './pages/gestao/Integracoes.jsx';
import Presenca from './pages/gestao/Presenca.jsx';
import Acompanhadores from './pages/gestao/Acompanhadores.jsx';
import Reuniao from './pages/gestao/Reuniao.jsx';
import FichasImprimir from './pages/gestao/FichasImprimir.jsx';
import ImprimirEncontro from './pages/gestao/ImprimirEncontro.jsx';

function Protegido({ children, so }) {
  const { sessao, perfil, carregando, gestor, admin } = useAuth();
  const loc = useLocation();
  if (carregando) return <div className="center muted">Carregando…</div>;
  if (!sessao) return <Navigate to="/login" replace state={{ de: loc.pathname }} />;
  if (perfil && perfil.ativo === false) {
    return <div className="center wrap"><div className="stack narrow"><h2>Acesso pendente</h2><p className="muted">Seu login existe, mas ainda não foi liberado. Peça ao administrador para ativar seu perfil.</p></div></div>;
  }
  if (so === 'gestor' && !gestor) return <Navigate to="/" replace />;
  if (so === 'gestor-admin' && !gestor && !admin) return <Navigate to="/" replace />;
  if (so === 'admin' && !admin) return <Navigate to="/" replace />;
  if (so === 'equipe' && admin) return <Navigate to="/" replace />;
  return <Layout>{children}</Layout>;
}

export default function App() {
  if (!configurado) {
    return (
      <div className="center wrap"><div className="stack narrow">
        <h2>Configuração pendente</h2>
        <p className="muted">Faltam as variáveis VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY. Veja o passo a passo no README do projeto.</p>
      </div></div>
    );
  }
  return <Rotas />;
}

function Rotas() {
  const { definirSenha, sessao } = useAuth();
  if (definirSenha && sessao) return <NovaSenha />;
  return (
    <Routes>
      <Route path="/inscricao" element={<Inscricao />} />
      <Route path="/pre-ficha/:token" element={<PreFicha />} />
      <Route path="/trilha/:token" element={<Trilha />} />
      <Route path="/trilha/:token/:video" element={<Trilha />} />
      <Route path="/login" element={<Login />} />
      <Route path="/" element={<Protegido><Inicio /></Protegido>} />
      <Route path="/vocacionados" element={<Protegido so="equipe"><Vocacionados /></Protegido>} />
      <Route path="/vocacionado/:id" element={<Protegido so="equipe"><Vocacionado /></Protegido>} />
      <Route path="/atendimento/:vocId" element={<Protegido so="equipe"><Atendimento /></Protegido>} />
      <Route path="/triagem" element={<Protegido so="gestor"><Fichas key="triagem" modo="triagem" /></Protegido>} />
      <Route path="/inscricoes" element={<Protegido so="gestor"><Fichas key="inscricoes" modo="inscricoes" /></Protegido>} />
      <Route path="/fichas" element={<Protegido so="gestor"><FichasImprimir /></Protegido>} />
      <Route path="/acompanhadores" element={<Protegido so="gestor"><Acompanhadores /></Protegido>} />
      <Route path="/acompanhadores/:id" element={<Protegido so="gestor"><Acompanhadores /></Protegido>} />
      <Route path="/reuniao" element={<Protegido so="gestor"><Reuniao /></Protegido>} />
      <Route path="/presenca" element={<Protegido so="gestor"><Presenca /></Protegido>} />
      <Route path="/trilha" element={<Protegido so="gestor"><TrilhaGestao /></Protegido>} />
      <Route path="/integracoes" element={<Protegido so="gestor"><Integracoes /></Protegido>} />
      <Route path="/cadastrar" element={<Protegido so="gestor"><Cadastrar /></Protegido>} />
      <Route path="/imprimir-encontro/:encontroId" element={<Protegido so="gestor"><ImprimirEncontro /></Protegido>} />
      <Route path="/imprimir/:id" element={<Protegido so="gestor"><ImprimirFolha /></Protegido>} />
      <Route path="/encontros" element={<Protegido so="gestor-admin"><Encontros /></Protegido>} />
      <Route path="/numeros" element={<Protegido so="gestor-admin"><Numeros /></Protegido>} />
      <Route path="/equipe" element={<Protegido so="admin"><Equipe /></Protegido>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
