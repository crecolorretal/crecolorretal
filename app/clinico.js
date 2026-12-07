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
  ['0DTF4ZZ', 'Hemicolectomia direita — laparoscópica'], ['0DTF0ZZ', 'Hemicolectomia direita — aberta'],
  ['0DTL4ZZ', 'Colectomia transversa — laparoscópica'], ['0DTL0ZZ', 'Colectomia transversa — aberta'],
  ['0DTG4ZZ', 'Hemicolectomia esquerda — laparoscópica'], ['0DTG0ZZ', 'Hemicolectomia esquerda — aberta'],
  ['0DTM4ZZ', 'Resseção do cólon descendente — laparoscópica'], ['0DTM0ZZ', 'Resseção do cólon descendente — aberta'],
  ['0DTN4ZZ', 'Sigmoidectomia — laparoscópica'], ['0DTN0ZZ', 'Sigmoidectomia — aberta'],
  ['0DTH4ZZ', 'Resseção do cego — laparoscópica'], ['0DTH0ZZ', 'Resseção do cego — aberta'],
  ['0DTE4ZZ', 'Colectomia total — laparoscópica'], ['0DTE0ZZ', 'Colectomia total — aberta'],
  ['0DTP4ZZ', 'Resseção do recto — laparoscópica'], ['0DTP0ZZ', 'Resseção do recto — aberta'],
  ['0DTQ0ZZ', 'Resseção do ânus (tempo perineal da amputação abdominoperineal)'],
  ['0DBP8ZZ', 'Excisão local transanal do recto (TAMIS/TEM)'], ['0DBP0ZZ', 'Excisão do recto — aberta'],
  ['0D1B4Z4', 'Ileostomia — laparoscópica'], ['0D1B0Z4', 'Ileostomia — aberta'],
  ['0D1L4Z4', 'Colostomia transversa — laparoscópica'], ['0D1L0Z4', 'Colostomia transversa — aberta'],
  ['0D1M4Z4', 'Colostomia descendente — laparoscópica'], ['0D1M0Z4', 'Colostomia descendente — aberta'],
  ['0D1N4Z4', 'Colostomia sigmoide (terminal) — laparoscópica'], ['0D1N0Z4', 'Colostomia sigmoide (terminal) — aberta'],
  ['0DQB0ZZ', 'Reparação do íleo — aberta (ex.: encerramento de ileostomia)'],
  ['8E0W4CZ', 'Procedimento assistido por robô (código adicional)'],
  ['0WJG4ZZ', 'Laparoscopia exploradora'], ['0WJG0ZZ', 'Laparotomia exploradora'],
  ['0W9G0ZZ', 'Drenagem da cavidade peritoneal — aberta'], ['0W9G4ZZ', 'Drenagem da cavidade peritoneal — laparoscópica'],
  ['0W9G30Z', 'Drenagem percutânea da cavidade peritoneal com dreno (radiologia)'], ['0W9G3ZZ', 'Drenagem percutânea da cavidade peritoneal (radiologia)'],
  ['0W3P0ZZ', 'Controlo de hemorragia do tubo digestivo — aberta'], ['0W3P4ZZ', 'Controlo de hemorragia do tubo digestivo — laparoscópica'],
  ['0WQF0ZZ', 'Reparação da parede abdominal (ex.: evisceração)']
];

// ICD-10-PCS: 7 caracteres, dígitos e letras exceto O e I.
export const pcsValido = (c) => /^[0-9A-HJ-NP-Z]{7}$/.test(String(c || '').toUpperCase());
export const pcsDescricao = (c) => PCS_FREQUENTES.find(([k]) => k === String(c || '').toUpperCase())?.[1] || '';
export const pcsTexto = (arr) => (arr || []).map((p) => p.c).join(', ');

// ── Registo operatório ───────────────────────────────────────────────────────
export const ASA = ['I', 'II', 'III', 'IV', 'V'];
export const ABORDAGEM = ['Laparoscópica', 'Laparoscópica convertida', 'Robótica', 'Aberta', 'Transanal (TaTME)', 'Transanal local (TAMIS/TEM)', 'Perineal'];
export const ANASTOMOSE = ['Sem anastomose', 'Ileocólica', 'Colocólica', 'Colorretal', 'Coloanal', 'Ileorretal', 'Ileoanal (bolsa)', 'Outra'];
export const ANAST_TECNICA = ['Mecânica', 'Manual'];
export const ANAST_CONFIG = ['Término-terminal', 'Látero-lateral', 'Término-lateral', 'Látero-terminal'];
export const ESTOMA = ['Nenhum', 'Ileostomia de proteção', 'Colostomia de proteção', 'Colostomia terminal', 'Ileostomia terminal', 'Outro'];
export const CLAVIEN = ['0', 'I', 'II', 'IIIa', 'IIIb', 'IVa', 'IVb', 'V'];
export const CLAVIEN_LABEL = { '0': 'Sem complicações', I: 'I', II: 'II', IIIa: 'IIIa', IIIb: 'IIIb', IVa: 'IVa', IVb: 'IVb', V: 'V (óbito)' };
export const clavienGrave = (c) => ['IIIa', 'IIIb', 'IVa', 'IVb', 'V'].includes(c);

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
