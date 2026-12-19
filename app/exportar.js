// Exportação de todos os dados para Excel (uma folha por módulo + uma folha «Doentes» com uma linha por doente,
// pronta para análise estatística). Opção de anonimizar: nome e data de nascimento saem; o processo passa a um código.
import { list, get, config } from './store.js';
import { today, diffDays, ageFromBirth } from './dates.js';
import * as D from './domain.js';
import * as A from './analise.js';
import { grupoEstadio, clavienGrave, COMPLICACOES, temComplicacao, pcsTexto, imc, CHARLSON, apresentacaoUrgente, larsCategoria, compCat, curtoEvento, cdEvento } from './clinico.js';
import { buildXlsx, downloadXlsx } from './xlsx.js';

const C = (h, type, get, w) => ({ h, type, get, w });
const sn = (b) => (b === true ? 'Sim' : b === false ? 'Não' : b || '');
const CHARLSON_LBL = Object.fromEntries(CHARLSON.map((c) => [c.key, c.label]));
const toTxt = (o) => {
  if (!o || !o.id || !(o.oncologico || o.principal)) return '';
  const c = Object.values(A.componentesTO(o));
  return c.some((v) => v === null) ? 'Dados incompletos' : c.every(Boolean) ? 'Sim' : 'Não';
};
// Colunas novas (condição do doente, cirurgia, estomas, histologia, follow-up), partilhadas pelas folhas.
const colsCirExtra = (g) => [
  C('Grau ISREC da deiscência', 'text', (r) => g(r).deiscenciaGrau, 8), C('Data da deiscência', 'date', (r) => g(r).deiscenciaData),
  C('Transfusão (30 d)', 'text', (r) => g(r).transfusao, 8), C('Unidades transfundidas', 'num', (r) => g(r).transfusaoUnidades, 8), C('Perfuração do tumor/peça', 'text', (r) => g(r).perfuracao, 16),
  C('Reinternamento 30 dias', 'text', (r) => g(r).reinternamento30, 9), C('Data do reinternamento', 'date', (r) => g(r).reinternamentoData), C('Motivo do reinternamento', 'text', (r) => g(r).reinternamentoMotivo, 24),
  C('Estoma temporário', 'text', (r) => (g(r).id ? sn(D.estomaTemporario(g(r))) : ''), 8), C('Encerramento do estoma', 'date', (r) => D.estomaInfo(g(r))?.fechado || ''),
  C('Dias até ao encerramento', 'num', (r) => D.estomaInfo(g(r))?.dias ?? '', 9), C('Estoma ficou definitivo', 'text', (r) => (D.estomaInfo(g(r)) ? sn(!!g(r).estomaDefinitivo) : ''), 8),
  C('Textbook outcome', 'text', (r) => toTxt(g(r)), 12),
  C('N.º de complicações', 'num', (r) => (g(r).id ? D.eventosDe(g(r)).length : ''), 8), C('CCI', 'num', (r) => D.cciDoOperado(g(r)) ?? '', 7),
  C('Complicações (detalhe)', 'text', (r) => D.eventosDe(g(r)).map((e) => `${curtoEvento(e)}${e.tratamento ? ' (' + e.tratamento + ')' : ''}${cdEvento(e) ? ' CD ' + cdEvento(e) : ''}`).join('; '), 50)
];
const colsHistoExtra = (g) => [C('Depósitos tumorais', 'text', (r) => g(r).hDepositos, 8), C('Budding tumoral', 'text', (r) => g(r).hBudding, 12)];
const colsFuExtra = (g) => [
  C('Tratamento da recidiva', 'text', (r) => g(r).recidivaTratamento, 24), C('Segundo primário', 'text', (r) => (g(r).id ? sn(!!g(r).segundoPrimario) : ''), 8),
  C('Data do 2.º primário', 'date', (r) => g(r).segundoPrimarioData), C('Local do 2.º primário', 'text', (r) => g(r).segundoPrimarioLocal, 16),
  C('LARS score', 'num', (r) => g(r).larsScore, 8), C('LARS categoria', 'text', (r) => larsCategoria(g(r).larsScore), 11), C('Data do LARS', 'date', (r) => g(r).larsData),
  C('Watch & wait', 'text', (r) => (g(r).id ? sn(!!g(r).ww) : ''), 8), C('W&W: início', 'date', (r) => g(r).wwInicio), C('W&W: recrescimento', 'text', (r) => (g(r).ww ? sn(!!g(r).wwRecrescimento) : ''), 9),
  C('W&W: data do recrescimento', 'date', (r) => g(r).wwRecrescimentoData), C('W&W: tratamento', 'text', (r) => g(r).wwResgate, 22), C('W&W: data do tratamento', 'date', (r) => g(r).wwResgateData)
];

const meses = (dias) => (dias === null || dias === undefined ? '' : Math.round((dias / 30.4375) * 10) / 10);

function folha(name, cols, rows, desc) {
  return { name, columns: cols.map((c) => ({ h: c.h, type: c.type, w: c.w })), rows: rows.map((r) => cols.map((c) => { const v = c.get(r); return v === undefined ? '' : v; })), desc, cols };
}

export function construirFolhas({ anonimizar = false } = {}) {
  const procs = [...D.todosProcessos().keys()].sort();
  const codigo = new Map(procs.map((p, i) => [p, 'D' + String(i + 1).padStart(4, '0')]));
  const ID = anonimizar ? [C('Código do doente', 'text', (r) => codigo.get(r.processo) || '', 12)] : [C('Processo', 'text', (r) => r.processo, 12), C('Nome', 'text', (r) => r.nome, 28)];
  const pessoas = Object.fromEntries(list('pessoas').map((p) => [p.id, p.nome]));
  const folhas = [];

  // ── Doentes: uma linha por doente ──
  const linhas = procs.map((p) => {
    const pc = A.percurso(p);
    const f = pc.ficha || {};
    const est = list('estudo', (e) => e.processo === p && e.fase !== 'reestadiamento').sort((a, b) => String(a.dataConsulta).localeCompare(String(b.dataConsulta)))[0] || {};
    const reest = pc.neo?.reestId ? get('estudo', pc.neo.reestId) || {} : {};
    const o = pc.op || {};
    const fu = pc.fu || {};
    const r1 = (o.reops || [])[0] || {};
    const idadeDx = f.dataNasc && pc.diagnostico ? ageFromBirth(f.dataNasc, pc.diagnostico) : (f.idadeManual || est.idade || o.idade || '');
    const sgDx = pc.diagnostico ? (pc.obito ? { t: diffDays(pc.diagnostico, pc.obito), e: 1 } : pc.ultimoContacto ? { t: diffDays(pc.diagnostico, pc.ultimoContacto), e: 0 } : null) : null;
    const sgCir = pc.cirurgia ? (pc.obito ? { t: diffDays(pc.cirurgia, pc.obito), e: 1 } : { t: diffDays(pc.cirurgia, pc.ultimoContacto || pc.cirurgia), e: 0 }) : null;
    let sld = null;
    if (pc.cirurgia && !(/^M1/.test(o.hM || '') || o.hR === 'R2')) {
      const ev = [pc.recidiva, pc.metastase, pc.obito].filter((d) => d && d >= pc.cirurgia).sort()[0];
      sld = ev ? { t: diffDays(pc.cirurgia, ev), e: 1 } : { t: diffDays(pc.cirurgia, pc.ultimoContacto || pc.cirurgia), e: 0 };
    }
    const morte = (dias) => (pc.cirurgia ? (pc.obito && diffDays(pc.cirurgia, pc.obito) <= dias ? 1 : diffDays(pc.cirurgia, today()) >= dias ? 0 : '') : '');
    const dx = [o, est, list('rgo', (x) => x.processo === p)[0]].map((x) => (x && x.id ? D.dxDe(x, x.suspeita !== undefined && !x.diagnostico ? 'suspeita' : 'diagnostico') : null)).find((x) => x && x.dxTipo) || { dxTipo: '', dxLocal: '' };
    return { processo: p, nome: pc.nome, pc, f, est, reest, o, fu, r1, idadeDx, sgDx, sgCir, sld, morte, dx };
  });
  const iv = A.INTERVALOS.map((x) => C(`Dias: ${x.label}`, 'num', (r) => A.intervalo(r.pc, x) ?? '', 16));
  const colsDoentes = [
    ...ID,
    C('Diagnóstico (padronizado)', 'text', (r) => r.dx.dxTipo, 22), C('Localização do diagnóstico', 'text', (r) => r.dx.dxLocal || r.f.segmento, 18),
    C('Género', 'text', (r) => r.f.genero, 8), ...(anonimizar ? [] : [C('Data de nascimento', 'date', (r) => r.f.dataNasc)]),
    C('Idade ao diagnóstico', 'num', (r) => r.idadeDx, 10), C('Localização', 'text', (r) => r.pc.localizacao), C('Segmento', 'text', (r) => r.f.segmento, 18), C('CID-10', 'text', (r) => r.f.cid10, 8),
    C('Distância à margem anal (cm)', 'num', (r) => r.f.distanciaMA, 12), C('Data do diagnóstico', 'date', (r) => r.pc.diagnostico), C('Data do diagnóstico estimada', 'text', (r) => (r.pc.diagnosticoEstimado ? 'Sim' : '')),
    C('cT', 'text', (r) => r.f.cT, 7), C('cN', 'text', (r) => r.f.cN, 7), C('cM', 'text', (r) => r.f.cM, 7), C('MRF (RM)', 'text', (r) => r.f.mrf), C('EMVI (RM)', 'text', (r) => r.f.mrEmvi, 8), C('Gânglios laterais (RM)', 'text', (r) => r.f.glLaterais, 14),
    C('Peso (kg)', 'num', (r) => r.f.peso, 7), C('Altura (cm)', 'num', (r) => r.f.altura, 7), C('IMC (kg/m²)', 'num', (r) => imc(r.f.peso, r.f.altura) ?? '', 7), C('ECOG', 'num', (r) => r.f.ecog, 6),
    C('Charlson (comorbilidades)', 'num', (r) => D.charlsonDe(r.processo)?.comorbilidades ?? '', 9), C('Charlson com idade', 'num', (r) => D.charlsonDe(r.processo)?.ajustado ?? '', 9),
    C('Comorbilidades', 'text', (r) => (r.f.charlsonNenhuma ? 'Nenhuma' : (r.f.charlson || []).map((k) => CHARLSON_LBL[k] || k).join('; ')), 30),
    C('Antiagregação / anticoagulação', 'text', (r) => r.f.anticoag, 18), C('Tabagismo', 'text', (r) => r.f.tabagismo, 11), C('Apresentação', 'text', (r) => r.f.apresentacao, 16),
    C('Apresentação urgente', 'text', (r) => (r.f.apresentacao ? sn(apresentacaoUrgente(r.f.apresentacao)) : ''), 8), C('CEA ao diagnóstico (ng/mL)', 'num', (r) => r.f.ceaDx, 9), C('Data do CEA', 'date', (r) => r.f.ceaDxData),
    C('RAS', 'text', (r) => r.f.ras, 14), C('BRAF', 'text', (r) => r.f.braf, 12),
    C('Motivo da consulta', 'text', (r) => r.est.motivo, 22), C('Origem', 'text', (r) => r.est.origem, 16), C('Médico responsável', 'text', (r) => D.nomeCompletoPessoa(r.est.medicoId), 22),
    C('Data do pedido de consulta', 'date', (r) => r.pc.pedidoConsulta), C('Data da triagem', 'date', (r) => r.pc.triagem),
    C('Data da 1.ª consulta', 'date', (r) => r.pc.primeiraConsulta), C('Data do estadiamento completo', 'date', (r) => r.pc.estadiamento),
    C('Data do 1.º grupo', 'date', (r) => r.pc.grupo1), C('Decisão do 1.º grupo', 'text', (r) => r.pc.decisaoGrupo1),
    C('Neoadjuvância', 'text', (r) => (r.pc.neo ? 'Sim' : 'Não'), 8), C('Estratégia neoadjuvante', 'text', (r) => r.pc.neo?.tipo),
    C('RT', 'text', (r) => (r.pc.neo ? sn(!!r.pc.neo.rt) : ''), 6), C('RT tipo', 'text', (r) => r.pc.neo?.rtTipo, 22), C('RT dose (Gy)', 'num', (r) => r.pc.neo?.rtDose, 8), C('RT frações', 'num', (r) => r.pc.neo?.rtFracoes, 8),
    C('RT início', 'date', (r) => r.pc.neo?.rtInicio), C('RT fim', 'date', (r) => r.pc.neo?.rtFim),
    C('QT', 'text', (r) => (r.pc.neo ? sn(!!r.pc.neo.qt) : ''), 6), C('QT esquema', 'text', (r) => r.pc.neo?.qtEsquema, 18), C('QT ciclos', 'num', (r) => r.pc.neo?.qtCiclos, 8),
    C('QT início', 'date', (r) => r.pc.neo?.qtInicio), C('QT fim', 'date', (r) => r.pc.neo?.qtFim), C('Fim da neoadjuvância', 'date', (r) => r.pc.neoFim),
    C('Cumprimento da neoadjuvância', 'text', (r) => r.pc.neo?.cumprimento, 20), C('Toxicidade da neoadjuvância', 'text', (r) => r.pc.neo?.toxicidade, 14),
    C('Reestadiamento ycT', 'text', (r) => r.reest.ycT, 8), C('ycN', 'text', (r) => r.reest.ycN, 7), C('ycM', 'text', (r) => r.reest.ycM, 7), C('Resposta clínica', 'text', (r) => r.reest.resposta), C('mrTRG', 'text', (r) => r.reest.mrTrg, 7),
    C('Data do grupo pós-neoadjuvância', 'date', (r) => r.pc.grupoPosNeo), C('Data da decisão de cirurgia', 'date', (r) => r.pc.decisaoCirurgia),
    C('Data da cirurgia', 'date', (r) => r.pc.cirurgia), C('Cirurgia', 'text', (r) => r.o.cirurgia, 30), C('Cirurgia (padronizada)', 'text', (r) => D.cirDe(r.o).cirTipo, 26), C('ICD-10-PCS', 'text', (r) => pcsTexto(r.o.pcs), 22), C('Urgente', 'text', (r) => (r.o.id ? sn(!!r.o.urgente) : ''), 8),
    C('ASA', 'text', (r) => r.o.asa, 6), C('Abordagem', 'text', (r) => D.cirDe(r.o).abordagem, 14), C('Convertida para aberta', 'text', (r) => (r.o.id && D.cirDe(r.o).abordagem ? sn(D.cirDe(r.o).convertida) : ''), 9), C('Anastomose', 'text', (r) => r.o.anastomose, 14), C('Técnica da anastomose', 'text', (r) => r.o.anastTecnica, 10),
    C('Configuração da anastomose', 'text', (r) => r.o.anastConfig, 14), C('Estoma', 'text', (r) => r.o.estoma, 20), C('Duração (min)', 'num', (r) => r.o.duracao, 9),
    C('Cirurgião principal', 'text', (r) => (r.o.id ? D.equipaCirurgica(r.o).cirurgiao : ''), 22), C('Ajudantes', 'text', (r) => (r.o.id ? D.equipaCirurgica(r.o).ajudantes.join(', ') : ''), 30), C('Anestesista', 'text', (r) => r.o.anestesista, 18),
    C('Data da alta', 'date', (r) => r.o.dataAlta), C('Internamento (dias)', 'num', (r) => (r.o.dataAlta && r.o.dataCir ? diffDays(r.o.dataCir, r.o.dataAlta) : ''), 10),
    C('Complicações', 'text', (r) => (r.o.clavien ? (r.o.clavien !== '0' || temComplicacao(r.o) ? 'Sim' : 'Não') : ''), 10),
    ...COMPLICACOES.map((c) => C(c.label, 'text', (r) => (r.o.clavien ? sn(!!r.o[c.key]) : ''), 12)),
    C('Outras complicações', 'text', (r) => r.o.compOutras, 20), C('Clavien-Dindo', 'text', (r) => r.o.clavien, 8), C('Clavien-Dindo ≥ III', 'text', (r) => (r.o.clavien ? sn(clavienGrave(r.o.clavien)) : ''), 9),
    ...colsCirExtra((r) => r.o),
    C('N.º de reintervenções', 'num', (r) => (r.o.id ? (r.o.reops || []).length : ''), 9), C('Reintervenção: data', 'date', (r) => r.r1.data), C('Reintervenção: cirurgia', 'text', (r) => r.r1.cirurgia, 26), C('Reintervenção: ICD-10-PCS', 'text', (r) => pcsTexto(r.r1.pcs), 18),
    C('Histologia: data', 'date', (r) => r.o.hData), C('Tipo histológico', 'text', (r) => r.o.hTipo, 18), C('Grau', 'text', (r) => r.o.hGrau, 14), C('p / yp', 'text', (r) => (D.temHistologia(r.o) ? r.o.hPrefixo : ''), 6),
    C('pT', 'text', (r) => r.o.hT, 6), C('pN', 'text', (r) => r.o.hN, 6), C('M', 'text', (r) => r.o.hM, 6), C('Estádio', 'text', (r) => r.pc.estadio, 8), C('Estádio (grupo)', 'text', (r) => grupoEstadio(r.pc.estadio), 8),
    C('Gânglios', 'num', (r) => r.o.hGg, 8), C('Gânglios positivos', 'num', (r) => r.o.hGgPos, 9), C('EMVI', 'text', (r) => r.o.hEmvi, 6), C('Invasão linfovascular', 'text', (r) => r.o.hLvi, 8), C('Invasão perineural', 'text', (r) => r.o.hPni, 8),
    C('Radicalidade', 'text', (r) => r.o.hR, 8), C('Margem circunferencial (mm)', 'num', (r) => r.o.hCrm, 11), C('CRM positiva (≤ 1 mm)', 'text', (r) => (r.o.hCrm !== undefined && r.o.hCrm !== '' ? sn(D.crmPositiva(r.o)) : ''), 9),
    C('Margem distal (mm)', 'num', (r) => r.o.hMargemDistal, 9), C('Qualidade do meso', 'text', (r) => r.o.hMesos, 12), C('TRG', 'text', (r) => r.o.hTrg, 14), C('MMR', 'text', (r) => r.o.hMmr, 12),
    ...colsHistoExtra((r) => r.o),
    C('Data do grupo pós-operatório', 'date', (r) => r.pc.grupoPosOp), C('Decisão pós-operatória', 'text', (r) => r.pc.decisaoPosOp, 18),
    C('Adjuvância', 'text', (r) => r.fu.adjuvancia, 14), C('Esquema adjuvante', 'text', (r) => r.fu.adjEsquema, 12), C('1.ª consulta de Oncologia', 'date', (r) => r.fu.dataConsultaOncologia),
    C('Adjuvância: início', 'date', (r) => r.fu.adjInicio), C('Adjuvância: fim', 'date', (r) => r.fu.adjFim),
    C('Status', 'text', (r) => r.fu.status, 18), C('Data da última consulta', 'date', (r) => r.fu.dataUltimaConsulta), C('Próxima consulta', 'date', (r) => r.fu.proximaConsulta),
    C('Recidiva local', 'text', (r) => (r.fu.id ? sn(!!r.fu.recidivaLocal) : ''), 8), C('Data da recidiva local', 'date', (r) => r.fu.dataRecidivaLocal),
    C('Metástases', 'text', (r) => (r.fu.id ? sn(!!r.fu.metastases) : ''), 8), C('Data das metástases', 'date', (r) => r.fu.dataMetastases), C('Local das metástases', 'text', (r) => (r.fu.localMetastases || []).join(', '), 16),
    C('Data do óbito', 'date', (r) => r.fu.dataObito), C('Causa do óbito', 'text', (r) => r.fu.causaObito, 18),
    ...colsFuExtra((r) => r.fu),
    ...iv,
    C('SG desde o diagnóstico (meses)', 'num', (r) => meses(r.sgDx?.t), 12), C('SG desde o diagnóstico: óbito (1/0)', 'num', (r) => r.sgDx?.e ?? '', 10),
    C('SG desde a cirurgia (meses)', 'num', (r) => meses(r.sgCir?.t), 12), C('SG desde a cirurgia: óbito (1/0)', 'num', (r) => r.sgCir?.e ?? '', 10),
    C('SLD desde a cirurgia (meses)', 'num', (r) => meses(r.sld?.t), 12), C('SLD: evento (1/0)', 'num', (r) => r.sld?.e ?? '', 10),
    C('Óbito ≤ 30 dias da cirurgia (1/0)', 'num', (r) => r.morte(30), 10), C('Óbito ≤ 90 dias da cirurgia (1/0)', 'num', (r) => r.morte(90), 10),
    C('Registo retrospetivo', 'text', (r) => (['estudo', 'rgo', 'neoadj', 'operados', 'followup'].some((col) => list(col, (x) => x.processo === r.processo && x.retro).length) ? 'Sim' : ''), 10)
  ];
  folhas.push(folha('Doentes', colsDoentes, linhas));

  // ── Consulta e reestadiamento ──
  const estudos = list('estudo').sort((a, b) => String(a.dataConsulta).localeCompare(String(b.dataConsulta)));
  folhas.push(folha('Consulta', [
    ...ID, C('Fase', 'text', (e) => (e.fase === 'reestadiamento' ? 'Reestadiamento' : 'Consulta inicial'), 14), C('Data do pedido de consulta', 'date', (e) => e.dataPedidoConsulta), C('Data da triagem', 'date', (e) => e.dataTriagem), C('Data da 1.ª consulta / início', 'date', (e) => e.dataConsulta),
    C('Pedido → triagem (dias)', 'num', (e) => D.temposAcesso(e).pedidoTriagem ?? '', 9), C('Triagem → consulta (dias)', 'num', (e) => D.temposAcesso(e).triagemConsulta ?? '', 9), C('Pedido → consulta (dias)', 'num', (e) => D.temposAcesso(e).pedidoConsulta ?? '', 9),
    C('Motivo', 'text', (e) => e.motivo, 22),
    C('Origem', 'text', (e) => e.origem, 16), C('Localização', 'text', (e) => e.tipoPatologia), C('Diagnóstico / suspeita', 'text', (e) => e.suspeita, 30), C('Médico', 'text', (e) => pessoas[e.medicoId] || '', 18),
    C('Estado', 'text', (e) => e.estado, 12), C('Data do grupo', 'date', (e) => e.dataGrupo), C('Saída', 'text', (e) => e.motivoSaida, 14),
    C('ycT', 'text', (e) => e.ycT, 7), C('ycN', 'text', (e) => e.ycN, 7), C('ycM', 'text', (e) => e.ycM, 7), C('Resposta clínica', 'text', (e) => e.resposta), C('MRF', 'text', (e) => e.mrf), C('mrTRG', 'text', (e) => e.mrTrg, 7), C('Notas', 'text', (e) => e.notas, 30)
  ], estudos));
  const porEstudo = Object.fromEntries(estudos.map((e) => [e.id, e]));
  folhas.push(folha('Exames', [
    ...ID.map((c) => ({ ...c, get: (x) => c.get(porEstudo[x.estudoId] || {}) })), C('Fase', 'text', (x) => (porEstudo[x.estudoId]?.fase === 'reestadiamento' ? 'Reestadiamento' : 'Consulta inicial'), 14),
    C('Exame', 'text', (x) => x.tipo, 26), C('Estado', 'text', (x) => x.estado, 10), C('Pedido', 'date', (x) => x.dataPedido), C('Marcado para', 'date', (x) => x.dataMarcada), C('Realizado', 'date', (x) => x.dataRealizado),
    C('Dias pedido → realizado', 'num', (x) => (x.dataPedido && x.dataRealizado && x.dataRealizado >= x.dataPedido ? diffDays(x.dataPedido, x.dataRealizado) : ''), 10), C('Resultado', 'text', (x) => x.resultado, 40)
  ], list('exames', (x) => porEstudo[x.estudoId]).sort((a, b) => String(a.estudoId).localeCompare(String(b.estudoId)) || (a.ordem || 0) - (b.ordem || 0))));

  // ── Reuniões de grupo (uma linha por discussão) ──
  const nomeDe = Object.fromEntries(list('rgo').map((r) => [r.id, r]));
  folhas.push(folha('Reuniões de grupo', [
    ...ID.map((c) => ({ ...c, get: (d) => c.get(nomeDe[d.rgoId] || {}) })), C('Data', 'date', (d) => d.data), C('Tipo de discussão', 'text', (d) => d.tipo, 18), C('Decisão', 'text', (d) => d.decisao, 18), C('Intuito', 'text', (d) => d.intuito, 12),
    C('Diagnóstico', 'text', (d) => nomeDe[d.rgoId]?.diagnostico, 34)
  ], D.todasDiscussoes().sort((a, b) => a.data.localeCompare(b.data))));

  folhas.push(folha('Neoadjuvância', [
    ...ID, C('Diagnóstico', 'text', (n) => n.diagnostico, 30), C('Data da decisão', 'date', (n) => n.dataDecisao), C('Estratégia', 'text', (n) => n.tipo),
    C('RT', 'text', (n) => sn(!!n.rt), 6), C('RT tipo', 'text', (n) => n.rtTipo, 22), C('RT dose (Gy)', 'num', (n) => n.rtDose, 8), C('RT frações', 'num', (n) => n.rtFracoes, 8), C('RT início', 'date', (n) => n.rtInicio), C('RT fim', 'date', (n) => n.rtFim),
    C('QT', 'text', (n) => sn(!!n.qt), 6), C('QT esquema', 'text', (n) => n.qtEsquema, 18), C('QT ciclos', 'num', (n) => n.qtCiclos, 8), C('QT início', 'date', (n) => n.qtInicio), C('QT fim', 'date', (n) => n.qtFim),
    C('Início', 'date', (n) => n.dataInicio || D.datasNeoadj(n).dataInicio), C('Fim', 'date', (n) => n.dataFim || D.datasNeoadj(n).dataFim), C('Grupo pós-neoadjuvância', 'date', (n) => n.dataGrupo),
    C('Cumprimento', 'text', (n) => n.cumprimento, 20), C('Toxicidade', 'text', (n) => n.toxicidade, 14), C('Notas', 'text', (n) => n.notas, 30)
  ], list('neoadj').sort((a, b) => String(a.dataDecisao).localeCompare(String(b.dataDecisao)))));

  const ops = list('operados').sort((a, b) => String(a.dataCir).localeCompare(String(b.dataCir)));
  folhas.push(folha('Cirurgias', [
    ...ID, C('Data', 'date', (o) => o.dataCir), C('Diagnóstico', 'text', (o) => o.diagnostico, 28), C('Diagnóstico (padronizado)', 'text', (o) => D.dxDe(o).dxTipo, 22), C('Localização', 'text', (o) => D.dxDe(o).dxLocal, 16),
    C('Cirurgia', 'text', (o) => o.cirurgia, 30), C('Cirurgia (padronizada)', 'text', (o) => D.cirDe(o).cirTipo, 26), C('ICD-10-PCS', 'text', (o) => pcsTexto(o.pcs), 22),
    C('Oncológica', 'text', (o) => sn(!!o.oncologico), 9), C('Cirurgia principal', 'text', (o) => sn(!!(o.principal ?? o.oncologico)), 9), C('Urgente', 'text', (o) => sn(!!o.urgente), 8), C('ASA', 'text', (o) => o.asa, 6), C('Abordagem', 'text', (o) => D.cirDe(o).abordagem, 14), C('Convertida para aberta', 'text', (o) => (D.cirDe(o).abordagem ? sn(D.cirDe(o).convertida) : ''), 9),
    C('Anastomose', 'text', (o) => o.anastomose, 14), C('Técnica', 'text', (o) => o.anastTecnica, 10), C('Configuração', 'text', (o) => o.anastConfig, 14), C('Estoma', 'text', (o) => o.estoma, 20), C('Duração (min)', 'num', (o) => o.duracao, 9),
    C('Cirurgião principal', 'text', (o) => D.equipaCirurgica(o).cirurgiao, 22), C('Ajudantes', 'text', (o) => D.equipaCirurgica(o).ajudantes.join(', '), 30), C('Anestesista', 'text', (o) => o.anestesista, 18),
    C('Data da alta', 'date', (o) => o.dataAlta), C('Internamento (dias)', 'num', (o) => (o.dataAlta ? diffDays(o.dataCir, o.dataAlta) : ''), 9),
    ...COMPLICACOES.map((c) => C(c.label, 'text', (o) => (o.clavien ? sn(!!o[c.key]) : ''), 12)), C('Outras complicações', 'text', (o) => o.compOutras, 20), C('Clavien-Dindo', 'text', (o) => o.clavien, 8),
    ...colsCirExtra((o) => o),
    C('Local', 'text', (o) => o.local, 14), C('Produção', 'text', (o) => o.producao, 10), C('Data da LIC', 'date', (o) => o.dataLIC), C('Dias LIC → cirurgia', 'num', (o) => (o.dataLIC ? diffDays(o.dataLIC, o.dataCir) : ''), 9),
    C('Histologia: tipo', 'text', (o) => o.hTipo, 16), C('p / yp', 'text', (o) => (D.temHistologia(o) ? o.hPrefixo : ''), 6), C('pT', 'text', (o) => o.hT, 6), C('pN', 'text', (o) => o.hN, 6), C('M', 'text', (o) => o.hM, 6), C('Estádio', 'text', (o) => D.estadioDe(o), 8),
    C('Gânglios', 'num', (o) => o.hGg, 8), C('Positivos', 'num', (o) => o.hGgPos, 8), C('EMVI', 'text', (o) => o.hEmvi, 6), C('R', 'text', (o) => o.hR, 6), C('CRM (mm)', 'num', (o) => o.hCrm, 8), C('Mesos', 'text', (o) => o.hMesos, 12), C('TRG', 'text', (o) => o.hTrg, 14), C('MMR', 'text', (o) => o.hMmr, 12), ...colsHistoExtra((o) => o)
  ], ops));

  const reops = ops.flatMap((o) => (o.reops || []).map((r) => ({ ...r, processo: o.processo, nome: o.nome, dataCir: o.dataCir, cirurgiaOriginal: o.cirurgia })));
  folhas.push(folha('Reintervenções', [
    ...ID, C('Data da cirurgia inicial', 'date', (r) => r.dataCir), C('Cirurgia inicial', 'text', (r) => r.cirurgiaOriginal, 28), C('Data da reintervenção', 'date', (r) => r.data),
    C('Dias após a cirurgia', 'num', (r) => (r.data ? diffDays(r.dataCir, r.data) : ''), 9), C('Motivo', 'text', (r) => r.motivo, 22), C('Reintervenção', 'text', (r) => r.cirurgia, 34), C('ICD-10-PCS', 'text', (r) => pcsTexto(r.pcs), 22)
  ], reops));

  const evs = ops.flatMap((o) => D.eventosDe(o).map((e) => ({ ...e, o })));
  folhas.push(folha('Complicações', [
    ...ID.map((c) => C(c.h, c.type, (x) => c.get(x.o), c.w)),
    C('Data da cirurgia', 'date', (x) => x.o.dataCir), C('Tipo de cirurgia', 'text', (x) => D.cirDe(x.o).cirTipo, 30), C('Abordagem', 'text', (x) => D.cirDe(x.o).abordagem, 13), C('Urgente', 'text', (x) => sn(!!x.o.urgente), 7),
    C('Complicação', 'text', (x) => compCat(x.tipo)?.label || x.tipo, 36), C('Especificação / notas', 'text', (x) => x.notas, 26), C('Data', 'date', (x) => x.data),
    C('Dia pós-operatório', 'num', (x) => (x.data && x.o.dataCir ? diffDays(x.o.dataCir, x.data) : ''), 8), C('Tratamento', 'text', (x) => x.tratamento, 40),
    C('Clavien-Dindo da complicação', 'text', (x) => cdEvento(x) || '', 9), C('Levou ao óbito', 'text', (x) => sn(!!x.obito), 7),
    C('Clavien-Dindo do doente', 'text', (x) => x.o.clavien, 9), C('CCI do doente', 'num', (x) => D.cciDoOperado(x.o) ?? '', 7)
  ], evs));

  folhas.push(folha('Follow-up', [
    ...ID, C('Data da cirurgia', 'date', (f) => f.dataCir), C('Cirurgia', 'text', (f) => f.cirurgia, 28), C('Status', 'text', (f) => f.status, 18), C('Última consulta', 'date', (f) => f.dataUltimaConsulta),
    C('Meses desde a cirurgia', 'num', (f) => (f.dataCir ? meses(diffDays(f.dataCir, f.dataObito || today())) : ''), 9), C('Próxima consulta', 'date', (f) => f.proximaConsulta),
    C('Recidiva local', 'text', (f) => sn(!!f.recidivaLocal), 8), C('Data recidiva', 'date', (f) => f.dataRecidivaLocal), C('Metástases', 'text', (f) => sn(!!f.metastases), 8), C('Data metástases', 'date', (f) => f.dataMetastases),
    C('Local metástases', 'text', (f) => (f.localMetastases || []).join(', '), 16), C('Data do óbito', 'date', (f) => f.dataObito), C('Causa do óbito', 'text', (f) => f.causaObito, 18),
    C('Adjuvância', 'text', (f) => f.adjuvancia, 14), C('Esquema', 'text', (f) => f.adjEsquema, 12), C('Consulta Oncologia', 'date', (f) => f.dataConsultaOncologia), C('Adj. início', 'date', (f) => f.adjInicio), C('Adj. fim', 'date', (f) => f.adjFim),
    ...colsFuExtra((f) => f), C('CEA', 'text', (f) => f.cea, 8), C('Notas', 'text', (f) => f.notas, 30)
  ], list('followup').sort((a, b) => String(a.dataCir).localeCompare(String(b.dataCir)))));

  folhas.push(folha('Lista de espera', [
    ...ID, C('Lista', 'text', (e) => e.lista, 12), C('Diagnóstico', 'text', (e) => e.diagnostico, 28), C('Diagnóstico (padronizado)', 'text', (e) => D.dxDe(e).dxTipo, 22),
    C('Cirurgia proposta', 'text', (e) => e.cirurgia, 28), C('Cirurgia (padronizada)', 'text', (e) => D.cirDe(e).cirTipo, 26), C('Abordagem prevista', 'text', (e) => D.cirDe(e).abordagem, 14), C('Oncológico', 'text', (e) => sn(!!e.oncologico), 9),
    C('Prioridade', 'text', (e) => e.prioridade, 12), C('Data da LIC', 'date', (e) => e.dataLIC), C('Dias em lista', 'num', (e) => (e.dataLIC ? diffDays(e.dataLIC, today()) : ''), 8), C('Estado', 'text', (e) => e.status, 10),
    C('Bloco', 'date', (e) => D.salaOf(e)?.data || ''), C('Consentimento', 'date', (e) => e.consentimento), C('Análises', 'date', (e) => e.preopAnalises), C('ECG', 'date', (e) => e.preopEcg), C('RX tórax', 'date', (e) => e.preopRx)
  ], list('lista', (e) => e.status !== 'Cancelado').sort((a, b) => String(a.dataLIC).localeCompare(String(b.dataLIC)))));

  folhas.push(folha('Adiamentos', [
    ...ID, C('Data da sala', 'date', (a) => a.dataSala), C('Diagnóstico', 'text', (a) => a.diagnostico, 28), C('Motivo', 'text', (a) => a.motivo, 24), C('Outro motivo', 'text', (a) => a.outroMotivo, 20), C('Local', 'text', (a) => a.local, 14)
  ], list('adiamentos').sort((a, b) => String(a.dataSala).localeCompare(String(b.dataSala)))));

  // Dicionário: o que significa cada coluna da folha «Doentes»
  const notas = {
    'Data do pedido de consulta': 'Data em que o pedido de 1.ª consulta (referenciação) deu entrada, registada na Consulta inicial.',
    'Data da triagem': 'Data em que o pedido foi triado.',
    'Data do diagnóstico': 'Data registada na ficha; se faltar, usa-se a da colonoscopia, a da 1.ª consulta, a do 1.º grupo ou a da cirurgia (ver coluna seguinte).',
    'Data do estadiamento completo': 'Data do último exame de estadiamento feito na Consulta (não conta consentimento nem LIC).',
    'Data da decisão de cirurgia': 'Última reunião de grupo, antes da cirurgia, cuja decisão inscreve o doente na lista de espera.',
    'SG desde o diagnóstico (meses)': 'Sobrevida global: do diagnóstico ao óbito (evento = 1) ou ao último contacto (evento = 0).',
    'SG desde a cirurgia (meses)': 'Sobrevida global desde a cirurgia índice.',
    'SLD desde a cirurgia (meses)': 'Sobrevida livre de doença: da cirurgia à recidiva local, metástases ou óbito (evento = 1). Excluídos doentes M1 ou R2.',
    'Estádio': 'AJCC 8.ª edição calculado a partir de pT, pN e M (cólon e recto); pode ser escrito à mão no follow-up.',
    'CRM positiva (≤ 1 mm)': 'Margem circunferencial ≤ 1 mm.',
    'IMC (kg/m²)': 'Peso ÷ altura² (altura em metros), calculado a partir da ficha.',
    'Charlson (comorbilidades)': 'Índice de Charlson original, só comorbilidades (o cancro colorretal atual não conta).',
    'Charlson com idade': 'Charlson + 1 ponto por década a partir dos 50 anos (idade ao diagnóstico).',
    'Apresentação urgente': 'Sim se a apresentação foi oclusão (com ou sem stent), perfuração, hemorragia ou outra urgência.',
    'Grau ISREC da deiscência': 'A: sem alteração do tratamento; B: tratamento ativo sem reoperação; C: reoperação (Rahbari et al., 2010).',
    'Reinternamento 30 dias': 'Reinternamento até 30 dias após a alta.',
    'Estoma temporário': 'Ileostomia/colostomia de proteção, ou colostomia terminal de uma operação de Hartmann.',
    'Encerramento do estoma': 'Data registada na cirurgia índice ou data de uma cirurgia de reconstrução registada depois.',
    'Textbook outcome': 'Vivo aos 30 dias, sem Clavien-Dindo ≥ III, sem reintervenção, sem reinternamento a 30 dias, internamento ≤ 14 dias, R0 e ≥ 12 gânglios (este não se aplica após neoadjuvância). Adaptado de Kolfschoten et al., 2013.',
    'LARS score': 'Low Anterior Resection Syndrome score: 0–20 sem LARS, 21–29 minor, 30–42 major (Emmertsen & Laurberg, 2012). Último questionário.',
    'Watch & wait': 'Vigilância ativa sem cirurgia após resposta clínica completa.'
  };
  folhas.push({
    name: 'Dicionário', columns: [{ h: 'Coluna (folha Doentes)', w: 44 }, { h: 'Notas', w: 90 }],
    rows: [
      ['Exportado em', today()], ['Anonimizado', anonimizar ? 'Sim (nome e data de nascimento retirados; processo substituído por código)' : 'Não — contém dados identificáveis'],
      ...colsDoentes.map((c) => [c.h, notas[c.h] || (c.h.startsWith('Dias:') ? 'Intervalo em dias entre as duas datas (vazio se faltar alguma).' : '')])
    ]
  });
  return folhas.map(({ name, columns, rows }) => ({ name, columns, rows }));
}

export function exportarExcel({ anonimizar = false } = {}) {
  const folhas = construirFolhas({ anonimizar });
  downloadXlsx(`colorretal-${anonimizar ? 'anonimizado-' : ''}${today()}.xlsx`, folhas);
  return folhas;
}

export { buildXlsx };
