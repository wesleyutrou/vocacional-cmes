// A trilha do vocacionado, pelo link pessoal (sem login): o vídeo liberado agora, os anteriores para rever e os
// próximos só como caminho ainda fechado, sem título. "Assisti" e o "O que ficou para você?" vão para o acompanhador.
// O link de cada envio aponta para um vídeo (#/trilha/<token>/<vídeo>): a página abre nele e avisa o acompanhador que abriu.
import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { supabase } from '../../lib/supabase.js';
import { lerVideo, data } from '../../lib/trilha.js';

export default function Trilha() {
  const { token, video } = useParams();
  const [info, setInfo] = useState(undefined);
  const [aberto, setAberto] = useState(null); // vídeo anterior aberto para rever
  const avisou = useRef(false);

  async function carregar() {
    const { data: d, error } = await supabase.rpc('trilha_info', { p_token: token });
    setInfo(error ? 'erro' : d || null);
  }
  useEffect(() => { carregar(); }, [token]); // eslint-disable-line
  // veio pelo link de um vídeo: abre nele, rola até ele e registra a abertura (uma vez por visita)
  useEffect(() => {
    if (!video || !info || info === 'erro' || avisou.current) return;
    const alvo = info.liberados.find((x) => x.id === video);
    if (!alvo) return;
    avisou.current = true;
    supabase.rpc('trilha_abriu', { p_token: token, p_video: video }).then(() => {}, () => {});
    if (alvo !== info.liberados[0]) setAberto(video);
    setTimeout(() => document.getElementById(`v-${video}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 150);
  }, [info, video, token]);

  if (info === undefined) return <Moldura><p className="tr-leve">Abrindo a sua trilha…</p></Moldura>;
  if (info === 'erro') return <Moldura><p className="fx-texto">Não conseguimos abrir agora. Confira a internet e tente de novo.</p><button className="fx-seguir tr-sozinho" onClick={carregar}>Tentar de novo</button></Moldura>;
  if (!info) return <Moldura><p className="fx-texto">Este link não está ativo. Se precisar, fale com o seu acompanhador pelo WhatsApp.</p></Moldura>;

  const [agora, ...antes] = info.liberados;
  return (
    <Moldura>
      <header className="tr-capa">
        <p className="fx-bloco">Sua trilha</p>
        <h1 className="fx-titulo">Olá, {info.nome}.</h1>
        <p className="tr-leve">Um passo de cada vez. Cada vídeo chega quando é hora de conversar sobre ele.</p>
      </header>

      <ol className="tr-caminho" aria-label="O caminho da trilha">
        {info.fechados > 1 && (
          <li className="tr-ponto tr-ponto--fechado" aria-label={`Mais ${info.fechados - 1} passos adiante, ainda fechados`}>
            <span className="tr-marco" aria-hidden="true" />
            <span className="tr-fechado">{info.fechados === 2 ? 'Mais 1 passo adiante' : `Mais ${info.fechados - 1} passos adiante`} · ainda fechados</span>
          </li>
        )}
        {info.fechados > 0 && (
          <li className="tr-ponto tr-ponto--fechado" aria-label="O próximo passo, ainda fechado">
            <span className="tr-marco" aria-hidden="true" />
            <span className="tr-fechado">O próximo passo · ainda fechado</span>
          </li>
        )}

        {agora ? (
          <li className="tr-ponto tr-ponto--agora" id={`v-${agora.id}`}>
            <span className="tr-marco" aria-hidden="true" />
            <Atual v={agora} token={token} aoSalvar={carregar} />
          </li>
        ) : (
          <li className="tr-ponto tr-ponto--agora">
            <span className="tr-marco" aria-hidden="true" />
            <div className="tr-cartao">
              <p className="fx-texto">O primeiro vídeo ainda vai chegar. O seu acompanhador libera quando for a hora, e avisa você pelo WhatsApp.</p>
            </div>
          </li>
        )}

        {antes.map((v) => (
          <li key={v.id} className="tr-ponto tr-ponto--antes" id={`v-${v.id}`}>
            <span className="tr-marco" aria-hidden="true" />
            <button className="tr-rever" aria-expanded={aberto === v.id} onClick={() => setAberto(aberto === v.id ? null : v.id)}>
              <span className="tr-rever__titulo">{v.titulo}</span>
              <span className="tr-rever__data">{v.assistido_em ? `assistido em ${data(v.assistido_em)}` : `liberado em ${data(v.liberado_em)}`} · {aberto === v.id ? 'fechar' : 'rever'}</span>
            </button>
            {aberto === v.id && <div className="tr-cartao tr-cartao--rever"><Atual v={v} token={token} aoSalvar={carregar} anterior /></div>}
          </li>
        ))}
      </ol>
      <p className="tr-pe">Esta página é só sua. Por ela, o seu acompanhador vê o que você assistiu e o que ficou para você, e mais ninguém.</p>
    </Moldura>
  );
}

function Atual({ v, token, aoSalvar, anterior }) {
  const [resposta, setResposta] = useState(v.resposta || '');
  const [estado, setEstado] = useState('');
  const [editar, setEditar] = useState(!v.assistido_em);
  async function assisti() {
    setEstado('enviando');
    const { data: ok, error } = await supabase.rpc('trilha_assisti', { p_token: token, p_video: v.id, p_resposta: resposta });
    if (error || !ok) return setEstado('erro');
    setEstado('');
    setEditar(false);
    aoSalvar();
  }
  return (
    <div className={anterior ? '' : 'tr-cartao'}>
      {!anterior && <p className="tr-rotulo">Agora · liberado em {data(v.liberado_em)}</p>}
      {!anterior && <h2 className="tr-titulo">{v.titulo}</h2>}
      {v.contexto && <p className="tr-contexto">{v.contexto}</p>}
      <Video url={v.video_url} titulo={v.titulo} />
      {v.pergunta && (
        <div className="tr-pergunta"><b>Para levar ao próximo encontro</b>{v.pergunta}</div>
      )}
      {editar ? (
        <div className="tr-resposta">
          <label className="fx-campo">O que ficou para você? <span className="tr-opc">(opcional)</span>
            <textarea className="tr-area" rows={3} maxLength={600} value={resposta} onChange={(e) => setResposta(e.target.value)} placeholder="Uma frase já basta." />
          </label>
          {estado === 'erro' && <p className="fx-aviso">Não foi possível salvar agora. Confira a internet e tente de novo.</p>}
          <button className="fx-seguir tr-sozinho" onClick={assisti} disabled={estado === 'enviando'}>
            {estado === 'enviando' ? 'Salvando…' : v.assistido_em ? 'Salvar' : 'Assisti'}
          </button>
        </div>
      ) : (
        <div className="tr-feito">
          <p><span aria-hidden="true">✓</span> Assistido em {data(v.assistido_em)}. O seu acompanhador vai ver.</p>
          {v.resposta && <blockquote className="tr-citacao">{v.resposta}</blockquote>}
          <button className="fx-pular" onClick={() => setEditar(true)}>{v.resposta ? 'Mudar o que escrevi' : 'Escrever o que ficou'}</button>
        </div>
      )}
    </div>
  );
}

// o vídeo só carrega quando o jovem toca: a página abre leve, mesmo no 3G
function Video({ url, titulo }) {
  const [tocar, setTocar] = useState(false);
  const v = lerVideo(url);
  if (!v) return <div className="tr-video tr-video--vazio"><span>O vídeo ainda vai ser colocado aqui.</span></div>;
  if (v.tipo === 'arquivo') {
    return <div className="tr-video"><video src={v.url} controls playsInline preload="none" aria-label={titulo} /></div>;
  }
  return (
    <div className="tr-video">
      {tocar ? (
        <iframe src={`https://www.youtube-nocookie.com/embed/${v.id}?autoplay=1&playsinline=1&rel=0&modestbranding=1`} title={titulo}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
      ) : (
        <button className="tr-capa-video" onClick={() => setTocar(true)} aria-label={`Assistir: ${titulo}`}>
          <img src={`https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`} alt="" loading="lazy" />
          <span className="tr-play" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

function Moldura({ children }) {
  return (
    <div className="fx tr">
      <header className="fx-topo">
        <img src="./escudo.png" alt="" width="22" height="30" />
        <span>Vocacional CMES</span>
      </header>
      <div className="tr-pintura" aria-hidden="true" style={{ backgroundImage: 'url(./img/trilha/subida.webp)' }} />
      <main className="fx-palco tr-palco">{children}</main>
    </div>
  );
}
