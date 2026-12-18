// Editar a ficha do vocacionado (mudou o número, a cidade, uma resposta…). Podem editar o acompanhador dele e a
// gestão (secretaria e superior): é o que as regras do banco já permitem. Fica registrado quem editou e quando.
// A inscrição original (o que o jovem mandou pelo site) não muda: a ficha editada é a do acompanhamento.
import { useState } from 'react';
import { supabase } from '../lib/supabase.js';
import { CHEGADAS, dt } from '../lib/config.js';

const UFS = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ');
const digitos = (s) => (s || '').replace(/\D/g, '');
function mascaraWhats(v) {
  const d = digitos(v).slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : '';
  const ddd = d.slice(0, 2), r = d.slice(2);
  if (r.length <= 4) return `(${ddd}) ${r}`;
  const corte = r.length === 9 ? 5 : 4;
  return `(${ddd}) ${r.slice(0, corte)}-${r.slice(corte)}`;
}
// campos da Ficha 2 que não se editam aqui (marcadores internos, datas do calendário, confirmação de pagamento)
const FORA = new Set(['consentimento', 'imagem', 'pagamento_confirmado', 'editado', 'chegada_data', 'saida_data', 'fora_periodo', 'comprovante_path']);

export default function EditarFicha({ v, rotulos, perfil, aoSalvar, aoCancelar }) {
  const pf = v.pre_ficha || {};
  const [d, setD] = useState({
    nome: v.nome || '', nascimento: v.nascimento || '', cidade: v.cidade || '', uf: v.uf || '', whatsapp: v.whatsapp || '', email: v.email || '',
    presenca_confirmada: v.presenca_confirmada, chegada: v.chegada || '', saida_retiro: v.saida_retiro || '', como_chega: v.como_chega || '',
  });
  // as respostas da Ficha 2, na ordem dos rótulos; listas viram texto separado por vírgula
  const chaves = [...Object.keys(rotulos).filter((k) => !FORA.has(k)), 'cpf'];
  const [r, setR] = useState(() => Object.fromEntries(chaves.map((k) => [k, Array.isArray(pf[k]) ? pf[k].join(', ') : pf[k] === true ? 'Sim' : pf[k] === false ? 'Não' : pf[k] ?? ''])));
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);
  const set = (k) => (e) => { setD({ ...d, [k]: k === 'whatsapp' ? mascaraWhats(e.target.value) : e.target.value }); setErro(''); };

  async function salvar(e) {
    e.preventDefault();
    if (!d.nome.trim()) return setErro('O nome não pode ficar em branco.');
    if (d.whatsapp && digitos(d.whatsapp).length < 10) return setErro('Confira o WhatsApp: com DDD, são 10 ou 11 números.');
    if (d.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email.trim())) return setErro('Confira o e-mail.');
    setSalvando(true);
    const respostas = {};
    for (const k of chaves) {
      const novo = String(r[k] ?? '').trim();
      const antes = pf[k];
      if (Array.isArray(antes)) respostas[k] = novo ? novo.split(',').map((x) => x.trim()).filter(Boolean) : [];
      else if (typeof antes === 'boolean') respostas[k] = /^s/i.test(novo);
      else if (novo || antes !== undefined) respostas[k] = novo;
    }
    const patch = {
      nome: d.nome.trim().replace(/\s+/g, ' '), nascimento: d.nascimento || null, cidade: d.cidade.trim() || null, uf: d.uf || null,
      whatsapp: d.whatsapp.trim() || null, email: d.email.trim() || null,
      pre_ficha: { ...pf, ...respostas, editado: { em: new Date().toISOString(), por: perfil?.nome || '' } },
    };
    if (v.pre_ficha_em) Object.assign(patch, {
      presenca_confirmada: d.presenca_confirmada, chegada: d.chegada.trim() || null, saida_retiro: d.saida_retiro.trim() || null, como_chega: d.como_chega || null,
    });
    const { error } = await supabase.from('vocacionados').update(patch).eq('id', v.id);
    setSalvando(false);
    if (error) return setErro('Não foi possível salvar agora. Confira a internet e tente de novo.');
    aoSalvar();
  }

  return (
    <form className="card stack editar-ficha" onSubmit={salvar}>
      <div>
        <h2 style={{ fontSize: 20 }}>Editar ficha</h2>
        <p className="small muted">Mude só o que precisa e toque em Salvar. A inscrição original, enviada pelo site, continua guardada como estava.</p>
      </div>

      <h3>Dados pessoais</h3>
      <label className="f">Nome completo<input className="i" value={d.nome} onChange={set('nome')} autoCapitalize="words" /></label>
      <div className="grid2">
        <label className="f">WhatsApp<input className="i" type="tel" inputMode="tel" value={d.whatsapp} onChange={set('whatsapp')} placeholder="(11) 98765-4321" /></label>
        <label className="f">E-mail<input className="i" type="email" value={d.email} onChange={set('email')} autoCapitalize="none" /></label>
      </div>
      <div className="grid2">
        <label className="f">Nascimento<input className="i" type="date" value={d.nascimento} onChange={set('nascimento')} /></label>
        <div className="grid2" style={{ gridTemplateColumns: '1fr 90px' }}>
          <label className="f">Cidade<input className="i" value={d.cidade} onChange={set('cidade')} /></label>
          <label className="f">UF<select className="i" value={d.uf} onChange={set('uf')}><option value="">—</option>{UFS.map((u) => <option key={u}>{u}</option>)}</select></label>
        </div>
      </div>

      {v.pre_ficha_em && <>
        <h3>Encontro</h3>
        <div className="grid2">
          <label className="f">Presença
            <select className="i" value={d.presenca_confirmada == null ? '' : d.presenca_confirmada ? 'sim' : 'nao'} onChange={(e) => setD({ ...d, presenca_confirmada: e.target.value === '' ? null : e.target.value === 'sim' })}>
              <option value="">Não informada</option><option value="sim">Confirmada</option><option value="nao">Não virá</option>
            </select>
          </label>
          <label className="f">Vem de<select className="i" value={d.como_chega} onChange={set('como_chega')}><option value="">Sabe chegar / não informado</option>{CHEGADAS.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></label>
        </div>
        <div className="grid2">
          <label className="f">Chegada<input className="i" value={d.chegada} onChange={set('chegada')} placeholder="Ex.: sexta, 12/02, por volta das 20h" /></label>
          <label className="f">Saída<input className="i" value={d.saida_retiro} onChange={set('saida_retiro')} placeholder="Ex.: domingo, 14/02, por volta das 15h" /></label>
        </div>

        <h3>Respostas da Ficha 2</h3>
        <div className="grid2">
          {chaves.map((k) => (
            <label key={k} className="f">{k === 'cpf' ? 'CPF' : rotulos[k]}
              <input className="i" value={r[k]} onChange={(e) => { setR({ ...r, [k]: e.target.value }); setErro(''); }}
                placeholder={Array.isArray(pf[k]) ? 'Separe por vírgula' : ''} />
            </label>
          ))}
        </div>
      </>}

      {pf.editado && <p className="small muted">Última edição: {pf.editado.por || 'equipe'}, em {dt(pf.editado.em.slice(0, 10))}.</p>}
      {erro && <div className="note warn">{erro}</div>}
      <div className="row editar-ficha__acoes">
        <button type="button" className="btn" onClick={aoCancelar}>Cancelar</button>
        <button className="btn primary" disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar alterações'}</button>
      </div>
    </form>
  );
}
