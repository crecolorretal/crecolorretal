// Qualidade dos registos: painel de dados em falta e alertas da 1.ª página.
// Só lê; não altera nada. Os critérios estão escritos aqui para serem fáceis de rever.
import { list, get, config } from './store.js';
import { today, addDays, diffDays } from './dates.js';
import * as D from './domain.js';
import { DX_ONCOLOGICOS, cdEvento } from './clinico.js';

const vazio = (v) => v === undefined || v === null || (Array.isArray(v) ? v.length === 0 : String(v).trim() === '');
const LOCAIS = ['Cólon', 'Recto', 'Canal anal'];
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

export const AREAS = [
  { key: 'ficha', label: 'Ficha do doente', sub: 'demografia, condição, estadiamento clínico' },
  { key: 'neoadj', label: 'Neoadjuvância', sub: 'esquemas, datas, cumprimento, toxicidade' },
  { key: 'cirurgia', label: 'Registo operatório', sub: 'ASA, ICD-10, abordagem, anastomose, estoma, perfuração' },
  { key: 'internamento', label: 'Internamento', sub: 'complicações, Clavien-Dindo, alta, transfusão, reinternamento' },
  { key: 'histologia', label: 'Histologia', sub: 'pTNM, gânglios, margens, qualidade da peça' },
  { key: 'followup', label: 'Follow-up', sub: 'consultas, adjuvância, função intestinal, óbitos' }
];

// Doentes do percurso oncológico (é sobre estes que os dados têm de estar completos).
export function processosOncologicos() {
  const s = new Set();
  const onc = (rec, campo) => DX_ONCOLOGICOS.includes(D.dxDe(rec, campo).dxTipo);
  for (const o of list('operados', (x) => x.oncologico)) s.add(o.processo);
  for (const n of list('neoadj')) s.add(n.processo);
  for (const f of list('followup')) s.add(f.processo);
  for (const r of list('rgo', (x) => x.status !== 'Cancelado')) if (onc(r, 'diagnostico')) s.add(r.processo);
  for (const e of list('estudo', (x) => x.estado !== 'Cancelado')) if (LOCAIS.includes(e.tipoPatologia) || onc(e, 'suspeita')) s.add(e.processo);
  for (const e of list('lista', (x) => x.oncologico && x.status !== 'Cancelado')) s.add(e.processo);
  s.delete('');
  return [...s];
}

// ── Verificações por área: cada uma devolve [{ campo, falta }] ──────────────
function checksFicha(processo) {
  const p = D.doenteDe(processo) || {};
  const fu = D.followupDe(processo);
  const loc = p.localizacao || D.operadoIndice(processo)?.tipoPatologia || '';
  const c = [
    ['Género', vazio(p.genero)],
    ['Data de nascimento', vazio(p.dataNasc)],
    ['Data de diagnóstico', vazio(p.dataDiagnostico)],
    ['Localização', !LOCAIS.includes(loc)],
    ['cTNM', vazio(p.cT) || vazio(p.cN) || vazio(p.cM)],
    ['Peso e altura (IMC)', vazio(p.peso) || vazio(p.altura)],
    ['ECOG', vazio(p.ecog)],
    ['Charlson', vazio(p.charlson) && !p.charlsonNenhuma],
    ['CEA ao diagnóstico', vazio(p.ceaDx)],
    ['Apresentação (eletiva/urgente)', vazio(p.apresentacao)]
  ];
  if (loc === 'Cólon') c.push(['Segmento do cólon', vazio(p.segmento)]);
  if (loc === 'Recto') c.push(['Distância à margem anal', vazio(p.distanciaMA)], ['MRF na RM', vazio(p.mrf)]);
  if (/^c?M1/.test(p.cM || '') || fu?.metastases) c.push(['RAS / BRAF (doença metastática)', vazio(p.ras) || vazio(p.braf)]);
  return c.map(([campo, falta]) => ({ campo, falta }));
}

function checksNeoadj(n) {
  const terminou = !!n.dataFim && n.dataFim <= today();
  const c = [['Estratégia', vazio(n.tipo)], ['RT e/ou QT', !n.rt && !n.qt]];
  if (n.rt) c.push(['Esquema e dose de RT', vazio(n.rtTipo) || vazio(n.rtDose)], ['Datas de RT', vazio(n.rtInicio) || (terminou && vazio(n.rtFim))]);
  if (n.qt) c.push(['Esquema e ciclos de QT', vazio(n.qtEsquema) || vazio(n.qtCiclos)], ['Datas de QT', vazio(n.qtInicio) || (terminou && vazio(n.qtFim))]);
  if (terminou) c.push(['Cumprimento', vazio(n.cumprimento)], ['Toxicidade', vazio(n.toxicidade)]);
  return c.map(([campo, falta]) => ({ campo, falta }));
}

function checksCirurgia(o) {
  const falta = D.registoEmFalta(o);
  const c = [['ASA', falta.includes('ASA')], ['Abordagem', falta.includes('abordagem')], ['ICD-10-PCS', falta.includes('ICD-10')], ['Duração', vazio(o.duracao)]];
  if (o.oncologico) c.push(['Anastomose', vazio(o.anastomose)], ['Estoma', vazio(o.estoma)], ['Perfuração do tumor/peça', vazio(o.perfuracao)]);
  const est = D.estomaInfo(o);
  if (est && est.aberto && est.diasAberto > 180) c.push(['Encerramento do estoma (aberto há > 6 meses)', true]);
  return c.map(([campo, falta]) => ({ campo, falta }));
}

// Registado no Internamento. Enquanto o doente está internado, só conta o tratamento das complicações já registadas.
function checksInternamento(o) {
  const t = today();
  const falta = D.internamentoEmFalta(o);
  const internado = D.estaInternado(o);
  const c = [['Clavien-Dindo', falta.includes('Clavien-Dindo')], ['Tratamento das complicações', falta.includes('tratamento das complicações')], ['Data da alta', falta.includes('data da alta')]];
  if (!internado) c.push(['Transfusão', vazio(o.transfusao)]);
  if (o.dataAlta && addDays(o.dataAlta, 30) <= t) c.push(['Reinternamento a 30 dias', vazio(o.reinternamento30)]);
  if (o.compDeiscencia) c.push(['Grau ISREC da deiscência', vazio(o.deiscenciaGrau)]);
  return c.map(([campo, falta]) => ({ campo, falta }));
}

function checksHistologia(o) {
  if (!D.temHistologia(o)) return [{ campo: 'Histologia por registar (> 30 dias)', falta: !!o.dataCir && diffDays(o.dataCir, today()) > 30 }];
  const loc = o.tipoPatologia || D.doenteDe(o.processo)?.localizacao || '';
  const c = [['Tipo histológico', vazio(o.hTipo)], ['Grau', vazio(o.hGrau)], ['pT', vazio(o.hT)], ['pN', vazio(o.hN)],
    ['Gânglios isolados', vazio(o.hGg)], ['Gânglios positivos', vazio(o.hGgPos)], ['Radicalidade (R)', vazio(o.hR)],
    ['EMVI', vazio(o.hEmvi)], ['MMR', vazio(o.hMmr)], [loc === 'Recto' ? 'Qualidade do mesorreto' : 'Qualidade do mesocólon', vazio(o.hMesos)]];
  if (loc === 'Recto') c.push(['Margem circunferencial', vazio(o.hCrm)]);
  if (o.hPrefixo === 'yp') c.push(['TRG', vazio(o.hTrg)]);
  return c.map(([campo, falta]) => ({ campo, falta }));
}

function checksFollowup(f) {
  const t = today();
  const op = f.operadoId ? get('operados', f.operadoId) : D.operadoIndice(f.processo);
  const ref = f.dataCir || f.wwInicio;
  const c = [];
  if (f.dataObito) return [{ campo: 'Causa de óbito', falta: vazio(f.causaObito) }];
  if (ref && diffDays(ref, t) > 90) c.push(['Data da última consulta', vazio(f.dataUltimaConsulta)]);
  if (!f.ww) c.push(['Decisão de adjuvância', vazio(f.adjuvancia)]);
  if (f.adjuvancia === 'Proposta') c.push(['1.ª consulta de Oncologia', vazio(f.dataConsultaOncologia)]);
  if (['Em curso', 'Concluída'].includes(f.adjuvancia)) c.push(['Esquema e início da adjuvância', vazio(f.adjEsquema) || vazio(f.adjInicio)]);
  if (f.adjuvancia === 'Concluída') c.push(['Fim da adjuvância', vazio(f.adjFim)]);
  if (f.recidivaLocal || f.metastases) c.push(['Tratamento da recidiva', vazio(f.recidivaTratamento)]);
  const loc = D.doenteDe(f.processo)?.localizacao || op?.tipoPatologia || '';
  const anast = op && op.anastomose && op.anastomose !== 'Sem anastomose';
  const est = D.estomaInfo(op);
  if (loc === 'Recto' && anast && op.dataCir && diffDays(op.dataCir, t) > 365 && !(est && (est.aberto || est.definitivo))) c.push(['LARS score (> 1 ano)', vazio(f.larsScore)]);
  return c.map(([campo, falta]) => ({ campo, falta }));
}

// ── Painel ──────────────────────────────────────────────────────────────────
// Devolve, por área, as linhas (um registo com pelo menos um campo em falta) e o resumo.
export function dadosEmFalta() {
  const res = Object.fromEntries(AREAS.map((a) => [a.key, { ...a, linhas: [], registos: 0, verif: 0, falta: 0, campos: {} }]));
  const add = (area, base, checks) => {
    if (!checks.length) return;
    const r = res[area];
    r.registos++;
    r.verif += checks.length;
    const em = checks.filter((c) => c.falta).map((c) => c.campo);
    r.falta += em.length;
    for (const c of em) r.campos[c] = (r.campos[c] || 0) + 1;
    if (em.length) r.linhas.push({ ...base, area, campos: em });
  };
  const nomes = new Map();
  for (const c of ['lista', 'operados', 'estudo', 'rgo', 'followup', 'neoadj']) for (const r of list(c)) if (r.processo && r.nome && !nomes.has(r.processo)) nomes.set(r.processo, r.nome);
  const nomeDe = (p) => D.doenteDe(p)?.nome || nomes.get(p) || '';
  for (const p of processosOncologicos()) add('ficha', { processo: p, nome: nomeDe(p), abrir: { tipo: 'ficha' } }, checksFicha(p));
  for (const n of list('neoadj')) add('neoadj', { processo: n.processo, nome: n.nome || nomeDe(n.processo), data: n.dataDecisao, abrir: { tipo: 'neoadj', id: n.id } }, checksNeoadj(n));
  const t = today();
  for (const o of list('operados', (x) => x.dataCir && x.dataCir <= t)) {
    add('cirurgia', { processo: o.processo, nome: o.nome, data: o.dataCir, sub: o.cirurgia, abrir: { tipo: 'cirurgia', id: o.id } }, checksCirurgia(o));
    add('internamento', { processo: o.processo, nome: o.nome, data: o.dataCir, sub: o.cirurgia, abrir: { tipo: 'internamento', id: o.id } }, checksInternamento(o));
    if (o.oncologico) add('histologia', { processo: o.processo, nome: o.nome, data: o.dataCir, sub: o.cirurgia, abrir: { tipo: 'histologia', id: o.id } }, checksHistologia(o));
  }
  for (const f of list('followup')) add('followup', { processo: f.processo, nome: f.nome, data: f.dataCir || f.wwInicio, abrir: { tipo: 'followup', id: f.id } }, checksFollowup(f));
  for (const r of Object.values(res)) {
    r.completude = r.verif ? Math.round((1 - r.falta / r.verif) * 1000) / 10 : null;
    r.linhas.sort((a, b) => b.campos.length - a.campos.length || String(b.data || '').localeCompare(String(a.data || '')));
    r.ranking = Object.entries(r.campos).sort((a, b) => b[1] - a[1]);
  }
  return res;
}

// ── Alertas da 1.ª página ───────────────────────────────────────────────────
// Urgente: pode prejudicar o doente ou o prazo se ficar para depois.
export function alertasUrgentes() {
  const t = today();
  const semana = addDays(t, 7);
  const out = [];
  const push = (n, text, href) => { if (n) out.push({ tone: 'risk', n, text, href }); };

  push(D.preopPendentes().filter((e) => D.salaOf(e)?.data <= semana).length, (n) => `${plural(n, 'doente operado', 'doentes operados')} nos próximos 7 dias com o pré-operatório incompleto`, 'preop?f=pendentes');
  push(list('lista', (e) => { const s = D.salaOf(e); return s && s.data >= t && s.data <= semana && e.status !== 'Cancelado' && D.prontoParaBloco(e).faltam.includes('LIC'); }).length,
    (n) => `${plural(n, 'doente', 'doentes')} no bloco desta semana sem LIC registada`, 'bloco');
  push(D.ativosNaLista().filter((e) => !e.salaId && D.valeInfo(e).risco).length, (n) => `${plural(n, 'doente', 'doentes')} em risco de vale cirúrgico sem bloco`, 'lista?risco=1');
  push(list('followup', D.recidivaSemGrupo).length, (n) => `${plural(n, 'doente', 'doentes')} com recidiva, metástases ou recrescimento ainda não ${n === 1 ? 'rediscutido' : 'rediscutidos'} no grupo`, 'followup?tab=doenca');
  push(list('followup', D.wwEmAtraso).length, (n) => `${plural(n, 'doente', 'doentes')} em watch & wait com a reavaliação em atraso`, 'followup?tab=ww');
  push(list('followup', (f) => f.adjuvancia === 'Proposta' && !f.dataConsultaOncologia && !f.dataObito && (f.dataDecisaoAdj || f.dataCir) && diffDays(f.dataDecisaoAdj || f.dataCir, t) > 21).length,
    (n) => `${plural(n, 'doente', 'doentes')} com adjuvância proposta há mais de 3 semanas sem consulta de Oncologia`, 'followup?tab=ativos');
  const w = config().neoadj || {};
  const limite = (Number(w.cirurgiaMaxSemanas) || 12) * 7;
  push(list('neoadj', (n) => n.dataFim && !n.dataGrupo && !n.retro && D.neoEmCurso(n) && diffDays(n.dataFim, t) > limite && !list('operados', (o) => o.processo === n.processo && o.dataCir >= n.dataFim).length).length,
    (n) => `${plural(n, 'doente', 'doentes')} com a neoadjuvância terminada há mais de ${w.cirurgiaMaxSemanas || 12} semanas sem voltar ao grupo`, 'reestadiamento');
  push(D.rgoSemDecisao().length, (n) => `Falta registar a decisão do grupo em ${plural(n, 'doente', 'doentes')}`, 'rgo?tab=reuniao&semdecisao=1');
  return out.map((a) => ({ ...a, text: a.text(a.n) }));
}

// Atenção: trabalho pendente que não é urgente hoje.
export function alertasAtencao() {
  const t = today();
  const semana = addDays(t, 7);
  const out = [];
  const push = (tone, n, text, href) => { if (n) out.push({ tone, n, text: text(n), href }); };
  const estudos = D.estudosAtivos().map((e) => D.progressoEstudo(e));
  push('warn', estudos.reduce((n, p) => n + p.atrasados, 0), (n) => `${plural(n, 'exame pedido há muito tempo', 'exames pedidos há muito tempo')} em doentes da Consulta`, 'estudo?f=atrasados');
  push('warn', estudos.reduce((n, p) => n + p.porPedir, 0), (n) => `${plural(n, 'exame por pedir', 'exames por pedir')} em doentes da Consulta`, 'estudo?f=porpedir');
  push('warn', D.posOpPendentes().length, (n) => `${plural(n, 'cirurgia', 'cirurgias')} já feitas por registar no Pós-operatório`, 'posop');
  // Decisões do grupo por enviar (só reuniões desde que o envio existe na app, sem registos retrospetivos).
  const porEnviar = list('rgo', (r) => r.decisao && !r.decisaoEnviada && !r.retro && r.dataGrupo && r.dataGrupo >= D.INICIO_ENVIO_DECISOES && r.dataGrupo <= t);
  const ultimaPorEnviar = porEnviar.map((r) => r.dataGrupo).sort().pop();
  push('warn', porEnviar.length, (n) => `${plural(n, 'decisão', 'decisões')} do grupo por enviar ao secretariado e à equipa`, ultimaPorEnviar ? `rgo?tab=reuniao&data=${ultimaPorEnviar}` : 'rgo?tab=reuniao');
  push('warn', list('operados', (o) => o.oncologico && o.histologiaPendente && !D.temHistologia(o) && o.dataCir && diffDays(o.dataCir, t) > 30).length, (n) => `${plural(n, 'histologia', 'histologias')} por registar há mais de 30 dias`, 'histologia');
  push('warn', list('operados', (o) => { const e = D.estomaInfo(o); return e && e.aberto && e.diasAberto > 180; }).length, (n) => `${plural(n, 'estoma temporário aberto', 'estomas temporários abertos')} há mais de 6 meses`, 'dados?tab=cirurgia&campo=' + encodeURIComponent('Encerramento do estoma (aberto há > 6 meses)'));
  push('warn', list('operados', (o) => Array.isArray(o.complicacoes) && o.complicacoes.some((e) => !cdEvento(e))).length, (n) => `${plural(n, 'cirurgia', 'cirurgias')} com complicações sem o tratamento indicado (Clavien-Dindo incompleto)`, 'dados?tab=internamento&campo=' + encodeURIComponent('Tratamento das complicações'));
  push('warn', list('followup', D.fuEmAtraso).length, (n) => `${plural(n, 'consulta de follow-up', 'consultas de follow-up')} em atraso`, 'followup?tab=atraso');
  push('warn', list('salas', (s) => s.data > t && s.data <= semana && D.doentesDaSala(s.id).length === 0).length, (n) => `${plural(n, 'sala', 'salas')} da próxima semana sem doentes`, 'bloco');
  push('warn', list('lista', (e) => e.status === 'Adiado' && !e.salaId).length, (n) => `${plural(n, 'doente adiado', 'doentes adiados')} à espera de nova data`, 'lista?estado=Adiado');
  push('ok', list('operados', (o) => o.histologiaPendente && o.histologiaPronta).length, (n) => `${plural(n, 'histologia pronta', 'histologias prontas')} para decidir`, 'histologia');
  push('neutral', list('neoadj', (n) => !n.dataGrupo && !n.dataFim).length, (n) => `${n} em neoadjuvância sem data de fim registada`, 'neoadjuvancia');
  return out;
}

