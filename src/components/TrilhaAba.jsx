// Aba "Trilha" na ficha do vocacionado: a lista completa e o estado de cada vídeo. Um toque em "Enviar pelo WhatsApp"
// libera o vídeo e abre o WhatsApp do jovem com a mensagem e o link daquele vídeo (o frei só aperta enviar).
// Depois, a aba mostra se ele abriu o link, se marcou "Assisti" e o que ficou para ele.
import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase.js';
import { linkWhatsApp, primeiroNome } from '../lib/config.js';
import { linkTrilha, mensagemLiberacao, mensagemLembrete, diasDesde, data, capa, avisoTrilha } from '../lib/trilha.js';

const temWhats = (n) => String(n || '').replace(/\D/g, '').length >= 10;
const quando = (iso) => (iso ? new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '');

async function copiar(texto) {
  try { await navigator.clipboard.writeText(texto); return true; } catch {
    const t = document.createElement('textarea'); t.value = texto; document.body.appendChild(t); t.select();
    const ok = document.execCommand('copy'); t.remove(); return ok;
  }
}

export default function TrilhaAba({ v, equipe = [] }) {
  const [videos, setVideos] = useState(null);
  const [libs, setLibs] = useState([]);
  const [dias, setDias] = useState(7);
  const [confirma, setConfirma] = useState(null); // { tipo: 'desfazer', video, lib }
  const [falha, setFalha] = useState('');
  const [enviando, setEnviando] = useState(null);
  const [mensagem, setMensagem] = useState(null); // { titulo, texto, rotulo }
  const [copiado, setCopiado] = useState('');
  const [erro, setErro] = useState('');
  const link = linkTrilha(v.token);

  async function carregar() {
    const [a, b, c] = await Promise.all([
      supabase.from('trilha_videos').select('*').order('ordem').order('criado_em'),
      supabase.from('trilha_liberacoes').select('*').eq('vocacionado_id', v.id),
      supabase.from('trilha_config').select('lembrete_dias').eq('id', 1).maybeSingle(),
    ]);
    setFalha(avisoTrilha(a.error || b.error));
    setVideos(a.data || []);
    setLibs(b.data || []);
    if (c.data?.lembrete_dias) setDias(c.data.lembrete_dias);
  }
  useEffect(() => { carregar(); }, [v.id]); // eslint-disable-line

  if (videos === null) return <div className="card muted">Carregando a trilha…</div>;
  if (falha) return <div className="note warn stack" style={{ gap: 8 }}><b>A trilha não carregou.</b><span>{falha}</span><button className="btn sm" style={{ alignSelf: 'flex-start' }} onClick={carregar}>Tentar de novo</button></div>;

  const libDe = (vid) => libs.find((l) => l.video_id === vid);
  // a lista: os vídeos ativos, mais os desativados que este jovem já recebeu
  const lista = videos.filter((x) => x.ativo || libDe(x.id));
  const proximo = lista.find((x) => x.ativo && !libDe(x.id));
  const parados = libs.filter((l) => !l.assistido_em && diasDesde(l.liberado_em) >= dias);
  const nomeEquipe = (id) => equipe.find((e) => e.id === id)?.nome;

  const textoDe = (video) => mensagemLiberacao({ nome: v.nome, titulo: video.titulo, link: linkTrilha(v.token, video.id) });
  // marca que a mensagem foi aberta no WhatsApp (sem a coluna nova, segue sem marcar)
  const marcarEnvio = (lib) => supabase.from('trilha_liberacoes').update({ enviado_em: new Date().toISOString() }).eq('id', lib.id).then(() => carregar());

  // um toque: libera o vídeo e abre o WhatsApp do jovem com a mensagem pronta e o link direto do vídeo
  async function enviar(video) {
    setErro(''); setMensagem(null); setEnviando(video.id);
    // a janela abre já no toque (senão o navegador bloqueia) e recebe o endereço do WhatsApp depois de gravar
    const janela = temWhats(v.whatsapp) ? window.open('', '_blank') : null;
    const agora = new Date().toISOString();
    let { error } = await supabase.from('trilha_liberacoes').insert({ vocacionado_id: v.id, video_id: video.id, enviado_em: agora });
    if (error && /enviado_em/.test(error.message || '')) ({ error } = await supabase.from('trilha_liberacoes').insert({ vocacionado_id: v.id, video_id: video.id }));
    setEnviando(null);
    if (error) { janela?.close(); return setErro('Não foi possível liberar agora. Tente de novo.'); }
    const texto = textoDe(video);
    if (temWhats(v.whatsapp)) {
      const url = linkWhatsApp(v.whatsapp, texto);
      if (janela && !janela.closed) janela.location.href = url; else window.location.href = url;
      setMensagem({ rotulo: `Vídeo liberado e WhatsApp aberto com a mensagem para ${nome1}. É só enviar.`, texto, aberto: true });
    } else {
      setMensagem({ rotulo: 'Vídeo liberado. Este vocacionado está sem WhatsApp cadastrado: copie a mensagem e envie por onde puder.', texto });
    }
    setCopiado('');
    carregar();
  }
  async function desfazer(lib) {
    setErro('');
    const { error } = await supabase.from('trilha_liberacoes').delete().eq('id', lib.id);
    setConfirma(null);
    if (error) return setErro('Não foi possível desfazer agora. Tente de novo.');
    setMensagem(null);
    carregar();
  }
  const mostrar = (rotulo, texto, lib) => { setMensagem({ rotulo, texto, lib }); setCopiado(''); window.scrollTo({ top: 0, behavior: 'smooth' }); };

  const assistidos = libs.filter((l) => l.assistido_em).length;
  const estado = (x) => { const l = libDe(x.id); return !l ? 'fechado' : l.assistido_em ? 'assistido' : 'liberado'; };
  const nome1 = primeiroNome(v.nome) || v.nome.split(' ')[0];

  return (
    <div className="stack">
      <section className="ta-capa" style={{ backgroundImage: 'linear-gradient(180deg, rgba(18,12,7,.35), rgba(18,12,7,.92) 70%), url(./img/trilha/subida.webp)' }}>
        <p className="ta-rotulo">Trilha de vídeos</p>
        <h3 className="ta-titulo">A subida de {nome1}</h3>
        <div className="ta-marcos" aria-label={`${libs.length} de ${lista.length} liberados, ${assistidos} assistidos`}>
          {lista.map((x) => <i key={x.id} className={'ta-m ta-m--' + estado(x)} title={x.titulo} />)}
        </div>
        <p className="ta-resumo">{libs.length} de {lista.length} {libs.length === 1 ? 'liberado' : 'liberados'} · {assistidos} {assistidos === 1 ? 'assistido' : 'assistidos'}</p>
        <p className="ta-texto">Um vídeo de cada vez, no ritmo da conversa. {nome1} vê só o que você liberar, pelo link pessoal, sem senha.</p>
        <div className="row">
          <button className="ta-bt" onClick={async () => setCopiado((await copiar(link)) ? 'link' : '')}>{copiado === 'link' ? 'Link copiado ✓' : 'Copiar o link da trilha'}</button>
          <a className="ta-bt" href={link} target="_blank" rel="noreferrer">Ver como o jovem vê</a>
        </div>
      </section>

      {mensagem && (
        <div className="note ok stack" style={{ gap: 8 }} role="status">
          <b>{mensagem.rotulo}</b>
          <textarea className="i" readOnly rows={5} value={mensagem.texto} aria-label="Mensagem pronta para o WhatsApp" />
          <div className="row">
            <button className="btn sm" onClick={async () => setCopiado((await copiar(mensagem.texto)) ? 'msg' : '')}>{copiado === 'msg' ? 'Mensagem copiada ✓' : 'Copiar mensagem'}</button>
            {temWhats(v.whatsapp) && <a className={'btn sm' + (mensagem.aberto ? '' : ' primary')} href={linkWhatsApp(v.whatsapp, mensagem.texto)} target="_blank" rel="noreferrer" onClick={() => mensagem.lib && marcarEnvio(mensagem.lib)}>{mensagem.aberto ? 'Abrir o WhatsApp de novo' : 'Abrir no WhatsApp'}</a>}
            <button className="linkbtn" onClick={() => setMensagem(null)}>Fechar</button>
          </div>
          <span className="small">Nada é enviado sozinho: o WhatsApp abre com a mensagem e você aperta enviar.</span>
        </div>
      )}

      {confirma && (
        <div className="note warn stack" style={{ gap: 10 }} role="alertdialog" aria-label="Confirmação">
          <span>Desfazer a liberação de <b>{confirma.video.titulo}</b>? O vídeo volta a ficar fechado para ele.</span>
          <div className="row">
            <button className="btn danger" onClick={() => desfazer(confirma.lib)}>Sim, desfazer</button>
            <button className="btn" onClick={() => setConfirma(null)}>Cancelar</button>
          </div>
        </div>
      )}
      {erro && <div className="note warn">{erro}</div>}

      {!confirma && (proximo ? (
        <div className="ta-proximo">
          <Capa url={proximo.video_url} />
          <div className="ta-proximo__txt">
            <span className="ta-rotulo ta-rotulo--escuro">Próximo passo</span>
            <b className="ta-proximo__titulo">{proximo.titulo}</b>
            <button className="btn primary" disabled={enviando === proximo.id} onClick={() => enviar(proximo)}>{enviando === proximo.id ? 'Liberando…' : temWhats(v.whatsapp) ? 'Liberar e enviar pelo WhatsApp' : 'Liberar próximo vídeo'}</button>
            <span className="small muted">{temWhats(v.whatsapp) ? `Abre o WhatsApp de ${nome1} (${v.whatsapp}) com a mensagem e o link direto do vídeo.` : 'Sem WhatsApp cadastrado: a mensagem aparece para copiar.'}</span>
          </div>
        </div>
      ) : <div className="note info">{lista.length ? 'Todos os vídeos da trilha já foram liberados.' : 'A trilha ainda não tem vídeos. A gestão cadastra em Trilha.'}</div>)}

      {parados.map((l) => {
        const x = videos.find((y) => y.id === l.video_id);
        return (
          <div key={l.id} className="note info stack" style={{ gap: 8 }}>
            <span><b>{x?.titulo}</b> foi liberado há {diasDesde(l.liberado_em)} dias e ainda não foi assistido. Você decide se lembra ou espera.</span>
            <button className="btn sm" style={{ alignSelf: 'flex-start' }} onClick={() => mostrar('Lembrete pronto (só se você achar bom enviar):', mensagemLembrete({ nome: v.nome, titulo: x?.titulo, link: linkTrilha(v.token, l.video_id) }), l)}>Preparar um lembrete</button>
          </div>
        );
      })}

      <ol className="ta-caminho" aria-label="Os vídeos da trilha">
        {lista.map((x, k) => {
          const l = libDe(x.id);
          const e = estado(x);
          return (
            <li key={x.id} className={'ta-passo ta-passo--' + e}>
              <span className="ta-ponto" aria-hidden="true" />
              <Capa url={x.video_url} fechado={e === 'fechado'} />
              <div className="ta-passo__txt">
                <span className="ta-num">{String(k + 1).padStart(2, '0')}{x.exemplo && <> · <span className="ta-ex">exemplo</span></>}{!x.ativo && ' · fora da trilha'}</span>
                <b className="ta-passo__titulo">{x.titulo}</b>
                <span className={'ta-estado ta-estado--' + e}>
                  {e === 'fechado' && 'Bloqueado'}
                  {e === 'liberado' && `Liberado em ${data(l.liberado_em)}`}
                  {e === 'assistido' && `Assistido em ${data(l.assistido_em)}`}
                </span>
                {l && <span className="ta-meta">{e === 'assistido' ? `Liberado em ${data(l.liberado_em)}` : 'Ainda não assistido'}{nomeEquipe(l.liberado_por) ? ` · liberado por ${nomeEquipe(l.liberado_por)}` : ''}</span>}
                {l && (
                  <span className="ta-sinais">
                    <span className={l.enviado_em ? 'ok' : ''}>{l.enviado_em ? `✓ WhatsApp aberto ${quando(l.enviado_em)}` : '○ Mensagem não enviada pelo sistema'}</span>
                    <span className={l.aberto_em ? 'ok' : ''}>{l.aberto_em ? `✓ Abriu o link ${quando(l.aberto_em)}${l.aberturas > 1 ? ` · ${l.aberturas} vezes` : ''}` : '○ Ainda não abriu o link'}</span>
                  </span>
                )}
                {l?.resposta && (
                  <blockquote className="ta-resposta">
                    “{l.resposta}”
                    <cite>O que ficou para {nome1}{l.respondido_em ? ` · ${data(l.respondido_em)}` : ''}</cite>
                  </blockquote>
                )}
                <div className="ta-acoes">
                  {!l && x.ativo && proximo?.id !== x.id && <button className="linkbtn small" disabled={enviando === x.id} onClick={() => { window.scrollTo({ top: 0, behavior: 'smooth' }); enviar(x); }}>Liberar e enviar este fora da ordem</button>}
                  {l && temWhats(v.whatsapp) && <a className="linkbtn small" href={linkWhatsApp(v.whatsapp, textoDe(x))} target="_blank" rel="noreferrer" onClick={() => marcarEnvio(l)}>Enviar de novo pelo WhatsApp</a>}
                  {l && <button className="linkbtn small" onClick={() => mostrar('Mensagem pronta:', textoDe(x), l)}>Ver a mensagem</button>}
                  {l && !l.assistido_em && <button className="linkbtn small" style={{ color: 'var(--fire)' }} onClick={() => { setConfirma({ tipo: 'desfazer', video: x, lib: l }); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>Desfazer</button>}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function Capa({ url, fechado }) {
  const src = capa(url);
  return (
    <div className={'ta-capa-video' + (fechado ? ' ta-capa-video--fechado' : '')} aria-hidden="true">
      {src ? <img src={src} alt="" loading="lazy" /> : <span>vídeo</span>}
    </div>
  );
}
