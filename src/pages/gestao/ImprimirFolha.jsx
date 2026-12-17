import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { supabase, idade, urlArquivo } from '../../lib/supabase.js';
import { encontroAtual } from '../../lib/encontros.js';
import { BLOCOS, ROTEIRO_LIVRE, dt } from '../../lib/config.js';
import { jaPassaramDoPrimeiro } from '../../lib/seguimento.js';
import { Link } from 'react-router-dom';
import Voltar from '../../components/Voltar.jsx';

export const css = `
.folha{width:210mm;min-height:297mm;margin:0 auto 16px;background:#fff;padding:11mm 13mm;box-shadow:0 0 0 1px var(--line);font-size:10pt;color:#2b2118;display:flex;flex-direction:column}
.folha h2{font-size:14pt}.folha .top{display:flex;gap:4mm;align-items:center;border-bottom:1.2pt solid #7e5a2a;padding-bottom:3mm;margin-bottom:4mm}
.folha .sec{border:1pt solid #e2d6c3;border-radius:2.5mm;padding:2.5mm 3.5mm;margin-bottom:3mm}
.folha .sec h4{margin:0 0 1.5mm;color:#7e5a2a;font-size:9.5pt}
.folha .kv{display:grid;grid-template-columns:1fr 1fr;gap:1mm 6mm}
.folha .kv div{border-bottom:.5pt dotted #c9b99f;padding:.8mm 0}.folha .kv span{color:#6b5a45}.folha .full{grid-column:1/-1}
.folha .bl{margin-bottom:1.4mm}.folha .bl p{margin:.5mm 0 0 8mm;font-size:8.5pt;color:#6b5a45}
.folha .ln{margin-left:8mm;height:5.9mm;border-bottom:.6pt solid #b9a98f}
.folha .n{display:inline-flex;width:5.5mm;height:5.5mm;border-radius:50%;background:#7e5a2a;color:#fff;font-size:8.5pt;align-items:center;justify-content:center;margin-right:2.5mm}
.folha .roteiro{margin:0 0 1mm;font-size:9pt;color:#6b5a45}.folha ul.roteiro{padding-left:5mm;margin-bottom:3mm}
.folha .ln--livre{margin-left:0;height:6.6mm}
.folha .foot{margin-top:auto;font-size:8pt;color:#6b5a45;border-top:.5pt solid #e2d6c3;padding-top:2mm}
/* Impressão: cada folha ocupa só a sua página, com folga para a margem que a impressora ou o navegador puser
   (Safari e alguns drivers ignoram margem zero; uma folha de 297mm exatos vazava e saía página em branco). */
@media print{@page{size:A4;margin:8mm 10mm}html,body{margin:0;padding:0}
.folha{display:block;box-shadow:none;margin:0;width:auto;min-height:0;height:auto;padding:0 1mm;break-inside:avoid;page-break-inside:avoid;break-after:auto;page-break-after:auto}
.folha + .folha{break-before:page;page-break-before:always}
.folha{font-size:9.5pt}.folha .kv div{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden}
.folha .ln{height:4.5mm}.folha .ln--livre{height:6.2mm}.folha .bl{margin-bottom:.8mm}.folha .bl p{font-size:8pt}.folha .top{margin-bottom:3mm}.folha .foot{margin-top:3mm}}
@media screen and (max-width:820px){.folha{transform-origin:top left;width:210mm;zoom:.45}}
`;

export default function ImprimirFolha() {
  const { id } = useParams();
  const [v, setV] = useState(null);
  const [enc, setEnc] = useState(null);
  const [ac, setAc] = useState('');
  const [foto, setFoto] = useState(null);
  const [livre, setLivre] = useState(null);

  useEffect(() => {
    supabase.from('vocacionados').select('*, profiles:acompanhador_id(nome)').eq('id', id).single().then(async ({ data }) => {
      setV(data); setAc(data?.profiles?.nome || '');
      if (data?.foto_path) setFoto(await urlArquivo('fotos', data.foto_path));
    });
    encontroAtual({ incluirFechado: true }).then(async (e) => {
      setEnc(e);
      setLivre((await jaPassaramDoPrimeiro([id], e)).has(id));
    });
  }, [id]);

  if (!v || livre === null) return <p className="muted">Carregando…</p>;
  return (
    <div>
      <style>{css}</style>
      <div className="noprint stack" style={{ marginBottom: 16 }}>
        <Voltar para={`/vocacionado/${id}`} />
        <h1>Folha de acompanhamento</h1>
        {!v.pre_ficha_em && <div className="note warn">O jovem ainda não enviou a pré-ficha: a frente sairá só com os dados da inscrição.</div>}
        <div className="row" style={{ gap: 8, alignItems: 'center' }}>
          <span className="small muted">Verso:</span>
          <div className="seg" role="group" aria-label="Verso da folha">
            <button className={!livre ? 'on' : ''} onClick={() => setLivre(false)}>9 blocos (1º encontro)</button>
            <button className={livre ? 'on' : ''} onClick={() => setLivre(true)}>Resumo livre</button>
          </div>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <button className="btn primary" onClick={() => window.print()}>Imprimir (frente e verso)</button>
          <Link className="btn" to={`/vocacionado/${id}?editar=1`}>✎ Editar a ficha</Link>
        </div>
      </div>
      <Folhas v={v} ac={ac} foto={foto} enc={enc} livre={livre} />
    </div>
  );
}

// Frente (dados do jovem) e verso (perguntas da conversa) de uma folha. Usada também na impressão do encontro inteiro.
export function Folhas({ v, ac, foto, enc, livre = false }) {
  const p = v.pre_ficha || {};
  const kv = (rot, val, full) => <div className={full ? 'full' : ''}><span>{rot}: </span><b>{val || '—'}</b></div>;
  const titulo = enc ? `${enc.numero ? `${enc.numero}º ` : ''}${enc.titulo.replace(/^\d+º\s*/, '')} · ${dt(enc.data_inicio)}` : '';
  const topo = (t, s) => (
    <div className="top">
      <img src="./escudo.png" alt="" style={{ width: '9mm', height: '12mm', objectFit: 'contain' }} />
      <div style={{ flex: 1 }}><h2>{t}</h2><div style={{ color: '#6b5a45', fontSize: '9pt' }}>{s}</div></div>
    </div>
  );
  return (
    <>
      <section className="folha">
        {topo('Folha de acompanhamento vocacional', `Frente · dados enviados pelo jovem · ${titulo}`)}
        <div style={{ display: 'grid', gridTemplateColumns: '30mm 1fr', gap: '5mm', marginBottom: '3mm' }}>
          <div style={{ width: '30mm', height: '38mm', border: '1pt solid #c9b99f', borderRadius: '2mm', overflow: 'hidden', background: '#f6efe4' }}>
            {foto && <img src={foto} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
          </div>
          <div className="sec"><h4>Dados gerais</h4><div className="kv">
            {kv('Nome', v.nome, true)}{kv('Nascimento', v.nascimento ? `${dt(v.nascimento)} · ${idade(v.nascimento)} anos` : '')}{kv('Cidade', `${v.cidade || ''}/${v.uf || ''}`)}
            {kv('WhatsApp', v.whatsapp)}{kv('E-mail', v.email)}{kv('Acompanhador', ac, true)}
          </div></div>
        </div>
        <div className="sec"><h4>Escolaridade e trabalho</h4><div className="kv">
          {kv('Ensino médio', p.ens_medio)}{kv('Superior', [p.ens_superior, p.graduacao].filter(Boolean).join(' · '))}{kv('Cursos', p.cursos)}{kv('Trabalho', p.trabalha === 'Sim' ? p.trabalho : p.trabalha)}
        </div></div>
        <div className="sec"><h4>Família</h4><div className="kv">
          {kv('Pai', [p.pai_nome, p.pai_idade && p.pai_idade + ' anos', p.pai_profissao].filter(Boolean).join(' · '), true)}
          {kv('Mãe', [p.mae_nome, p.mae_idade && p.mae_idade + ' anos', p.mae_profissao].filter(Boolean).join(' · '), true)}
          {kv('Irmãos', p.irmaos)}{kv('Posição', p.posicao)}{kv('Prática religiosa da família', p.pratica_familia, true)}
        </div></div>
        <div className="sec"><h4>Vida cristã</h4><div className="kv">
          {kv('Paróquia', p.paroquia)}{kv('Diocese', p.diocese)}{kv('Sacramentos', (p.sacramentos || []).join(', '))}{kv('Caminhada', p.caminhada)}
          {kv('Pastoral', p.pastoral)}{kv('Outra religião', [p.outra_religiao, p.outra_religiao_qual].filter(Boolean).join(' · '))}
        </div></div>
        <div className="sec"><h4>Itinerário e retiro</h4><div className="kv">
          {kv('Acompanhamento em outra congregação', [p.acomp_outra, p.acomp_outra_qual].filter(Boolean).join(' · '))}{kv('Deseja ser padre', p.deseja_padre)}
          {kv('Medicamento', p.medicamento)}{kv('Alergias/alimentação', p.alergias)}{kv('Esportes e hobbies', p.hobbies, true)}
        </div></div>
        <div className="foot">Dados pessoais tratados conforme a LGPD (Lei 13.709/18). Uso restrito ao acompanhador, ao Frei Douglas e ao Frei Alex. Não deixar esta folha em local aberto.</div>
      </section>

      {livre ? (
        <section className="folha folha--livre">
          {topo('Resumo do encontro', `${v.nome} · ${titulo} · ${ac}`)}
          <p className="roteiro">Conversa livre. Pode anotar sobre:</p>
          <ul className="roteiro">{ROTEIRO_LIVRE.map((r) => <li key={r}>{r}</li>)}</ul>
          {Array.from({ length: 34 }, (_, i) => <div key={i} className="ln ln--livre" />)}
          <div className="foot">Escreva o resumo do encontro nas linhas. Depois, fotografe esta página no aplicativo ou grave o seu áudio-resumo.</div>
        </section>
      ) : (
        <section className="folha">
          {topo('Perguntas da conversa', `${v.nome} · ${titulo} · ${ac}`)}
          {BLOCOS.map((b, i) => (
            <div key={b.nome} className="bl">
              <div><span className="n">{i + 1}</span><b>{b.nome}</b></div>
              <p>{b.pergunta}</p>
              <div className="ln" /><div className="ln" /><div className="ln" />
            </div>
          ))}
          <div className="foot">Escreva por bloco, dentro das linhas. Se não conversou sobre um bloco, deixe em branco: o aplicativo vai perguntar antes de finalizar. Depois, fotografe esta página no aplicativo.</div>
        </section>
      )}
    </>
  );
}
