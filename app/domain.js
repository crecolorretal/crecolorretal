// Regras do circuito do doente (portadas das apps HB-Colorectal e HB-Sec).
import { list, get, insert, update, remove, config } from './store.js';
import { today, addDays, diffDays, nextWeekday, weekdayOfWeekAfter, fmt } from './dates.js';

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
export const nextRgo = (from = today(), inclusive = true) => nextWeekday(config().rgoWeekday, from, inclusive);
export const nextPreop = (from = today(), inclusive = true) => nextWeekday(config().preopWeekday, from, inclusive);
export const rgoOptions = (n = 6, offsetWeeks = 0) => Array.from({ length: n }, (_, i) => addDays(nextRgo(), (i + offsetWeeks) * 7));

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

export const preOpNaData = (d) => list('lista', (e) => e.dataPreOp === d && e.status !== 'Cancelado');

export function preOpDatasFuturas() {
  const t = today();
  const m = new Map();
  for (const e of list('lista', (x) => x.dataPreOp && x.dataPreOp >= t && x.status !== 'Cancelado')) m.set(e.dataPreOp, (m.get(e.dataPreOp) || 0) + 1);
  return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([data, n]) => ({ data, n }));
}

// ── RGO ─────────────────────────────────────────────────────────────────────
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
export function aplicarDecisao(rgo, { decisao, intuito, notas, tarefa, tipoNeoadj }) {
  const acao = acaoDaDecisao(decisao, intuito);
  const dataTxt = fmt(rgo.dataGrupo, 'dm');
  if (tarefa && tarefa.trim()) {
    insert('tarefas', { texto: `RGO ${dataTxt} – ${rgo.processo}, ${rgo.nome}: ${tarefa.trim()}`, destino: 'equipa', feito: false, processo: rgo.processo });
  }
  const historico = `${rgo.historico ? rgo.historico + '\n' : ''}RGO ${fmt(rgo.dataGrupo, 'dmY')}: ${decisao}${intuito ? ' (' + intuito + ')' : ''}`;
  let result = { acao };

  if (acao === 'lista') {
    const existente = list('lista', (e) => e.processo === rgo.processo && e.status !== 'Cancelado')[0];
    if (existente) {
      result.listaId = existente.id;
      result.aviso = 'O doente já estava na lista de espera.';
    } else {
      const e = insert('lista', {
        lista: 'Principal', processo: rgo.processo, nome: rgo.nome, idade: '', dataNasc: '', tipoPatologia: '',
        diagnostico: rgo.diagnostico, cirurgia: '', tipoAdmissao: 'Convencional', oncologico: true, prioridade: 'Prioritário',
        dataLIC: rgo.dataGrupo, numLIC: '', estadoLIC: 'Ativa', dataPreOp: '', preOpMarcado: false, estomaterapia: false, estomaMarcado: false,
        status: 'Espera', salaId: '', ordem: '', processoAdmin: false, agendado: false, alerta: '', notas: notas || '',
        sec: { anestesia: '', analises: '', ecg: '', contacto: '', notas: '' }, rgoId: rgo.id
      });
      result.listaId = e.id;
    }
    update('rgo', rgo.id, { decisao, intuito, notas, status: 'Realizado', historico });
  } else if (acao === 'neoadj') {
    insert('neoadj', { processo: rgo.processo, nome: rgo.nome, diagnostico: rgo.diagnostico, dataDecisao: rgo.dataGrupo, tipo: tipoNeoadj || '', dataFim: '', dataGrupo: '', rgoId: rgo.id, notas: '' });
    update('rgo', rgo.id, { decisao, intuito, notas, status: 'Realizado', historico });
  } else if (acao === 'remarcar') {
    update('rgo', rgo.id, {
      decisao: '', intuito: '', tipo: 'Remarcação', status: 'Espera', relatorioFeito: false,
      notas: `${notas || ''}${notas ? ' · ' : ''}remarcado de ${dataTxt} (${decisao})`.trim(), historico
    });
  } else {
    update('rgo', rgo.id, { decisao, intuito, notas, status: 'Realizado', historico });
  }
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
  const equipa = config().equipa;
  if (e.agendado) tarefaSec(`${equipa} – ${e.processo}, ${e.nome}: reagendado para ${fmt(sala.data, 'wd')}`, e.processo);
  else if (diffDays(today(), sala.data) < 8) tarefaSec(`${equipa} – ${e.processo}, ${e.nome}: adicionado ao bloco de ${fmt(sala.data, 'wd')}`, e.processo);
  const ordem = String(doentesDaSala(salaId).filter((x) => x.id !== listaId).length + 1);
  update('lista', listaId, { salaId, status: 'Marcado', agendado: false, ordem });
}

export function desmarcarBloco(listaId) {
  const e = get('lista', listaId);
  if (!e) return;
  const sala = salaOf(e);
  if (sala) update('salas', sala.id, { completo: false });
  if (e.agendado && sala) tarefaSec(`${config().equipa} – ${e.processo}, ${e.nome}: desmarcado do bloco de ${fmt(sala.data, 'wd')}`, e.processo);
  update('lista', listaId, { salaId: '', ordem: '', status: 'Adiado', agendado: false });
}

// ── Pós-operatório ──────────────────────────────────────────────────────────
export function registarOperado(listaId, histologia) {
  const e = get('lista', listaId);
  const s = salaOf(e);
  if (!e) return;
  insert('operados', {
    processo: e.processo, nome: e.nome, idade: e.idade, tipoPatologia: e.tipoPatologia, diagnostico: e.diagnostico, cirurgia: e.cirurgia,
    tipoAdmissao: e.tipoAdmissao, oncologico: !!e.oncologico, dataLIC: e.dataLIC, notas: e.notas, ordem: e.ordem,
    salaId: e.salaId, dataCir: s?.data || today(), tipoSala: s?.tipoSala || '', local: s?.local || '', producao: s?.producao || '',
    listaOrigem: e.lista, histologiaPendente: !!histologia, histologiaPronta: false, rgoId: e.rgoId || ''
  });
  remove('lista', listaId);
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
export function histologiaParaRgo(operadoId, presencial, dataGrupo) {
  const o = get('operados', operadoId);
  if (!o) return;
  insert('rgo', novoRgo({ processo: o.processo, nome: o.nome, diagnostico: o.diagnostico, tipo: 'Pós-operatório', notas: o.notas || '', dataGrupo, presencial }));
  update('operados', operadoId, { histologiaPendente: false });
}

export function neoadjParaRgo(neoId, dataGrupo) {
  const n = get('neoadj', neoId);
  if (!n) return;
  insert('rgo', novoRgo({ processo: n.processo, nome: n.nome, diagnostico: `${n.diagnostico} pós ${n.tipo || 'terapêutica'} neoadjuvante`, tipo: 'Pós-neoadjuvância', dataGrupo }));
  update('neoadj', neoId, { dataGrupo });
}

export function novoRgo(p) {
  return {
    processo: '', nome: '', tipo: '1.ª discussão', diagnostico: '', dataGrupo: '', presencial: 'Não presencial', pedidoExames: false,
    exames: { tc: false, rmn: false, colono: false, outro: false, outroTxt: '' }, datasPedido: {}, datasExame: {},
    notas: '', status: 'Espera', decisao: '', intuito: '', relatorio: '', relatorioFeito: false, consultaMarcada: false, historico: '',
    ...p
  };
}

export function novaEntradaLista(p = {}) {
  return {
    lista: 'Principal', processo: '', nome: '', idade: '', dataNasc: '', tipoPatologia: '', diagnostico: '', cirurgia: '',
    tipoAdmissao: 'Convencional', oncologico: false, prioridade: 'Normal', dataLIC: today(), numLIC: '', estadoLIC: 'Ativa',
    dataPreOp: '', preOpMarcado: false, estomaterapia: false, estomaMarcado: false, status: 'Espera', salaId: '', ordem: '',
    processoAdmin: false, agendado: false, alerta: '', notas: '', sec: { anestesia: '', analises: '', ecg: '', contacto: '', notas: '' }, rgoId: '',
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

export function pessoasPorTipo(...tipos) {
  return list('pessoas', (p) => p.ativo !== false && (!tipos.length || tipos.includes(p.tipo))).sort((a, b) => a.nome.localeCompare(b.nome));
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
