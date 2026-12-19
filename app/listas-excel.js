// Exportar para Excel qualquer lista de doentes, tal como está no ecrã (com os filtros aplicados).
import { html } from '../vendor/ui.js';
import { list, get } from './store.js';
import { today, diffDays } from './dates.js';
import * as D from './domain.js';
import { Btn, toast } from './ui/kit.js';
import { downloadXlsx } from './xlsx.js';
import { COMPLICACOES, pcsTexto, clavienGrave, temComplicacao, imc, larsCategoria, apresentacaoUrgente, curtoEvento } from './clinico.js';
import { ESTADOS_EXAME } from './defaults.js';

export const C = (h, type, get, w) => ({ h, type, get, w });
const sn = (b) => (b === true ? 'Sim' : b === false ? 'Não' : b || '');
const ficha = (r) => D.doenteDe(r.processo) || {};

// Nome de ficheiro só com letras, números e hífenes.
const slug = (t) => String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function folha(nome, cols, rows) {
  return { name: nome, columns: cols.map((c) => ({ h: c.h, type: c.type, w: c.w })), rows: rows.map((r) => cols.map((c) => { const v = c.get(r); return v === undefined || v === null ? '' : v; })) };
}

export function descarregar(nome, folhas) {
  downloadXlsx(`${slug(nome)}-${today()}.xlsx`, folhas);
}

export function exportarTabela(nome, cols, rows, extra = []) {
  descarregar(nome, [folha(nome, cols, rows), ...extra]);
  toast(`Excel descarregado: ${rows.length} ${rows.length === 1 ? 'linha' : 'linhas'}.`);
}

export function ExcelBtn({ onClick, disabled, label = 'Excel', small = false }) {
  return html`<${Btn} kind="ghost" small=${small} icon="download" onClick=${onClick} disabled=${disabled} title="Descarregar esta lista em Excel (com os filtros aplicados)">${label}<//>`;
}

// ── Colunas comuns ──────────────────────────────────────────────────────────
export const colsDoente = () => [
  C('Processo', 'text', (r) => r.processo, 12), C('Nome', 'text', (r) => r.nome, 28),
  C('Género', 'text', (r) => ficha(r).genero, 8), C('Idade', 'num', (r) => D.idadeDe(r.processo, r.idade), 7),
  C('Localização', 'text', (r) => ficha(r).localizacao || (['Cólon', 'Recto', 'Canal anal'].includes(r.tipoPatologia) ? r.tipoPatologia : ''), 11)
];
export const colsDx = (campo = 'diagnostico') => [
  C('Diagnóstico', 'text', (r) => r[campo], 34), C('Diagnóstico (padronizado)', 'text', (r) => D.dxDe(r, campo).dxTipo, 22),
  C('Local do tumor', 'text', (r) => D.dxDe(r, campo).dxLocal || ficha(r).segmento, 18)
];
export const colsCir = (operado = false) => [
  C(operado ? 'Cirurgia' : 'Cirurgia proposta', 'text', (r) => r.cirurgia, 32), C('Cirurgia (padronizada)', 'text', (r) => D.cirDe(r).cirTipo, 26),
  C(operado ? 'Abordagem' : 'Abordagem prevista', 'text', (r) => D.cirDe(r).abordagem, 13),
  ...(operado ? [C('Convertida para aberta', 'text', (r) => (D.cirDe(r).abordagem ? sn(D.cirDe(r).convertida) : ''), 9)] : [])
];
const colsPreop = () => [
  C('Consentimento', 'date', (e) => e.consentimento), C('Análises com coagulação', 'date', (e) => e.preopAnalises), C('ECG', 'date', (e) => e.preopEcg), C('RX tórax', 'date', (e) => e.preopRx),
  C('Pré-op completo', 'text', (e) => sn(D.preopEstado(e).pronto), 9), C('Pré-op em falta', 'text', (e) => D.preopEstado(e).faltam.map((i) => i.label).join(', '), 24)
];

// ── Consulta e reestadiamento ───────────────────────────────────────────────
const ESTADO_LBL = Object.fromEntries(ESTADOS_EXAME.map((x) => [x.value, x.label]));
export function exportarEstudos(nome, rows) {
  const tipos = [];
  for (const e of rows) for (const x of D.examesDe(e.id)) if (!tipos.includes(x.tipo)) tipos.push(x.tipo);
  const ex = (e, t) => D.examesDe(e.id).find((x) => x.tipo === t);
  const reest = rows.some((e) => e.fase === 'reestadiamento');
  const pessoas = Object.fromEntries(list('pessoas').map((p) => [p.id, p.nome]));
  const cols = [
    ...colsDoente(), ...colsDx('suspeita'),
    C('Distância à margem anal (cm)', 'num', (e) => ficha(e).distanciaMA, 10), C('Data do diagnóstico', 'date', (e) => ficha(e).dataDiagnostico),
    C(reest ? 'Início do reestadiamento' : 'Data da 1.ª consulta', 'date', (e) => e.dataConsulta), C('Dias desde então', 'num', (e) => (e.dataConsulta ? diffDays(e.dataConsulta, today()) : ''), 9),
    ...(reest ? [] : [C('Data do pedido de consulta', 'date', (e) => e.dataPedidoConsulta), C('Data da triagem', 'date', (e) => e.dataTriagem),
      C('Pedido → triagem (dias)', 'num', (e) => D.temposAcesso(e).pedidoTriagem ?? '', 9), C('Triagem → consulta (dias)', 'num', (e) => D.temposAcesso(e).triagemConsulta ?? '', 9), C('Pedido → consulta (dias)', 'num', (e) => D.temposAcesso(e).pedidoConsulta ?? '', 9),
      C('Motivo', 'text', (e) => e.motivo, 22), C('Origem', 'text', (e) => e.origem, 16)]),
    C('Médico', 'text', (e) => pessoas[e.medicoId], 18), C('Estado', 'text', (e) => e.estado, 11),
    C('Exames feitos', 'text', (e) => { const p = D.progressoEstudo(e); return `${p.feitos}/${p.total}`; }, 9),
    ...tipos.flatMap((t) => [C(`${t}: estado`, 'text', (e) => ESTADO_LBL[ex(e, t)?.estado] || '', 12), C(`${t}: feito em`, 'date', (e) => ex(e, t)?.dataRealizado)]),
    ...(reest ? [C('Neoadjuvância', 'text', (e) => { const n = e.neoadjId && get('neoadj', e.neoadjId); return n ? D.neoadjResumo(n) || n.tipo : ''; }, 34),
      C('ycT', 'text', (e) => e.ycT, 7), C('ycN', 'text', (e) => e.ycN, 7), C('ycM', 'text', (e) => e.ycM, 7), C('Resposta clínica', 'text', (e) => e.resposta, 14), C('mrTRG', 'text', (e) => e.mrTrg, 7)] : []),
    C('Data do grupo', 'date', (e) => e.dataGrupo), C('Alerta', 'text', (e) => e.alerta, 20), C('Notas', 'text', (e) => e.notas, 30)
  ];
  exportarTabela(nome, cols, rows);
}

// ── Reunião de grupo ────────────────────────────────────────────────────────
export function exportarRgo(nome, rows) {
  const exames = (r) => { const x = r.exames || {}; return [x.tc && 'TC', x.rmn && 'RM', x.colono && 'Colonoscopia', x.outro && (x.outroTxt || 'Outro')].filter(Boolean).join(', '); };
  exportarTabela(nome, [
    ...colsDoente(), ...colsDx(), C('Tipo de discussão', 'text', (r) => r.tipo, 18), C('Data do grupo', 'date', (r) => r.dataGrupo),
    C('Estado', 'text', (r) => r.status, 11), C('Exames pedidos', 'text', exames, 22), C('Decisão', 'text', (r) => r.decisao, 18), C('Intuito', 'text', (r) => r.intuito, 12),
    C('Relatório feito', 'text', (r) => sn(!!r.relatorioFeito), 9), C('Consulta marcada', 'text', (r) => sn(!!r.consultaMarcada), 9), C('Notas', 'text', (r) => r.notas, 30), C('Histórico', 'text', (r) => r.historico, 40)
  ], rows);
}

// ── Neoadjuvância ───────────────────────────────────────────────────────────
export function exportarNeoadj(nome, rows) {
  exportarTabela(nome, [
    ...colsDoente(), ...colsDx(), C('Decisão do grupo', 'date', (n) => n.dataDecisao), C('Estratégia', 'text', (n) => n.tipo, 12),
    C('RT', 'text', (n) => sn(!!n.rt), 6), C('RT esquema', 'text', (n) => n.rtTipo, 24), C('RT dose (Gy)', 'num', (n) => n.rtDose, 8), C('RT frações', 'num', (n) => n.rtFracoes, 8), C('RT início', 'date', (n) => n.rtInicio), C('RT fim', 'date', (n) => n.rtFim),
    C('QT', 'text', (n) => sn(!!n.qt), 6), C('QT esquema', 'text', (n) => n.qtEsquema, 18), C('QT ciclos', 'num', (n) => n.qtCiclos, 8), C('QT início', 'date', (n) => n.qtInicio), C('QT fim', 'date', (n) => n.qtFim),
    C('Início do tratamento', 'date', (n) => n.dataInicio || D.datasNeoadj(n).dataInicio), C('Fim do tratamento', 'date', (n) => n.dataFim || D.datasNeoadj(n).dataFim),
    C('Reestadiamento', 'text', (n) => { const r = n.reestId && get('estudo', n.reestId); return r ? (r.estado === 'Em estudo' ? 'A decorrer' : 'Concluído') : ''; }, 12),
    C('Grupo pós-neoadjuvância', 'date', (n) => n.dataGrupo), C('Cumprimento', 'text', (n) => n.cumprimento, 20), C('Toxicidade', 'text', (n) => n.toxicidade, 14), C('Notas', 'text', (n) => n.notas, 30)
  ], rows);
}

// ── Lista de espera, pré-op e bloco ─────────────────────────────────────────
export function exportarLista(nome, rows) {
  exportarTabela(nome, [
    ...colsDoente(), ...colsDx(), ...colsCir(), C('Lista', 'text', (e) => e.lista, 11), C('Oncológico', 'text', (e) => sn(!!e.oncologico), 9), C('Prioridade', 'text', (e) => e.prioridade, 12),
    C('Data da LIC', 'date', (e) => e.dataLIC), C('N.º da LIC', 'text', (e) => e.numLIC, 10), C('Estado da LIC', 'text', (e) => e.estadoLIC, 10), C('Dias em lista', 'num', (e) => D.valeInfo(e).dias ?? '', 8),
    C('Data do vale', 'date', (e) => (D.valeInfo(e).mostrarVale ? D.valeInfo(e).dataVale : '')), C('Risco de vale', 'text', (e) => sn(!!D.valeInfo(e).risco), 8),
    C('Estado', 'text', (e) => e.status, 10), C('Bloco', 'date', (e) => D.salaOf(e)?.data), C('Tempo', 'num', (e) => (e.salaId ? Number(e.ordem) || '' : ''), 7), C('Sala', 'text', (e) => (D.salaOf(e) ? D.salaLabel(D.salaOf(e)) : ''), 22),
    ...colsPreop(), C('Estomaterapia', 'text', (e) => sn(!!e.estomaterapia), 9), C('Alerta', 'text', (e) => e.alerta, 20), C('Notas', 'text', (e) => e.notas, 30)
  ], rows);
}

export function exportarBloco(nome, rows) {
  exportarTabela(nome, [
    C('Data', 'date', (e) => D.salaOf(e)?.data), C('Sala', 'text', (e) => (D.salaOf(e) ? D.salaLabel(D.salaOf(e)) : ''), 24), C('Tempo', 'num', (e) => Number(e.ordem) || '', 7),
    ...colsDoente(), ...colsDx(), ...colsCir(), C('Tipo de admissão', 'text', (e) => e.tipoAdmissao, 14), C('Oncológico', 'text', (e) => sn(!!e.oncologico), 9),
    ...colsPreop(), C('Processo pronto', 'text', (e) => sn(!!e.processoAdmin), 9), C('Agendado (secretariado)', 'text', (e) => sn(!!e.agendado), 10),
    C('Anestesia', 'date', (e) => e.sec?.anestesia), C('Contacto', 'date', (e) => e.sec?.contacto), C('Alerta', 'text', (e) => e.alerta, 20), C('Notas', 'text', (e) => e.notas, 30)
  ], rows);
}

// ── Operados (pós-op e histologia) ──────────────────────────────────────────
const colsOperado = () => [
  C('Data da cirurgia', 'date', (o) => o.dataCir), ...colsDoente(), ...colsDx(), ...colsCir(true), C('ICD-10-PCS', 'text', (o) => pcsTexto(o.pcs), 22),
  C('Oncológica', 'text', (o) => sn(!!o.oncologico), 9), C('Urgente', 'text', (o) => sn(!!o.urgente), 8), C('ASA', 'text', (o) => o.asa, 6),
  C('Anastomose', 'text', (o) => o.anastomose, 14), C('Técnica', 'text', (o) => o.anastTecnica, 10), C('Configuração', 'text', (o) => o.anastConfig, 14), C('Estoma', 'text', (o) => o.estoma, 20),
  C('Duração (min)', 'num', (o) => o.duracao, 9), C('Cirurgião principal', 'text', (o) => D.equipaCirurgica(o).cirurgiao, 22), C('Ajudantes', 'text', (o) => D.equipaCirurgica(o).ajudantes.join(', '), 30), C('Anestesista', 'text', (o) => o.anestesista, 18), C('Data da alta', 'date', (o) => o.dataAlta), C('Internamento (dias)', 'num', (o) => (o.dataAlta ? diffDays(o.dataCir, o.dataAlta) : ''), 9),
  C('Complicações', 'text', (o) => (o.clavien ? sn(o.clavien !== '0' || temComplicacao(o)) : ''), 10), ...COMPLICACOES.map((c) => C(c.label, 'text', (o) => (o.clavien ? sn(!!o[c.key]) : ''), 12)),
  C('Outras complicações', 'text', (o) => o.compOutras, 20), C('Clavien-Dindo', 'text', (o) => o.clavien, 8), C('Clavien-Dindo ≥ III', 'text', (o) => (o.clavien ? sn(clavienGrave(o.clavien)) : ''), 9),
  C('Grau ISREC', 'text', (o) => o.deiscenciaGrau, 7), C('Transfusão', 'text', (o) => o.transfusao, 8), C('Perfuração do tumor/peça', 'text', (o) => o.perfuracao, 16),
  C('Reinternamento 30 dias', 'text', (o) => o.reinternamento30, 9), C('Data do reinternamento', 'date', (o) => o.reinternamentoData), C('Motivo do reinternamento', 'text', (o) => o.reinternamentoMotivo, 22),
  C('Encerramento do estoma', 'date', (o) => D.estomaInfo(o)?.fechado || ''), C('Estoma definitivo', 'text', (o) => (D.estomaInfo(o) ? sn(!!o.estomaDefinitivo) : ''), 8),
  C('Complicações (detalhe)', 'text', (o) => D.eventosDe(o).map((e) => `${curtoEvento(e)}${e.tratamento ? ' (' + e.tratamento + ')' : ''}`).join('; '), 40), C('CCI', 'num', (o) => D.cciDoOperado(o) ?? '', 7),
  C('N.º de reintervenções', 'num', (o) => (o.reops || []).length, 9), C('Dados em falta', 'text', (o) => D.registoEmFalta(o).join(', '), 22)
];
const colsHisto = () => [
  C('Histologia: data', 'date', (o) => o.hData), C('Tipo histológico', 'text', (o) => o.hTipo, 18), C('Grau', 'text', (o) => o.hGrau, 14), C('pTNM', 'text', (o) => D.tnmTexto(o), 12),
  C('Estádio', 'text', (o) => D.estadioDe(o), 8), C('Gânglios', 'num', (o) => o.hGg, 8), C('Positivos', 'num', (o) => o.hGgPos, 8), C('EMVI', 'text', (o) => o.hEmvi, 6),
  C('Invasão linfovascular', 'text', (o) => o.hLvi, 8), C('Invasão perineural', 'text', (o) => o.hPni, 8), C('R', 'text', (o) => o.hR, 6), C('CRM (mm)', 'num', (o) => o.hCrm, 8),
  C('Margem distal (mm)', 'num', (o) => o.hMargemDistal, 8), C('Meso', 'text', (o) => o.hMesos, 12), C('TRG', 'text', (o) => o.hTrg, 14), C('MMR', 'text', (o) => o.hMmr, 12),
  C('Depósitos tumorais', 'text', (o) => o.hDepositos, 8), C('Budding', 'text', (o) => o.hBudding, 12)
];
export const folhaOperados = (nome, rows, { histologia = false } = {}) => folha(nome, [...colsOperado(), ...(histologia ? colsHisto() : [])], rows);
export function exportarOperados(nome, rows, { histologia = false } = {}) {
  exportarTabela(nome, [...colsOperado(), ...(histologia ? colsHisto() : [])], rows);
}
export function exportarHistologia(nome, rows) {
  exportarTabela(nome, [C('Data da cirurgia', 'date', (o) => o.dataCir), ...colsDoente(), ...colsCir(true), C('Estado', 'text', (o) => (D.temHistologia(o) ? 'Registada' : 'A aguardar'), 11), ...colsHisto(),
    C('Pendente de grupo', 'text', (o) => sn(!!o.histologiaPendente), 9), C('Notas', 'text', (o) => o.notas, 30)], rows);
}
export function exportarReops(nome, rows) {
  exportarTabela(nome, [...colsDoente().map((c) => ({ ...c, get: (r) => c.get(r.o) })), C('Cirurgia inicial', 'text', (r) => r.o.cirurgia, 30), C('Data da cirurgia inicial', 'date', (r) => r.o.dataCir),
    C('Data da reintervenção', 'date', (r) => r.data), C('Dia de pós-operatório', 'num', (r) => (r.data ? diffDays(r.o.dataCir, r.data) : ''), 9), C('Motivo', 'text', (r) => r.motivo, 22),
    C('Reintervenção', 'text', (r) => r.cirurgia, 34), C('ICD-10-PCS', 'text', (r) => pcsTexto(r.pcs), 22)], rows);
}

// ── Follow-up ───────────────────────────────────────────────────────────────
export function exportarFollowup(nome, rows) {
  const op = (f) => (f.operadoId ? get('operados', f.operadoId) : null) || D.operadoIndice(f.processo);
  exportarTabela(nome, [
    ...colsDoente(), C('Cirurgia', 'text', (f) => f.cirurgia, 30), C('Data da cirurgia', 'date', (f) => f.dataCir),
    C('Meses desde a cirurgia', 'num', (f) => (f.dataCir ? Math.round((diffDays(f.dataCir, f.dataObito || today()) / 30.4375) * 10) / 10 : ''), 9),
    C('Estádio', 'text', (f) => (op(f) && D.estadioDe(op(f))) || f.estadioManual, 8), C('Status', 'text', (f) => D.statusSugerido(f), 18),
    C('Última consulta', 'date', (f) => f.dataUltimaConsulta), C('Próxima consulta', 'date', (f) => f.proximaConsulta), C('Consulta em atraso', 'text', (f) => sn(D.fuEmAtraso(f)), 9),
    C('Recidiva local', 'text', (f) => sn(!!f.recidivaLocal), 8), C('Data da recidiva', 'date', (f) => f.dataRecidivaLocal), C('Metástases', 'text', (f) => sn(!!f.metastases), 8),
    C('Data das metástases', 'date', (f) => f.dataMetastases), C('Local das metástases', 'text', (f) => (f.localMetastases || []).join(', '), 16),
    C('Data do óbito', 'date', (f) => f.dataObito), C('Causa do óbito', 'text', (f) => f.causaObito, 18), C('Adjuvância', 'text', (f) => f.adjuvancia, 14), C('Esquema', 'text', (f) => f.adjEsquema, 12),
    C('Consulta de Oncologia', 'date', (f) => f.dataConsultaOncologia), C('Adjuvância: início', 'date', (f) => f.adjInicio), C('Adjuvância: fim', 'date', (f) => f.adjFim),
    C('Tratamento da recidiva', 'text', (f) => f.recidivaTratamento, 22), C('Segundo primário', 'text', (f) => (f.segundoPrimario ? `Sim${f.segundoPrimarioLocal ? ' (' + f.segundoPrimarioLocal + ')' : ''}` : 'Não'), 14),
    C('LARS score', 'num', (f) => f.larsScore, 8), C('LARS categoria', 'text', (f) => larsCategoria(f.larsScore), 11), C('Watch & wait', 'text', (f) => sn(!!f.ww), 8), C('W&W: início', 'date', (f) => f.wwInicio),
    C('W&W: recrescimento', 'date', (f) => f.wwRecrescimentoData), C('Por rediscutir no grupo', 'text', (f) => sn(D.recidivaSemGrupo(f)), 9), C('CEA', 'text', (f) => f.cea, 8), C('Notas', 'text', (f) => f.notas, 30)
  ], rows);
}

// ── Doentes ─────────────────────────────────────────────────────────────────
export function exportarDoentes(nome, rows, etapaDe) {
  exportarTabela(nome, [
    ...colsDoente(), C('Data de nascimento', 'date', (r) => ficha(r).dataNasc), C('Segmento', 'text', (r) => ficha(r).segmento, 18), C('CID-10', 'text', (r) => ficha(r).cid10, 8),
    C('Distância à margem anal (cm)', 'num', (r) => ficha(r).distanciaMA, 10), C('Data do diagnóstico', 'date', (r) => ficha(r).dataDiagnostico), C('1.ª consulta', 'date', (r) => ficha(r).dataPrimeiraConsulta),
    C('cT', 'text', (r) => ficha(r).cT, 6), C('cN', 'text', (r) => ficha(r).cN, 6), C('cM', 'text', (r) => ficha(r).cM, 6),
    C('Peso (kg)', 'num', (r) => ficha(r).peso, 7), C('Altura (cm)', 'num', (r) => ficha(r).altura, 7), C('IMC', 'num', (r) => imc(ficha(r).peso, ficha(r).altura) ?? '', 6), C('ECOG', 'num', (r) => ficha(r).ecog, 6),
    C('Charlson com idade', 'num', (r) => D.charlsonDe(r.processo)?.ajustado ?? '', 8), C('Anticoagulação', 'text', (r) => ficha(r).anticoag, 16), C('Tabagismo', 'text', (r) => ficha(r).tabagismo, 11),
    C('Apresentação', 'text', (r) => ficha(r).apresentacao, 16), C('Apresentação urgente', 'text', (r) => (ficha(r).apresentacao ? sn(apresentacaoUrgente(ficha(r).apresentacao)) : ''), 8),
    C('CEA ao diagnóstico', 'num', (r) => ficha(r).ceaDx, 8), C('RAS', 'text', (r) => ficha(r).ras, 14), C('BRAF', 'text', (r) => ficha(r).braf, 12), C('Etapa atual', 'text', (r) => etapaDe(r.processo)[0], 16)
  ], rows);
}

// ── Internamento ────────────────────────────────────────────────────────────
export function exportarInternamento(nome, rows) {
  exportarTabela(nome, [
    ...colsDoente(), C('Enfermaria', 'text', (r) => r.enfermaria, 14), C('Cama', 'text', (r) => r.cama, 7), C('Data de internamento', 'date', (r) => r.dataInt),
    C('Dias internado', 'num', (r) => (r.dataInt ? diffDays(r.dataInt, r.dataAlta || today()) : ''), 8), C('Tipo de admissão', 'text', (r) => r.tipoAdmissao, 14), C('Motivo', 'text', (r) => r.motivo, 26),
    C('Cirurgia', 'text', (r) => r.cirurgia, 28), C('Antecedentes', 'text', (r) => r.antecedentes, 30), C('Antibiótico', 'text', (r) => r.atb, 18), C('Plano', 'text', (r) => r.plano, 30),
    C('Reinternamento', 'text', (r) => sn(!!r.reinternamento), 9), C('Alta', 'text', (r) => sn(!!r.alta), 6), C('Data da alta', 'date', (r) => r.dataAlta), C('Estado à alta', 'text', (r) => r.estadoAlta, 14)
  ], rows);
}
