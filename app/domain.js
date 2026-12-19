// Regras do circuito do doente (portadas das apps HB-Colorectal e HB-Sec).
import { list, get, insert, update, remove, config, uid, existe } from './store.js';
import { today, addDays, diffDays, nextWeekday, weekday as weekdayOf, weekdayOfWeekAfter, fmt, ageFromBirth, feriadoDe } from './dates.js';
import { EXAMES_PADRAO, EXAMES_REEST } from './defaults.js';
import { estadioTNM, COMPLICACOES, CLAVIEN_LABEL, COMP_CAT, compCat, cdEvento, flagsEvento, cdMaior, cciDe, curtoEvento, pcsTexto, compDiagnostico, abordagemTexto, abordagemDe, lerDiagnostico, lerCirurgia, imc, charlsonScore, ESTOMA_PROTECAO, RECONSTRUCAO, grupoColon } from './clinico.js';

export const norm = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function matches(q, ...fields) {
  const n = norm(q).trim();
  if (!n) return true;
  const hay = norm(fields.join(' '));
  return n.split(/\s+/).every((w) => hay.includes(w));
}

// "Maria Silva (72 anos)" → "Maria Silva"  (como no HB, ao colar do SClínico)
export function cleanNome(nome) {
  return String(nome || '').split('(')[0].trim();
}

export function shortNome(nome) {
  const p = String(nome || '').trim().split(/\s+/);
  return p.length > 2 ? `${p[0]} ${p[p.length - 1]}` : p.join(' ');
}

export function patientUrl(template, processo) {
  if (!template) return '';
  return template.includes('{processo}') ? template.replaceAll('{processo}', encodeURIComponent(processo || '')) : template;
}

// ── Datas de referência ─────────────────────────────────────────────────────
// ── Calendário da reunião de grupo (ROD) ──
// Os dias de reunião marcam-se como as salas do bloco (coleção «reunioes»). Enquanto o calendário
// estiver vazio, vale a regra antiga: todas as semanas no dia definido em Definições.
export const calendarioRod = () => list('reunioes').length > 0;
export const feriado = (d) => feriadoDe(d, { data: config().rod?.municipal || '', nome: 'Feriado municipal' });

// Marca sozinha as reuniões: todas as semanas no dia definido (sexta, 12h), exceto feriados,
// desde o início do ano dos registos até um ano à frente. Uma reunião apagada não volta a ser criada
// (o id é a data: «rod-AAAA-MM-DD»), e dois computadores a criar a mesma reunião dão um só registo.
export function garantirCalendarioRod() {
  const r = config().rod || {};
  if (!r.automatico) return 0;
  const fim = addDays(today(), 7 * (Number(r.semanas) || 52));
  const jaHa = new Set(list('reunioes').map((x) => x.data));
  let d = nextWeekday(Number(r.weekday ?? 5), r.inicio || today(), true);
  let n = 0;
  for (; d <= fim; d = addDays(d, 7)) {
    const id = 'rod-' + d;
    if (jaHa.has(d) || existe('reunioes', id) || feriado(d)) continue;
    insert('reunioes', { id, data: d, hora: r.hora || '', local: r.local || '', notas: '', auto: true });
    n++;
  }
  return n;
}

// Mudar o dia da semana: apaga as reuniões automáticas futuras, sem doentes, que já não calham nesse dia.
export function mudarDiaRod(weekdayNovo) {
  let n = 0;
  for (const x of list('reunioes', (y) => y.auto && y.data >= today() && weekdayOf(y.data) !== Number(weekdayNovo) && !rgoNaData(y.data).length)) { remove('reunioes', x.id); n++; }
  return n;
}

// Doentes por decidir marcados para um dia sem reunião passam para a reunião seguinte.
export function corrigirDiasSemReuniao() {
  let n = 0;
  for (const x of list('rgo', (y) => y.dataGrupo && y.dataGrupo >= today() && y.status === 'Espera' && !y.decisao && !rodDoDia(y.dataGrupo))) {
    const nova = diasRod().find((d) => d > x.dataGrupo);
    if (!nova) continue;
    update('rgo', x.id, { dataGrupo: nova, consultaMarcada: false, historico: `${x.historico ? x.historico + '\n' : ''}Passado de ${fmt(x.dataGrupo, 'dmY')} (sem reunião) para ${fmt(nova, 'dmY')}` });
    n++;
  }
  return n;
}
export const diasRod = () => list('reunioes').map((r) => r.data).filter(Boolean).sort();
export const rodDoDia = (d) => (d ? list('reunioes', (r) => r.data === d)[0] || null : null);
export const ehDiaRod = (d) => !!d && (calendarioRod() ? !!rodDoDia(d) : weekdayOf(d) === Number(config().rgoWeekday));
const semanal = (from, inclusive) => nextWeekday(config().rgoWeekday, from, inclusive);
// A reunião de hoje já passou? (duas horas depois da hora marcada; sem hora, só amanhã)
export function reuniaoDeHojeJaFoi(agora = new Date()) {
  const r = rodDoDia(today());
  const m = String(r?.hora || config().rod?.hora || '').match(/(\d{1,2})(?:[:hH.](\d{2}))?/);
  if (!r || !m) return false;
  return agora.getHours() * 60 + agora.getMinutes() >= Number(m[1]) * 60 + Number(m[2] || 0) + 120;
}
// Próxima reunião ('' se o calendário não tiver nenhuma marcada a partir dessa data).
export const nextRgo = (from = today(), inclusive = true) => {
  if (inclusive && from === today() && reuniaoDeHojeJaFoi()) inclusive = false;
  return calendarioRod() ? diasRod().find((d) => (inclusive ? d >= from : d > from)) || '' : semanal(from, inclusive);
};
// Reunião de hoje ainda com trabalho (doentes por decidir ou decisões por enviar), para abrir nela.
export function reuniaoEmCurso() {
  const t = today();
  if (!rodDoDia(t) && !rgoNaData(t).length) return '';
  return rgoNaData(t).some((r) => !r.decisao) || decisoesPorEnviar(t).length ? t : '';
}
export const rodAnterior = (d) => (calendarioRod() ? [...diasRod()].reverse().find((x) => x < d) || addDays(d, -7) : addDays(d, -7));
export const rodSeguinte = (d) => (calendarioRod() ? diasRod().find((x) => x > d) || addDays(d, 7) : addDays(d, 7));
// Lotação de um dia de reunião (máximo opcional).
export function lotacaoRod(d) {
  const r = rodDoDia(d);
  const n = d ? rgoNaData(d).length : 0;
  const max = Number(r?.maxDoentes) || 0;
  return { n, max, cheia: max > 0 && n >= max, livres: max ? Math.max(0, max - n) : null };
}
export const nextPreop = (from = today(), inclusive = true) => nextWeekday(config().preopWeekday, from, inclusive);
// Datas para escolher: n reuniões a partir da próxima, deslocadas «offset» reuniões (negativo = passado).
export function rgoOptions(n = 6, offset = 0) {
  if (!calendarioRod()) return Array.from({ length: n }, (_, i) => addDays(semanal(today(), true), (i + offset) * 7));
  const dias = diasRod();
  const prox = nextRgo();
  let i0 = prox ? dias.indexOf(prox) : -1;
  if (i0 < 0) i0 = dias.length;
  const ini = Math.max(0, i0 + offset);
  return dias.slice(ini, ini + n);
}
// Deslocamento (em reuniões) para que uma data apareça na escolha.
export function offsetRod(data) {
  if (!data || data >= (nextRgo() || today())) return 0;
  if (!calendarioRod()) return -Math.ceil(diffDays(data, semanal(today(), true)) / 7);
  const dias = diasRod();
  const prox = nextRgo();
  let i0 = prox ? dias.indexOf(prox) : -1; if (i0 < 0) i0 = dias.length;
  const i = dias.findIndex((d) => d >= data);
  return (i < 0 ? dias.length : i) - i0;
}

// Acontecimentos «antigos» (registo do passado): mais de 30 dias antes de hoje.
// Não geram tarefas para o secretariado nem entram sozinhos na próxima reunião.
export const DIAS_RECENTE = 30;
export const antigo = (d) => !!d && d < addDays(today(), -DIAS_RECENTE);
// Datas das reuniões de grupo à volta de uma data (para escolher a reunião em que um doente foi discutido).
export function reunioesDesde(ref, n = 8) {
  if (calendarioRod()) return diasRod().filter((d) => d >= (ref || today())).slice(0, n);
  const ini = nextWeekday(config().rgoWeekday, ref || today(), true);
  return Array.from({ length: n }, (_, i) => addDays(ini, i * 7));
}

// ── Lista de espera ─────────────────────────────────────────────────────────
export const isPrioritario = (e) => e.prioridade && e.prioridade !== 'Normal';

export function valeInfo(e) {
  const v = config().vale;
  const dias = e.dataLIC ? diffDays(e.dataLIC, today()) : null;
  if (dias === null) return { dias: null, dataVale: '', mostrarVale: false, risco: false };
  const urgente = isPrioritario(e) || e.oncologico;
  const risco = !e.agendado && ((urgente && dias > v.alertaPrioritario) || (!urgente && dias > v.alertaNormal));
  return { dias, dataVale: addDays(e.dataLIC, v.dias), mostrarVale: dias > v.alertaNormal, risco };
}

export const salaOf = (e) => (e?.salaId ? get('salas', e.salaId) : null);

export const doentesDaSala = (salaId) =>
  list('lista', (e) => e.salaId === salaId).sort((a, b) => (Number(a.ordem) || 99) - (Number(b.ordem) || 99) || String(a.nome).localeCompare(b.nome));

export const ativosNaLista = () => list('lista', (e) => e.status !== 'Cancelado');

export function posOpPendentes() {
  const t = today();
  return list('lista', (e) => {
    if (!e.salaId || e.status === 'Cancelado') return false;
    const s = get('salas', e.salaId);
    return s && s.data <= t;
  }).sort((a, b) => (salaOf(a)?.data || '').localeCompare(salaOf(b)?.data || ''));
}

// ── Pré-operatório: doentes com bloco nas próximas N semanas e a sua lista de verificação ──
// Cada item é um campo próprio (com a data em que foi assinalado), para que duas pessoas
// possam assinalar itens diferentes ao mesmo tempo sem se sobreporem.
export const PREOP_ITENS = [
  { key: 'consentimento', label: 'Consentimento', curto: 'CI' },
  { key: 'preopAnalises', label: 'Análises com coagulação', curto: 'Análises' },
  { key: 'preopEcg', label: 'ECG', curto: 'ECG' },
  { key: 'preopRx', label: 'RX tórax', curto: 'RX' }
];

export function preopEstado(e) {
  const feitos = PREOP_ITENS.filter((i) => e[i.key]);
  const faltam = PREOP_ITENS.filter((i) => !e[i.key]);
  return { feitos: feitos.length, total: PREOP_ITENS.length, pronto: faltam.length === 0, faltam };
}

export function marcarPreop(e, key, feito) {
  update('lista', e.id, { [key]: feito ? today() : '' });
}

export const fimJanelaPreop = () => addDays(today(), 7 * (Number(config().preopSemanas) || 4));

// Doentes da lista de espera com bloco entre hoje e o fim da janela, por data de cirurgia.
export function doentesPreop() {
  const t = today(), fim = fimJanelaPreop();
  return list('lista', (e) => {
    if (!e.salaId || e.status === 'Cancelado') return false;
    const s = get('salas', e.salaId);
    return s && s.data >= t && s.data <= fim;
  }).sort((a, b) => (salaOf(a).data).localeCompare(salaOf(b).data) || (Number(a.ordem) || 99) - (Number(b.ordem) || 99));
}

export const ESTADO_RGO_ESTUDO = 'Em estudo';
export const rgoPorMarcar = () => list('rgo', (r) => r.status === 'Espera' && (!r.dataGrupo || r.dataGrupo < today()));
export const rgoSemDecisao = () => list('rgo', (r) => r.dataGrupo && r.dataGrupo < today() && !r.decisao && r.status === 'Espera');
export const rgoNaData = (d) => list('rgo', (r) => r.dataGrupo === d && r.status !== 'Cancelado');

export function examesTexto(r) {
  const x = r.exames || {};
  return [x.tc && 'TC', x.rmn && 'RM', x.colono && 'Colono', x.outro && (x.outroTxt || 'Outro')].filter(Boolean);
}

export function acaoDaDecisao(decisao, intuito) {
  const c = config();
  if (intuito && intuito === c.intuitoNeoadj) return 'neoadj';
  return c.acoesDecisao[decisao] || 'concluir';
}

// Aplica a decisão do grupo. Devolve o que a interface deve perguntar a seguir.
export function aplicarDecisao(rgo, { decisao, intuito, notas, tarefa, tipoNeoadj, examesPedidos = [], cirurgiaProposta = null, semTarefas = false }) {
  const acao = acaoDaDecisao(decisao, intuito);
  const est = estudoDoRgo(rgo);
  const lic = licDe(est);
  const dataTxt = fmt(rgo.dataGrupo, 'dm');
  if (tarefa && tarefa.trim()) {
    insert('tarefas', { texto: `RGO ${dataTxt} – ${rgo.processo}, ${rgo.nome}: ${tarefa.trim()}`, destino: 'equipa', feito: false, processo: rgo.processo });
  }
  const historico = `${rgo.historico ? rgo.historico + '\n' : ''}RGO ${fmt(rgo.dataGrupo, 'dmY')}: ${decisao}${intuito ? ' (' + intuito + ')' : ''}`;
  // Registo de cada discussão (data e decisão), para os tempos do percurso na estatística.
  const anteriores = Array.isArray(rgo.discussoes) ? rgo.discussoes : rgo.decisao && rgo.dataGrupo ? [{ data: rgo.dataGrupo, decisao: rgo.decisao, intuito: rgo.intuito || '', tipo: rgo.tipo }] : [];
  const discussoes = [...anteriores, { data: rgo.dataGrupo || today(), decisao, intuito: intuito || '', tipo: rgo.tipo || '' }];
  let result = { acao };

  if (acao === 'lista') {
    const existente = list('lista', (e) => e.processo === rgo.processo && e.status !== 'Cancelado')[0];
    if (existente) {
      result.listaId = existente.id;
      result.aviso = 'O doente já estava na lista de espera.';
      if (cirurgiaProposta?.cirurgia && !existente.cirurgia) update('lista', existente.id, { cirurgia: cirurgiaProposta.cirurgia, cirTipo: cirurgiaProposta.cirTipo, abordagem: cirurgiaProposta.abordagem });
    } else {
      const e = insert('lista', {
        lista: 'Principal', processo: rgo.processo, nome: rgo.nome, dataNasc: doenteDe(rgo.processo)?.dataNasc || '',
        diagnostico: rgo.diagnostico, dxTipo: dxDe(rgo).dxTipo || est?.dxTipo || '', dxLocal: dxDe(rgo).dxLocal || est?.dxLocal || doenteDe(rgo.processo)?.segmento || '',
        cirurgia: cirurgiaProposta?.cirurgia || '', cirTipo: cirurgiaProposta?.cirTipo || '', abordagem: cirurgiaProposta?.abordagem || '',
        tipoAdmissao: 'Convencional', oncologico: true, prioridade: 'Prioritário',
        dataLIC: lic.data || rgo.dataGrupo, numLIC: lic.num, estadoLIC: lic.data ? 'Ativa' : 'Sem LIC', dataPreOp: '', preopAnalises: '', preopEcg: '', preopRx: '', preOpMarcado: false, estomaterapia: false, estomaMarcado: false,
        status: 'Espera', salaId: '', ordem: '', processoAdmin: false, agendado: false, alerta: est?.alerta || '', notas: notas || '',
        sec: { anestesia: '', analises: '', ecg: '', contacto: '', notas: '' }, rgoId: rgo.id, consentimento: consentimentoDe(est), idade: idadeDe(rgo.processo, est?.idade),
        tipoPatologia: est?.tipoPatologia || ''
      });
      result.listaId = e.id;
    }
    update('rgo', rgo.id, { decisao, intuito, notas, status: 'Realizado', historico, discussoes });
  } else if (acao === 'neoadj') {
    insert('neoadj', novaNeoadj({ processo: rgo.processo, nome: rgo.nome, diagnostico: rgo.diagnostico, dataDecisao: rgo.dataGrupo, tipo: tipoNeoadj || '', rgoId: rgo.id }));
    update('rgo', rgo.id, { decisao, intuito, notas, status: 'Realizado', historico, discussoes });
  } else if (acao === 'watchwait') {
    // Resposta clínica completa sem cirurgia: vigilância ativa (watch & wait) no follow-up.
    const fu = garantirFollowup(rgo.processo, rgo.nome, { diagnostico: rgo.diagnostico, rgoId: rgo.id });
    const f = get('followup', fu.id);
    update('followup', fu.id, { ww: true, wwInicio: f.wwInicio || rgo.dataGrupo || today(), adjuvancia: f.adjuvancia || 'Não indicada', ativo: true, proximaConsulta: f.proximaConsulta || addDays(rgo.dataGrupo || today(), 90) });
    update('rgo', rgo.id, { decisao, intuito, notas, status: 'Realizado', historico, discussoes });
    for (const n of list('neoadj', (x) => x.processo === rgo.processo && !x.dataGrupo)) update('neoadj', n.id, { dataGrupo: rgo.dataGrupo || today() });
    result.followupId = fu.id;
  } else if (acao === 'followup' || acao === 'oncologia') {
    // Depois da cirurgia (ou em vigilância): passa a follow-up; com Oncologia fica a adjuvância proposta.
    const op = operadoIndice(rgo.processo);
    const fu = garantirFollowup(rgo.processo, rgo.nome, { operadoId: op?.id || '', dataCir: op?.dataCir || '', cirurgia: op?.cirurgia || '', diagnostico: rgo.diagnostico, rgoId: rgo.id });
    if (acao === 'oncologia') {
      const f = get('followup', fu.id);
      update('followup', fu.id, { adjuvancia: f.adjuvancia && f.adjuvancia !== 'Não indicada' ? f.adjuvancia : 'Proposta', dataDecisaoAdj: rgo.dataGrupo || today(), ativo: true });
      if (!semTarefas) insert('tarefas', { texto: `${config().equipa} – ${rgo.processo}, ${rgo.nome}: marcar consulta de Oncologia (decisão do grupo de ${dataTxt})`, destino: 'secretariado', feito: false, processo: rgo.processo });
    } else {
      const f = get('followup', fu.id);
      if (!f.adjuvancia) update('followup', fu.id, { adjuvancia: 'Não indicada', ativo: true });
    }
    update('rgo', rgo.id, { decisao, intuito, notas, status: 'Realizado', historico, discussoes });
    result.followupId = fu.id;
  } else if (acao === 'estudo') {
    // Volta à Consulta («Em estudo») com os exames pedidos; quando estiverem feitos, regressa sozinho ao grupo.
    const eid = voltarAoEstudo(rgo, examesPedidos, notas);
    update('rgo', rgo.id, {
      decisao: '', intuito: '', tipo: 'Remarcação', status: ESTADO_RGO_ESTUDO, dataGrupo: '', relatorioFeito: false, consultaMarcada: false,
      notas: `${notas || ''}${notas ? ' · ' : ''}${decisao} no grupo de ${dataTxt}`.trim(), historico, estudoId: eid, discussoes
    });
    result.estudoId = eid;
  } else if (acao === 'remarcar') {
    update('rgo', rgo.id, {
      decisao: '', intuito: '', tipo: 'Remarcação', status: 'Espera', relatorioFeito: false,
      notas: `${notas || ''}${notas ? ' · ' : ''}remarcado de ${dataTxt} (${decisao})`.trim(), historico, discussoes
    });
  } else {
    update('rgo', rgo.id, { decisao, intuito, notas, status: 'Realizado', historico, discussoes });
  }
  if (est && ['lista', 'neoadj', 'concluir', 'followup', 'oncologia', 'watchwait'].includes(acao) && est.estado !== 'Concluído') update('estudo', est.id, { estado: 'Concluído', motivoSaida: decisao });
  return result;
}

// ── Bloco ───────────────────────────────────────────────────────────────────
function tarefaSec(texto, processo) {
  insert('tarefas', { texto, destino: 'secretariado', feito: false, processo });
}

export function marcarBloco(listaId, salaId) {
  const e = get('lista', listaId);
  const sala = get('salas', salaId);
  if (!e || !sala) return;
  const anterior = salaOf(e);
  if (anterior) update('salas', anterior.id, { completo: false });
  const salaAntiga = anterior && anterior.id !== salaId ? anterior.id : null;
  const equipa = config().equipa;
  const futura = sala.data >= today();
  if (e.agendado && futura) tarefaSec(`${equipa} – ${e.processo}, ${e.nome}: reagendado para ${fmt(sala.data, 'wd')}`, e.processo);
  else if (futura && diffDays(today(), sala.data) < 8) tarefaSec(`${equipa} – ${e.processo}, ${e.nome}: adicionado ao bloco de ${fmt(sala.data, 'wd')}`, e.processo);
  const ordem = e.salaId === salaId && e.ordem ? e.ordem : String(doentesDaSala(salaId).filter((x) => x.id !== listaId).length + 1);
  update('lista', listaId, { salaId, status: 'Marcado', agendado: false, ordem });
  if (salaAntiga) renumerarSala(salaAntiga);
}

export function desmarcarBloco(listaId) {
  const e = get('lista', listaId);
  if (!e) return;
  const sala = salaOf(e);
  if (sala) update('salas', sala.id, { completo: false });
  if (e.agendado && sala && sala.data >= today()) tarefaSec(`${config().equipa} – ${e.processo}, ${e.nome}: desmarcado do bloco de ${fmt(sala.data, 'wd')}`, e.processo);
  update('lista', listaId, { salaId: '', ordem: '', status: 'Adiado', agendado: false });
  if (sala) renumerarSala(sala.id);
}

// ── Pós-operatório ──────────────────────────────────────────────────────────
export function registarOperado(listaId, histologia) {
  const e = get('lista', listaId);
  const s = salaOf(e);
  if (!e) return null;
  garantirDoente(e.processo, e.nome, { dataNasc: e.dataNasc, localizacao: ['Cólon', 'Recto', 'Canal anal'].includes(e.tipoPatologia) ? e.tipoPatologia : '', segmento: e.dxLocal || '' });
  const teveNeo = list('neoadj', (n) => n.processo === e.processo).length > 0;
  const rec = insert('operados', {
    processo: e.processo, nome: e.nome, idade: e.idade, tipoPatologia: e.tipoPatologia, diagnostico: e.diagnostico, cirurgia: e.cirurgia,
    dxTipo: dxDe(e).dxTipo, dxLocal: dxDe(e).dxLocal, cirTipo: cirDe(e).cirTipo, abordagem: cirDe(e).abordagem, convertida: false,
    tipoAdmissao: e.tipoAdmissao, oncologico: !!e.oncologico, dataLIC: e.dataLIC, notas: e.notas, ordem: e.ordem,
    salaId: e.salaId, dataCir: s?.data || today(), tipoSala: s?.tipoSala || '', local: s?.local || '', producao: s?.producao || '',
    listaOrigem: e.lista, histologiaPendente: !!histologia, histologiaPronta: false, rgoId: e.rgoId || '',
    principal: !!e.oncologico, hPrefixo: teveNeo ? 'yp' : 'p', listaId
  });
  remove('lista', listaId);
  return rec;
}

// Cirurgia já feita registada diretamente (registo do passado, sem passar pela lista de espera).
// Fica com a mesma forma de um registo vindo do bloco, para contar igual na estatística.
export function criarOperado(d, sala = null) {
  const processo = String(d.processo || '').trim();
  const nome = cleanNome(d.nome);
  const loc = ['Cólon', 'Recto', 'Canal anal'].includes(d.tipoPatologia) ? d.tipoPatologia : '';
  garantirDoente(processo, nome, { dataNasc: d.dataNasc || '', localizacao: loc, segmento: d.dxLocal || '' });
  const neo = list('neoadj', (n) => n.processo === processo && (!n.dataInicio || n.dataInicio <= d.dataCir));
  const rec = insert('operados', {
    processo, nome, idade: d.idade || idadeDe(processo), tipoPatologia: d.tipoPatologia || '', diagnostico: d.diagnostico || '', cirurgia: d.cirurgia || '',
    dxTipo: d.dxTipo || '', dxLocal: d.dxLocal || '', cirTipo: d.cirTipo || '', abordagem: d.abordagem || '', convertida: !!d.convertida,
    tipoAdmissao: d.tipoAdmissao || 'Convencional', oncologico: !!d.oncologico, dataLIC: d.dataLIC || '', notas: d.notas || '', ordem: d.ordem || '',
    salaId: sala?.id || '', dataCir: sala?.data || d.dataCir, tipoSala: sala?.tipoSala || d.tipoSala || '', local: sala?.local || d.local || '', producao: sala?.producao || d.producao || '',
    listaOrigem: d.listaOrigem || (d.tipoAdmissao === 'Ambulatório' ? 'Ambulatório' : 'Principal'), histologiaPendente: !!d.histologia, histologiaPronta: false, rgoId: d.rgoId || '',
    principal: d.principal ?? !!d.oncologico, hPrefixo: neo.length ? 'yp' : 'p', urgente: !!d.urgente, listaId: '', retro: !!d.retro
  });
  // Já operado: o reestadiamento que ainda estivesse aberto termina.
  for (const e of list('estudo', (x) => x.processo === processo && x.estado === 'Em estudo' && x.fase === 'reestadiamento')) update('estudo', e.id, { estado: 'Concluído', motivoSaida: 'Operado' });
  return rec;
}

export function registarAdiado(listaId, motivo, outroMotivo) {
  const e = get('lista', listaId);
  const s = salaOf(e);
  if (!e) return;
  insert('adiamentos', {
    processo: e.processo, nome: e.nome, diagnostico: e.diagnostico, motivo, outroMotivo: outroMotivo || '',
    salaId: e.salaId, dataSala: s?.data || '', tipoSala: s?.tipoSala || '', local: s?.local || '', producao: s?.producao || ''
  });
  if (s) update('salas', s.id, { completo: false });
  update('lista', listaId, {
    status: 'Adiado', salaId: '', ordem: '', agendado: false,
    notas: `${e.notas ? e.notas + ' · ' : ''}adiado de ${fmt(s?.data, 'dm')}`
  });
}

// ── Histologia e neoadjuvância → nova discussão no grupo ───────────────────
export function histologiaParaRgo(operadoId, dataGrupo) {
  const o = get('operados', operadoId);
  if (!o) return;
  const h = histologiaResumo(o);
  const relatorio = `<p><strong>Cirurgia</strong> (${fmt(o.dataCir, 'dmY')}): ${esc(o.cirurgia || '—')}${abordagemTexto(o) && !/laparosc|robótic|abert/i.test(o.cirurgia || '') ? ', ' + esc(abordagemTexto(o).toLowerCase()) : ''}</p>`
    + `<p><strong>Pós-operatório:</strong> ${esc(complicacoesResumo(o) || 'sem dados')}</p>`
    + (h ? `<p><strong>Histologia:</strong> ${esc(h)}</p>` : '');
  const r = insert('rgo', novoRgo({ processo: o.processo, nome: o.nome, diagnostico: [o.diagnostico, tnmTexto(o)].filter(Boolean).join(' — '), tipo: 'Pós-operatório', notas: o.notas || '', dataGrupo, relatorio, operadoId }));
  update('operados', operadoId, { histologiaPendente: false, histologiaPronta: true });
  return r;
}

export function neoadjParaRgo(neoId, dataGrupo) {
  const n = get('neoadj', neoId);
  if (!n) return;
  const r = insert('rgo', novoRgo({ processo: n.processo, nome: n.nome, diagnostico: `${n.diagnostico} pós ${n.tipo || 'terapêutica'} neoadjuvante`, tipo: 'Pós-neoadjuvância', dataGrupo }));
  update('neoadj', neoId, { dataGrupo });
  return r;
}

// Recidiva, metástases ou recrescimento no follow-up → nova discussão no grupo (tipo «Recidiva»).
export function recidivaParaRgo(fuId, dataGrupo = '') {
  const f = get('followup', fuId);
  if (!f) return null;
  const ev = [f.recidivaLocal && `recidiva local (${fmt(f.dataRecidivaLocal, 'my')})`, f.metastases && `metástases${(f.localMetastases || []).length ? ' ' + f.localMetastases.join(', ').toLowerCase() : ''} (${fmt(f.dataMetastases, 'my')})`,
    f.wwRecrescimento && `recrescimento em watch & wait (${fmt(f.wwRecrescimentoData, 'my')})`].filter(Boolean).join('; ');
  const base = f.diagnostico || dxDe(doenteDe(f.processo) || {}).dxTipo || f.cirurgia || '';
  return insert('rgo', novoRgo({ processo: f.processo, nome: f.nome, diagnostico: [base, ev].filter(Boolean).join(' — '), tipo: 'Recidiva', dataGrupo }));
}

// Tempos de acesso à consulta: pedido → triagem → 1.ª consulta (dias; null se faltar uma das datas).
export function temposAcesso(e) {
  const d = (a, b) => (a && b ? diffDays(a, b) : null);
  return { pedidoTriagem: d(e?.dataPedidoConsulta, e?.dataTriagem), triagemConsulta: d(e?.dataTriagem, e?.dataConsulta), pedidoConsulta: d(e?.dataPedidoConsulta, e?.dataConsulta) };
}

export function novoRgo(p) {
  return {
    processo: '', nome: '', tipo: '1.ª discussão', diagnostico: '', dataGrupo: '', pedidoExames: false,
    exames: { tc: false, rmn: false, colono: false, outro: false, outroTxt: '' }, datasPedido: {}, datasExame: {},
    notas: '', status: 'Espera', decisao: '', intuito: '', relatorio: '', relatorioFeito: false, consultaMarcada: false, historico: '',
    ...p
  };
}

export function novaEntradaLista(p = {}) {
  return {
    lista: 'Principal', processo: '', nome: '', idade: '', dataNasc: '', tipoPatologia: '', diagnostico: '', dxTipo: '', dxLocal: '', cirurgia: '', cirTipo: '', abordagem: '',
    tipoAdmissao: 'Convencional', oncologico: false, prioridade: 'Normal', dataLIC: today(), numLIC: '', estadoLIC: 'Ativa',
    dataPreOp: '', preopAnalises: '', preopEcg: '', preopRx: '', preOpMarcado: false, estomaterapia: false, estomaMarcado: false, status: 'Espera', salaId: '', ordem: '',
    processoAdmin: false, agendado: false, alerta: '', notas: '', sec: { anestesia: '', analises: '', ecg: '', contacto: '', notas: '' }, rgoId: '', consentimento: '',
    ...p
  };
}

// Cronologia após o fim da neoadjuvância (semanas configuráveis em Definições).
export function neoadjTimeline(n) {
  if (!n.dataFim) return null;
  const c = config();
  const w = c.neoadj;
  if (n.tipo === 'TNT') {
    return [{ label: 'Cirurgia a partir de', data: addDays(n.dataFim, w.tntSemanas * 7) }];
  }
  return [
    { label: 'Consulta', data: weekdayOfWeekAfter(n.dataFim, w.consultaSemanas, c.consultaWeekday) },
    { label: 'Reestadiamento (semana de)', data: weekdayOfWeekAfter(n.dataFim, w.reestadiamentoSemanas, 1) },
    { label: 'Pré-operatório', data: weekdayOfWeekAfter(n.dataFim, w.preopSemanas, c.preopWeekday) },
    { label: 'Cirurgia entre', data: addDays(n.dataFim, w.cirurgiaMinSemanas * 7), ate: addDays(n.dataFim, w.cirurgiaMaxSemanas * 7) }
  ];
}

export const internados = () => list('internamento', (i) => !i.alta);

// ── Operados no internamento: entram no dia da cirurgia e saem com a alta ──
// Só os reinternamentos abertos no Internamento (os registados no registo operatório são históricos).
export const estaReinternado = (o) => !!o.reinternadoAtivo && !o.reinternamentoAlta;
const morreuApos = (o) => { const fu = followupDe(o.processo); return !!(fu?.dataObito && fu.dataObito >= o.dataCir); };
// Internado: desde o dia da cirurgia até à alta (sem ambulatório, óbitos nem cirurgias com mais de 120 dias sem alta).
export function estaInternado(o) {
  const t = today();
  if (!o || !o.dataCir || o.dataCir > t || morreuApos(o)) return false;
  if (estaReinternado(o)) return o.reinternamentoData <= t;
  return !o.dataAlta && o.tipoAdmissao !== 'Ambulatório' && o.dataCir >= addDays(t, -120);
}
export function operadosInternados() {
  return list('operados', estaInternado).sort((a, b) => String(a.enfermaria || '').localeCompare(String(b.enfermaria || '')) || (Number(a.cama) || 999) - (Number(b.cama) || 999) || a.dataCir.localeCompare(b.dataCir));
}
export const operadosComAltaRecente = (dias = 60) => list('operados', (o) => (o.dataAlta && o.dataAlta >= addDays(today(), -dias)) || (o.reinternamentoAlta && o.reinternamentoAlta >= addDays(today(), -dias)))
  .sort((a, b) => String(b.reinternamentoAlta || b.dataAlta).localeCompare(String(a.reinternamentoAlta || a.dataAlta)));
// Candidatos a reinternamento: alta há 30 dias ou menos e não estão internados.
export const candidatosReinternamento = () => list('operados', (o) => o.dataAlta && diffDays(o.dataAlta, today()) <= 30 && !estaReinternado(o))
  .sort((a, b) => b.dataAlta.localeCompare(a.dataAlta));
export function darAltaOperado(id, data = today(), semComplicacoes = false) {
  const o = get('operados', id);
  if (!o) return;
  if (semComplicacoes && !eventosDe(o).length) guardarComplicacoes(id, { complicacoes: [], semComplicacoes: true });
  update('operados', id, estaReinternado(o) ? { reinternamentoAlta: data, reinternadoAtivo: false } : { dataAlta: data });
}
export function reinternarOperado(id, data, motivo) {
  update('operados', id, { reinternamento30: 'Sim', reinternamentoData: data, reinternamentoMotivo: motivo || '', reinternamentoAlta: '', reinternadoAtivo: true });
}

export function pessoasPorTipo(...tipos) {
  return list('pessoas', (p) => p.ativo !== false && (!tipos.length || tipos.includes(p.tipo))).sort((a, b) => a.nome.localeCompare(b.nome));
}

// Médicos da equipa (para o médico responsável na Consulta e a equipa cirúrgica).
export const medicosEquipa = () => pessoasPorTipo().filter((p) => !['Secretariado', 'Enfermagem'].includes(p.tipo));
export const nomePessoa = (id) => { const p = id ? get('pessoas', id) : null; return p ? (p.abreviatura || p.nome) : ''; };
export const nomeCompletoPessoa = (id) => (id ? get('pessoas', id)?.nome || '' : '');
// Equipa cirúrgica de um operado: cirurgião principal, ajudantes (pessoas da equipa e outros escritos à mão) e anestesista.
export function equipaCirurgica(o) {
  const ajud = [...(o.ajudantesIds || []).map(nomeCompletoPessoa).filter(Boolean), ...String(o.equipaOutros || '').split(/[;,]/).map((x) => x.trim()).filter(Boolean)];
  return { cirurgiao: nomeCompletoPessoa(o.cirurgiaoId), ajudantes: ajud, anestesista: o.anestesista || '' };
}
export function equipaTexto(o) {
  const e = equipaCirurgica(o);
  return [e.cirurgiao && `Cirurgião: ${e.cirurgiao}`, e.ajudantes.length && `Ajudantes: ${e.ajudantes.join(', ')}`, e.anestesista && `Anestesista: ${e.anestesista}`].filter(Boolean).join(' · ');
}

// Destinatários das decisões do grupo: conta da equipa, secretariado, emails definidos e especialistas com email.
export function emailsDecisoes(contaEquipa = '') {
  const lista = String(config().emailsDecisoes || '').split(/[;,\s]+/);
  const esp = pessoasPorTipo('Especialista').map((p) => p.email);
  const vistos = new Set();
  return [contaEquipa, ...emailsSecretariado(), ...lista, ...esp].map((x) => String(x || '').trim()).filter((x) => {
    if (!x.includes('@') || vistos.has(x.toLowerCase())) return false;
    vistos.add(x.toLowerCase()); return true;
  });
}

export function emailsSecretariado() {
  const c = config();
  const extra = String(c.emailsExtra || '').split(/[;,\s]+/).filter((x) => x.includes('@'));
  return [...pessoasPorTipo('Secretariado').map((p) => p.email).filter(Boolean), ...extra];
}

export function salaLabel(s) {
  if (!s) return '';
  const t = { M: 'manhã', T: 'tarde', MT: 'dia inteiro' }[s.tipoSala] || s.tipoSala || '';
  return [s.local, s.nrSala && `sala ${s.nrSala}`, t, s.producao === 'Adicional' && 'adicional'].filter(Boolean).join(', ');
}

// ── Consulta: doentes em estudo (estadiamento antes do grupo) ───────────────
// Cada exame é um registo próprio (coleção «exames»), para que o médico e o secretariado
// possam atualizar exames diferentes do mesmo doente ao mesmo tempo sem conflitos.
export const examesDe = (estudoId) =>
  list('exames', (x) => x.estudoId === estudoId).sort((a, b) => (a.ordem || 0) - (b.ordem || 0) || String(a.tipo).localeCompare(b.tipo));

export const estudosAtivos = () => list('estudo', (e) => e.estado === 'Em estudo' && e.fase !== 'reestadiamento');
export const reestAtivos = () => list('estudo', (e) => e.estado === 'Em estudo' && e.fase === 'reestadiamento');

export function exameAtrasado(x) {
  if (!['pedido', 'marcado'].includes(x.estado) || !x.dataPedido) return false;
  if (x.estado === 'marcado' && x.dataMarcada && x.dataMarcada >= today()) return false;
  return diffDays(x.dataPedido, today()) > config().estudo.alertaExameDias;
}

export function progressoEstudo(e) {
  const ex = examesDe(e.id).filter((x) => x.estado !== 'dispensado');
  const feitos = ex.filter((x) => x.estado === 'realizado').length;
  const porPedir = ex.filter((x) => x.estado === 'por pedir').length;
  const atrasados = ex.filter(exameAtrasado).length;
  const dias = e.dataConsulta ? diffDays(e.dataConsulta, today()) : null;
  return { total: ex.length, feitos, porPedir, atrasados, pronto: ex.length > 0 && feitos === ex.length, dias, longo: dias !== null && dias > config().estudo.alertaTotalDias };
}

export function examesPadrao(tipoPatologia) {
  return EXAMES_PADRAO[tipoPatologia] || EXAMES_PADRAO[''];
}

export function novoEstudo(p = {}) {
  return { fase: 'inicial', processo: '', nome: '', idade: '', dataPedidoConsulta: '', dataTriagem: '', dataConsulta: today(), motivo: '', origem: '', medicoId: '', tipoPatologia: '', suspeita: '', notas: '', alerta: '', estado: 'Em estudo', rgoId: '', motivoSaida: '', ...p };
}

export function acrescentarExame(estudoId, tipo, estado = 'por pedir') {
  const ordem = Math.max(0, ...examesDe(estudoId).map((x) => x.ordem || 0)) + 1;
  return insert('exames', { estudoId, tipo, estado, ordem, dataPedido: estado === 'pedido' ? today() : '', dataMarcada: '', dataRealizado: '', resultado: '' });
}

// Mudar o estado de um exame preenche a data correspondente, se ainda estiver vazia.
export function mudarEstadoExame(x, estado) {
  const patch = { estado };
  if (estado === 'pedido' && !x.dataPedido) patch.dataPedido = today();
  if (estado === 'realizado' && !x.dataRealizado) patch.dataRealizado = x.dataMarcada && x.dataMarcada <= today() ? x.dataMarcada : today();
  if (estado === 'realizado' && !x.dataPedido) patch.dataPedido = patch.dataRealizado || today();
  update('exames', x.id, patch);
}

const MAPA_RGO = [
  [/colonoscopia|colonografia|retoscopia/i, 'colono'],
  [/\bTC\b|tomografia/i, 'tc'],
  [/\bRM\b|resson/i, 'rmn']
];

export function resumoExamesHtml(estudoId, { consulta = true } = {}) {
  const esc = (t) => String(t ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const e = get('estudo', estudoId);
  const ex = examesDe(estudoId).filter((x) => x.estado !== 'dispensado');
  const cab = consulta && e && (e.dataConsulta || e.motivo)
    ? `<p>${e.dataConsulta ? `<strong>1.ª consulta:</strong> ${fmt(e.dataConsulta, 'dmY')}` : ''}${e.dataConsulta && e.motivo ? ' · ' : ''}${e.motivo ? `<strong>Motivo:</strong> ${esc(e.motivo)}` : ''}</p>` : '';
  if (!ex.length) return cab;
  return `${cab}<p><strong>Estudo pré-grupo</strong></p><ul>${ex.map((x) => `<li><strong>${esc(x.tipo)}</strong>${x.estado === 'realizado' && x.dataRealizado ? ' (realizado a ' + fmt(x.dataRealizado, 'dmY') + ')' : ' — ' + esc(x.estado === 'marcado' && x.dataMarcada ? 'marcado para ' + fmt(x.dataMarcada, 'dmY') : x.estado)}${x.resultado ? ': ' + esc(x.resultado) : ''}</li>`).join('')}</ul>`;
}

// Passa o doente para a reunião de grupo, levando os exames e os resultados.
export function estudoParaRgo(estudoId, { dataGrupo }) {
  const e = get('estudo', estudoId);
  if (!e) return null;
  const ex = examesDe(estudoId).filter((x) => x.estado !== 'dispensado');
  const exames = { tc: false, rmn: false, colono: false, outro: false, outroTxt: '' };
  const datasPedido = {}, datasExame = {};
  const outros = [];
  for (const x of ex) {
    const m = MAPA_RGO.find(([re]) => re.test(x.tipo));
    if (m) {
      exames[m[1]] = true;
      if (x.dataPedido) datasPedido[m[1]] = x.dataPedido;
      if (x.dataRealizado) datasExame[m[1]] = x.dataRealizado;
    } else if (!/biópsia|histolog|consentimento|\bLIC\b/i.test(x.tipo)) outros.push(x.tipo);
  }
  if (outros.length) { exames.outro = true; exames.outroTxt = outros.join(', '); }
  const pendentes = ex.filter((x) => x.estado !== 'realizado').map((x) => x.tipo);
  const notasRgo = [e.notas, pendentes.length ? `Por concluir: ${pendentes.join(', ')}` : ''].filter(Boolean).join(' · ');
  const anterior = e.rgoId ? get('rgo', e.rgoId) : null;
  const reest = e.fase === 'reestadiamento';
  const neo = reest && e.neoadjId ? get('neoadj', e.neoadjId) : null;
  const yc = reest ? [e.ycT, e.ycN, e.ycM].filter(Boolean).join('') : '';
  const extraRel = reest ? `<p><strong>Neoadjuvância:</strong> ${esc(neo ? neoadjResumo(neo) || neo.tipo || '—' : '—')}</p>${yc || e.resposta ? `<p><strong>Reestadiamento:</strong> ${esc([yc, e.resposta && 'resposta ' + e.resposta.toLowerCase(), e.mrf && 'MRF ' + e.mrf.toLowerCase(), e.mrTrg && 'mrTRG ' + e.mrTrg].filter(Boolean).join(' · '))}</p>` : ''}` : '';
  let r;
  if (anterior && anterior.status === ESTADO_RGO_ESTUDO) {
    r = update('rgo', anterior.id, {
      status: 'Espera', dataGrupo, exames, datasPedido, datasExame, pedidoExames: ex.length > 0,
      notas: [anterior.notas, notasRgo].filter(Boolean).join(' · '), relatorio: resumoExamesHtml(estudoId, { consulta: false }) + (anterior.relatorio || ''),
      historico: `${anterior.historico ? anterior.historico + '\n' : ''}Exames completos a ${fmt(today(), 'dmY')}`
    });
  } else {
    r = insert('rgo', novoRgo({
      processo: e.processo, nome: e.nome, diagnostico: reest ? `${e.suspeita || neo?.diagnostico || ''}${yc ? ' — reestadiamento ' + yc : ''}` : e.suspeita,
      dxTipo: e.dxTipo || '', dxLocal: e.dxLocal || doenteDe(e.processo)?.segmento || '',
      tipo: reest ? 'Pós-neoadjuvância' : '1.ª discussão', dataGrupo,
      pedidoExames: ex.length > 0, exames, datasPedido, datasExame, notas: notasRgo, relatorio: extraRel + resumoExamesHtml(estudoId, { consulta: !reest }), estudoId,
      ...(neo ? { neoadjId: neo.id } : {})
    }));
  }
  update('estudo', estudoId, { estado: 'No grupo', rgoId: r.id, dataGrupo });
  if (neo) update('neoadj', neo.id, { dataGrupo: dataGrupo || neo.dataGrupo || today(), reestId: estudoId });
  return r;
}

// Data em que o doente entra no grupo quando o estudo fica completo (Definições → Prazos).
// Se o acontecimento de referência for antigo (registo do passado), fica «Por marcar» para se indicar a reunião certa.
// A passagem para o grupo é automática, mas a reunião em que o doente é discutido escolhe-a a equipa:
// o doente fica em «Por marcar». (O parâmetro fica para compatibilidade.)
export function dataGrupoAutomatica(_ref = '') {
  return '';
}

// Próxima reunião (depois de hoje) com lugar; sem calendário, é simplesmente a próxima semana.
export function proximaRodComVaga(from = today()) {
  if (!calendarioRod()) return nextRgo(from, false);
  return diasRod().find((d) => d > from && !lotacaoRod(d).cheia) || '';
}

// Data a partir da qual a app envia as decisões (as reuniões anteriores não contam como «por enviar»).
export const INICIO_ENVIO_DECISOES = '2026-12-18';
// Decisões de um dia de reunião ainda não comunicadas (enviadas por email).
export const decisoesPorEnviar = (d) => (d ? rgoNaData(d).filter((r) => r.decisao && !r.decisaoEnviada && !r.retro) : []);

// Chamada sempre que um exame muda: se tudo estiver feito, passa o doente para o grupo.
export function verificarEstudo(estudoId) {
  const e = get('estudo', estudoId);
  if (!e || e.estado !== 'Em estudo') return null;
  if (!progressoEstudo(e).pronto) return null;
  const ref = examesDe(estudoId).filter((x) => x.estado === 'realizado').map((x) => x.dataRealizado).filter(Boolean).sort().pop() || e.dataConsulta;
  const r = estudoParaRgo(estudoId, { dataGrupo: dataGrupoAutomatica(ref) });
  return r && antigo(ref) ? { ...r, antigo: true, ref } : r;
}

export function estudoDoRgo(rgo) {
  if (!rgo) return null;
  if (rgo.estudoId) { const e = get('estudo', rgo.estudoId); if (e) return e; }
  return list('estudo', (e) => e.rgoId === rgo.id)[0] || null;
}

const exameFeito = (est, re) => (est ? examesDe(est.id).find((x) => re.test(x.tipo) && x.estado === 'realizado') : null);

export function licDe(est) {
  const x = exameFeito(est, /\bLIC\b|inscri/i);
  return { data: x?.dataRealizado || '', num: x?.resultado && /\d/.test(x.resultado) ? x.resultado.trim() : '' };
}

export function consentimentoDe(est) {
  return exameFeito(est, /consentimento/i)?.dataRealizado || '';
}

// Volta a pôr o doente «Em estudo» (reutiliza o estudo anterior, se existir) com os exames pedidos.
export function voltarAoEstudo(rgo, examesPedidos, notas) {
  let e = estudoDoRgo(rgo);
  if (e) {
    update('estudo', e.id, { estado: 'Em estudo', rgoId: rgo.id, voltas: (e.voltas || 0) + 1, notas: [e.notas, notas].filter(Boolean).join(' · ') });
  } else {
    e = insert('estudo', novoEstudo({ processo: rgo.processo, nome: rgo.nome, suspeita: rgo.diagnostico, origem: 'Reunião de grupo', rgoId: rgo.id, notas: notas || '' }));
  }
  const existentes = examesDe(e.id);
  for (const tipo of examesPedidos) {
    const x = existentes.find((y) => y.tipo === tipo);
    if (x) update('exames', x.id, { estado: 'pedido', dataPedido: today(), dataMarcada: '', dataRealizado: '', resultado: x.resultado ? `antes: ${x.resultado}` : '' });
    else acrescentarExame(e.id, tipo, 'pedido');
  }
  return e.id;
}

// ── Localização nos doentes em estudo: recto e canal anal precisam de RM pélvica ──
export const precisaRM = (loc) => loc === 'Recto' || loc === 'Canal anal';
export const ehRM = (tipo) => /\bRM\b|resson/i.test(tipo || '');

// Segmento de um estudo: o da ficha do doente (onde o formulário o grava) ou o do próprio estudo.
export const segmentoEstudo = (e) => doenteDe(e.processo)?.segmento || e.dxLocal || '';
// Localização para os filtros da Consulta e a estatística: «Recto», «Canal anal» ou o grupo do cólon.
export function localFiltro(e) {
  if (e.tipoPatologia === 'Recto' || e.tipoPatologia === 'Canal anal') return e.tipoPatologia;
  if (e.tipoPatologia === 'Cólon') return grupoColon(segmentoEstudo(e));
  return 'outra';
}

export function grupoLocalizacao(e) {
  if (precisaRM(e.tipoPatologia)) return 'recto';
  if (e.tipoPatologia === 'Cólon') return 'colon';
  return 'outro';
}

// Num doente de recto/canal anal, a RM pélvica tem de estar na lista (ou marcada como não necessária).
export function faltaRM(e) {
  return precisaRM(e.tipoPatologia) && !examesDe(e.id).some((x) => ehRM(x.tipo));
}

// Ao mudar a localização: recto/canal anal juntam a RM pélvica; cólon retira-a se ainda não foi pedida.
export function ajustarRM(estudoId, loc) {
  const ex = examesDe(estudoId);
  const rm = ex.find((x) => ehRM(x.tipo));
  if (precisaRM(loc) && !rm) acrescentarExame(estudoId, 'RM pélvica');
  if (!precisaRM(loc) && rm && rm.estado === 'por pedir') remove('exames', rm.id);
}

export const preopPendentes = () => doentesPreop().filter((e) => !preopEstado(e).pronto);

const esc = (t) => String(t ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

// ── Ficha do doente (uma por n.º de processo) ───────────────────────────────
// O id é derivado do processo, para que dois dispositivos que criem a mesma ficha ao mesmo tempo
// acabem a escrever no mesmo registo (e a fusão campo a campo resolve o resto).
export const doenteId = (processo) => 'p-' + String(processo || '').trim();

export function doenteDe(processo) {
  const p = String(processo || '').trim();
  if (!p) return null;
  return get('doentes', doenteId(p)) || list('doentes', (d) => d.processo === p)[0] || null;
}

export function novaFicha(p = {}) {
  return {
    processo: '', nome: '', genero: '', dataNasc: '', idadeManual: '', dataDiagnostico: '', dataPrimeiraConsulta: '',
    localizacao: '', segmento: '', cid10: '', distanciaMA: '', cT: '', cN: '', cM: '', mrf: '', mrEmvi: '', notas: '',
    peso: '', altura: '', ecog: '', charlson: [], charlsonNenhuma: false, anticoag: '', tabagismo: '', apresentacao: '',
    ceaDx: '', ceaDxData: '', ras: '', braf: '', glLaterais: '', ...p
  };
}

// Grava os campos indicados (sobrepõe-se ao que lá estava).
export function guardarDoente(processo, patch) {
  const p = String(processo || '').trim();
  if (!p) return null;
  const cur = doenteDe(p);
  if (!cur) return insert('doentes', novaFicha({ id: doenteId(p), processo: p, ...patch }));
  const diff = {};
  for (const [k, v] of Object.entries(patch)) if (v !== undefined && JSON.stringify(cur[k] ?? '') !== JSON.stringify(v ?? '')) diff[k] = v;
  return Object.keys(diff).length ? update('doentes', cur.id, diff) : cur;
}

// Cria a ficha se não existir e preenche só os campos que ainda estão vazios.
export function garantirDoente(processo, nome, preencher = {}) {
  const p = String(processo || '').trim();
  if (!p) return null;
  const cur = doenteDe(p);
  const dados = { nome: cleanNome(nome), ...preencher };
  if (!cur) return insert('doentes', novaFicha({ id: doenteId(p), processo: p, ...Object.fromEntries(Object.entries(dados).filter(([, v]) => v)) }));
  const diff = {};
  for (const [k, v] of Object.entries(dados)) if (v && !cur[k]) diff[k] = v;
  return Object.keys(diff).length ? update('doentes', cur.id, diff) : cur;
}

export function idadeDe(processo, fallback = '') {
  const d = doenteDe(processo);
  if (d?.dataNasc) return String(ageFromBirth(d.dataNasc));
  return d?.idadeManual || (fallback ? String(fallback) : '');
}

export function subDoente(processo, fallbackIdade = '') {
  const d = doenteDe(processo);
  const idade = idadeDe(processo, fallbackIdade);
  return [d?.genero, idade && idade + ' anos'].filter(Boolean).join(' · ');
}

// Todos os processos conhecidos em qualquer módulo.
export function todosProcessos() {
  const m = new Map();
  for (const col of ['doentes', 'estudo', 'rgo', 'neoadj', 'lista', 'operados', 'followup']) {
    for (const r of list(col)) if (r.processo && !m.has(r.processo)) m.set(r.processo, r.nome || '');
  }
  return m;
}

// ── Discussões no grupo (todas as decisões, com data) ───────────────────────
function discussoesRgo(r) {
  if (Array.isArray(r.discussoes) && r.discussoes.length) return r.discussoes.map((d) => ({ ...d, rgoId: r.id, processo: r.processo }));
  if (r.decisao && r.dataGrupo) return [{ data: r.dataGrupo, decisao: r.decisao, intuito: r.intuito || '', tipo: r.tipo, rgoId: r.id, processo: r.processo }];
  return [];
}
export const discussoesDe = (processo) => list('rgo', (r) => r.processo === processo).flatMap(discussoesRgo).filter((d) => d.data).sort((a, b) => a.data.localeCompare(b.data));
export const todasDiscussoes = () => list('rgo').flatMap(discussoesRgo).filter((d) => d.data);

// ── Neoadjuvância ───────────────────────────────────────────────────────────
export function novaNeoadj(p = {}) {
  return {
    processo: '', nome: '', diagnostico: '', dataDecisao: '', tipo: '', rgoId: '', notas: '',
    rt: false, rtTipo: '', rtDose: '', rtFracoes: '', rtInicio: '', rtFim: '',
    qt: false, qtEsquema: '', qtCiclos: '', qtInicio: '', qtFim: '',
    dataInicio: '', dataFim: '', dataGrupo: '', reestId: '', cumprimento: '', toxicidade: '', ...p
  };
}

// Início = o primeiro tratamento a começar; fim = o último a acabar.
export function datasNeoadj(n) {
  const ini = [n.rt && n.rtInicio, n.qt && n.qtInicio].filter(Boolean).sort()[0] || '';
  const fim = [n.rt && n.rtFim, n.qt && n.qtFim].filter(Boolean).sort().pop() || '';
  return { dataInicio: ini, dataFim: fim };
}

const num = (v) => String(v ?? '').replace('.', ',');
export function neoadjResumo(n) {
  const per = (a, b) => (a || b ? ` (${a ? fmt(a, 'dm') : '?'}–${b ? fmt(b, 'dmy') : '…'})` : '');
  const rt = n.rt ? `RT ${n.rtTipo ? n.rtTipo.split(' (')[0].toLowerCase() : ''}${n.rtDose ? ' ' + num(n.rtDose) + ' Gy' : ''}${n.rtFracoes ? '/' + n.rtFracoes + ' fr.' : ''}${per(n.rtInicio, n.rtFim)}` : '';
  const qt = n.qt ? `QT ${n.qtEsquema || ''}${n.qtCiclos ? ' × ' + n.qtCiclos : ''}${per(n.qtInicio, n.qtFim)}` : '';
  return [rt, qt].filter(Boolean).join(' · ').replace(/\s+/g, ' ').trim();
}

// Em tratamento: ainda sem reestadiamento a decorrer nem grupo marcado.
export function neoEmCurso(n) {
  if (n.dataGrupo) return false;
  const fim = n.dataFim || datasNeoadj(n).dataFim;
  if (fim && list('operados', (o) => o.processo === n.processo && o.dataCir && o.dataCir >= fim).length) return false;
  const r = n.reestId ? get('estudo', n.reestId) : null;
  return !(r && r.estado === 'Em estudo');
}

export function iniciarReestadiamento(neoId) {
  const n = get('neoadj', neoId);
  if (!n) return null;
  const atual = n.reestId ? get('estudo', n.reestId) : null;
  if (atual && atual.estado === 'Em estudo') return atual;
  const loc = doenteDe(n.processo)?.localizacao || 'Recto';
  // Na primeira vez o id é fixo, para que dois dispositivos que o criem ao mesmo tempo não dupliquem o doente.
  const idFixo = n.reestId ? '' : 'reest-' + neoId;
  if (idFixo && get('estudo', idFixo)?.estado === 'Em estudo') { update('neoadj', neoId, { reestId: idFixo }); return get('estudo', idFixo); }
  const e = insert('estudo', novoEstudo({ ...(idFixo ? { id: idFixo } : {}), fase: 'reestadiamento', neoadjId: neoId, processo: n.processo, nome: n.nome, tipoPatologia: loc, suspeita: n.diagnostico, origem: 'Neoadjuvância', ycT: '', ycN: '', ycM: '', resposta: '', mrf: '', mrTrg: '' }));
  (EXAMES_REEST[loc] || EXAMES_REEST['']).forEach((tipo, i) => insert('exames', { ...(idFixo ? { id: `${idFixo}-${i + 1}` } : {}), estudoId: e.id, tipo, estado: 'por pedir', ordem: i + 1, dataPedido: '', dataMarcada: '', dataRealizado: '', resultado: '' }));
  update('neoadj', neoId, { reestId: e.id });
  return e;
}

// ── Cirurgia: registo operatório e histologia ───────────────────────────────
// Cirurgia «índice» do doente (a primeira oncológica), usada nos tempos e na sobrevida.
export function operadoIndice(processo) {
  const ops = list('operados', (o) => o.processo === processo && o.dataCir);
  const main = ops.filter((o) => (o.principal ?? o.oncologico));
  return (main.length ? main : ops).sort((a, b) => a.dataCir.localeCompare(b.dataCir))[0] || null;
}

export function registoEmFalta(o) {
  const f = [];
  if (!o.asa) f.push('ASA');
  if (!o.abordagem) f.push('abordagem');
  if (!(o.pcs || []).length) f.push('ICD-10');
  return f;
}

// O que falta do internamento (registado no Internamento, depois do registo operatório).
// Enquanto o doente está internado, a alta e o Clavien-Dindo ainda não são «falta».
export function internamentoEmFalta(o) {
  const f = [];
  if (!o || !o.dataCir) return f;
  const internado = estaInternado(o);
  if (!o.clavien && !internado) f.push('Clavien-Dindo');
  if (Array.isArray(o.complicacoes) && o.complicacoes.some((e) => !cdEvento(e))) f.push('tratamento das complicações');
  if (!o.dataAlta && !internado && o.tipoAdmissao !== 'Ambulatório' && !morreuApos(o)) f.push('data da alta');
  return f;
}

// ── Complicações como eventos ───────────────────────────────────────────────
// Registos antigos (só com as caixas de seleção) são lidos como eventos sem tratamento.
export function eventosDe(o) {
  if (!o) return [];
  if (Array.isArray(o.complicacoes)) return o.complicacoes;
  const ev = [];
  const isrec = { A: 'Sem alteração do tratamento', C: 'Reoperação' };
  if (o.compDeiscencia) ev.push({ id: 'l-d', tipo: 'deiscencia', data: o.deiscenciaData || '', tratamento: isrec[o.deiscenciaGrau] || '', legado: true });
  if (o.compDrenagem) ev.push({ id: 'l-c', tipo: 'colecao', data: '', tratamento: 'Drenagem percutânea guiada por imagem', legado: true });
  if (o.compInfecao) ev.push({ id: 'l-f', tipo: 'infecaoFerida', data: '', tratamento: '', legado: true });
  if (o.compHemorragia) ev.push({ id: 'l-h', tipo: 'hemorragia', data: '', tratamento: '', legado: true });
  if ((o.compOutras || '').trim()) ev.push({ id: 'l-o', tipo: 'outra', data: '', tratamento: '', notas: o.compOutras.trim(), legado: true });
  return ev;
}

// Grau de Clavien-Dindo calculado a partir das complicações ('' se ainda não há dados).
export function clavienAuto(o) {
  const ev = Array.isArray(o.complicacoes) ? o.complicacoes : [];
  if (!ev.length) return o.semComplicacoes ? '0' : '';
  const g = ev.map(cdEvento).filter(Boolean);
  return g.length ? g.reduce(cdMaior, '0') : '';
}

export const cciDoOperado = (o) => {
  if (!o || !o.clavien) return null;
  if (o.clavien === '0') return 0;
  const ev = Array.isArray(o.complicacoes) ? o.complicacoes.map(cdEvento).filter(Boolean) : [];
  return cciDe(ev.length ? ev : [o.clavien]);
};

// Mantém os campos antigos (caixas, Clavien-Dindo, ISREC, drenagem, reintervenção) coerentes com os eventos,
// para as estatísticas, exportações e indicadores continuarem a funcionar.
export function sincronizarComplicacoes(rec) {
  const ev = Array.isArray(rec.complicacoes) ? rec.complicacoes : null;
  if (!ev) return {};
  const tem = (k) => ev.some((e) => e.tipo === k);
  const flag = (k) => ev.some((e) => flagsEvento(e)[k]);
  const deis = ev.filter((e) => e.tipo === 'deiscencia');
  const isrec = deis.map((e) => flagsEvento(e).isrec).filter(Boolean).sort().pop() || '';
  const outros = ev.filter((e) => !['deiscencia', 'colecao', 'infecaoFerida', 'hemorragia'].includes(e.tipo));
  const auto = clavienAuto(rec);
  const patch = {
    compDeiscencia: deis.length > 0, compInfecao: tem('infecaoFerida'), compHemorragia: tem('hemorragia'),
    compDrenagem: flag('drenagem'), compReintervencao: flag('reop') || (rec.reops || []).length > 0,
    compOutras: outros.map((e) => curtoEvento(e).toLowerCase()).join('; '), compSem: !ev.length && !!rec.semComplicacoes,
    deiscenciaGrau: deis.length ? isrec || rec.deiscenciaGrau || '' : '', deiscenciaData: deis.length ? deis.map((e) => e.data).filter(Boolean).sort()[0] || rec.deiscenciaData || '' : '',
    clavien: rec.clavienManual || auto
  };
  if (flag('transfusao') && rec.transfusao !== 'Sim') patch.transfusao = 'Sim';
  if (ev.some((e) => e.obito)) patch.clavien = 'V';
  return patch;
}

export function novoEvento(tipo, data = today()) {
  return { id: uid(), tipo, data, tratamento: compCat(tipo)?.trat.length === 1 ? compCat(tipo).trat[0][0] : '', obito: false, notas: '' };
}

// Grava complicações e reintervenções de uma cirurgia (internamento ou registo operatório).
export function guardarComplicacoes(operadoId, { complicacoes, reops, semComplicacoes, clavienManual }) {
  const o = get('operados', operadoId);
  if (!o) return null;
  const rec = { ...o, complicacoes, reops: reops ?? o.reops ?? [], semComplicacoes: complicacoes.length ? false : !!semComplicacoes, clavienManual: clavienManual ?? o.clavienManual ?? '' };
  const patch = { complicacoes: rec.complicacoes, reops: rec.reops, semComplicacoes: rec.semComplicacoes, clavienManual: rec.clavienManual, ...sincronizarComplicacoes(rec) };
  update('operados', operadoId, patch);
  return { ...o, ...patch };
}

export function complicacoesResumo(o) {
  if (o.clavien === '0' || (o.compSem && !o.clavien)) return 'sem complicações';
  if (Array.isArray(o.complicacoes) && o.complicacoes.length) {
    const txt = o.complicacoes.map((e) => `${curtoEvento(e).toLowerCase()}${e.tratamento ? ' (' + e.tratamento.toLowerCase() + ')' : ''}`).join(', ');
    return [txt, o.clavien ? `Clavien-Dindo ${CLAVIEN_LABEL[o.clavien] || o.clavien}` : ''].filter(Boolean).join(' · ');
  }
  const c = [...COMPLICACOES.filter((x) => o[x.key]).map((x) => x.label.toLowerCase()), (o.compOutras || '').trim()].filter(Boolean);
  const cd = o.clavien ? `Clavien-Dindo ${CLAVIEN_LABEL[o.clavien] || o.clavien}` : '';
  return [c.join(', '), cd].filter(Boolean).join(' · ');
}

export const temHistologia = (o) => !!(o.hT || o.hN || o.hR || o.hTipo);

export function estadioDe(o) {
  if (!o) return '';
  if (o.hEstadio) return o.hEstadio;
  const loc = o.tipoPatologia || doenteDe(o.processo)?.localizacao;
  if (loc === 'Canal anal' || !o.hT) return '';
  return estadioTNM(o.hT, o.hN, o.hM || 'M0');
}

export function tnmTexto(o) {
  if (!o || (!o.hT && !o.hN)) return '';
  const p = o.hPrefixo || 'p';
  return `${p}${o.hT || 'TX'}${o.hN || 'NX'}${o.hM && o.hM !== 'M0' ? o.hM : ''}`;
}

export function histologiaResumo(o) {
  if (!temHistologia(o)) return '';
  const est = estadioDe(o);
  const gg = o.hGg ? `${o.hGgPos || 0}/${o.hGg} gânglios` : '';
  const pcr = o.hPrefixo === 'yp' && o.hT === 'T0' && o.hN === 'N0' ? 'resposta patológica completa' : '';
  return [o.hTipo && o.hTipo !== 'Adenocarcinoma' ? o.hTipo : '', tnmTexto(o), est && 'estádio ' + est, pcr, gg, o.hR, o.hCrm && `CRM ${num(o.hCrm)} mm`, o.hMesos && `meso ${o.hMesos.toLowerCase()}`,
    o.hEmvi === 'Sim' && 'EMVI+', o.hLvi === 'Sim' && 'invasão linfovascular', o.hPni === 'Sim' && 'invasão perineural', o.hTrg && 'TRG ' + o.hTrg.split(' ')[0], o.hMmr && o.hMmr.split(' ')[0]].filter(Boolean).join(' · ');
}

export const crmPositiva = (o) => o.hCrm !== '' && o.hCrm !== undefined && o.hCrm !== null && Number(String(o.hCrm).replace(',', '.')) <= 1;

// ── Follow-up (um registo por doente) ───────────────────────────────────────
export function novoFollowup(p = {}) {
  return {
    processo: '', nome: '', operadoId: '', dataCir: '', cirurgia: '', diagnostico: '', status: 'Vivo sem doença',
    dataUltimaConsulta: '', proximaConsulta: '', recidivaLocal: false, dataRecidivaLocal: '', metastases: false, dataMetastases: '', localMetastases: [],
    dataObito: '', causaObito: '', adjuvancia: '', adjEsquema: '', adjInicio: '', adjFim: '', dataConsultaOncologia: '', dataDecisaoAdj: '',
    estadioManual: '', cea: '', notas: '', rgoId: '', ativo: true,
    recidivaTratamento: '', segundoPrimario: false, segundoPrimarioData: '', segundoPrimarioLocal: '',
    larsScore: '', larsData: '', larsRespostas: {},
    ww: false, wwInicio: '', wwRecrescimento: false, wwRecrescimentoData: '', wwResgate: '', wwResgateData: '', ...p
  };
}

export function followupDe(processo) {
  return list('followup', (f) => f.processo === processo).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0))[0] || null;
}

export function garantirFollowup(processo, nome, preencher = {}) {
  const cur = followupDe(processo);
  if (!cur) {
    garantirDoente(processo, nome);
    return insert('followup', novoFollowup({ processo, nome: cleanNome(nome), ...preencher }));
  }
  const diff = {};
  for (const [k, v] of Object.entries(preencher)) if (v && !cur[k]) diff[k] = v;
  return Object.keys(diff).length ? update('followup', cur.id, diff) : cur;
}

// O estado acompanha os factos registados (óbito, recidiva, metástases).
export function statusSugerido(f) {
  if (f.dataObito) return 'Falecido';
  if (f.status === 'Perdido para follow-up') return f.status;
  if (f.recidivaLocal || f.metastases) return 'Vivo com doença';
  if (f.ww && f.wwRecrescimento && !f.wwResgate) return 'Vivo com doença';
  return f.status === 'Falecido' ? 'Vivo sem doença' : f.status || 'Vivo sem doença';
}

export const mesesEntre = (a, b = today()) => (a && b ? diffDays(a, b) / 30.4375 : null);

export function fuEmAtraso(f) {
  if (!f.ativo || f.dataObito || f.status === 'Perdido para follow-up') return false;
  const t = today();
  if (f.proximaConsulta) return f.proximaConsulta < t;
  const ref = f.dataUltimaConsulta || f.dataCir || f.wwInicio;
  return !!ref && mesesEntre(ref, t) > (f.ww && !f.wwRecrescimento ? 4 : (Number(config().followup?.alertaMeses) || 6));
}

export const followupAtivos = () => list('followup', (f) => f.ativo && !f.dataObito && f.status !== 'Perdido para follow-up');

// Data de óbito registada numa complicação Clavien-Dindo V passa para o follow-up.
export function registarObito(processo, nome, data, causa, operadoId) {
  const fu = garantirFollowup(processo, nome, { operadoId });
  update('followup', fu.id, { dataObito: data, causaObito: causa, status: 'Falecido', ativo: false });
}

// Texto do diagnóstico a partir dos campos padronizados.
export const textoDx = (dx) => compDiagnostico(dx?.dxTipo, dx?.dxLocal, dx?.dxLivre);

// Mudar a ordem dos doentes numa sala (1.º tempo, 2.º tempo…).
export function renumerarSala(salaId, ordemIds) {
  const arr = ordemIds ? ordemIds.map((id) => get('lista', id)).filter(Boolean) : doentesDaSala(salaId);
  arr.forEach((x, k) => { if (String(x.ordem) !== String(k + 1)) update('lista', x.id, { ordem: String(k + 1) }); });
}

export function moverNaSala(listaId, delta) {
  const e = get('lista', listaId);
  if (!e?.salaId) return false;
  const ids = doentesDaSala(e.salaId).map((x) => x.id);
  const i = ids.indexOf(listaId), j = i + delta;
  if (i < 0 || j < 0 || j >= ids.length) return false;
  [ids[i], ids[j]] = [ids[j], ids[i]];
  renumerarSala(e.salaId, ids);
  return true;
}

export const tempoTxt = (n) => (n ? `${n}.º tempo` : '');

// Diagnóstico e cirurgia padronizados de um registo (lê o texto antigo quando faltam os campos).
export function dxDe(rec, campo = 'diagnostico') {
  if (!rec) return { dxTipo: '', dxLocal: '' };
  if (rec.dxTipo) return { dxTipo: rec.dxTipo, dxLocal: rec.dxLocal || '' };
  return lerDiagnostico(rec[campo], config().choices.dxTipo || []);
}
export function cirDe(rec) {
  if (!rec) return { cirTipo: '', abordagem: '', convertida: false };
  const ab = abordagemDe(rec);
  const lido = rec.cirTipo ? { cirTipo: rec.cirTipo } : lerCirurgia(rec.cirurgia, config().choices.cirurgiaTipo || []);
  return { cirTipo: lido.cirTipo || '', abordagem: ab.base || lido.abordagem || '', convertida: ab.convertida || !!lido.convertida };
}

// ── Passagens automáticas ───────────────────────────────────────────────────
// Corre ao abrir a app e de minuto a minuto. Só faz o que o percurso manda e nunca repete:
//  · Consulta ou reestadiamento com todos os exames feitos → reunião de grupo;
//  · neoadjuvância cujo tratamento já acabou → reestadiamento.
export function automatizar() {
  garantirCalendarioRod();
  const feito = [];
  for (const e of list('estudo', (x) => x.estado === 'Em estudo')) {
    if (progressoEstudo(e).pronto && verificarEstudo(e.id)) feito.push(`${e.nome}: reunião de grupo`);
  }
  const t = today();
  const limite = addDays(t, -7 * ((Number(config().neoadj?.cirurgiaMaxSemanas) || 12) + 4));
  for (const n of list('neoadj', (x) => !x.dataGrupo && !x.reestId && !x.retro)) {
    const fim = n.dataFim || datasNeoadj(n).dataFim;
    // Neoadjuvância antiga (já operado depois do fim, ou terminada há mais tempo do que o prazo da cirurgia): não abre reestadiamento.
    if (!fim || fim > t || fim < limite || !neoEmCurso(n)) continue;
    if (iniciarReestadiamento(n.id)) feito.push(`${n.nome}: reestadiamento`);
  }
  return feito;
}

// Histologia registada num doente oncológico → grupo pós-operatório (se ainda não estiver lá).
export function histologiaParaGrupoAuto(operadoId) {
  const o = get('operados', operadoId);
  if (!o || !o.oncologico || !o.histologiaPendente || !temHistologia(o)) return null;
  if (list('rgo', (r) => r.operadoId === operadoId && r.status !== 'Cancelado').length) return null;
  // Antiga: resultado com mais de 30 dias, ou cirurgia com mais de 90 dias (registo do passado).
  const velha = antigo(o.hData) || antigo(addDays(o.dataCir, 60));
  const d = velha ? '' : dataGrupoAutomatica();
  const r = histologiaParaRgo(operadoId, d);
  return { data: d, rgoId: r?.id || '', antigo: velha };
}

// Pronto para marcar bloco: com LIC e consentimento.
export function prontoParaBloco(e) {
  const faltam = [];
  if (!e.dataLIC || e.estadoLIC === 'Sem LIC') faltam.push('LIC');
  if (!e.consentimento) faltam.push('consentimento');
  return { pronto: !faltam.length, faltam };
}

// ── Condição do doente, estomas e watch & wait ──────────────────────────────
export function idadeAoDiagnostico(processo) {
  const d = doenteDe(processo);
  if (d?.dataNasc && d?.dataDiagnostico) return ageFromBirth(d.dataNasc, d.dataDiagnostico);
  const i = idadeDe(processo);
  return i ? Number(i) : null;
}
export function imcDe(processo) {
  const d = doenteDe(processo);
  return d ? imc(d.peso, d.altura) : null;
}
export function charlsonDe(processo) {
  const d = doenteDe(processo);
  if (!d || (!(d.charlson || []).length && !d.charlsonNenhuma)) return null;
  return charlsonScore(d.charlson || [], idadeAoDiagnostico(processo));
}

// Estoma temporário: de proteção, ou colostomia terminal de uma operação de Hartmann (à espera de reconstrução).
export const estomaTemporario = (o) => !!o && (ESTOMA_PROTECAO.includes(o.estoma) || (o.estoma === 'Colostomia terminal' && cirDe(o).cirTipo === 'Operação de Hartmann'));

// Quando foi encerrado (campo próprio ou cirurgia de reconstrução registada depois).
export function estomaInfo(o) {
  if (!estomaTemporario(o)) return null;
  const recon = list('operados', (x) => x.processo === o.processo && x.id !== o.id && x.dataCir > o.dataCir && RECONSTRUCAO.includes(cirDe(x).cirTipo)).sort((a, b) => a.dataCir.localeCompare(b.dataCir))[0];
  const fechado = o.estomaEncerramento || recon?.dataCir || '';
  return { fechado, definitivo: !!o.estomaDefinitivo, dias: fechado ? diffDays(o.dataCir, fechado) : null, aberto: !fechado && !o.estomaDefinitivo, diasAberto: fechado ? null : diffDays(o.dataCir, today()) };
}

export function wwEmAtraso(f) {
  if (!f.ww || f.wwRecrescimento || f.dataObito) return false;
  const t = today();
  if (f.proximaConsulta) return f.proximaConsulta < t;
  return diffDays(f.dataUltimaConsulta || f.wwInicio || t, t) > 120;
}

// Precisa de ser rediscutido: recidiva ou metástases sem reunião de grupo depois dessa data.
export function recidivaSemGrupo(f) {
  const d = [f.recidivaLocal && f.dataRecidivaLocal, f.metastases && f.dataMetastases, f.wwRecrescimento && f.wwRecrescimentoData].filter(Boolean).sort().pop();
  if (!d || f.dataObito) return false;
  const grupoDepois = discussoesDe(f.processo).some((x) => x.data >= d) || list('rgo', (r) => r.processo === f.processo && r.status === 'Espera').length > 0;
  return !grupoDepois;
}
