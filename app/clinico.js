// Referências clínicas: localização (CID-10), códigos de procedimento (ICD-10-PCS),
// TNM (AJCC 8.ª edição) e opções do registo operatório, histologia e follow-up.

// ── Localização do tumor → grupo (Cólon / Recto / Canal anal) e CID-10-CM ────
export const SEGMENTOS = {
  'Cólon': [
    ['Cego', 'C18.0'], ['Apêndice', 'C18.1'], ['Cólon ascendente', 'C18.2'], ['Ângulo hepático', 'C18.3'],
    ['Cólon transverso', 'C18.4'], ['Ângulo esplénico', 'C18.5'], ['Cólon descendente', 'C18.6'], ['Sigmoide', 'C18.7'],
    ['Lesões sobrepostas do cólon', 'C18.8'], ['Cólon, não especificado', 'C18.9']
  ],
  'Recto': [
    ['Junção rectossigmoideia', 'C19'], ['Recto superior', 'C20'], ['Recto médio', 'C20'], ['Recto inferior', 'C20'], ['Recto, não especificado', 'C20']
  ],
  'Canal anal': [
    ['Canal anal', 'C21.1'], ['Ânus, não especificado', 'C21.0'], ['Zona cloacogénica', 'C21.2'], ['Lesões sobrepostas de recto, ânus e canal anal', 'C21.8']
  ]
};

export const cidDoSegmento = (loc, seg) => (SEGMENTOS[loc] || []).find(([s]) => s === seg)?.[1] || '';

// ── ICD-10-PCS: procedimentos frequentes (lista de apoio; qualquer código válido pode ser escrito) ──
// Abordagem no 5.º carácter: 0 = aberta, 4 = laparoscópica (percutânea endoscópica), 8 = endoscópica transanal.
export const PCS_FREQUENTES = [
  ['0DTF4ZZ', 'Hemicolectomia direita — laparoscópica ou robótica'], ['0DTF0ZZ', 'Hemicolectomia direita — aberta'],
  ['0DTL4ZZ', 'Colectomia transversa — laparoscópica ou robótica'], ['0DTL0ZZ', 'Colectomia transversa — aberta'],
  ['0DTG4ZZ', 'Hemicolectomia esquerda — laparoscópica ou robótica'], ['0DTG0ZZ', 'Hemicolectomia esquerda — aberta'],
  ['0DTM4ZZ', 'Resseção do cólon descendente — laparoscópica ou robótica'], ['0DTM0ZZ', 'Resseção do cólon descendente — aberta'],
  ['0DTN4ZZ', 'Sigmoidectomia — laparoscópica ou robótica'], ['0DTN0ZZ', 'Sigmoidectomia — aberta'],
  ['0DTH4ZZ', 'Resseção do cego — laparoscópica ou robótica'], ['0DTH0ZZ', 'Resseção do cego — aberta'],
  ['0DTE4ZZ', 'Colectomia total — laparoscópica ou robótica'], ['0DTE0ZZ', 'Colectomia total — aberta'],
  ['0DTP4ZZ', 'Resseção do recto — laparoscópica ou robótica'], ['0DTP0ZZ', 'Resseção do recto — aberta'],
  ['0DTQ0ZZ', 'Resseção do ânus (tempo perineal da amputação abdominoperineal)'],
  ['0DBP8ZZ', 'Excisão local transanal do recto (TAMIS/TEM)'], ['0DBP0ZZ', 'Excisão do recto — aberta'],
  ['0D1B4Z4', 'Ileostomia — laparoscópica ou robótica'], ['0D1B0Z4', 'Ileostomia — aberta'],
  ['0D1L4Z4', 'Colostomia transversa — laparoscópica ou robótica'], ['0D1L0Z4', 'Colostomia transversa — aberta'],
  ['0D1M4Z4', 'Colostomia descendente — laparoscópica ou robótica'], ['0D1M0Z4', 'Colostomia descendente — aberta'],
  ['0D1N4Z4', 'Colostomia sigmoide (terminal) — laparoscópica ou robótica'], ['0D1N0Z4', 'Colostomia sigmoide (terminal) — aberta'],
  ['0DQB0ZZ', 'Reparação do íleo — aberta (ex.: encerramento de ileostomia)'],
  ['8E0W4CZ', 'Procedimento assistido por robô (código adicional)'],
  ['0WJG4ZZ', 'Laparoscopia exploradora'], ['0WJG0ZZ', 'Laparotomia exploradora'],
  ['0W9G0ZZ', 'Drenagem da cavidade peritoneal — aberta'], ['0W9G4ZZ', 'Drenagem da cavidade peritoneal — laparoscópica ou robótica'],
  ['0W9G30Z', 'Drenagem percutânea da cavidade peritoneal com dreno (radiologia)'], ['0W9G3ZZ', 'Drenagem percutânea da cavidade peritoneal (radiologia)'],
  ['0W3P0ZZ', 'Controlo de hemorragia do tubo digestivo — aberta'], ['0W3P4ZZ', 'Controlo de hemorragia do tubo digestivo — laparoscópica ou robótica'],
  ['0WQF0ZZ', 'Reparação da parede abdominal (ex.: evisceração)']
];

// ICD-10-PCS: 7 caracteres, dígitos e letras exceto O e I.
export const pcsValido = (c) => /^[0-9A-HJ-NP-Z]{7}$/.test(String(c || '').toUpperCase());
export const pcsDescricao = (c) => PCS_FREQUENTES.find(([k]) => k === String(c || '').toUpperCase())?.[1] || '';
export const pcsTexto = (arr) => (arr || []).map((p) => p.c).join(', ');

// ── Registo operatório ───────────────────────────────────────────────────────
export const ASA = ['I', 'II', 'III', 'IV', 'V'];
// Abordagem padronizada. A conversão para aberta é um campo à parte («convertida»).
export const ABORDAGEM = ['Robótica', 'Laparoscópica', 'Aberta', 'Transanal / perineal'];
export const MINIMAMENTE_INVASIVA = ['Robótica', 'Laparoscópica'];

// Lê também os valores das versões anteriores (ex.: «Laparoscópica convertida», «Transanal (TaTME)»).
export function normAbordagem(v, convertida = false) {
  const t = String(v || '').trim();
  if (!t) return { base: '', convertida: false };
  if (/convertid/i.test(t)) return { base: /rob/i.test(t) ? 'Robótica' : 'Laparoscópica', convertida: true };
  if (/rob/i.test(t)) return { base: 'Robótica', convertida: !!convertida };
  if (/lap/i.test(t)) return { base: 'Laparoscópica', convertida: !!convertida };
  if (/aberta|laparotom/i.test(t)) return { base: 'Aberta', convertida: false };
  if (/transanal|perineal|tamis|tem\b|tatme/i.test(t)) return { base: 'Transanal / perineal', convertida: false };
  return { base: t, convertida: !!convertida };
}
export const abordagemDe = (o) => normAbordagem(o?.abordagem, o?.convertida);
export function abordagemTexto(o) {
  const a = abordagemDe(o);
  return a.base ? a.base + (a.convertida ? ' convertida para aberta' : '') : '';
}

// ── Diagnósticos e cirurgias padronizados ───────────────────────────────────
export const DX_ONCOLOGICOS = ['Adenocarcinoma', 'Neoplasia neuroendócrina', 'Carcinoma epidermoide', 'GIST / outro tumor', 'Recidiva / metástase de cancro colorretal'];
const DO_LOCAL = {
  'Cego': 'do cego', 'Apêndice': 'do apêndice', 'Cólon ascendente': 'do cólon ascendente', 'Ângulo hepático': 'do ângulo hepático',
  'Cólon transverso': 'do cólon transverso', 'Ângulo esplénico': 'do ângulo esplénico', 'Cólon descendente': 'do cólon descendente', 'Sigmoide': 'do sigmoide',
  'Lesões sobrepostas do cólon': 'do cólon (lesões sobrepostas)', 'Cólon, não especificado': 'do cólon', 'Junção rectossigmoideia': 'da junção rectossigmoideia',
  'Recto superior': 'do recto superior', 'Recto médio': 'do recto médio', 'Recto inferior': 'do recto inferior', 'Recto, não especificado': 'do recto',
  'Canal anal': 'do canal anal', 'Ânus, não especificado': 'do ânus', 'Zona cloacogénica': 'da zona cloacogénica', 'Lesões sobrepostas de recto, ânus e canal anal': 'do recto e canal anal'
};
export const TODOS_SEGMENTOS = Object.values(SEGMENTOS).flat().map(([x]) => x);
export const grupoDoSegmento = (seg) => Object.keys(SEGMENTOS).find((g) => SEGMENTOS[g].some(([x]) => x === seg)) || '';

// Grupos de localização do cólon usados nos filtros e na estatística (o cego vai com o ascendente).
export const GRUPOS_COLON = [
  { key: 'ascendente', label: 'Cego e ascendente', segs: ['Cego', 'Cólon ascendente'] },
  { key: 'hepatico', label: 'Ângulo hepático', segs: ['Ângulo hepático'] },
  { key: 'transverso', label: 'Transverso', segs: ['Cólon transverso'] },
  { key: 'esplenico', label: 'Ângulo esplénico', segs: ['Ângulo esplénico'] },
  { key: 'descendente', label: 'Descendente', segs: ['Cólon descendente'] },
  { key: 'sigmoide', label: 'Sigmoide', segs: ['Sigmoide'] },
  { key: 'outro', label: 'Outras (apêndice, sobrepostas, não especificado)', segs: ['Apêndice', 'Lesões sobrepostas do cólon', 'Cólon, não especificado'] }
];
export const grupoColon = (seg) => (seg ? (GRUPOS_COLON.find((g) => g.segs.includes(seg))?.key || 'outro') : 'sem');
export const labelGrupoColon = (k) => (k === 'sem' ? 'Sem segmento registado' : GRUPOS_COLON.find((g) => g.key === k)?.label || k);

export function compDiagnostico(tipo, local, livre = '') {
  if (!tipo || tipo === 'Outro') return String(livre || '').trim();
  if (!local) return tipo;
  return `${tipo} ${DO_LOCAL[local] || 'do ' + local.toLowerCase()}`;
}

const masculino = (nome) => /^\S*[^ãõ]o\b/i.test(nome);
export function compCirurgia(tipo, abordagem, livre = '', convertida = false) {
  const base = !tipo || tipo === 'Outra' ? String(livre || '').trim() : tipo;
  if (!base) return '';
  const m = masculino(base);
  const adj = { 'Robótica': m ? 'robótico' : 'robótica', 'Laparoscópica': m ? 'laparoscópico' : 'laparoscópica', 'Aberta': m ? 'aberto' : 'aberta' }[normAbordagem(abordagem).base];
  if (!adj || new RegExp(`\\b(${adj}|aberta|aberto|laparosc|robótic)`, 'i').test(base)) return base;
  return `${base} ${adj}${convertida && adj !== 'aberta' && adj !== 'aberto' ? (m ? ' convertido' : ' convertida') : ''}`;
}

// Sugestão de códigos ICD-10-PCS a partir da cirurgia padronizada, da abordagem e do estoma.
const PCS_CIRURGIA = {
  'Hemicolectomia direita': ['0DTF?ZZ'], 'Hemicolectomia direita alargada': ['0DTF?ZZ', '0DTL?ZZ'], 'Colectomia transversa': ['0DTL?ZZ'],
  'Hemicolectomia esquerda': ['0DTG?ZZ'], 'Sigmoidectomia': ['0DTN?ZZ'], 'Colectomia total': ['0DTE?ZZ'], 'Proctocolectomia total': ['0DTE?ZZ', '0DTP?ZZ'],
  'Resseção anterior alta do recto': ['0DTP?ZZ'], 'Resseção anterior baixa do recto': ['0DTP?ZZ'], 'Resseção ultrabaixa com anastomose coloanal': ['0DTP?ZZ'],
  'Amputação abdominoperineal': ['0DTP?ZZ', '0DTQ0ZZ'], 'Operação de Hartmann': ['0DTN?ZZ'], 'Excisão local transanal (TAMIS/TEM)': ['0DBP8ZZ'],
  'Encerramento de ileostomia': ['0DQB0ZZ'], 'Ileostomia de derivação': ['0D1B?Z4'], 'Colostomia de derivação': ['0D1N?Z4'],
  'Laparoscopia / laparotomia exploradora': ['0WJG?ZZ']
};
const PCS_ESTOMA = { 'Ileostomia de proteção': '0D1B?Z4', 'Ileostomia terminal': '0D1B?Z4', 'Colostomia terminal': '0D1N?Z4', 'Colostomia de proteção': '0D1L?Z4' };
export function sugerirPcs(cirTipo, abordagem, convertida, estoma) {
  const ab = normAbordagem(abordagem, convertida);
  const v = ab.base === 'Aberta' || ab.convertida ? '0' : MINIMAMENTE_INVASIVA.includes(ab.base) ? '4' : null;
  const base = PCS_CIRURGIA[cirTipo];
  if (!base || (v === null && base.some((c) => c.includes('?')))) return [];
  const codes = base.map((c) => c.replace('?', v));
  const est = PCS_ESTOMA[estoma];
  if (est && v !== null && !/ostomia de deriva/.test(cirTipo)) codes.push(est.replace('?', v));
  if (ab.base === 'Robótica') codes.push('8E0W4CZ');
  return [...new Set(codes)].map((c) => ({ c, d: pcsDescricao(c) }));
}
export const ANASTOMOSE = ['Sem anastomose', 'Ileocólica', 'Colocólica', 'Colorretal', 'Coloanal', 'Ileorretal', 'Ileoanal (bolsa)', 'Outra'];
export const ANAST_TECNICA = ['Mecânica', 'Manual'];
export const ANAST_CONFIG = ['Término-terminal', 'Látero-lateral', 'Término-lateral', 'Látero-terminal'];
export const ESTOMA = ['Nenhum', 'Ileostomia de proteção', 'Colostomia de proteção', 'Colostomia terminal', 'Ileostomia terminal', 'Outro'];
export const CLAVIEN = ['0', 'I', 'II', 'IIIa', 'IIIb', 'IVa', 'IVb', 'V'];
export const CLAVIEN_LABEL = { '0': 'Sem complicações', I: 'I', II: 'II', IIIa: 'IIIa', IIIb: 'IIIb', IVa: 'IVa', IVb: 'IVb', V: 'V (óbito)' };
export const clavienGrave = (c) => ['IIIa', 'IIIb', 'IVa', 'IVb', 'V'].includes(c);

// ── Complicações como eventos, com Clavien-Dindo automático ─────────────────
// Cada complicação tem tratamentos possíveis; o tratamento define o grau de Clavien-Dindo
// (Dindo et al., 2004; Clavien et al., 2009). O grau do doente é o mais alto das complicações.
// Flags: isrec (grau ISREC da deiscência), drenagem (drenagem por radiologia), reop (reintervenção
// cirúrgica), transfusao (transfusão de concentrado eritrocitário).
export const CD_ORDEM = ['0', 'I', 'II', 'IIIa', 'IIIb', 'IVa', 'IVb', 'V'];
const OP = 'Reoperação';
export const COMP_CAT = [
  { key: 'deiscencia', grupo: 'Cirúrgica', label: 'Deiscência anastomótica', anast: true, trat: [
    ['Sem alteração do tratamento', 'I', { isrec: 'A' }], ['Antibioterapia', 'II', { isrec: 'B' }],
    ['Drenagem percutânea guiada por imagem', 'IIIa', { isrec: 'B', drenagem: true }], ['Drenagem ou terapêutica endoscópica/transanal sem anestesia geral', 'IIIa', { isrec: 'B' }],
    ['Terapêutica endoscópica/transanal sob anestesia geral (p. ex., EndoVAC)', 'IIIb', { isrec: 'B' }],
    [OP, 'IIIb', { isrec: 'C', reop: true }], [OP + ' com disfunção de um órgão (UCI)', 'IVa', { isrec: 'C', reop: true }], [OP + ' com disfunção multiorgânica', 'IVb', { isrec: 'C', reop: true }]] },
  { key: 'colecao', grupo: 'Cirúrgica', label: 'Coleção / abcesso intra-abdominal ou pélvico', trat: [
    ['Antibioterapia', 'II'], ['Drenagem percutânea guiada por imagem', 'IIIa', { drenagem: true }], ['Drenagem endoscópica ou transanal sem anestesia geral', 'IIIa'], ['Drenagem cirúrgica', 'IIIb', { reop: true }]] },
  { key: 'infecaoFerida', grupo: 'Cirúrgica', label: 'Infeção da ferida operatória', trat: [
    ['Abertura da ferida à cabeceira / pensos', 'I'], ['Antibioterapia', 'II'], ['Desbridamento ou pressão negativa sob anestesia local', 'IIIa'], ['Desbridamento no bloco (anestesia geral)', 'IIIb', { reop: true }]] },
  { key: 'evisceracao', grupo: 'Cirúrgica', label: 'Evisceração / deiscência da aponevrose', trat: [['Tratamento conservador', 'I'], [OP, 'IIIb', { reop: true }]] },
  { key: 'hemorragia', grupo: 'Cirúrgica', label: 'Hemorragia (intraluminal ou intra-abdominal)', trat: [
    ['Sem tratamento específico', 'I'], ['Transfusão', 'II', { transfusao: true }], ['Hemostase endoscópica ou angioembolização', 'IIIa'], [OP, 'IIIb', { reop: true }]] },
  { key: 'ileo', grupo: 'Cirúrgica', label: 'Íleo prolongado / suboclusão', trat: [['Pausa alimentar e/ou sonda nasogástrica', 'I'], ['Nutrição parentérica', 'II'], [OP, 'IIIb', { reop: true }]] },
  { key: 'estoma', grupo: 'Cirúrgica', label: 'Complicação do estoma (isquemia, retração, alto débito)', trat: [
    ['Tratamento conservador', 'I'], ['Terapêutica farmacológica (p. ex., loperamida)', 'II'], ['Revisão do estoma no bloco', 'IIIb', { reop: true }]] },
  { key: 'lesaoOrgao', grupo: 'Cirúrgica', label: 'Lesão de órgão (ureter, bexiga, intestino…) no pós-operatório', trat: [
    ['Tratamento conservador', 'I'], ['Tratamento endoscópico ou percutâneo (stent, nefrostomia)', 'IIIa'], [OP, 'IIIb', { reop: true }]] },
  { key: 'retencao', grupo: 'Cirúrgica', label: 'Retenção urinária', trat: [['Algaliação', 'I'], ['Terapêutica farmacológica', 'II']] },
  { key: 'lra', grupo: 'Médica', label: 'Lesão renal aguda', trat: [['Fluidoterapia / ajuste da medicação', 'I'], ['Diálise ou hemofiltração', 'IVa']] },
  { key: 'pneumonia', grupo: 'Médica', label: 'Pneumonia / infeção respiratória', trat: [['Antibioterapia', 'II'], ['Ventilação (VNI ou invasiva) / UCI', 'IVa']] },
  { key: 'respiratoria', grupo: 'Médica', label: 'Insuficiência respiratória não infecciosa (atelectasia, derrame)', trat: [
    ['Oxigenoterapia / cinesiterapia', 'I'], ['Toracocentese ou drenagem torácica', 'IIIa'], ['Ventilação (VNI ou invasiva) / UCI', 'IVa']] },
  { key: 'itu', grupo: 'Médica', label: 'Infeção urinária', trat: [['Antibioterapia', 'II']] },
  { key: 'bacteriemia', grupo: 'Médica', label: 'Bacteriemia / infeção de cateter', trat: [['Antibioterapia', 'II'], ['Disfunção de órgão (UCI)', 'IVa']] },
  { key: 'cdif', grupo: 'Médica', label: 'Colite a Clostridioides difficile', trat: [['Antibioterapia', 'II'], ['Colectomia', 'IIIb', { reop: true }], ['Disfunção de órgão (UCI)', 'IVa']] },
  { key: 'sepsis', grupo: 'Médica', label: 'Sépsis / choque séptico de outra origem', trat: [['Disfunção de um órgão (UCI)', 'IVa'], ['Disfunção multiorgânica', 'IVb']] },
  { key: 'tev', grupo: 'Médica', label: 'Tromboembolismo venoso (TVP / TEP)', trat: [['Anticoagulação', 'II'], ['TEP com instabilidade / UCI', 'IVa']] },
  { key: 'cardiaca', grupo: 'Médica', label: 'Complicação cardíaca (arritmia, SCA, insuficiência cardíaca)', trat: [
    ['Terapêutica farmacológica', 'II'], ['Cardioversão elétrica ou cateterismo', 'IIIa'], ['UCI', 'IVa']] },
  { key: 'avc', grupo: 'Médica', label: 'AVC / AIT', trat: [['AIT, tratamento médico', 'II'], ['AVC isquémico ou hemorrágico', 'IVa']] },
  { key: 'delirium', grupo: 'Médica', label: 'Delirium / confusão aguda', trat: [['Medidas não farmacológicas', 'I'], ['Antipsicótico', 'II']] },
  { key: 'outra', grupo: 'Outra', label: 'Outra complicação', livre: true, trat: [
    ['Sem tratamento (desvio do normal)', 'I'], ['Terapêutica farmacológica, transfusão ou nutrição parentérica', 'II'], ['Intervenção sem anestesia geral', 'IIIa'],
    ['Intervenção sob anestesia geral', 'IIIb'], ['Disfunção de um órgão (UCI)', 'IVa'], ['Disfunção multiorgânica', 'IVb']] }
];
export const compCat = (k) => COMP_CAT.find((c) => c.key === k);
export const COMP_RAPIDAS = ['deiscencia', 'colecao', 'infecaoFerida', 'ileo', 'hemorragia', 'lra', 'pneumonia', 'itu', 'outra'];
export const cdMaior = (a, b) => (CD_ORDEM.indexOf(b) > CD_ORDEM.indexOf(a) ? b : a);
// Grau de uma complicação (null se ainda não tem tratamento).
export function cdEvento(ev) {
  if (!ev) return null;
  if (ev.obito) return 'V';
  const t = (compCat(ev.tipo)?.trat || []).find((x) => x[0] === ev.tratamento);
  return t ? t[1] : null;
}
export const flagsEvento = (ev) => ((compCat(ev.tipo)?.trat || []).find((x) => x[0] === ev.tratamento) || [])[2] || {};
export const nomeEvento = (ev) => (ev.tipo === 'outra' && ev.notas ? ev.notas : compCat(ev.tipo)?.label || ev.tipo);
export const curtoEvento = (ev) => (ev.tipo === 'outra' && ev.notas ? ev.notas : (compCat(ev.tipo)?.label || ev.tipo).split(/ [\/(]/)[0]);
// Comprehensive Complication Index (Slankamenac et al., 2013): √(Σ pesos) / 2; óbito = 100.
export const CCI_PESO = { I: 300, II: 1750, IIIa: 2750, IIIb: 4550, IVa: 7200, IVb: 8550, V: 10000 };
export function cciDe(graus) {
  if (graus.includes('V')) return 100;
  const soma = graus.reduce((n, g) => n + (CCI_PESO[g] || 0), 0);
  return Math.min(100, Math.round((Math.sqrt(soma) / 2) * 10) / 10);
}

export const COMPLICACOES = [
  { key: 'compDeiscencia', label: 'Deiscência anastomótica', curto: 'Deiscência' },
  { key: 'compInfecao', label: 'Infeção da ferida operatória', curto: 'Infeção ferida' },
  { key: 'compHemorragia', label: 'Hemorragia', curto: 'Hemorragia' },
  { key: 'compReintervencao', label: 'Reintervenção cirúrgica', curto: 'Reintervenção' },
  { key: 'compDrenagem', label: 'Drenagem de coleção por radiologia', curto: 'Drenagem radiológica' }
];
export const temComplicacao = (o) => COMPLICACOES.some((c) => o[c.key]) || !!(o.compOutras || '').trim();

// ── Histologia ───────────────────────────────────────────────────────────────
export const T_OPC = ['TX', 'T0', 'Tis', 'T1', 'T2', 'T3', 'T4a', 'T4b'];
export const N_OPC = ['NX', 'N0', 'N1a', 'N1b', 'N1c', 'N2a', 'N2b'];
export const M_OPC = ['M0', 'M1a', 'M1b', 'M1c'];
export const CT_OPC = ['cTX', 'cT0', 'cTis', 'cT1', 'cT2', 'cT3', 'cT4a', 'cT4b'];
export const CN_OPC = ['cNX', 'cN0', 'cN1', 'cN2'];
export const CM_OPC = ['cM0', 'cM1a', 'cM1b', 'cM1c'];
export const TIPO_HISTO = ['Adenocarcinoma', 'Adenocarcinoma mucinoso', 'Carcinoma de células em anel de sinete', 'Carcinoma epidermoide', 'Adenoma (sem invasão)', 'Sem neoplasia residual', 'Outro'];
export const GRAU = ['Baixo grau (G1–G2)', 'Alto grau (G3)'];
export const RADICALIDADE = ['R0', 'R1', 'R2'];
export const MESOS = ['Completo', 'Quase completo', 'Incompleto'];
export const TRG = ['0 (resposta completa)', '1 (quase completa)', '2 (parcial)', '3 (fraca ou ausente)'];
export const MMR = ['pMMR (estável)', 'dMMR (instável)', 'Não avaliado'];
export const SIM_NAO = ['Sim', 'Não'];

const tNum = (t) => String(t || '').replace(/^[a-z]+/, '');

// Estádio AJCC 8.ª edição para carcinoma do cólon e recto (não se aplica ao canal anal).
export function estadioTNM(T, N, M) {
  const t = tNum(T), n = tNum(N), m = tNum(M);
  if (/^M1a/.test(m)) return 'IVA';
  if (/^M1b/.test(m)) return 'IVB';
  if (/^M1c/.test(m)) return 'IVC';
  if (/^M1/.test(m)) return 'IV';
  if (!t || !n || t === 'TX' || n === 'NX') return '';
  const n0 = n === 'N0', n1 = /^N1/.test(n), n2a = n === 'N2a' || n === 'N2', n2b = n === 'N2b';
  const tt = t === 'T0' || t === 'Tis' ? (n0 ? t : 'T1') : t;
  if (n0) {
    if (tt === 'T0' || tt === 'Tis') return '0';
    if (tt === 'T1' || tt === 'T2') return 'I';
    if (tt === 'T3') return 'IIA';
    if (tt === 'T4a' || tt === 'T4') return 'IIB';
    if (tt === 'T4b') return 'IIC';
  }
  if (n1) {
    if (tt === 'T1' || tt === 'T2') return 'IIIA';
    if (tt === 'T3' || tt === 'T4a' || tt === 'T4') return 'IIIB';
    if (tt === 'T4b') return 'IIIC';
  }
  if (n2a) {
    if (tt === 'T1') return 'IIIA';
    if (tt === 'T2' || tt === 'T3') return 'IIIB';
    if (tt === 'T4a' || tt === 'T4' || tt === 'T4b') return 'IIIC';
  }
  if (n2b) {
    if (tt === 'T1' || tt === 'T2') return 'IIIB';
    return 'IIIC';
  }
  return '';
}

// Grupo largo do estádio, para filtros e estatística.
export function grupoEstadio(e) {
  if (!e) return '';
  if (e === '0') return '0';
  if (e.startsWith('IV')) return 'IV';
  if (e.startsWith('III')) return 'III';
  if (e.startsWith('II')) return 'II';
  if (e.startsWith('I')) return 'I';
  return '';
}

// ── Neoadjuvância ───────────────────────────────────────────────────────────
export const RT_TIPO = ['Curta (5 × 5 Gy)', 'Longa (QRT, 50,4 Gy em 28 fr.)', 'Longa (QRT, 45 Gy em 25 fr.)', 'Outra'];
export const RT_DOSE = { 'Curta (5 × 5 Gy)': ['25', '5'], 'Longa (QRT, 50,4 Gy em 28 fr.)': ['50.4', '28'], 'Longa (QRT, 45 Gy em 25 fr.)': ['45', '25'] };
export const QT_ESQUEMA = ['Capecitabina (concomitante)', '5-FU (concomitante)', 'CAPOX', 'FOLFOX', 'FOLFIRINOX', 'Outro'];
export const RESPOSTA = ['Completa (cCR)', 'Quase completa', 'Parcial', 'Sem resposta', 'Progressão'];
export const MRF = ['Livre', 'Ameaçada (≤ 1 mm)', 'Invadida'];
export const MRTRG = ['1', '2', '3', '4', '5'];

// ── Follow-up ───────────────────────────────────────────────────────────────
export const STATUS_FU = ['Vivo sem doença', 'Vivo com doença', 'Falecido', 'Perdido para follow-up'];
export const LOCAL_METS = ['Fígado', 'Pulmão', 'Peritoneu', 'Gânglios à distância', 'Osso', 'Cérebro', 'Outro'];
export const CAUSA_OBITO = ['Doença oncológica', 'Complicação pós-operatória', 'Outra causa', 'Desconhecida'];
export const ADJUVANCIA = ['Não indicada', 'Proposta', 'Em curso', 'Concluída', 'Recusada / não fez'];
export const ADJ_ESQUEMA = ['CAPOX', 'FOLFOX', 'Capecitabina', '5-FU/LV', 'Outro'];

// ── Leitura de texto livre antigo (para os registos feitos antes da padronização) ──
const norm = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

// Abreviaturas e termos frequentes no texto livre.
const ALIAS_DX = [[/\badenoca|\badc\b/, 'Adenocarcinoma'], [/hemorroid/, 'Doença hemorroidária'], [/diverticul/, 'Doença diverticular'], [/fistula/, 'Fístula perianal'],
  [/fissura/, 'Fissura anal'], [/abcesso|abscesso/, 'Abcesso perianal'], [/pilonidal/, 'Quisto pilonidal'], [/crohn/, 'Doença de Crohn'], [/colite ulcerosa|\bcu\b/, 'Colite ulcerosa'],
  [/prolapso/, 'Prolapso rectal'], [/condiloma/, 'Condilomas'], [/endometriose/, 'Endometriose'], [/volvo/, 'Volvo'], [/hernia paraestomal/, 'Hérnia paraestomal'],
  [/neuroendocrin|\btne\b|\bnet\b/, 'Neoplasia neuroendócrina'], [/epidermoide|pavimento/, 'Carcinoma epidermoide'], [/\bgist\b/, 'GIST / outro tumor']];
const ALIAS_CIR = [[/\brab\b/, 'Resseção anterior baixa do recto'], [/\braa\b/, 'Resseção anterior alta do recto'], [/\baap\b|\bmiles\b/, 'Amputação abdominoperineal'],
  [/\bhcd\b|\bhd\b/, 'Hemicolectomia direita'], [/\bhce\b|\bhe\b/, 'Hemicolectomia esquerda'], [/hartmann/, 'Operação de Hartmann'], [/tamis|\btem\b/, 'Excisão local transanal (TAMIS/TEM)'],
  [/milligan|ferguson/, 'Hemorroidectomia'], [/thd|desarterializ|longo\b|hemorroidopexia/, 'Hemorroidopexia / desarterialização'], [/encerramento de ileo|reconstrucao de ileo/, 'Encerramento de ileostomia'], [/\bseton\b|sedenho/, 'Colocação de seton']];
const porAlias = (t, aliases, tipos) => aliases.find(([re, v]) => re.test(t) && tipos.includes(v))?.[1] || '';

export function lerDiagnostico(texto, tipos) {
  const t = norm(texto);
  if (!t) return { dxTipo: '', dxLocal: '' };
  const tipo = [...tipos].filter((x) => x !== 'Outro').sort((a, b) => b.length - a.length).find((x) => t.startsWith(norm(x))) || porAlias(t, ALIAS_DX, tipos);
  if (!tipo) return { dxTipo: '', dxLocal: '' };
  const resto = t.startsWith(norm(tipo)) ? t.slice(norm(tipo).length) : t;
  const local = Object.entries(DO_LOCAL).sort((a, b) => b[1].length - a[1].length).find(([, frase]) => resto.includes(norm(frase)))?.[0]
    || [...TODOS_SEGMENTOS].sort((a, b) => b.length - a.length).find((s) => resto.includes(norm(s))) || '';
  return { dxTipo: tipo, dxLocal: local };
}

export function lerCirurgia(texto, tipos) {
  const t = norm(texto);
  if (!t) return { cirTipo: '', abordagem: '', convertida: false };
  const tipo = [...tipos].filter((x) => x !== 'Outra').sort((a, b) => b.length - a.length).find((x) => t.startsWith(norm(x))) || porAlias(t, ALIAS_CIR, tipos);
  const abordagem = /robotic|\brob\b/.test(t) ? 'Robótica' : /laparoscop|\blap\b|\blpc\b/.test(t) ? 'Laparoscópica' : /abert|laparotom/.test(t) ? 'Aberta' : /transanal|perineal|tamis/.test(t) ? 'Transanal / perineal' : '';
  return { cirTipo: tipo, abordagem, convertida: /convertid/.test(t) };
}

// ── Condição do doente (ficha) ──────────────────────────────────────────────
export const ECOG = [
  { value: '0', label: '0 — atividade normal' }, { value: '1', label: '1 — sintomas, mas ambulatório' },
  { value: '2', label: '2 — acamado < 50 % do dia' }, { value: '3', label: '3 — acamado > 50 % do dia' }, { value: '4', label: '4 — totalmente dependente' }
];
export const ANTICOAG = ['Não', 'Antiagregante (1 fármaco)', 'Dupla antiagregação', 'Anticoagulante (varfarina/acenocumarol)', 'Anticoagulante (DOAC)'];
export const TABAGISMO = ['Nunca fumou', 'Ex-fumador', 'Fumador'];
export const APRESENTACAO = ['Eletiva', 'Oclusão', 'Oclusão com stent como ponte', 'Perfuração', 'Hemorragia', 'Outra urgente'];
export const apresentacaoUrgente = (a) => !!a && a !== 'Eletiva';
export const RAS = ['Não mutado (wild-type)', 'KRAS mutado', 'NRAS mutado', 'Não avaliado'];
export const BRAF = ['Não mutado', 'BRAF V600E mutado', 'Não avaliado'];
export const GL_LATERAIS = ['Não', 'Sim, eixo curto < 7 mm', 'Sim, eixo curto ≥ 7 mm'];

// Índice de comorbilidade de Charlson (versão original, com pontos pela idade).
// O cancro colorretal atual não conta como «tumor».
export const CHARLSON = [
  { key: 'enfarte', label: 'Enfarte do miocárdio', p: 1 }, { key: 'icc', label: 'Insuficiência cardíaca', p: 1 },
  { key: 'dap', label: 'Doença arterial periférica', p: 1 }, { key: 'avc', label: 'Doença cerebrovascular (AVC/AIT)', p: 1 },
  { key: 'demencia', label: 'Demência', p: 1 }, { key: 'dpoc', label: 'Doença pulmonar crónica', p: 1 },
  { key: 'conjuntivo', label: 'Doença do tecido conjuntivo', p: 1 }, { key: 'ulcera', label: 'Úlcera péptica', p: 1 },
  { key: 'figadoLigeira', label: 'Doença hepática ligeira', p: 1, grupo: 'figado' }, { key: 'diabetes', label: 'Diabetes sem lesão de órgão-alvo', p: 1, grupo: 'diabetes' },
  { key: 'hemiplegia', label: 'Hemiplegia', p: 2 }, { key: 'renal', label: 'Doença renal moderada a grave', p: 2 },
  { key: 'diabetesLesao', label: 'Diabetes com lesão de órgão-alvo', p: 2, grupo: 'diabetes' }, { key: 'tumor', label: 'Outro tumor (últimos 5 anos)', p: 2, grupo: 'tumor' },
  { key: 'leucemia', label: 'Leucemia', p: 2 }, { key: 'linfoma', label: 'Linfoma', p: 2 },
  { key: 'figadoGrave', label: 'Doença hepática moderada a grave', p: 3, grupo: 'figado' },
  { key: 'tumorMet', label: 'Outro tumor sólido metastizado', p: 6, grupo: 'tumor' }, { key: 'sida', label: 'SIDA', p: 6 }
];
export function charlsonScore(chaves = [], idade = null) {
  const sel = CHARLSON.filter((c) => chaves.includes(c.key));
  const porGrupo = {};
  let total = 0;
  for (const c of sel) {
    if (c.grupo) porGrupo[c.grupo] = Math.max(porGrupo[c.grupo] || 0, c.p);
    else total += c.p;
  }
  total += Object.values(porGrupo).reduce((a, b) => a + b, 0);
  const i = Number(idade);
  const idadePts = !i ? 0 : i >= 80 ? 4 : i >= 70 ? 3 : i >= 60 ? 2 : i >= 50 ? 1 : 0;
  return { comorbilidades: total, ajustado: total + idadePts, idadePts };
}

export function imc(peso, altura) {
  const p = Number(String(peso || '').replace(',', '.')), a = Number(String(altura || '').replace(',', '.'));
  if (!p || !a) return null;
  const m = a > 3 ? a / 100 : a;
  return Math.round((p / (m * m)) * 10) / 10;
}
export const classeImc = (v) => (v === null ? '' : v < 18.5 ? 'baixo peso' : v < 25 ? 'normal' : v < 30 ? 'excesso de peso' : v < 35 ? 'obesidade grau I' : v < 40 ? 'obesidade grau II' : 'obesidade grau III');

// ── Cirurgia ────────────────────────────────────────────────────────────────
export const ISREC = [
  { value: 'A', label: 'A — sem alteração do tratamento' },
  { value: 'B', label: 'B — tratamento ativo sem reoperação (antibiótico, drenagem)' },
  { value: 'C', label: 'C — reoperação' }
];
export const PERFURACAO = ['Não', 'Perfuração do tumor', 'Perfuração da peça (fora do tumor)'];
export const ESTOMA_PROTECAO = ['Ileostomia de proteção', 'Colostomia de proteção'];
export const RECONSTRUCAO = ['Encerramento de ileostomia', 'Encerramento de colostomia', 'Reconstrução do trânsito após Hartmann'];

// ── Histologia ──────────────────────────────────────────────────────────────
export const BUDDING = ['Bd1 (baixo)', 'Bd2 (intermédio)', 'Bd3 (alto)'];

// ── Neoadjuvância ───────────────────────────────────────────────────────────
export const CUMPRIMENTO = ['Completa como planeado', 'Completa com redução de dose ou atraso', 'Interrompida'];
export const TOXICIDADE = ['Sem toxicidade relevante', 'Grau 1–2', 'Grau 3', 'Grau 4', 'Grau 5 (óbito)'];

// ── Follow-up ───────────────────────────────────────────────────────────────
export const WW_RESGATE = ['Cirurgia de resgate (TME ou AAP)', 'Excisão local', 'Quimioterapia e/ou radioterapia', 'Sem tratamento ativo'];
export const TRAT_RECIDIVA = ['Cirurgia com intenção curativa', 'Ablação ou radioterapia local', 'Quimioterapia (± cirurgia depois)', 'Quimioterapia paliativa', 'Cuidados de suporte', 'Outro'];

// Low Anterior Resection Syndrome score (Emmertsen & Laurberg, 2012). 0–20 sem LARS; 21–29 LARS minor; 30–42 LARS major.
export const LARS = [
  { key: 'gases', pergunta: 'Já teve perda involuntária de gases?', opcoes: [['Não, nunca', 0], ['Sim, menos de 1 vez por semana', 4], ['Sim, pelo menos 1 vez por semana', 7]] },
  { key: 'liquidas', pergunta: 'Já teve perda involuntária de fezes líquidas?', opcoes: [['Não, nunca', 0], ['Sim, menos de 1 vez por semana', 3], ['Sim, pelo menos 1 vez por semana', 3]] },
  { key: 'frequencia', pergunta: 'Quantas vezes evacua por dia?', opcoes: [['Mais de 7 vezes por dia (24 h)', 4], ['4 a 7 vezes por dia', 2], ['1 a 3 vezes por dia', 0], ['Menos de 1 vez por dia', 5]] },
  { key: 'fracionamento', pergunta: 'Tem de voltar a evacuar menos de 1 hora depois da última vez?', opcoes: [['Não, nunca', 0], ['Sim, menos de 1 vez por semana', 9], ['Sim, pelo menos 1 vez por semana', 11]] },
  { key: 'urgencia', pergunta: 'Tem uma vontade tão urgente de evacuar que precisa de correr para a casa de banho?', opcoes: [['Não, nunca', 0], ['Sim, menos de 1 vez por semana', 11], ['Sim, pelo menos 1 vez por semana', 16]] }
];
export function larsPontos(resp = {}) {
  let total = 0;
  for (const q of LARS) {
    const i = resp[q.key];
    if (i === undefined || i === null || i === '') return null;
    total += q.opcoes[Number(i)]?.[1] ?? 0;
  }
  return total;
}
export const larsCategoria = (s) => (s === null || s === undefined || s === '' ? '' : Number(s) <= 20 ? 'Sem LARS' : Number(s) <= 29 ? 'LARS minor' : 'LARS major');
