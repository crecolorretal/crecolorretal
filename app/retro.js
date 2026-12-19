// Registo retrospetivo: um doente cujo percurso (ou parte dele) já aconteceu, registado de uma vez.
// Cria os mesmos registos que o percurso normal cria (consulta, reuniões, neoadjuvância, cirurgia,
// follow-up), com as datas verdadeiras, para entrarem na estatística como os outros.
// Tudo fica marcado com «retro: true»: não gera tarefas nem passagens automáticas.
import { list, get, insert, update } from './store.js';
import { today, fmt, ageFromBirth } from './dates.js';
import * as D from './domain.js';

export const EXAMES_RETRO = [
  { key: 'colono', tipo: 'Colonoscopia (com biópsias)', label: 'Colonoscopia' },
  { key: 'tc', tipo: 'TC TAP', label: 'TC TAP' },
  { key: 'rm', tipo: 'RM pélvica', label: 'RM pélvica' }
];

// Tipo de discussão provável para uma reunião numa dada data.
export function tipoReuniaoProvavel(data, { dataCir = '', neoFim = '', primeira = false } = {}) {
  if (!data) return '1.ª discussão';
  if (dataCir && data > dataCir) return 'Pós-operatório';
  if (neoFim && data > neoFim) return 'Pós-neoadjuvância';
  return primeira ? '1.ª discussão' : 'Remarcação';
}

const hist = (r) => `RGO ${fmt(r.data, 'dmY')}: ${r.decisao}${r.intuito ? ' (' + r.intuito + ')' : ''}`;

// Validação das datas (devolve o primeiro problema ou '').
export function validarRetro(d) {
  const t = today();
  const futuro = (x, nome) => (x && x > t ? `${nome} é no futuro. Aqui só se registam acontecimentos que já passaram.` : '');
  if (!String(d.processo || '').trim() || !String(d.nome || '').trim()) return 'Preenche o processo e o nome.';
  const c = d.consulta;
  if (c) {
    for (const [x, n] of [[c.dataPedidoConsulta, 'A data do pedido'], [c.dataTriagem, 'A data da triagem'], [c.dataConsulta, 'A data da 1.ª consulta']]) { const m = futuro(x, n); if (m) return m; }
    const tp = D.temposAcesso(c);
    if (tp.pedidoTriagem < 0) return 'A triagem é anterior ao pedido de consulta.';
    if (tp.triagemConsulta < 0) return 'A 1.ª consulta é anterior à triagem.';
    if (tp.pedidoConsulta < 0) return 'A 1.ª consulta é anterior ao pedido.';
  }
  const reunioes = (d.reunioes || []).filter((r) => r.data || r.decisao);
  for (const r of reunioes) {
    if (!r.data) return 'Falta a data de uma reunião de grupo.';
    if (!r.decisao) return `Falta a decisão da reunião de ${fmt(r.data, 'dmY')}.`;
    const m = futuro(r.data, `A reunião de ${fmt(r.data, 'dmY')}`); if (m) return m;
  }
  const datasR = reunioes.map((r) => r.data);
  if (new Set(datasR).size !== datasR.length) return 'Há duas reuniões com a mesma data.';
  const proc = String(d.processo).trim();
  const jaTem = new Set([...D.discussoesDe(proc).map((y) => y.data), ...list('rgo', (r) => r.processo === proc && r.status !== 'Cancelado').map((r) => r.dataGrupo).filter(Boolean)]);
  for (const r of reunioes) if (jaTem.has(r.data)) return `Este doente já tem a reunião de ${fmt(r.data, 'dmY')} registada.`;
  const n = d.neoadj;
  if (n) {
    if (!n.dataInicio && !n.dataFim) return 'Indica pelo menos a data de início da neoadjuvância.';
    if (n.dataInicio && n.dataFim && n.dataFim < n.dataInicio) return 'O fim da neoadjuvância é anterior ao início.';
    const m = futuro(n.dataInicio, 'O início da neoadjuvância'); if (m) return m;
  }
  const o = d.cirurgia;
  if (o) {
    if (!o.dataCir) return 'Indica a data da cirurgia.';
    const m = futuro(o.dataCir, 'A data da cirurgia'); if (m) return m;
    if (!o.cirurgia) return 'Escolhe a cirurgia.';
    if (o.dataAlta && o.dataAlta < o.dataCir) return 'A alta é anterior à cirurgia.';
    if (o.dataAlta) { const m2 = futuro(o.dataAlta, 'A data da alta'); if (m2) return m2; }
    if (list('operados', (x) => x.processo === String(d.processo).trim() && x.dataCir === o.dataCir).length) return `Este doente já tem uma cirurgia registada a ${fmt(o.dataCir, 'dmY')}.`;
  }
  const f = d.seguimento;
  if (f) {
    if (f.status === 'Falecido' && !f.dataObito) return 'Indica a data do óbito.';
    if (f.dataObito && o?.dataCir && f.dataObito < o.dataCir) return 'O óbito é anterior à cirurgia.';
    const m = futuro(f.dataObito, 'A data do óbito') || futuro(f.dataUltimaConsulta, 'A última consulta'); if (m) return m;
  }
  return '';
}

export function registarRetro(d) {
  const processo = String(d.processo).trim();
  const nome = D.cleanNome(d.nome);
  const ficha = d.ficha || {};
  const loc = ficha.localizacao || '';
  const tipoPatologia = ['Cólon', 'Recto', 'Canal anal'].includes(loc) ? loc : (loc === 'Outra' ? 'Outra' : '');
  const dx = d.dx || {};
  const dxCampos = { diagnostico: dx.texto || '', dxTipo: dx.dxTipo || '', dxLocal: ficha.segmento || '' };
  const reunioes = (d.reunioes || []).filter((r) => r.data && r.decisao).sort((a, b) => a.data.localeCompare(b.data));
  const out = { processo, rgoIds: [] };

  // Ficha do doente (o formulário mostra o que já existia; grava-se o que lá está).
  const atual = D.doenteDe(processo);
  const primeira = d.consulta?.dataConsulta && (!atual?.dataPrimeiraConsulta || d.consulta.dataConsulta < atual.dataPrimeiraConsulta) ? { dataPrimeiraConsulta: d.consulta.dataConsulta } : {};
  const { id: _i, createdAt: _c, updatedAt: _u, createdBy: _cb, updatedBy: _ub, _t: _tt, ...camposFicha } = ficha;
  D.guardarDoente(processo, { ...camposFicha, processo, nome, ...primeira });
  const idadeEm = (data) => (ficha.dataNasc ? String(ageFromBirth(ficha.dataNasc, data || today())) : ficha.idadeManual || '');

  // 1.ª consulta e exames de estadiamento.
  if (d.consulta) {
    const c = d.consulta;
    const e = insert('estudo', D.novoEstudo({
      processo, nome, idade: idadeEm(c.dataConsulta), dataPedidoConsulta: c.dataPedidoConsulta || '', dataTriagem: c.dataTriagem || '', dataConsulta: c.dataConsulta || '',
      origem: c.origem || '', motivo: c.motivo || '', medicoId: c.medicoId || '', tipoPatologia, suspeita: dxCampos.diagnostico, dxTipo: dxCampos.dxTipo, dxLocal: dxCampos.dxLocal,
      estado: 'Concluído', motivoSaida: 'Registo retrospetivo', retro: true
    }));
    let ordem = 0;
    for (const x of EXAMES_RETRO) {
      const data = c.exames?.[x.key];
      if (data) insert('exames', { estudoId: e.id, tipo: x.tipo, estado: 'realizado', ordem: ++ordem, dataPedido: '', dataMarcada: '', dataRealizado: data, resultado: '' });
    }
    out.estudoId = e.id;
  }

  // Neoadjuvância (antes da cirurgia, para o prefixo yp da histologia).
  const acaoDe = (r) => D.acaoDaDecisao(r.decisao, r.intuito);
  let neo = null;
  if (d.neoadj) {
    const n = d.neoadj;
    const fim = n.dataFim || '';
    const decisao = reunioes.filter((r) => acaoDe(r) === 'neoadj' && (!n.dataInicio || r.data <= n.dataInicio)).pop();
    const posNeo = fim ? reunioes.find((r) => r.data > fim && (!d.cirurgia || r.data <= d.cirurgia.dataCir)) : null;
    neo = insert('neoadj', D.novaNeoadj({
      processo, nome, diagnostico: dxCampos.diagnostico, tipo: n.tipo || '', dataDecisao: decisao?.data || n.dataInicio || '', dataInicio: n.dataInicio || '', dataFim: fim,
      dataGrupo: posNeo?.data || '', notas: n.notas || '', retro: true
    }));
    out.neoadjId = neo.id;
  }

  // Cirurgia (diretamente nos operados, como se tivesse vindo do bloco).
  let op = null;
  if (d.cirurgia) {
    const c = d.cirurgia;
    const sala = c.salaId ? get('salas', c.salaId) : null;
    op = D.criarOperado({
      processo, nome, dataNasc: ficha.dataNasc || '', idade: idadeEm(c.dataCir), tipoPatologia, ...dxCampos,
      cirurgia: c.cirurgia, cirTipo: c.cirTipo || '', abordagem: c.abordagem || '', convertida: !!c.convertida, urgente: !!c.urgente,
      tipoAdmissao: c.tipoAdmissao || 'Convencional', oncologico: !!d.oncologico, principal: !!d.oncologico, dataLIC: c.dataLIC || '', dataCir: c.dataCir,
      notas: c.notas || '', histologia: false, retro: true
    }, sala);
    if (c.dataAlta) update('operados', op.id, { dataAlta: c.dataAlta });
    if (c.cirurgiaoId) update('operados', op.id, { cirurgiaoId: c.cirurgiaoId });
    if (c.semComplicacoes) D.guardarComplicacoes(op.id, { complicacoes: [], semComplicacoes: true });
    out.operadoId = op.id;
  }

  // Reuniões de grupo, cada uma com a decisão tomada (sem as consequências automáticas, que já aconteceram).
  for (const r of reunioes) {
    const posOp = op && r.data > op.dataCir;
    const rec = insert('rgo', D.novoRgo({
      processo, nome, ...dxCampos, tipo: r.tipo || '1.ª discussão', dataGrupo: r.data, status: 'Realizado', decisao: r.decisao, intuito: r.intuito || '', notas: r.notas || '',
      discussoes: [{ data: r.data, decisao: r.decisao, intuito: r.intuito || '', tipo: r.tipo || '' }], historico: hist(r),
      relatorioFeito: true, consultaMarcada: true, retro: true,
      ...(out.estudoId && r === reunioes[0] ? { estudoId: out.estudoId } : {}),
      ...(posOp ? { operadoId: op.id } : {}),
      ...(neo && r.tipo === 'Pós-neoadjuvância' ? { neoadjId: neo.id } : {})
    }));
    out.rgoIds.push(rec.id);
  }
  if (out.estudoId && out.rgoIds[0]) update('estudo', out.estudoId, { rgoId: out.rgoIds[0], dataGrupo: reunioes[0].data });
  if (neo && reunioes.some((r) => acaoDe(r) === 'neoadj')) update('neoadj', neo.id, { rgoId: out.rgoIds[reunioes.findIndex((r) => acaoDe(r) === 'neoadj')] });

  // Follow-up: se foi pedido, ou se o grupo decidiu adjuvância, follow-up ou watch & wait.
  const onco = reunioes.filter((r) => acaoDe(r) === 'oncologia').pop();
  const ww = reunioes.find((r) => acaoDe(r) === 'watchwait');
  const fuDecisao = reunioes.some((r) => ['followup', 'oncologia', 'watchwait'].includes(acaoDe(r)));
  if (d.seguimento || fuDecisao) {
    const s = d.seguimento || {};
    const fu = D.garantirFollowup(processo, nome, { operadoId: op?.id || '', dataCir: op?.dataCir || '', cirurgia: op?.cirurgia || '', diagnostico: dxCampos.diagnostico });
    const patch = { retro: true };
    if (onco) { patch.dataDecisaoAdj = onco.data; patch.adjuvancia = 'Proposta'; }
    else if (fuDecisao && !fu.adjuvancia) patch.adjuvancia = 'Não indicada';
    if (ww) { patch.ww = true; patch.wwInicio = ww.data; }
    if (s.adjuvancia) patch.adjuvancia = s.adjuvancia;
    if (s.dataUltimaConsulta) patch.dataUltimaConsulta = s.dataUltimaConsulta;
    if (s.proximaConsulta) patch.proximaConsulta = s.proximaConsulta;
    if (s.dataObito) { patch.dataObito = s.dataObito; patch.causaObito = s.causaObito || ''; }
    if (s.status) patch.status = s.status;
    if (s.notas) patch.notas = s.notas;
    const final = { ...fu, ...patch };
    patch.status = D.statusSugerido(final);
    patch.ativo = !['Falecido', 'Perdido para follow-up'].includes(patch.status);
    update('followup', fu.id, patch);
    out.followupId = fu.id;
  }
  return out;
}

// Doentes com registos retrospetivos (mais recentes primeiro).
export function doentesRetro() {
  const m = new Map();
  for (const col of ['estudo', 'rgo', 'neoadj', 'operados', 'followup']) {
    for (const r of list(col, (x) => x.retro)) {
      const cur = m.get(r.processo) || { processo: r.processo, nome: r.nome, quando: 0, ops: [], reunioes: 0, consulta: false, neoadj: false, followup: null };
      cur.quando = Math.max(cur.quando, r.createdAt || 0);
      if (col === 'operados') cur.ops.push(r);
      if (col === 'rgo') cur.reunioes++;
      if (col === 'estudo') cur.consulta = true;
      if (col === 'neoadj') cur.neoadj = true;
      if (col === 'followup') cur.followup = r;
      m.set(r.processo, cur);
    }
  }
  return [...m.values()].sort((a, b) => b.quando - a.quando);
}

// O que ainda falta completar num operado (registo, internamento, histologia).
export function faltaCompletar(o) {
  const f = [];
  if (D.registoEmFalta(o).length) f.push('registo operatório');
  if (D.internamentoEmFalta(o).length) f.push('internamento');
  if (o.oncologico && !D.temHistologia(o)) f.push('histologia');
  return f;
}

// Cobertura de um ano, mês a mês: consultas, discussões no grupo e cirurgias registadas.
export function coberturaAno(ano) {
  const meses = Array.from({ length: 12 }, (_, i) => ({ mes: i, consultas: 0, discussoes: 0, cirurgias: 0, oncologicas: 0, retro: 0 }));
  const noAno = (d) => d && d.startsWith(String(ano));
  const mes = (d) => Number(d.slice(5, 7)) - 1;
  for (const e of list('estudo', (x) => x.fase !== 'reestadiamento' && x.estado !== 'Cancelado' && noAno(x.dataConsulta))) meses[mes(e.dataConsulta)].consultas++;
  for (const disc of D.todasDiscussoes()) if (noAno(disc.data)) meses[mes(disc.data)].discussoes++;
  for (const o of list('operados', (x) => noAno(x.dataCir))) {
    const m = meses[mes(o.dataCir)];
    m.cirurgias++;
    if (o.oncologico) m.oncologicas++;
    if (o.retro) m.retro++;
  }
  return meses;
}

export function anosComDados() {
  const anos = new Set([today().slice(0, 4)]);
  for (const o of list('operados')) if (o.dataCir) anos.add(o.dataCir.slice(0, 4));
  for (const d of D.todasDiscussoes()) anos.add(d.data.slice(0, 4));
  return [...anos].sort().reverse();
}
