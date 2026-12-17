// Aba "Trilha" na ficha do vocacionado: a lista completa, o estado de cada vídeo, liberar o próximo (ou um específico),
// a mensagem de WhatsApp pronta (nunca enviada sozinha), o que ele assistiu e o que ficou para ele.
import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase.js';
import { linkWhatsApp } from '../lib/config.js';
import { linkTrilha, mensagemLiberacao, mensagemLembrete, diasDesde, data } from '../lib/trilha.js';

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
  const [confirma, setConfirma] = useState(null); // { tipo: 'liberar' | 'desfazer', video, lib }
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
    setVideos(a.data || []);
    setLibs(b.data || []);
    if (c.data?.lembrete_dias) setDias(c.data.lembrete_dias);
  }
  useEffect(() => { carregar(); }, [v.id]); // eslint-disable-line

  if (videos === null) return <div className="card muted">Carregando a trilha…</div>;

  const libDe = (vid) => libs.find((l) => l.video_id === vid);
  // a lista: os vídeos ativos, mais os desativados que este jovem já recebeu
  const lista = videos.filter((x) => x.ativo || libDe(x.id));
  const proximo = lista.find((x) => x.ativo && !libDe(x.id));
  const parados = libs.filter((l) => !l.assistido_em && diasDesde(l.liberado_em) >= dias);
  const nomeEquipe = (id) => equipe.find((e) => e.id === id)?.nome;

  async function liberar(video) {
    setErro('');
    const { error } = await supabase.from('trilha_liberacoes').insert({ vocacionado_id: v.id, video_id: video.id });
    setConfirma(null);
    if (error) return setErro('Não foi possível liberar agora. Tente de novo.');
    setMensagem({ titulo: video.titulo, rotulo: 'Vídeo liberado. Falta só avisar o jovem:', texto: mensagemLiberacao({ nome: v.nome, titulo: video.titulo, link }) });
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
  const mostrar = (rotulo, texto) => { setMensagem({ rotulo, texto }); setCopiado(''); window.scrollTo({ top: 0, behavior: 'smooth' }); };

  return (
    <div className="stack">
      <div className="card stack">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h3>Trilha de vídeos</h3>
          <span className="small muted">{libs.length} de {lista.length} {libs.length === 1 ? 'liberado' : 'liberados'} · {libs.filter((l) => l.assistido_em).length} {libs.filter((l) => l.assistido_em).length === 1 ? 'assistido' : 'assistidos'}</span>
        </div>
        <p className="small muted">Um vídeo de cada vez, no ritmo da conversa. O jovem vê só o que você liberar, pelo link pessoal dele, sem senha.</p>
        <div className="row">
          <button className="btn sm" onClick={async () => setCopiado((await copiar(link)) ? 'link' : '')}>{copiado === 'link' ? 'Link copiado ✓' : 'Copiar o link da trilha'}</button>
          <a className="btn sm" href={link} target="_blank" rel="noreferrer">Ver como o jovem vê</a>
        </div>

        {mensagem && (
          <div className="note ok stack" style={{ gap: 8 }} role="status">
            <b>{mensagem.rotulo}</b>
            <textarea className="i" readOnly rows={5} value={mensagem.texto} aria-label="Mensagem pronta para o WhatsApp" />
            <div className="row">
              <button className="btn sm" onClick={async () => setCopiado((await copiar(mensagem.texto)) ? 'msg' : '')}>{copiado === 'msg' ? 'Mensagem copiada ✓' : 'Copiar mensagem'}</button>
              <a className="btn sm primary" href={linkWhatsApp(v.whatsapp, mensagem.texto)} target="_blank" rel="noreferrer">Abrir no WhatsApp</a>
              <button className="linkbtn" onClick={() => setMensagem(null)}>Fechar</button>
            </div>
            <span className="small">Nada é enviado sozinho: você revisa e envia.</span>
          </div>
        )}

        {confirma && (
          <div className="note warn stack" style={{ gap: 10 }} role="alertdialog" aria-label="Confirmação">
            {confirma.tipo === 'liberar'
              ? <span>Liberar <b>{confirma.video.titulo}</b> para {v.nome.split(' ')[0]}? Ele passa a ver este vídeo pelo link pessoal.</span>
              : <span>Desfazer a liberação de <b>{confirma.video.titulo}</b>? O vídeo volta a ficar fechado para ele.</span>}
            <div className="row">
              <button className={'btn ' + (confirma.tipo === 'liberar' ? 'primary' : 'danger')} onClick={() => (confirma.tipo === 'liberar' ? liberar(confirma.video) : desfazer(confirma.lib))}>
                {confirma.tipo === 'liberar' ? 'Sim, liberar' : 'Sim, desfazer'}
              </button>
              <button className="btn" onClick={() => setConfirma(null)}>Cancelar</button>
            </div>
          </div>
        )}
        {erro && <div className="note warn">{erro}</div>}

        {!confirma && (proximo
          ? <button className="btn primary block" onClick={() => { setConfirma({ tipo: 'liberar', video: proximo }); setMensagem(null); }}>Liberar próximo vídeo: {proximo.titulo}</button>
          : <div className="note info">{lista.length ? 'Todos os vídeos da trilha já foram liberados.' : 'A trilha ainda não tem vídeos. A gestão cadastra em Trilha.'}</div>)}
      </div>

      {parados.map((l) => {
        const x = videos.find((y) => y.id === l.video_id);
        return (
          <div key={l.id} className="note info stack" style={{ gap: 8 }}>
            <span><b>{x?.titulo}</b> foi liberado há {diasDesde(l.liberado_em)} dias e ainda não foi assistido. Você decide se lembra ou espera.</span>
            <button className="btn sm" style={{ alignSelf: 'flex-start' }} onClick={() => mostrar('Lembrete pronto (só se você achar bom enviar):', mensagemLembrete({ nome: v.nome, titulo: x?.titulo, link }))}>Preparar um lembrete</button>
          </div>
        );
      })}

      <div className="card stack" style={{ gap: 0 }}>
        {lista.map((x, k) => {
          const l = libDe(x.id);
          return (
            <div key={x.id} className="stack" style={{ gap: 6, padding: '12px 0', borderBottom: k < lista.length - 1 ? '1px solid #f1e9dd' : 'none' }}>
              <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <span style={{ flex: 1 }}><span className="muted small">{k + 1}.</span> <b>{x.titulo}</b>{x.exemplo && <> <span className="pill gray">exemplo</span></>}{!x.ativo && <> <span className="pill gray">fora da trilha</span></>}</span>
                {!l && <span className="pill gray">Bloqueado</span>}
                {l && !l.assistido_em && <span className="pill info">Liberado em {data(l.liberado_em)}</span>}
                {l?.assistido_em && <span className="pill ok">Assistido em {data(l.assistido_em)}</span>}
              </div>
              {l && <span className="small muted">Liberado em {data(l.liberado_em)}{nomeEquipe(l.liberado_por) ? ` por ${nomeEquipe(l.liberado_por)}` : ''}{l.assistido_em ? ` · assistido em ${data(l.assistido_em)}` : ' · ainda não assistido'}</span>}
              {l?.resposta && (
                <div className="blk" style={{ background: 'var(--gold-soft)', borderColor: 'transparent' }}>
                  <span className="small muted">O que ficou para ele{l.respondido_em ? ` · ${data(l.respondido_em)}` : ''}</span>
                  <span style={{ fontFamily: 'Lora, serif', fontStyle: 'italic' }}>“{l.resposta}”</span>
                </div>
              )}
              <div className="row" style={{ gap: 4 }}>
                {!l && x.ativo && proximo?.id !== x.id && <button className="linkbtn small" onClick={() => { setConfirma({ tipo: 'liberar', video: x }); setMensagem(null); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>Liberar este fora da ordem</button>}
                {l && <button className="linkbtn small" onClick={() => mostrar('Mensagem pronta:', mensagemLiberacao({ nome: v.nome, titulo: x.titulo, link }))}>Mensagem de WhatsApp</button>}
                {l && !l.assistido_em && <button className="linkbtn small" style={{ color: 'var(--fire)', marginLeft: 12 }} onClick={() => { setConfirma({ tipo: 'desfazer', video: x, lib: l }); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>Desfazer</button>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
