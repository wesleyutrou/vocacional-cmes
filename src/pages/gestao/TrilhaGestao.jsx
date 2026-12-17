// Trilha (gestão): a lista de vídeos, editável sem programador (título, link do vídeo, frase de contexto, pergunta,
// ordem), o prazo do lembrete gentil e a visão de todas as trilhas. Frei Douglas e Frei Alex veem e editam tudo.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../../lib/supabase.js';
import { lerVideo, data, capa, avisoTrilha } from '../../lib/trilha.js';

const NOVO = { titulo: '', video_url: '', contexto: '', pergunta: '', exemplo: false, ativo: true };

export default function TrilhaGestao() {
  const [videos, setVideos] = useState(null);
  const [libs, setLibs] = useState([]);
  const [vocs, setVocs] = useState([]);
  const [dias, setDias] = useState('');
  const [aberto, setAberto] = useState(null); // id do vídeo em edição, ou 'novo'
  const [form, setForm] = useState(NOVO);
  const [msg, setMsg] = useState('');
  const [falha, setFalha] = useState('');

  async function carregar() {
    const [a, b, c, d] = await Promise.all([
      supabase.from('trilha_videos').select('*').order('ordem').order('criado_em'),
      supabase.from('trilha_liberacoes').select('id,vocacionado_id,video_id,liberado_em,assistido_em,resposta,respondido_em'),
      supabase.from('vocacionados').select('id,nome,status,acompanhador_id').in('status', ['ativo', 'espera']).order('nome'),
      supabase.from('trilha_config').select('lembrete_dias').eq('id', 1).maybeSingle(),
    ]);
    setFalha(avisoTrilha(a.error || b.error));
    setVideos(a.data || []); setLibs(b.data || []); setVocs(c.data || []);
    if (d.data) setDias(String(d.data.lembrete_dias));
  }
  useEffect(() => { carregar(); }, []);

  if (videos === null) return <p className="muted">Carregando…</p>;
  if (falha) return <div className="stack"><h1>Trilha</h1><div className="note warn stack" style={{ gap: 8 }}><b>A trilha não carregou.</b><span>{falha}</span><button className="btn sm" style={{ alignSelf: 'flex-start' }} onClick={carregar}>Tentar de novo</button></div></div>;

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  function editar(x) { setAberto(x ? x.id : 'novo'); setForm(x ? { ...NOVO, ...x } : NOVO); setMsg(''); }

  async function salvar() {
    if (!form.titulo.trim()) return setMsg('Escreva o título do vídeo.');
    if (form.video_url.trim() && !lerVideo(form.video_url)) return setMsg('O link do vídeo não foi reconhecido. Use um link do YouTube ou de um arquivo .mp4.');
    const dados = { titulo: form.titulo.trim(), video_url: form.video_url.trim(), contexto: form.contexto.trim(), pergunta: form.pergunta.trim(),
      exemplo: !!form.exemplo, ativo: !!form.ativo, atualizado_em: new Date().toISOString() };
    const { error } = aberto === 'novo'
      ? await supabase.from('trilha_videos').insert({ ...dados, ordem: (videos.at(-1)?.ordem || 0) + 1 })
      : await supabase.from('trilha_videos').update(dados).eq('id', aberto);
    if (error) return setMsg('Não foi possível salvar. Tente de novo.');
    setAberto(null); setMsg('Salvo.'); carregar();
  }
  async function mover(k, d) {
    const a = videos[k], b = videos[k + d];
    if (!b) return;
    // reescreve a ordem inteira (1, 2, 3…) com os dois trocados, para nunca haver empate
    const nova = [...videos]; nova[k] = b; nova[k + d] = a;
    setVideos(nova);
    await Promise.all(nova.map((x, i) => (x.ordem !== i + 1 ? supabase.from('trilha_videos').update({ ordem: i + 1 }).eq('id', x.id) : null)));
    carregar();
  }
  async function apagar(x) {
    if (libs.some((l) => l.video_id === x.id)) return setMsg('Este vídeo já foi liberado para alguém: em vez de apagar, desmarque “Na trilha”.');
    if (!window.confirm(`Apagar “${x.titulo}” da lista?`)) return;
    await supabase.from('trilha_videos').delete().eq('id', x.id);
    setAberto(null); carregar();
  }
  async function salvarDias() {
    const n = Number(dias);
    if (!(n >= 1 && n <= 90)) return setMsg('O lembrete precisa ser de 1 a 90 dias.');
    const { error } = await supabase.from('trilha_config').update({ lembrete_dias: n, atualizado_em: new Date().toISOString() }).eq('id', 1);
    setMsg(error ? 'Não foi possível salvar o lembrete.' : 'Lembrete salvo.');
  }

  const ativos = videos.filter((x) => x.ativo);
  const exemplos = videos.filter((x) => x.exemplo).length;
  return (
    <div className="stack">
      <h1>Trilha de vídeos</h1>
      <p className="muted">A lista que cada acompanhador libera, um vídeo por vez. Quantos vídeos e em que ordem fica aqui, não no código: trocar um vídeo é só colar outro link.</p>
      {exemplos > 0 && <div className="note warn">{exemplos === 1 ? 'Há 1 vídeo marcado' : `Há ${exemplos} vídeos marcados`} como <b>exemplo</b>. A trilha real ainda depende da aprovação do Frei Douglas.</div>}
      {msg && <div className="note info" role="status">{msg}</div>}

      <section className="card stack">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h3>Vídeos ({ativos.length} na trilha)</h3>
          <button className="btn sm primary" onClick={() => editar(null)}>+ Novo vídeo</button>
        </div>
        {aberto === 'novo' && <Editor form={form} set={set} salvar={salvar} cancelar={() => setAberto(null)} />}
        {videos.length === 0 && aberto !== 'novo' && <span className="muted">Nenhum vídeo ainda.</span>}
        {videos.map((x, k) => (
          <div key={x.id} className="blk" style={{ opacity: x.ativo ? 1 : 0.6 }}>
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
              {capa(x.video_url) && <img src={capa(x.video_url)} alt="" loading="lazy" style={{ width: 88, aspectRatio: '16/9', objectFit: 'cover', borderRadius: 6, flexShrink: 0, filter: 'sepia(.18)' }} />}
              <span style={{ flex: 1 }}><span className="muted small">{k + 1}.</span> <b>{x.titulo}</b>
                {x.exemplo && <> <span className="pill warn">exemplo</span></>}{!x.ativo && <> <span className="pill gray">fora da trilha</span></>}
              </span>
              <span className="row" style={{ gap: 4 }}>
                <button className="btn sm" onClick={() => mover(k, -1)} disabled={k === 0} aria-label={`Subir ${x.titulo}`}>↑</button>
                <button className="btn sm" onClick={() => mover(k, 1)} disabled={k === videos.length - 1} aria-label={`Descer ${x.titulo}`}>↓</button>
                <button className="btn sm" onClick={() => (aberto === x.id ? setAberto(null) : editar(x))}>{aberto === x.id ? 'Fechar' : 'Editar'}</button>
              </span>
            </div>
            <span className="small muted">{x.video_url ? (lerVideo(x.video_url)?.tipo === 'youtube' ? 'YouTube' : 'Arquivo de vídeo') : 'Sem vídeo ainda'}{x.pergunta ? ' · com pergunta de reflexão' : ''}</span>
            {aberto === x.id && <Editor form={form} set={set} salvar={salvar} cancelar={() => setAberto(null)} apagar={() => apagar(x)} />}
          </div>
        ))}
      </section>

      <section className="card stack">
        <h3>Lembrete gentil</h3>
        <p className="small muted">Se um vídeo liberado ficar esse tempo sem ser assistido, o acompanhador vê um aviso na ficha e decide se lembra ou espera. Nada é enviado ao jovem sozinho.</p>
        <div className="row">
          <label className="f" style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>Avisar depois de
            <input className="i" type="number" inputMode="numeric" min="1" max="90" value={dias} onChange={(e) => setDias(e.target.value)} style={{ width: 80 }} /> dias</label>
          <button className="btn sm" onClick={salvarDias}>Salvar</button>
        </div>
      </section>

      <section className="card stack">
        <h3>Todas as trilhas</h3>
        {vocs.length === 0 && <span className="muted">Nenhum vocacionado ativo.</span>}
        <div className="list">
          {vocs.map((v) => {
            const ls = libs.filter((l) => l.vocacionado_id === v.id);
            const ultima = ls.filter((l) => l.resposta).sort((a, b) => (b.respondido_em || '').localeCompare(a.respondido_em || ''))[0];
            return (
              <Link key={v.id} to={`/vocacionado/${v.id}?aba=trilha`} className="row" style={{ justifyContent: 'space-between', textDecoration: 'none', color: 'inherit' }}>
                <span><b>{v.nome}</b><br /><span className="small muted">{ls.length} de {ativos.length} {ls.length === 1 ? 'liberado' : 'liberados'} · {ls.filter((l) => l.assistido_em).length} {ls.filter((l) => l.assistido_em).length === 1 ? 'assistido' : 'assistidos'}{ultima ? ` · última resposta em ${data(ultima.respondido_em)}` : ''}</span></span>
                <span className="small" style={{ color: 'var(--gold)' }}>Abrir →</span>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function Editor({ form, set, salvar, cancelar, apagar }) {
  const v = lerVideo(form.video_url);
  return (
    <div className="stack" style={{ gap: 10, marginTop: 8 }}>
      <label className="f">Título<input className="i" value={form.titulo} onChange={set('titulo')} placeholder="O título que o jovem vê" /></label>
      <label className="f">Link do vídeo<input className="i" value={form.video_url} onChange={set('video_url')} placeholder="https://youtu.be/… (não listado) ou link de um .mp4" inputMode="url" autoCapitalize="none" />
        <span className="small muted">{!form.video_url ? 'Dica: YouTube “não listado” é o mais leve para internet fraca.' : v ? (v.tipo === 'youtube' ? 'YouTube reconhecido ✓' : 'Arquivo de vídeo ✓') : 'Link não reconhecido.'}</span></label>
      <label className="f">Frase de contexto<textarea className="i" rows={2} value={form.contexto} onChange={set('contexto')} placeholder="Uma frase que situa o vídeo" /></label>
      <label className="f">Pergunta de reflexão (opcional)<textarea className="i" rows={2} value={form.pergunta} onChange={set('pergunta')} placeholder="Uma pergunta simples para levar ao próximo encontro" /></label>
      <label className="check"><input type="checkbox" checked={form.ativo} onChange={set('ativo')} />Na trilha</label>
      <label className="check"><input type="checkbox" checked={form.exemplo} onChange={set('exemplo')} />Exemplo (ainda não aprovado pelo Frei Douglas)</label>
      <div className="row">
        <button className="btn primary" onClick={salvar}>Salvar</button>
        <button className="btn" onClick={cancelar}>Cancelar</button>
        {apagar && <button className="linkbtn" style={{ color: 'var(--fire)' }} onClick={apagar}>Apagar</button>}
      </div>
    </div>
  );
}
