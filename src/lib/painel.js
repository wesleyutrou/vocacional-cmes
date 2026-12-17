// Números da visão da coordenação (secretaria, Frei Douglas, Frei Alex): por acompanhador e por jovem.
// Tudo calculado aqui a partir das tabelas que já existem; nada novo no banco.
import { supabase } from './supabase.js';

export const SEM_CONTATO_DIAS = 30; // sem trilha enviada nem atendimento por mais que isso: pendência
export const META_TRILHAS = 2; // trilhas enviadas entre um encontro e o seguinte
const hoje = () => new Date().toISOString().slice(0, 10);
export const diasDesde = (d) => (d ? Math.max(0, Math.floor((Date.now() - new Date(d.length === 10 ? d + 'T12:00:00' : d).getTime()) / 86400000)) : null);

const diasEntre = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 86400000);

async function ler(q) { const { data, error } = await q; return error ? [] : data || []; }

export async function carregarPainel() {
  const [perfis, vocs, ats, pres, encs, libs, alertas, obs, cfg] = await Promise.all([
    ler(supabase.from('profiles').select('id,nome,papel,ativo')),
    ler(supabase.from('vocacionados').select('id,nome,nascimento,cidade,uf,foto_path,status,acompanhador_id,criado_em,presenca_confirmada').in('status', ['ativo', 'espera']).order('nome')),
    ler(supabase.from('atendimentos').select('vocacionado_id,acompanhador_id,encontro_id,data,tipo').eq('finalizado', true)),
    ler(supabase.from('presencas').select('vocacionado_id,encontro_id,presente')),
    ler(supabase.from('encontros').select('id,titulo,data_inicio,data_fim,tipo').eq('tipo', 'encontro').order('data_inicio')),
    ler(supabase.from('trilha_liberacoes').select('vocacionado_id,liberado_em,enviado_em,assistido_em')),
    ler(supabase.from('alertas').select('vocacionado_id').eq('resolvido', false)),
    ler(supabase.from('observacoes').select('vocacionado_id').eq('tratada', false)),
    ler(supabase.from('trilha_config').select('lembrete_dias').eq('id', 1)),
  ]);
  const lembrete = cfg[0]?.lembrete_dias || 7;
  const h = hoje();
  const passados = encs.filter((e) => e.data_inicio <= h);

  const ultimoEnc = passados[passados.length - 1] || null;
  const proximo = encs.find((e) => e.data_inicio > h) || null;

  const jovens = vocs.map((v) => {
    const meus = ats.filter((a) => a.vocacionado_id === v.id);
    const ultimo = meus.map((a) => a.data).sort().pop() || null;
    const p = pres.filter((x) => x.vocacionado_id === v.id);
    // encontros desde que entrou (ou em que tem presença registrada)
    const desde = (v.criado_em || '').slice(0, 10);
    const enc = passados.filter((e) => e.data_fim >= desde || p.some((x) => x.encontro_id === e.id)).map((e) => {
      const r = p.find((x) => x.encontro_id === e.id);
      return { ...e, situacao: r ? (r.presente ? 'presente' : 'faltou') : 'sem_registro', atendido: meus.some((a) => a.encontro_id === e.id) };
    });
    const ls = libs.filter((l) => l.vocacionado_id === v.id);
    const envio = (l) => l.enviado_em || l.liberado_em;
    // meta de trilhas: conta desde o fim do último encontro (ou desde que entrou, se entrou depois)
    const inicioCiclo = [ultimoEnc?.data_fim, desde].filter(Boolean).sort().pop() || desde;
    const noCiclo = ls.filter((l) => (envio(l) || '').slice(0, 10) > inicioCiclo).length;
    const fimCiclo = proximo?.data_inicio || null;
    const duracao = fimCiclo ? diasEntre(inicioCiclo, fimCiclo) : 60;
    const passou = diasDesde(inicioCiclo) ?? 0;
    const t = {
      liberados: ls.length, assistidos: ls.filter((l) => l.assistido_em).length,
      parados: ls.filter((l) => !l.assistido_em && diasDesde(l.liberado_em) >= lembrete).length,
      ultimoEnvio: ls.map(envio).sort().pop() || null,
      noCiclo, meta: META_TRILHAS,
      // atrasado: já passou metade do tempo até o próximo encontro e ainda não chegou a 2
      atrasada: v.status === 'ativo' && noCiclo < META_TRILHAS && passou >= duracao / 2,
    };
    const ultimoContato = [ultimo, t.ultimoEnvio && t.ultimoEnvio.slice(0, 10)].filter(Boolean).sort().pop() || null;
    const diasContato = diasDesde(ultimoContato);
    const nAlertas = alertas.filter((a) => a.vocacionado_id === v.id).length;
    const nObs = obs.filter((o) => o.vocacionado_id === v.id).length;
    const semFicha = enc.filter((e) => e.situacao === 'presente' && !e.atendido);
    const dias = diasDesde(ultimo);
    const pendencias = [];
    if (v.status === 'ativo' && (diasContato === null ? diasDesde(v.criado_em) >= SEM_CONTATO_DIAS : diasContato >= SEM_CONTATO_DIAS)) {
      pendencias.push(diasContato === null ? 'Ainda sem nenhum contato (trilha ou atendimento)' : `Sem contato há ${diasContato} dias`);
    }
    if (t.atrasada) pendencias.push(`${t.noCiclo} de ${META_TRILHAS} trilhas desde o último encontro`);
    if (semFicha.length) pendencias.push(semFicha.length === 1 ? `Esteve no ${semFicha[0].titulo} e a ficha não foi registrada` : `${semFicha.length} encontros sem ficha registrada`);
    if (nAlertas) pendencias.push(`${nAlertas} ${nAlertas === 1 ? 'assunto' : 'assuntos'} a tratar`);
    if (nObs) pendencias.push(`${nObs} ${nObs === 1 ? 'observação' : 'observações'} da coordenação`);
    if (t.parados) pendencias.push(`Trilha parada: ${t.parados} ${t.parados === 1 ? 'vídeo' : 'vídeos'} sem assistir há mais de ${lembrete} dias`);
    return {
      ...v, ultimoAtendimento: ultimo, diasSemAtendimento: dias, ultimoContato, diasSemContato: diasContato, atendimentos: meus.length,
      encontros: enc, presentes: enc.filter((e) => e.situacao === 'presente').length, faltas: enc.filter((e) => e.situacao === 'faltou').length,
      trilha: t, pendencias,
    };
  });

  const acompanhadores = perfis
    .filter((x) => x.ativo !== false && x.papel !== 'admin' && (x.papel === 'acompanhador' || jovens.some((j) => j.acompanhador_id === x.id)))
    .map((x) => {
      const js = jovens.filter((j) => j.acompanhador_id === x.id);
      const meusAts = ats.filter((a) => a.acompanhador_id === x.id || js.some((j) => j.id === a.vocacionado_id));
      return {
        ...x, jovens: js,
        ultimoAtendimento: meusAts.map((a) => a.data).sort().pop() || null,
        ultimaTrilha: js.map((j) => j.trilha.ultimoEnvio).filter(Boolean).sort().pop() || null,
        trilhasNoCiclo: js.reduce((n, j) => n + j.trilha.noCiclo, 0),
        comPendencia: js.filter((j) => j.pendencias.length).length,
      };
    })
    .sort((a, b) => b.comPendencia - a.comPendencia || a.nome.localeCompare(b.nome));

  const semAcompanhador = jovens.filter((j) => !j.acompanhador_id);
  return { jovens, acompanhadores, semAcompanhador, encontrosPassados: passados.length, lembrete, ultimoEnc, proximo };
}

export const quando = (d) => {
  const n = diasDesde(d);
  if (n === null) return 'nunca';
  if (n === 0) return 'hoje';
  if (n === 1) return 'ontem';
  return `há ${n} dias`;
};
