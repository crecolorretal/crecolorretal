// Estatística clínica: datas do percurso de cada doente, intervalos entre etapas,
// sobrevida (Kaplan-Meier) e morbimortalidade cirúrgica.
import { list, get } from './store.js';
import { today, diffDays } from './dates.js';
import { imc, larsCategoria, apresentacaoUrgente, COMP_CAT, compCat, cdEvento, CD_ORDEM, cdMaior } from './clinico.js';
import * as D from './domain.js';
import { grupoEstadio, clavienGrave, COMPLICACOES, temComplicacao, MINIMAMENTE_INVASIVA } from './clinico.js';

const NAO_ESTADIAMENTO = /consentimento|\bLIC\b|inscri/i;
const minData = (...ds) => ds.filter(Boolean).sort()[0] || '';
const maxData = (...ds) => ds.filter(Boolean).sort().pop() || '';

// Datas-chave do percurso de um doente (o que faltar fica vazio).
export function percurso(processo) {
  const ficha = D.doenteDe(processo);
  const estudos = list('estudo', (e) => e.processo === processo && e.estado !== 'Cancelado').sort((a, b) => String(a.dataConsulta).localeCompare(String(b.dataConsulta)));
  const iniciais = estudos.filter((e) => e.fase !== 'reestadiamento');
  const primeiro = iniciais[0] || null;
  const examesIni = primeiro ? D.examesDe(primeiro.id) : [];
  const feitos = examesIni.filter((x) => x.estado === 'realizado' && x.dataRealizado && !NAO_ESTADIAMENTO.test(x.tipo));
  const estadiamento = primeiro && primeiro.estado !== 'Em estudo' ? maxData(...feitos.map((x) => x.dataRealizado)) : '';
  const colono = minData(...examesIni.filter((x) => /colonoscopia/i.test(x.tipo) && x.estado === 'realizado').map((x) => x.dataRealizado));
  const primeiraConsulta = minData(ficha?.dataPrimeiraConsulta, ...iniciais.map((e) => e.dataConsulta));

  const disc = D.discussoesDe(processo);
  const op = D.operadoIndice(processo);
  const cirurgia = op?.dataCir || '';
  const grupo1 = disc.find((d) => d.tipo !== 'Pós-operatório' && (!primeiraConsulta || d.data >= primeiraConsulta) && (!cirurgia || d.data <= cirurgia)) || null;
  const neo = list('neoadj', (n) => n.processo === processo).sort((a, b) => String(a.dataDecisao).localeCompare(String(b.dataDecisao)))[0] || null;
  const nd = neo ? D.datasNeoadj(neo) : {};
  const reest = neo?.reestId ? get('estudo', neo.reestId) : null;
  const reestFim = reest && reest.estado !== 'Em estudo' ? maxData(...D.examesDe(reest.id).filter((x) => x.estado === 'realizado').map((x) => x.dataRealizado)) : '';
  const decCir = cirurgia ? disc.filter((d) => d.data <= cirurgia && D.acaoDaDecisao(d.decisao, d.intuito) === 'lista').pop() : null;
  const grupoPosOp = cirurgia ? disc.find((d) => d.data > cirurgia) || null : null;
  const fu = D.followupDe(processo);
  const obito = fu?.dataObito || '';
  const ultimaConsulta = fu?.dataUltimaConsulta || '';
  const recidiva = fu?.recidivaLocal ? fu.dataRecidivaLocal : '';
  const metastase = fu?.metastases ? fu.dataMetastases : '';
  const ultimoContacto = minData(maxData(ultimaConsulta, cirurgia, fu?.adjInicio, fu?.adjFim, recidiva, metastase, fu?.dataConsultaOncologia), today());
  const diagnostico = ficha?.dataDiagnostico || colono || primeiraConsulta || grupo1?.data || cirurgia || '';
  return {
    processo, nome: ficha?.nome || op?.nome || primeiro?.nome || fu?.nome || '', ficha, op, fu, neo,
    localizacao: ficha?.localizacao || (['Cólon', 'Recto', 'Canal anal'].includes(op?.tipoPatologia) ? op.tipoPatologia : '') || primeiro?.tipoPatologia || '',
    diagnostico, diagnosticoEstimado: !ficha?.dataDiagnostico && !!diagnostico,
    pedidoConsulta: primeiro?.dataPedidoConsulta || '', triagem: primeiro?.dataTriagem || '', origemConsulta: primeiro?.origem || '',
    primeiraConsulta, estadiamento, grupo1: grupo1?.data || '', decisaoGrupo1: grupo1?.decisao || '',
    neoDecisao: neo?.dataDecisao || '', neoInicio: neo?.dataInicio || nd.dataInicio || '', neoFim: neo?.dataFim || nd.dataFim || '', reestFim, grupoPosNeo: neo?.dataGrupo || '',
    decisaoCirurgia: decCir?.data || '', cirurgia, grupoPosOp: grupoPosOp?.data || '', decisaoPosOp: grupoPosOp?.decisao || '',
    adjDecisao: fu?.dataDecisaoAdj || grupoPosOp?.data || '', adjInicio: fu?.adjInicio || '', adjFim: fu?.adjFim || '',
    ultimaConsulta, ultimoContacto, obito, recidiva, metastase,
    estadio: D.estadioDe(op) || fu?.estadioManual || ''
  };
}

export const INTERVALOS = [
  { id: 'pedido_triagem', grupo: 'Acesso à consulta', label: 'Pedido de consulta → triagem', de: 'pedidoConsulta', ate: 'triagem' },
  { id: 'triagem_consulta', grupo: 'Acesso à consulta', label: 'Triagem → 1.ª consulta', de: 'triagem', ate: 'primeiraConsulta' },
  { id: 'pedido_consulta', grupo: 'Acesso à consulta', label: 'Pedido de consulta → 1.ª consulta', de: 'pedidoConsulta', ate: 'primeiraConsulta' },
  { id: 'consulta_estadiamento', grupo: 'Percurso oncológico', label: '1.ª consulta → estadiamento completo', de: 'primeiraConsulta', ate: 'estadiamento' },
  { id: 'estadiamento_grupo', grupo: 'Percurso oncológico', label: 'Estadiamento completo → 1.ª reunião de grupo', de: 'estadiamento', ate: 'grupo1' },
  { id: 'consulta_grupo', grupo: 'Percurso oncológico', label: '1.ª consulta → 1.ª reunião de grupo', de: 'primeiraConsulta', ate: 'grupo1' },
  { id: 'grupo_neoadj', grupo: 'Percurso oncológico', label: 'Reunião de grupo → início da neoadjuvância', de: 'neoDecisao', ate: 'neoInicio' },
  { id: 'grupo_cirurgia', grupo: 'Percurso oncológico', label: 'Decisão de cirurgia no grupo → cirurgia', de: 'decisaoCirurgia', ate: 'cirurgia' },
  { id: 'neoadj_cirurgia', grupo: 'Percurso oncológico', label: 'Fim da neoadjuvância → cirurgia', de: 'neoFim', ate: 'cirurgia' },
  { id: 'cirurgia_grupo', grupo: 'Percurso oncológico', label: 'Cirurgia → reunião de grupo pós-operatória', de: 'cirurgia', ate: 'grupoPosOp' },
  { id: 'grupo_adjuvancia', grupo: 'Percurso oncológico', label: 'Reunião de grupo pós-operatória → início da adjuvância', de: 'adjDecisao', ate: 'adjInicio' },
  { id: 'consulta_cirurgia', grupo: 'Percurso oncológico', label: '1.ª consulta → cirurgia (percurso completo)', de: 'primeiraConsulta', ate: 'cirurgia' },
  { id: 'diagnostico_ultima', grupo: 'Follow-up', label: 'Diagnóstico → última consulta (tempo de follow-up)', de: 'diagnostico', ate: 'ultimaConsulta' }
];

export function intervalo(pc, iv) {
  const a = pc[iv.de], b = pc[iv.ate];
  if (!a || !b || b < a) return null;
  return diffDays(a, b);
}

export function quantil(sorted, q) {
  if (!sorted.length) return null;
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos), hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

export function resumo(vals) {
  const s = vals.filter((v) => v !== null && v !== undefined && !Number.isNaN(v)).sort((a, b) => a - b);
  if (!s.length) return { n: 0 };
  return { n: s.length, mediana: quantil(s, 0.5), p25: quantil(s, 0.25), p75: quantil(s, 0.75), media: s.reduce((a, b) => a + b, 0) / s.length, min: s[0], max: s[s.length - 1] };
}

// Doentes oncológicos: os que têm ficha, follow-up ou cirurgia oncológica.
export function processosOncologicos() {
  const set = new Set();
  for (const f of list('followup')) set.add(f.processo);
  for (const o of list('operados', (x) => x.oncologico || x.principal)) set.add(o.processo);
  for (const e of list('estudo')) set.add(e.processo);
  for (const d of list('doentes')) set.add(d.processo);
  set.delete('');
  return [...set];
}

// ── Kaplan-Meier com IC 95 % (Greenwood, transformação log-log) ─────────────
export function kaplanMeier(items) {
  const xs = items.filter((x) => x && x.t >= 0).sort((a, b) => a.t - b.t || b.e - a.e);
  let n = xs.length, s = 1, gw = 0;
  const steps = [{ t: 0, s: 1, gw: 0, n, d: 0 }];
  const censuras = [];
  let i = 0;
  while (i < xs.length) {
    const t = xs[i].t;
    let d = 0, c = 0;
    while (i < xs.length && xs[i].t === t) { if (xs[i].e) d++; else c++; i++; }
    if (d > 0) {
      s *= 1 - d / n;
      if (n - d > 0) gw += d / (n * (n - d));
      steps.push({ t, s, gw, n, d });
    }
    if (c > 0) censuras.push({ t, s, c });
    n -= d + c;
  }
  return { steps, censuras, items: xs, maxT: xs.length ? xs[xs.length - 1].t : 0, n: xs.length, eventos: xs.filter((x) => x.e).length };
}

export function kmEm(km, t) {
  if (!km.n) return null;
  let st = km.steps[0];
  for (const x of km.steps) { if (x.t <= t) st = x; else break; }
  if (t > km.maxT && st.s > 0) return { s: st.s, lo: null, hi: null, nRisco: 0, semSeguimento: true };
  const nRisco = km.items.filter((x) => x.t >= t).length;
  let lo = null, hi = null;
  if (st.s > 0 && st.s < 1 && st.gw > 0) {
    const se = Math.sqrt(st.gw) / Math.abs(Math.log(st.s));
    lo = Math.pow(st.s, Math.exp(1.96 * se));
    hi = Math.pow(st.s, Math.exp(-1.96 * se));
  }
  return { s: st.s, lo, hi, nRisco, eventos: km.items.filter((x) => x.e && x.t <= t).length };
}

export const ANO = 365.25;

// Coorte para sobrevida. origem: 'diagnostico' ou 'cirurgia'.
// SG: evento = óbito. SLD (só operados sem M1 e sem R2): evento = recidiva local, metástases ou óbito.
export function coorteSobrevida({ origem = 'diagnostico', loc = '', estadio = '', anoDe = '', anoAte = '', so = 'operados' } = {}) {
  const out = [];
  for (const p of processosOncologicos()) {
    const pc = percurso(p);
    if (so === 'operados' && !pc.cirurgia) continue;
    if (!pc.fu && !pc.cirurgia) continue;
    const ini = origem === 'cirurgia' ? pc.cirurgia : pc.diagnostico;
    if (!ini) continue;
    const ref = pc.cirurgia || pc.diagnostico;
    const ano = (ref || '').slice(0, 4);
    if (anoDe && ano < anoDe) continue;
    if (anoAte && ano > anoAte) continue;
    if (loc && pc.localizacao !== loc) continue;
    if (estadio && grupoEstadio(pc.estadio) !== estadio) continue;
    const fimOs = pc.obito || pc.ultimoContacto || ini;
    const os = pc.obito && pc.obito >= ini ? { t: diffDays(ini, pc.obito), e: 1 } : { t: Math.max(0, diffDays(ini, fimOs)), e: 0 };
    let dfs = null;
    const op = pc.op;
    const elegivel = pc.cirurgia && !(op && (/^M1/.test(op.hM || '') || op.hR === 'R2'));
    if (elegivel) {
      const ev = [pc.recidiva, pc.metastase, pc.obito].filter((d) => d && d >= pc.cirurgia).sort()[0];
      dfs = ev ? { t: diffDays(pc.cirurgia, ev), e: 1 } : { t: Math.max(0, diffDays(pc.cirurgia, pc.ultimoContacto || pc.cirurgia)), e: 0 };
    }
    out.push({ processo: p, pc, os, dfs });
  }
  return out;
}

// Mortalidade pós-operatória a 30 e 90 dias (só cirurgias com tempo suficiente desde a operação, ou já falecidos).
export function mortalidadePosOp(ops) {
  const r = {};
  for (const dias of [30, 90]) {
    let n = 0, m = 0;
    for (const o of ops) {
      const fu = D.followupDe(o.processo);
      const morreu = fu?.dataObito && fu.dataObito >= o.dataCir && diffDays(o.dataCir, fu.dataObito) <= dias;
      if (!morreu && diffDays(o.dataCir, today()) < dias) continue;
      n++;
      if (morreu) m++;
    }
    r[dias] = { n, m, taxa: n ? m / n : null };
  }
  return r;
}

const pct = (a, b) => ({ n: a, de: b, taxa: b ? a / b : null });

export function morbilidade(ops) {
  const comClavien = ops.filter((o) => o.clavien);
  const comAnast = ops.filter((o) => o.anastomose && o.anastomose !== 'Sem anastomose');
  const tentLap = ops.filter((o) => MINIMAMENTE_INVASIVA.includes(D.cirDe(o).abordagem));
  const internamento = ops.filter((o) => o.dataAlta && o.dataAlta >= o.dataCir).map((o) => diffDays(o.dataCir, o.dataAlta));
  return {
    n: ops.length,
    completos: ops.filter((o) => !D.registoEmFalta(o).length).length,
    complicacoes: pct(comClavien.filter((o) => o.clavien !== '0' || temComplicacao(o)).length, comClavien.length),
    graves: pct(comClavien.filter((o) => clavienGrave(o.clavien)).length, comClavien.length),
    porTipo: COMPLICACOES.map((c) => ({ ...c, ...pct(ops.filter((o) => o[c.key]).length, c.key === 'compDeiscencia' ? comAnast.length : ops.length) })),
    reintervencoes: ops.reduce((a, o) => a + (o.reops || []).length, 0),
    conversao: pct(tentLap.filter((o) => D.cirDe(o).convertida).length, tentLap.length),
    duracao: resumo(ops.map((o) => Number(o.duracao)).filter((x) => x > 0)),
    internamento: resumo(internamento),
    clavien: contar(comClavien, (o) => o.clavien),
    asa: contar(ops.filter((o) => o.asa), (o) => 'ASA ' + o.asa),
    abordagem: contar(ops.filter((o) => D.cirDe(o).abordagem), (o) => D.cirDe(o).abordagem),
    cirurgias: contar(ops.filter((o) => D.cirDe(o).cirTipo), (o) => D.cirDe(o).cirTipo),
    estoma: contar(ops.filter((o) => o.estoma), (o) => o.estoma)
  };
}

export function qualidadeHistologia(ops) {
  const h = ops.filter(D.temHistologia);
  const gg = h.filter((o) => o.hGg !== '' && o.hGg !== undefined).map((o) => Number(o.hGg)).filter((x) => !Number.isNaN(x));
  const rectos = h.filter((o) => o.hCrm !== '' && o.hCrm !== undefined);
  const yp = h.filter((o) => o.hPrefixo === 'yp');
  return {
    n: h.length,
    gg: resumo(gg),
    gg12: pct(gg.filter((x) => x >= 12).length, gg.length),
    r0: pct(h.filter((o) => o.hR === 'R0').length, h.filter((o) => o.hR).length),
    crm: pct(rectos.filter(D.crmPositiva).length, rectos.length),
    mesos: pct(h.filter((o) => o.hMesos === 'Completo').length, h.filter((o) => o.hMesos).length),
    pcr: pct(yp.filter((o) => o.hT === 'T0' && o.hN === 'N0').length, yp.length),
    emvi: pct(h.filter((o) => o.hEmvi === 'Sim').length, h.filter((o) => o.hEmvi).length),
    estadio: contar(h.filter((o) => D.estadioDe(o)), (o) => grupoEstadio(D.estadioDe(o)) || '—')
  };
}

export function contar(arr, fn) {
  const m = new Map();
  for (const x of arr) { const k = fn(x) || '—'; m.set(k, (m.get(k) || 0) + 1); }
  return [...m.entries()].map(([label, value]) => ({ label, value }));
}

// Comparação por abordagem (robótica, laparoscópica, aberta, transanal/perineal).
export function porAbordagem(ops) {
  const grupos = new Map();
  for (const o of ops) {
    const a = D.cirDe(o).abordagem || 'Sem abordagem registada';
    if (!grupos.has(a)) grupos.set(a, []);
    grupos.get(a).push(o);
  }
  const ordem = ['Robótica', 'Laparoscópica', 'Aberta', 'Transanal / perineal', 'Sem abordagem registada'];
  return [...grupos.entries()].sort((a, b) => (ordem.indexOf(a[0]) + 1 || 99) - (ordem.indexOf(b[0]) + 1 || 99)).map(([abordagem, arr]) => {
    const m = morbilidade(arr);
    const mort = mortalidadePosOp(arr);
    return { abordagem, n: arr.length, conversao: pct(arr.filter((o) => D.cirDe(o).convertida).length, arr.length), complicacoes: m.complicacoes, graves: m.graves,
      deiscencia: m.porTipo.find((c) => c.key === 'compDeiscencia'), reintervencao: m.porTipo.find((c) => c.key === 'compReintervencao'), duracao: m.duracao, internamento: m.internamento, mort30: pct(mort[30].m, mort[30].n) };
  });
}

// ── Indicadores de qualidade ────────────────────────────────────────────────
// Textbook outcome (adaptado de Kolfschoten et al., 2013): cirurgia oncológica sem nenhum dos maus resultados abaixo.
export const TO_COMPONENTES = [
  { key: 'vivo30', label: 'Vivo aos 30 dias' },
  { key: 'semGrave', label: 'Sem complicação Clavien-Dindo ≥ III' },
  { key: 'semReop', label: 'Sem reintervenção' },
  { key: 'semReint', label: 'Sem reinternamento a 30 dias' },
  { key: 'intern14', label: 'Internamento ≤ 14 dias' },
  { key: 'r0', label: 'Resseção R0' },
  { key: 'gg12', label: '≥ 12 gânglios (não se aplica após neoadjuvância)' }
];

export function componentesTO(o) {
  const fu = D.followupDe(o.processo);
  const obito = fu?.dataObito && fu.dataObito >= o.dataCir ? fu.dataObito : '';
  const desde = diffDays(o.dataCir, today());
  const vivo30 = obito && diffDays(o.dataCir, obito) <= 30 ? false : desde < 30 ? null : true;
  const temReop = !!o.compReintervencao || (o.reops || []).length > 0;
  return {
    vivo30,
    semGrave: o.clavien ? !clavienGrave(o.clavien) : null,
    semReop: temReop ? false : o.clavien ? true : null,
    semReint: o.reinternamento30 === 'Sim' ? false : o.reinternamento30 === 'Não' ? true : vivo30 === false ? true : null,
    intern14: o.dataAlta ? diffDays(o.dataCir, o.dataAlta) <= 14 : vivo30 === false ? false : null,
    r0: o.hR ? o.hR === 'R0' : null,
    gg12: o.hPrefixo === 'yp' ? true : o.hGg !== '' && o.hGg !== undefined && o.hGg !== null ? Number(o.hGg) >= 12 : null
  };
}

export function textbookOutcome(ops) {
  const base = ops.filter((o) => o.oncologico || o.principal);
  const linhas = base.map((o) => ({ o, c: componentesTO(o) }));
  const aval = linhas.filter((l) => Object.values(l.c).every((v) => v !== null));
  const ok = aval.filter((l) => Object.values(l.c).every(Boolean));
  return {
    total: base.length, avaliaveis: aval.length, incompletos: base.length - aval.length, to: pct(ok.length, aval.length),
    componentes: TO_COMPONENTES.map((k) => { const v = linhas.filter((l) => l.c[k.key] !== null); return { ...k, ...pct(v.filter((l) => l.c[k.key]).length, v.length) }; }),
    linhas
  };
}

// Estomas temporários (de proteção ou Hartmann): encerramento e estoma permanente ao fim de 1 ano.
export function estomas(ops) {
  const temp = ops.map((o) => ({ o, e: D.estomaInfo(o) })).filter((x) => x.e);
  const fechados = temp.filter((x) => x.e.fechado);
  const umAno = temp.filter((x) => diffDays(x.o.dataCir, today()) >= 365);
  const perm1 = umAno.filter((x) => x.e.definitivo || !x.e.fechado || x.e.dias > 365);
  return {
    n: temp.length, fechados: pct(fechados.length, temp.length), dias: resumo(fechados.map((x) => x.e.dias).filter((d) => d >= 0)),
    permanente1: pct(perm1.length, umAno.length), definitivos: temp.filter((x) => x.e.definitivo).length, abertos6m: temp.filter((x) => x.e.aberto && x.e.diasAberto > 180).length
  };
}

// Tabela de indicadores padronizada. ops = cirurgias do período; inP = filtro de datas do período.
export function tabelaIndicadores(ops, inP = () => true) {
  const onc = ops.filter((o) => o.oncologico || o.principal);
  const m = morbilidade(onc);
  const mort = mortalidadePosOp(onc);
  const h = qualidadeHistologia(onc);
  const to = textbookOutcome(onc);
  const est = estomas(ops);
  const procs = [...new Set(onc.map((o) => o.processo))];
  const fichas = procs.map((p) => D.doenteDe(p)).filter(Boolean);
  const comAnast = onc.filter((o) => o.anastomose && o.anastomose !== 'Sem anastomose');
  const rect = onc.filter((o) => D.temHistologia(o) && (o.tipoPatologia || D.doenteDe(o.processo)?.localizacao) === 'Recto');
  const neo = list('neoadj', (n) => n.dataFim && inP(n.dataFim));
  const imcs = fichas.map((d) => imc(d.peso, d.altura)).filter((v) => v !== null);
  const ch = procs.map((p) => D.charlsonDe(p)).filter(Boolean).map((c) => c.ajustado);
  // 1.º tratamento (neoadjuvância ou cirurgia) no período e discussão em grupo antes dele
  const trat = [];
  for (const p of processosOncologicos()) {
    const pc = percurso(p);
    const primeiro = [pc.neoInicio, pc.cirurgia].filter(Boolean).sort()[0];
    if (!primeiro || !inP(primeiro)) continue;
    const urg = apresentacaoUrgente(pc.ficha?.apresentacao) || (pc.op && pc.op.urgente && pc.op.dataCir === primeiro);
    const disc = D.discussoesDe(p).some((d) => d.data <= primeiro && d.tipo !== 'Pós-operatório');
    trat.push({ urg, disc });
  }
  const elet = trat.filter((x) => !x.urg);
  const fus = list('followup');
  const lars = fus.filter((f) => f.larsScore !== '' && f.larsScore !== undefined && f.larsScore !== null);
  const ww = fus.filter((f) => f.ww);
  const mediana = (r, u = '') => (r.n ? `${fmtN(r.mediana)}${u} (${fmtN(r.p25)}–${fmtN(r.p75)})` : '—');
  const linhas = [
    ['Percurso', 'Discutidos em grupo antes do 1.º tratamento (eletivos)', pct(elet.filter((x) => x.disc).length, elet.length), 'Doentes cujo 1.º tratamento (neoadjuvância ou cirurgia) foi no período, sem apresentação urgente.'],
    ['Percurso', 'Discutidos em grupo antes do 1.º tratamento (todos)', pct(trat.filter((x) => x.disc).length, trat.length), 'Inclui as apresentações urgentes.'],
    ['Doente', 'Apresentação urgente (oclusão, perfuração, hemorragia)', pct(fichas.filter((d) => apresentacaoUrgente(d.apresentacao)).length, fichas.filter((d) => d.apresentacao).length), 'Doentes com cirurgia oncológica no período.'],
    ['Doente', 'IMC ≥ 30 kg/m²', pct(imcs.filter((v) => v >= 30).length, imcs.length), ''],
    ['Doente', 'ECOG ≥ 2', pct(fichas.filter((d) => Number(d.ecog) >= 2).length, fichas.filter((d) => d.ecog !== '' && d.ecog !== undefined).length), ''],
    ['Doente', 'Índice de Charlson com idade, mediana (P25–P75)', { valor: mediana(resumo(ch)), de: ch.length }, ''],
    ['Neoadjuvância', 'Tratamento completo como planeado', pct(neo.filter((n) => n.cumprimento === 'Completa como planeado').length, neo.filter((n) => n.cumprimento).length), 'Tratamentos terminados no período.'],
    ['Neoadjuvância', 'Toxicidade grau ≥ 3', pct(neo.filter((n) => ['Grau 3', 'Grau 4', 'Grau 5 (óbito)'].includes(n.toxicidade)).length, neo.filter((n) => n.toxicidade).length), ''],
    ['Neoadjuvância', 'Resposta patológica completa (ypT0N0)', h.pcr, 'Peças com prefixo yp.'],
    ['Cirurgia', 'Abordagem minimamente invasiva', pct(onc.filter((o) => MINIMAMENTE_INVASIVA.includes(D.cirDe(o).abordagem)).length, onc.filter((o) => D.cirDe(o).abordagem).length), 'Laparoscópica ou robótica (inclui convertidas).'],
    ['Cirurgia', 'Conversão para cirurgia aberta', m.conversao, 'Das laparoscópicas e robóticas.'],
    ['Cirurgia', 'Complicações (Clavien-Dindo ≥ I)', m.complicacoes, ''],
    ['Cirurgia', 'Complicações graves (Clavien-Dindo ≥ III)', m.graves, ''],
    ['Cirurgia', 'Deiscência anastomótica (todas)', pct(comAnast.filter((o) => o.compDeiscencia).length, comAnast.length), 'Das cirurgias com anastomose.'],
    ['Cirurgia', 'Deiscência ISREC B ou C', pct(comAnast.filter((o) => o.compDeiscencia && ['B', 'C'].includes(o.deiscenciaGrau)).length, comAnast.length), 'Das cirurgias com anastomose.'],
    ['Cirurgia', 'Reintervenção', pct(onc.filter((o) => o.compReintervencao || (o.reops || []).length).length, onc.filter((o) => o.clavien).length), ''],
    ['Cirurgia', 'Reinternamento até 30 dias após a alta', pct(onc.filter((o) => o.reinternamento30 === 'Sim').length, onc.filter((o) => o.reinternamento30 === 'Sim' || o.reinternamento30 === 'Não').length), ''],
    ['Cirurgia', 'Transfusão até 30 dias', pct(onc.filter((o) => o.transfusao === 'Sim').length, onc.filter((o) => o.transfusao).length), ''],
    ['Cirurgia', 'Perfuração do tumor ou da peça', pct(onc.filter((o) => o.perfuracao && o.perfuracao !== 'Não').length, onc.filter((o) => o.perfuracao).length), ''],
    ['Cirurgia', 'Mortalidade a 30 dias', pct(mort[30].m, mort[30].n), ''],
    ['Cirurgia', 'Mortalidade a 90 dias', pct(mort[90].m, mort[90].n), ''],
    ['Cirurgia', 'Internamento, mediana em dias (P25–P75)', { valor: mediana(m.internamento), de: m.internamento.n }, ''],
    ['Estomas', 'Estomas temporários já encerrados', est.fechados, 'De proteção, ou colostomia de Hartmann; todas as cirurgias do período.'],
    ['Estomas', 'Tempo até ao encerramento, mediana em dias (P25–P75)', { valor: mediana(est.dias), de: est.dias.n }, ''],
    ['Estomas', 'Estoma permanente ao fim de 1 ano', est.permanente1, 'Definitivo, ou ainda aberto 365 dias depois (cirurgias com ≥ 1 ano).'],
    ['Histologia', 'Resseção R0', h.r0, ''],
    ['Histologia', '≥ 12 gânglios isolados', h.gg12, ''],
    ['Histologia', 'Margem circunferencial positiva (≤ 1 mm)', h.crm, 'Recto.'],
    ['Histologia', 'Mesorreto completo', pct(rect.filter((o) => o.hMesos === 'Completo').length, rect.filter((o) => o.hMesos).length), 'Recto.'],
    ['Composto', 'Textbook outcome', to.to, `Vivo aos 30 dias, sem Clavien-Dindo ≥ III, sem reintervenção, sem reinternamento a 30 dias, internamento ≤ 14 dias, R0 e ≥ 12 gânglios (exceto após neoadjuvância). ${to.incompletos} ${to.incompletos === 1 ? 'cirurgia com dados incompletos fica' : 'cirurgias com dados incompletos ficam'} de fora.`],
    ['Follow-up', 'LARS major (≥ 30 pontos)', pct(lars.filter((f) => Number(f.larsScore) >= 30).length, lars.length), 'Último questionário de cada doente (todos os períodos).'],
    ['Follow-up', 'Watch & wait: recrescimento tumoral', pct(ww.filter((f) => f.wwRecrescimento).length, ww.length), 'Todos os doentes em watch & wait (todos os períodos).']
  ];
  return linhas.map(([area, nome, r, def]) => ({ area, nome, def, ...(r.valor !== undefined ? { valor: r.valor, de: r.de } : { n: r.n, de: r.de, taxa: r.taxa }) }));
}

const fmtN = (x) => (x === null || x === undefined ? '—' : String(Math.round(x * 10) / 10).replace('.', ','));

export function larsResumo(fus = list('followup')) {
  const l = fus.filter((f) => f.larsScore !== '' && f.larsScore !== undefined && f.larsScore !== null);
  return { n: l.length, mediana: resumo(l.map((f) => Number(f.larsScore))), cat: contar(l, (f) => larsCategoria(f.larsScore)) };
}


// ── Complicações por tipo de cirurgia ───────────────────────────────────────
// Intervalo de confiança de 95% de Wilson para uma proporção.
export function wilson(k, n, z = 1.96) {
  if (!n) return [null, null];
  const p = k / n, z2 = z * z, d = 1 + z2 / n;
  const c = (p + z2 / (2 * n)) / d, h = (z * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / d;
  return [Math.max(0, c - h), Math.min(1, c + h)];
}
const pctIc = (k, n) => ({ ...pct(k, n), ic: wilson(k, n) });

// Tipos que as caixas antigas já registavam; os outros só contam em registos feitos complicação a complicação.
const TIPOS_LEGADO = ['deiscencia', 'infecaoFerida', 'hemorragia'];
export const avaliavel = (o) => !!o.clavien;
const detalhado = (o) => Array.isArray(o.complicacoes) || o.clavien === '0';
const comAnastomose = (o) => !!o.anastomose && o.anastomose !== 'Sem anastomose';
// Denominador de um tipo de complicação: cirurgias com o estado das complicações conhecido (e anastomose, na deiscência).
export const denominadorTipo = (o, tipo) => avaliavel(o) && (TIPOS_LEGADO.includes(tipo) || detalhado(o)) && (!compCat(tipo)?.anast || comAnastomose(o));
export const teveTipo = (o, tipo) => D.eventosDe(o).some((e) => e.tipo === tipo);
export const teveReintervencao = (o) => !!o.compReintervencao || (o.reops || []).length > 0;
export const COLUNAS_TIPO = ['deiscencia', 'colecao', 'infecaoFerida', 'ileo', 'hemorragia', 'lra', 'pneumonia'];

export function taxaTipo(ops, tipo) {
  const den = ops.filter((o) => denominadorTipo(o, tipo));
  const com = den.filter((o) => teveTipo(o, tipo));
  const graus = com.map((o) => D.eventosDe(o).filter((e) => e.tipo === tipo).map(cdEvento).filter(Boolean).reduce(cdMaior, '0'));
  const trat = new Map();
  for (const o of com) for (const e of D.eventosDe(o).filter((x) => x.tipo === tipo)) { const k = e.tratamento || 'tratamento por indicar'; trat.set(k, (trat.get(k) || 0) + 1); }
  return { ...pctIc(com.length, den.length), graus: CD_ORDEM.slice(1).map((g) => ({ label: g, value: graus.filter((x) => x === g).length })).filter((x) => x.value), tratamentos: [...trat.entries()].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value) };
}

export const grupoCirurgia = (o) => D.cirDe(o).cirTipo || 'Não padronizada';

export function linhaComplicacoes(ops, label) {
  const aval = ops.filter(avaliavel);
  const cci = aval.map(D.cciDoOperado).filter((x) => x !== null);
  const reintConhecido = ops.filter((o) => o.reinternamento30 === 'Sim' || o.reinternamento30 === 'Não');
  const mort = mortalidadePosOp(ops)[30];
  const internamento = ops.filter((o) => o.dataAlta && o.dataAlta >= o.dataCir).map((o) => diffDays(o.dataCir, o.dataAlta));
  return {
    label, n: ops.length, aval: aval.length,
    qualquer: pctIc(aval.filter((o) => o.clavien !== '0').length, aval.length),
    graves: pctIc(aval.filter((o) => clavienGrave(o.clavien)).length, aval.length),
    cciMedia: cci.length ? cci.reduce((a, b) => a + b, 0) / cci.length : null, cci: resumo(cci),
    reintervencao: pctIc(aval.filter(teveReintervencao).length, aval.length),
    reinternamento: pctIc(reintConhecido.filter((o) => o.reinternamento30 === 'Sim').length, reintConhecido.length),
    mort30: pctIc(mort.m, mort.n), internamento: resumo(internamento),
    tipos: Object.fromEntries(COMP_CAT.map((c) => [c.key, taxaTipo(ops, c.key)])),
    clavien: CD_ORDEM.map((g) => ({ label: g, value: aval.filter((o) => o.clavien === g).length }))
  };
}

// Uma linha por tipo de cirurgia (ordenadas pelo número de cirurgias) e o total.
export function complicacoesPorCirurgia(ops) {
  const grupos = new Map();
  for (const o of ops) { const k = grupoCirurgia(o); if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(o); }
  const linhas = [...grupos.entries()].map(([k, v]) => linhaComplicacoes(v, k)).sort((a, b) => b.n - a.n || a.label.localeCompare(b.label));
  return { linhas, total: linhaComplicacoes(ops, 'Todas as cirurgias') };
}

// Uma linha por complicação registada (formato longo, para análise).
export function eventosLista(ops) {
  return ops.flatMap((o) => D.eventosDe(o).map((e) => ({ o, e, cd: cdEvento(e), dia: e.data && o.dataCir ? diffDays(o.dataCir, e.data) : null })));
}
