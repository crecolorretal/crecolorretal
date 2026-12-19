import { SEGMENTOS, estadioTNM, PCS_FREQUENTES, compDiagnostico, compCirurgia, LARS } from './clinico.js';
import { feriadoDe } from './dates.js';

// Valores iniciais. Tudo isto é editável em Definições dentro da app.

export const COLLECTIONS = ['doentes', 'estudo', 'exames', 'rgo', 'lista', 'salas', 'operados', 'neoadj', 'followup', 'tarefas', 'adiamentos', 'pessoas', 'textos', 'internamento', 'reunioes', 'config'];

export const TIPO_SALA_LABEL = { M: 'Manhã', T: 'Tarde', MT: 'Dia inteiro' };

export const ACOES_DECISAO = {
  concluir: 'Fechar discussão',
  lista: 'Inscrever na lista de espera',
  neoadj: 'Iniciar seguimento de neoadjuvância',
  remarcar: 'Voltar a discutir noutra data',
  estudo: 'Voltar à Consulta (pedir exames)',
  oncologia: 'Consulta de Oncologia + follow-up',
  followup: 'Passar a follow-up',
  watchwait: 'Watch & wait (vigilância ativa)'
};

// Itens acrescentados em versões novas: entram nas listas mesmo que já tenham sido editadas em Definições.
// Muda a cada atualização entregue: aparece no fundo do menu e no ecrã de entrada.
export const VERSAO_APP = '19/12/2026 · 2';

export const NOVOS_ITENS = {
  decisao: ['Oncologia (adjuvância)', 'Follow-up', 'Watch & wait'],
  tipoExame: ['Retoscopia / colonoscopia'],
  origemEstudo: ['Reunião de grupo']
};

const INFO_DOMICILIO = `<p><strong>No dia antes da cirurgia</strong></p>
<ul>
<li>Faça a preparação intestinal de acordo com o folheto que lhe foi entregue.</li>
<li>Prevenção de tromboses: [indicar fármaco, dose e hora segundo o protocolo do serviço].</li>
<li>Antibiótico oral: [indicar segundo o protocolo do serviço ou remover esta linha].</li>
</ul>
<p><strong>No dia da cirurgia</strong></p>
<ul>
<li>Apresente-se em jejum, à hora indicada pelo secretariado.</li>
<li>Traga a lista da medicação habitual e os exames que tiver em casa.</li>
</ul>
<p>Em caso de dúvida contacte o secretariado do serviço.</p>`;

export function defaultConfig() {
  return {
    id: 'config',
    equipa: 'Cirurgia Colorretal',
    servico: 'Serviço de Cirurgia Geral',
    hospital: 'Hospital Garcia de Orta',
    cidade: 'Almada',
    logo: '',
    rgoWeekday: 5,
    // Reuniões de grupo (ROD): marcadas sozinhas no calendário, todas as semanas, exceto feriados.
    rod: { automatico: true, weekday: 5, hora: '12:00', local: '', inicio: '2026-01-01', semanas: 52, municipal: '06-24' },
    preopWeekday: 5,
    preopSemanas: 4,
    consultaWeekday: 4,
    vale: { dias: 135, alertaNormal: 90, alertaPrioritario: 20 },
    estudo: { alertaExameDias: 21, alertaTotalDias: 42, paraGrupo: 'pormarcar' },
    followup: { alertaMeses: 6 },
    neoadj: { tntSemanas: 4, consultaSemanas: 6, reestadiamentoSemanas: 8, preopSemanas: 9, cirurgiaMinSemanas: 10, cirurgiaMaxSemanas: 12 },
    choices: {
      tipoPatologia: ['Cólon', 'Recto', 'Canal anal', 'Proctologia', 'Parede abdominal', 'Outra'],
      dxTipo: ['Adenocarcinoma', 'Adenoma / pólipo não ressecável por endoscopia', 'Neoplasia neuroendócrina', 'Carcinoma epidermoide', 'GIST / outro tumor',
        'Recidiva / metástase de cancro colorretal', 'Doença diverticular', 'Doença de Crohn', 'Colite ulcerosa', 'Endometriose', 'Volvo', 'Estoma para reconstrução de trânsito',
        'Doença hemorroidária', 'Fístula perianal', 'Fissura anal', 'Abcesso perianal', 'Prolapso rectal', 'Quisto pilonidal', 'Condilomas', 'Hérnia paraestomal', 'Outro'],
      cirurgiaTipo: ['Hemicolectomia direita', 'Hemicolectomia direita alargada', 'Colectomia transversa', 'Hemicolectomia esquerda', 'Sigmoidectomia', 'Colectomia segmentar',
        'Colectomia total', 'Proctocolectomia total', 'Resseção anterior alta do recto', 'Resseção anterior baixa do recto', 'Resseção ultrabaixa com anastomose coloanal',
        'Amputação abdominoperineal', 'Operação de Hartmann', 'Reconstrução do trânsito após Hartmann', 'Encerramento de ileostomia', 'Encerramento de colostomia', 'Ileostomia de derivação',
        'Colostomia de derivação', 'Excisão local transanal (TAMIS/TEM)', 'Exenteração pélvica', 'Laparoscopia / laparotomia exploradora', 'Correção de hérnia paraestomal',
        'Hemorroidectomia', 'Hemorroidopexia / desarterialização', 'Fistulotomia', 'Colocação de seton', 'Retalho de avanço', 'Esfincterotomia lateral interna',
        'Drenagem de abcesso perianal', 'Exérese de quisto pilonidal', 'Exérese de condilomas', 'Reparação de prolapso rectal', 'Outra'],
      tipoExame: ['Colonoscopia (com biópsias)', 'Análises e marcadores (CEA)', 'Revisão de lâminas', 'TC TAP', 'RM pélvica', 'Consentimento', 'LIC', 'Retoscopia / colonoscopia', 'Ecoendoscopia retal', 'Colonografia por TC', 'PET-TC', 'Avaliação cardiológica', 'Outro'],
      motivoConsulta: ['Rectorragias', 'Alteração do trânsito intestinal', 'Anemia ferropénica', 'PSOF positiva (rastreio)', 'Lesão em colonoscopia', 'Achado em TC', 'Dor abdominal', 'Emagrecimento', 'Tenesmo / dor anal', 'Suboclusão / oclusão'],
      origemEstudo: ['Consulta externa', 'Reunião de grupo', 'Rastreio (PSOF)', 'Centro de saúde', 'Gastrenterologia', 'Urgência', 'Outro hospital', 'Outra'],
      tipoAdmissao: ['Convencional', 'Ambulatório'],
      prioridade: ['Normal', 'Prioritário', 'Muito prioritário'],
      estadoLIC: ['Ativa', 'Sem LIC', 'Transferido (vale)', 'Readmitido'],
      tipoRgo: ['1.ª discussão', 'Pós-operatório', 'Remarcação', 'Pós-neoadjuvância', 'Recidiva', 'Outro'],
      decisao: ['Cirurgia', 'Neoadjuvância', 'Exames', 'Remarcar', 'Oncologia (adjuvância)', 'Follow-up', 'Watch & wait', 'QT paliativa', 'Vigilância', 'Cuidados paliativos', 'Outra'],
      intuito: ['Curativo', 'Paliativo', 'Neoadjuvante', 'Adjuvante'],
      tipoNeoadj: ['TNT', 'QRT longa', 'RT curta', 'QT'],
      tipoSala: ['M', 'T', 'MT'],
      local: ['Bloco Central', 'UCA'],
      producao: ['Normal', 'Adicional'],
      motivoAdiamento: ['Falta de tempo operatório', 'Condição clínica do doente', 'Doente faltou', 'Falta de vaga (internamento/UCI)', 'Outro'],
      tipoTexto: ['Consulta', 'Recomendações', 'Consentimento', 'Relato operatório'],
      tipoPessoa: ['Especialista', 'Interno (IFE)', 'Interno (IFG)', 'Secretariado', 'Enfermagem', 'Outro'],
      enfermaria: ['Cirurgia A', 'Cirurgia B']
    },
    acoesDecisao: {
      'Cirurgia': 'lista',
      'Neoadjuvância': 'neoadj',
      'Exames': 'estudo',
      'Remarcar': 'remarcar',
      'Oncologia (adjuvância)': 'oncologia',
      'Follow-up': 'followup',
      'Vigilância': 'followup',
      'Watch & wait': 'watchwait'
    },
    intuitoNeoadj: 'Neoadjuvante',
    links: [
      { nome: 'SClínico', url: '' },
      { nome: 'Resultados de exames', url: '' },
      { nome: 'Imagiologia (PACS)', url: '' }
    ],
    prepIntestinalUrl: '',
    infoDomicilio: INFO_DOMICILIO,
    emailsExtra: '',
    // Destinatários do email com as decisões do grupo (além da conta da equipa e do secretariado).
    emailsDecisoes: ''
  };
}

// Exames propostos ao criar um doente na Consulta, segundo a localização (podem tirar-se ou juntar-se outros).
export const EXAMES_PADRAO = {
  'Cólon': ['Colonoscopia (com biópsias)', 'Análises e marcadores (CEA)', 'Revisão de lâminas', 'TC TAP', 'Consentimento', 'LIC'],
  'Recto': ['Colonoscopia (com biópsias)', 'Análises e marcadores (CEA)', 'Revisão de lâminas', 'TC TAP', 'RM pélvica', 'Consentimento', 'LIC'],
  'Canal anal': ['Análises e marcadores (CEA)', 'Revisão de lâminas', 'TC TAP', 'RM pélvica', 'Consentimento', 'LIC'],
  '': ['Colonoscopia (com biópsias)', 'Análises e marcadores (CEA)', 'Revisão de lâminas', 'TC TAP', 'Consentimento', 'LIC']
};

// Exames do reestadiamento após neoadjuvância.
export const EXAMES_REEST = {
  'Recto': ['RM pélvica', 'TC TAP', 'Retoscopia / colonoscopia', 'Análises e marcadores (CEA)'],
  'Canal anal': ['RM pélvica', 'TC TAP', 'Retoscopia / colonoscopia', 'Análises e marcadores (CEA)'],
  '': ['TC TAP', 'Retoscopia / colonoscopia', 'Análises e marcadores (CEA)']
};

export const ESTADOS_EXAME = [
  { value: 'por pedir', label: 'Por pedir' },
  { value: 'pedido', label: 'Pedido' },
  { value: 'marcado', label: 'Marcado' },
  { value: 'realizado', label: 'Feito' },
  { value: 'dispensado', label: 'Não necessário' }
];

export const DEFAULT_TEXTOS = [
  {
    titulo: 'Primeira consulta – neoplasia colorretal',
    tipo: 'Consulta',
    html: `<p><strong>Motivo de referenciação:</strong> </p><p><strong>Antecedentes pessoais:</strong> </p><p><strong>Medicação habitual:</strong> </p><p><strong>História da doença atual:</strong> </p><p><strong>Exame objetivo:</strong> ECOG ; IMC ; toque retal: </p><p><strong>Exames complementares:</strong> colonoscopia ; histologia ; TC TAP ; RM pélvica ; CEA </p><p><strong>Estadiamento:</strong> cT N M </p><p><strong>Plano:</strong> discussão em reunião de grupo oncológico.</p>`
  },
  {
    titulo: 'Após cirurgia colorretal',
    tipo: 'Recomendações',
    html: `<ul><li>Retome a alimentação de forma progressiva, com refeições pequenas e frequentes.</li><li>Caminhe todos os dias e aumente a atividade aos poucos. Evite esforços e pegar em pesos nas primeiras 4 a 6 semanas.</li><li>Mantenha a ferida limpa e seca. Pode tomar duche.</li><li>Procure o serviço de urgência se tiver febre, dor abdominal que agrava, vómitos, vermelhidão ou saída de líquido pela ferida, ou se deixar de evacuar e de expulsar gases.</li></ul>`
  },
  {
    titulo: 'Riscos – resseção cólica / retal',
    tipo: 'Consentimento',
    html: `<p><strong>Frequentes:</strong> dor, infeção da ferida operatória, íleo pós-operatório, náuseas, alteração do trânsito intestinal.</p><p><strong>Graves:</strong> deiscência (fuga) da anastomose, abcesso intra-abdominal, hemorragia, lesão de órgãos vizinhos, trombose venosa / embolia pulmonar, necessidade de estoma (temporário ou definitivo), conversão para cirurgia aberta, necessidade de nova cirurgia, disfunção urinária ou sexual (cirurgia do recto), morte.</p>`
  },
  {
    titulo: 'Hemicolectomia direita laparoscópica',
    tipo: 'Relato operatório',
    html: `<p><strong>Posicionamento:</strong> decúbito dorsal.</p><p><strong>Acessos:</strong> </p><p><strong>Achados:</strong> </p><p><strong>Técnica:</strong> laqueação dos vasos ileocólicos na origem; mobilização medial-lateral; </p><p><strong>Anastomose:</strong> ileocólica  </p><p><strong>Peça:</strong> enviada para anatomia patológica.</p><p><strong>Hemostase / encerramento:</strong> </p>`
  }
];

// ── Dados de demonstração (todos fictícios) ───────────────────────────────────
const NOMES = ['Maria', 'João', 'Ana', 'José', 'Manuel', 'Rosa', 'António', 'Fernanda', 'Carlos', 'Isabel', 'Rui', 'Teresa', 'Luís', 'Helena', 'Paulo', 'Glória', 'Jorge', 'Lurdes', 'Vítor', 'Conceição'];
const APELIDOS = ['Silva', 'Santos', 'Ferreira', 'Pereira', 'Oliveira', 'Costa', 'Rodrigues', 'Martins', 'Sousa', 'Fernandes', 'Gonçalves', 'Gomes', 'Lopes', 'Marques', 'Alves', 'Almeida', 'Ribeiro', 'Pinto', 'Carvalho', 'Teixeira'];
const DX = [
  ['Adenocarcinoma do cólon sigmoide', 'Sigmoidectomia laparoscópica', 'Cólon'],
  ['Adenocarcinoma do cego', 'Hemicolectomia direita laparoscópica', 'Cólon'],
  ['Adenocarcinoma do recto médio', 'Resseção anterior do recto + ileostomia', 'Recto'],
  ['Adenocarcinoma do recto inferior', 'Amputação abdominoperineal', 'Recto'],
  ['Adenocarcinoma do ângulo hepático', 'Hemicolectomia direita alargada', 'Cólon'],
  ['Pólipo não ressecável endoscopicamente', 'Colectomia segmentar', 'Cólon'],
  ['Adenocarcinoma do cólon descendente', 'Hemicolectomia esquerda', 'Cólon'],
  ['Doença diverticular complicada', 'Sigmoidectomia', 'Cólon'],
  ['Ileostomia em ansa', 'Encerramento de ileostomia', 'Recto'],
  ['Fístula perianal complexa', 'Fistulotomia + seton', 'Proctologia'],
  ['Doença hemorroidária grau III', 'Hemorroidectomia', 'Proctologia'],
  ['Hérnia paraestomal', 'Correção de hérnia paraestomal', 'Parede abdominal']
];

export function demoData(uid, td, addDays, nextWeekday) {
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
  const nome = () => `${pick(NOMES)} ${pick(APELIDOS)} ${pick(APELIDOS)}`;
  const proc = () => String(1000000 + Math.floor(rnd() * 8999999));
  const out = { doentes: [], estudo: [], exames: [], rgo: [], lista: [], salas: [], operados: [], neoadj: [], followup: [], tarefas: [], adiamentos: [], pessoas: [], textos: [], internamento: [], reunioes: [] };

  const pessoas = [
    ['Dr. Pedro Fictício', 'PF', 'Especialista'], ['Dr.ª Marta Exemplo', 'ME', 'Especialista'], ['Dr. Nuno Teste', 'NT', 'Especialista'],
    ['Dr. Tomás Interno', 'TI', 'Interno (IFE)'], ['Dr.ª Inês Residente', 'IR', 'Interno (IFE)'], ['Sr.ª Paula Secretária', 'PS', 'Secretariado']
  ];
  for (const [n, a, t] of pessoas) out.pessoas.push({ id: uid(), nome: n, abreviatura: a, email: '', tipo: t, ativo: true });
  const esp = out.pessoas.filter((p) => p.tipo === 'Especialista').map((p) => p.id);

  const med = out.pessoas.find((p) => p.tipo === 'Interno (IFE)')?.id || '';
  const estudos = [
    ['Suspeita de neoplasia do recto médio', 'Recto', 'Rastreio (PSOF)', 18, 'Rectorragias e tenesmo', { 'Colonoscopia (com biópsias)': ['realizado', 16, 14, 12, 'Lesão vegetante a 8 cm da margem anal, estenosante'], 'Revisão de lâminas': ['realizado', 12, 12, 12, 'Confirmado adenocarcinoma'], 'TC TAP': ['marcado', 10, -3, 0, ''], 'RM pélvica': ['pedido', 10, 0, 0, ''], 'Análises e marcadores (CEA)': ['realizado', 10, 9, 9, '3,1 ng/mL'], 'Consentimento': ['por pedir', 0, 0, 0, ''], 'LIC': ['por pedir', 0, 0, 0, ''] }],
    ['Lesão do cólon ascendente em colonoscopia', 'Cólon', 'Gastrenterologia', 9, 'Lesão em colonoscopia', { 'Colonoscopia (com biópsias)': ['realizado', 9, 9, 9, 'Lesão ulcerada do ascendente; restante cólon sem lesões'], 'Revisão de lâminas': ['pedido', 9, 0, 0, ''], 'TC TAP': ['pedido', 8, 0, 0, ''], 'Análises e marcadores (CEA)': ['por pedir', 0, 0, 0, ''] }],
    ['Anemia ferropénica + PSOF positiva', 'Cólon', 'Centro de saúde', 31, 'Anemia ferropénica', { 'Colonoscopia (com biópsias)': ['pedido', 30, 0, 0, ''], 'Revisão de lâminas': ['por pedir', 0, 0, 0, ''], 'TC TAP': ['por pedir', 0, 0, 0, ''], 'Análises e marcadores (CEA)': ['realizado', 28, 27, 27, '12 ng/mL'] }],
    ['Adenocarcinoma do sigmoide (biópsia externa)', 'Cólon', 'Outro hospital', 20, 'Alteração do trânsito intestinal', { 'Colonoscopia (com biópsias)': ['realizado', 20, 20, 19, 'Lesão do sigmoide a 25 cm'], 'Revisão de lâminas': ['realizado', 20, 19, 19, 'Confirmado adenocarcinoma'], 'TC TAP': ['realizado', 18, 6, 6, 'Sem doença à distância'], 'Análises e marcadores (CEA)': ['realizado', 18, 15, 15, '2,4 ng/mL'], 'Consentimento': ['realizado', 20, 20, 20, ''], 'LIC': ['por pedir', 0, 0, 0, ''] }]
  ];
  for (const [dx, pat, origem, diasConsulta, motivo, exames] of estudos) {
    const id = uid();
    const tri = addDays(td, -diasConsulta - 6 - (diasConsulta % 9)), ped = addDays(tri, -2 - (diasConsulta % 5));
    out.estudo.push({ id, processo: proc(), nome: nome(), idade: String(55 + Math.floor(rnd() * 30)), dataPedidoConsulta: ped, dataTriagem: tri, dataConsulta: addDays(td, -diasConsulta), motivo, origem, medicoId: med, tipoPatologia: pat, suspeita: dx, notas: '', alerta: '', estado: 'Em estudo', rgoId: '', motivoSaida: '' });
    let ordem = 1;
    for (const [tipo, [estado, p, m, r, resultado]] of Object.entries(exames)) {
      out.exames.push({ id: uid(), estudoId: id, tipo, estado, ordem: ordem++, dataPedido: p ? addDays(td, -p) : '', dataMarcada: estado === 'marcado' ? addDays(td, -m) : (m ? addDays(td, -m) : ''), dataRealizado: r ? addDays(td, -r) : '', resultado });
    }
  }

  // Reuniões de grupo às sextas (o calendário é criado pela app, sem feriados).
  const semFeriado = (d) => { let x = d; while (feriadoDe(x)) x = addDays(x, 7); return x; };
  const rgoNext = semFeriado(nextWeekday(5, td));
  // Reunião anterior (a última sexta antes de hoje que não foi feriado).
  let rgoPrev = addDays(nextWeekday(5, td), -7);
  while (feriadoDe(rgoPrev) || rgoPrev >= td) rgoPrev = addDays(rgoPrev, -7);
  for (let i = 0; i < 9; i++) {
    const [dx] = pick(DX.slice(0, 7));
    const past = i < 2;
    out.rgo.push({
      id: uid(), processo: proc(), nome: nome(), tipo: i === 3 ? 'Pós-operatório' : '1.ª discussão', diagnostico: dx,
      dataGrupo: i < 5 ? (past ? rgoPrev : rgoNext) : (i === 5 ? semFeriado(addDays(rgoNext, 7)) : ''),
      pedidoExames: i > 5,
      exames: { tc: i > 4, rmn: dx.includes('recto'), colono: i === 7, outro: false, outroTxt: '' },
      datasPedido: {}, datasExame: {}, notas: i === 6 ? 'Aguarda RM pélvica' : '', status: 'Espera', decisao: '', intuito: '',
      relatorio: '', relatorioFeito: false, consultaMarcada: false, historico: ''
    });
  }

  const salas = [];
  for (let w = 0; w < 3; w++) {
    for (const [dow, tipo, local, prod] of [[2, 'MT', 'Bloco Central', 'Normal'], [4, 'M', 'UCA', 'Normal'], [6, 'M', 'Bloco Central', 'Adicional']]) {
      const data = addDays(nextWeekday(dow, td), w * 7 - 7);
      const s = { id: uid(), data, tipoSala: tipo, nrSala: String(1 + Math.floor(rnd() * 8)), local, producao: prod, cirurgioes: [pick(esp)], completo: false, notas: '' };
      out.salas.push(s); salas.push(s);
    }
  }
  const pastSalas = salas.filter((s) => s.data < td);
  const futureSalas = salas.filter((s) => s.data >= td);

  for (let i = 0; i < 22; i++) {
    const [dx, cir, pat] = pick(DX);
    const onc = /Adeno|Pólipo/.test(dx);
    const lic = addDays(td, -Math.floor(rnd() * (onc ? 40 : 160)) - 3);
    let salaId = '', status = 'Espera', ordem = '';
    if (i < 7) { const s = futureSalas[i % futureSalas.length]; salaId = s.id; status = 'Marcado'; ordem = String((i % 3) + 1); }
    else if (i < 10) { const s = pastSalas[i % pastSalas.length]; salaId = s.id; status = 'Marcado'; ordem = String((i % 3) + 1); }
    else if (i === 12 || i === 13) status = 'Adiado';
    out.lista.push({
      id: uid(), lista: pat === 'Proctologia' ? 'Ambulatório' : 'Principal', processo: proc(), nome: nome(), idade: String(45 + Math.floor(rnd() * 40)), dataNasc: '',
      tipoPatologia: pat, diagnostico: dx, cirurgia: cir, tipoAdmissao: pat === 'Proctologia' ? 'Ambulatório' : 'Convencional', oncologico: onc,
      prioridade: onc ? 'Prioritário' : 'Normal', dataLIC: lic, numLIC: '', estadoLIC: i === 15 ? 'Transferido (vale)' : 'Ativa',
      dataPreOp: '', consentimento: i < 5 ? addDays(td, -20) : '', preopAnalises: i < 3 ? addDays(td, -6) : '', preopEcg: i < 4 ? addDays(td, -6) : '', preopRx: i < 2 ? addDays(td, -5) : '', preOpMarcado: i < 4, estomaterapia: dx.includes('recto'), estomaMarcado: false,
      status, salaId, ordem, processoAdmin: i % 2 === 0 && i < 7, agendado: i < 3, alerta: i === 2 ? 'Anticoagulado – suspender' : '', notas: '',
      sec: { anestesia: i < 3 ? addDays(td, -5) : '', analises: '', ecg: '', contacto: i < 3 ? addDays(td, -2) : '', notas: '' }, rgoId: ''
    });
  }

  for (let i = 0; i < 5; i++) {
    const [dx, cir, pat] = pick(DX.slice(0, 7));
    const s = pastSalas[i % pastSalas.length] || salas[0];
    out.operados.push({
      id: uid(), processo: proc(), nome: nome(), idade: String(50 + i * 5), tipoPatologia: pat, diagnostico: dx, cirurgia: cir,
      tipoAdmissao: 'Convencional', oncologico: true, dataLIC: addDays(td, -60), notas: '', ordem: '1', salaId: s.id, dataCir: s.data,
      tipoSala: s.tipoSala, local: s.local, producao: s.producao, listaOrigem: 'Principal', histologiaPendente: i < 3, histologiaPronta: i === 0
    });
  }
  out.adiamentos.push({ id: uid(), processo: proc(), nome: nome(), diagnostico: DX[2][0], motivo: 'Falta de tempo operatório', outroMotivo: '', salaId: pastSalas[0]?.id || '', dataSala: pastSalas[0]?.data || td, tipoSala: 'MT', local: 'Bloco Central', producao: 'Normal' });

  out.neoadj.push({ id: uid(), processo: proc(), nome: nome(), diagnostico: 'Adenocarcinoma do recto médio cT3N1', dataDecisao: addDays(td, -70), tipo: 'QRT longa', dataFim: addDays(td, -20), dataGrupo: '', rgoId: '', notas: '' });
  out.neoadj.push({ id: uid(), processo: proc(), nome: nome(), diagnostico: 'Adenocarcinoma do recto inferior cT3N2', dataDecisao: addDays(td, -30), tipo: 'TNT', dataFim: '', dataGrupo: '', rgoId: '', notas: '' });

  out.tarefas.push({ id: uid(), texto: 'Pedir revisão de lâminas do doente do RGO de quarta', destino: 'equipa', feito: false, processo: '' });
  out.tarefas.push({ id: uid(), texto: 'Preparar reunião de morbimortalidade do mês', destino: 'equipa', feito: false, processo: '' });
  out.tarefas.push({ id: uid(), texto: 'Confirmar vaga de UCI para a sala de terça', destino: 'secretariado', feito: false, processo: '' });

  demoCohort(out, { uid, td, addDays, rnd, pick, nome, proc });
  out.internamento.push({ id: uid(), processo: proc(), nome: nome(), idade: '71', sexo: 'F', dataInt: addDays(td, -4), enfermaria: 'Cirurgia A', cama: '3', tipoAdmissao: 'Urgente', motivo: 'Diverticulite aguda do sigmoide (Hinchey Ib)', cirurgia: '', atb: 'Amoxicilina/clavulanato', antecedentes: '', plano: 'Dieta líquida; reavaliar PCR', notas: '', alta: false, dataAlta: '', estadoAlta: '', reinternamento: false });
  out.internamento.push({ id: uid(), processo: proc(), nome: nome(), idade: '64', sexo: 'M', dataInt: addDays(td, -1), enfermaria: 'Cirurgia A', cama: '7', tipoAdmissao: 'Urgente', motivo: 'Oclusão intestinal', cirurgia: '', atb: '', antecedentes: '', plano: 'SNG; vigiar', notas: '', alta: false, dataAlta: '', estadoAlta: '', reinternamento: false });
  return out;
}

// ── Coorte fictícia já operada (2020–2026), para a estatística e o follow-up terem conteúdo na demonstração ──
function demoCohort(out, { uid, td, addDays, rnd, pick, nome, proc }) {
  const between = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  const chance = (p) => rnd() < p;
  const esp = out.pessoas.filter((p) => p.tipo === 'Especialista').map((p) => p.id);
  const exp = (lambda) => -Math.log(1 - rnd()) / lambda; // anos
  const yrs = (y) => Math.round(y * 365.25);
  const pcs = (c) => ({ c, d: PCS_FREQUENTES.find(([k]) => k === c)?.[1] || '' });
  const disc = (data, decisao, intuito, tipo) => ({ data, decisao, intuito, tipo });
  const PROC_COLON = {
    'Cego': ['Hemicolectomia direita', 'F', 'Ileocólica'], 'Cólon ascendente': ['Hemicolectomia direita', 'F', 'Ileocólica'],
    'Ângulo hepático': ['Hemicolectomia direita alargada', 'F', 'Ileocólica'], 'Cólon transverso': ['Colectomia transversa', 'L', 'Colocólica'],
    'Ângulo esplénico': ['Hemicolectomia esquerda', 'G', 'Colocólica'], 'Cólon descendente': ['Hemicolectomia esquerda', 'G', 'Colocólica'],
    'Sigmoide': ['Sigmoidectomia', 'N', 'Colorretal']
  };
  const N = 42;
  const seeded = (txt) => { let h = 2166136261; for (const ch of String(txt)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); let x = (h >>> 0) || 1; return () => (x = (x * 16807) % 2147483647) / 2147483647; };
  for (let i = 0; i < N; i++) {
    const processo = proc(), nm = nome();
    const rx = seeded(processo);
    const cx = (p) => rx() < p;
    const bx = (a, b) => a + Math.floor(rx() * (b - a + 1));
    const px = (a) => a[Math.floor(rx() * a.length)];
    const loc = i % 11 === 10 ? 'Canal anal' : chance(0.42) ? 'Recto' : 'Cólon';
    const segs = loc === 'Cólon' ? Object.keys(PROC_COLON) : loc === 'Recto' ? ['Junção rectossigmoideia', 'Recto superior', 'Recto médio', 'Recto inferior'] : ['Canal anal'];
    const seg = pick(segs);
    const cid = (SEGMENTOS[loc].find(([x]) => x === seg) || [])[1] || '';
    const dxTxt = compDiagnostico('Adenocarcinoma', seg);
    const dxCampos = { dxTipo: 'Adenocarcinoma', dxLocal: seg };
    const genero = /^(Maria|Ana|Rosa|Fernanda|Isabel|Teresa|Helena|Glória|Lurdes|Conceição) /.test(nm) ? 'F' : 'M';
    const idade = between(46, 86);
    const diag = addDays(td, -between(150, 2250));
    const dataNasc = addDays(diag, -yrs(idade) - between(0, 330));
    const dist = loc === 'Recto' ? String(seg === 'Recto inferior' ? between(2, 6) : seg === 'Recto médio' ? between(6, 11) : between(11, 15)) : loc === 'Canal anal' ? '1' : '';
    // estádio "verdadeiro" da doença
    const st = rnd();
    const T = st < 0.18 ? pick(['T1', 'T2']) : st < 0.5 ? pick(['T3', 'T3', 'T4a']) : st < 0.9 ? pick(['T2', 'T3', 'T3', 'T4a', 'T4b']) : pick(['T3', 'T4a']);
    const Nn = st < 0.5 ? 'N0' : st < 0.9 ? pick(['N1a', 'N1b', 'N1b', 'N2a', 'N2b']) : pick(['N1b', 'N2a']);
    const M = st < 0.9 ? 'M0' : 'M1a';
    const consulta = addDays(diag, between(8, 28));
    const estad = addDays(consulta, between(12, 38));
    const grupo1 = addDays(estad, between(2, 9));
    const neo = loc === 'Recto' && seg !== 'Junção rectossigmoideia' && (T !== 'T1' && T !== 'T2' || Nn !== 'N0') && chance(0.75);
    const tnt = neo && chance(0.35);
    out.doentes.push({
      id: 'p-' + processo, processo, nome: nm, genero, dataNasc, dataDiagnostico: diag, dataPrimeiraConsulta: consulta, localizacao: loc, segmento: seg, cid10: cid,
      distanciaMA: dist, cT: 'c' + (T === 'T4b' ? 'T4b' : T), cN: Nn === 'N0' ? 'cN0' : /N2/.test(Nn) ? 'cN2' : 'cN1', cM: M === 'M0' ? 'cM0' : 'cM1a',
      mrf: loc === 'Recto' ? (T.startsWith('T4') ? 'Invadida' : chance(0.3) ? 'Ameaçada (≤ 1 mm)' : 'Livre') : '', mrEmvi: loc === 'Recto' ? (chance(0.25) ? 'Sim' : 'Não') : '', notas: ''
    });
    // condição do doente (com algumas falhas de propósito, para o painel «Dados em falta» ter conteúdo)
    const ficha = out.doentes[out.doentes.length - 1];
    const alt = genero === 'F' ? bx(150, 170) : bx(162, 186);
    const imcAlvo = 21 + rx() * 11;
    const charl = [];
    for (const [k, p] of [['diabetes', 0.18], ['dpoc', 0.1], ['enfarte', 0.07], ['icc', 0.05], ['dap', 0.05], ['renal', 0.05], ['avc', 0.04], ['tumor', 0.04]]) if (cx(p)) charl.push(k);
    Object.assign(ficha, {
      peso: cx(0.9) ? String(Math.round(imcAlvo * (alt / 100) ** 2)) : '', altura: String(alt), ecog: cx(0.92) ? px(['0', '0', '0', '1', '1', '2']) : '',
      charlson: charl, charlsonNenhuma: !charl.length && cx(0.9), anticoag: px(['Não', 'Não', 'Não', 'Não', 'Antiagregante (1 fármaco)', 'Anticoagulante (DOAC)']),
      tabagismo: px(['Nunca fumou', 'Nunca fumou', 'Ex-fumador', 'Fumador']), apresentacao: cx(0.9) ? 'Eletiva' : loc === 'Cólon' ? px(['Oclusão', 'Oclusão com stent como ponte', 'Perfuração']) : 'Oclusão',
      ceaDx: cx(0.88) ? (M !== 'M0' || cx(0.3) ? (5 + rx() * 40).toFixed(1) : (0.8 + rx() * 4).toFixed(1)) : '', ceaDxData: addDays(consulta, bx(1, 5)),
      ras: M !== 'M0' ? px(['Não mutado (wild-type)', 'KRAS mutado', 'KRAS mutado', 'NRAS mutado']) : '', braf: M !== 'M0' ? px(['Não mutado', 'Não mutado', 'BRAF V600E mutado']) : '',
      glLaterais: loc === 'Recto' ? (cx(0.85) ? 'Não' : px(['Sim, eixo curto < 7 mm', 'Sim, eixo curto ≥ 7 mm'])) : ''
    });
    if (!ficha.ceaDx) ficha.ceaDxData = '';
    const eid = uid();
    const triagem = addDays(consulta, -bx(4, 28)), pedidoC = addDays(triagem, -bx(1, 9));
    out.estudo.push({ id: eid, fase: 'inicial', processo, nome: nm, idade: String(idade), dataPedidoConsulta: cx(0.9) ? pedidoC : '', dataTriagem: cx(0.92) ? triagem : '', dataConsulta: consulta, motivo: pick(['Rectorragias', 'Anemia ferropénica', 'PSOF positiva (rastreio)', 'Alteração do trânsito intestinal', 'Lesão em colonoscopia']), origem: pick(['Rastreio (PSOF)', 'Centro de saúde', 'Gastrenterologia', 'Consulta externa']), medicoId: pick(esp), tipoPatologia: loc, suspeita: dxTxt, ...dxCampos, notas: '', alerta: '', estado: 'Concluído', rgoId: '', motivoSaida: neo ? 'Neoadjuvância' : 'Cirurgia', dataGrupo: grupo1 });
    const exs = [['Colonoscopia (com biópsias)', diag], ['Revisão de lâminas', addDays(consulta, between(2, 8))], ['TC TAP', addDays(estad, -between(0, 6))], ['Análises e marcadores (CEA)', addDays(consulta, between(1, 5))]];
    if (loc !== 'Cólon') exs.push(['RM pélvica', estad]);
    else exs[2][1] = estad;
    exs.push(['Consentimento', addDays(estad, between(0, 4))], ['LIC', addDays(estad, between(0, 4))]);
    exs.forEach(([tipo, d], k) => out.exames.push({ id: uid(), estudoId: eid, tipo, estado: 'realizado', ordem: k + 1, dataPedido: addDays(consulta, k ? 0 : -20), dataMarcada: '', dataRealizado: d, resultado: '' }));
    const rgo1 = uid();
    out.rgo.push({ id: rgo1, processo, nome: nm, tipo: '1.ª discussão', diagnostico: `${dxTxt} c${T}${Nn === 'N0' ? 'N0' : 'N+'}`, ...dxCampos, dataGrupo: grupo1, pedidoExames: true, exames: { tc: true, rmn: loc !== 'Cólon', colono: true, outro: false, outroTxt: '' }, datasPedido: {}, datasExame: {}, notas: '', status: 'Realizado', decisao: neo ? 'Neoadjuvância' : 'Cirurgia', intuito: neo ? 'Neoadjuvante' : 'Curativo', relatorio: '', relatorioFeito: true, consultaMarcada: true, historico: '', estudoId: eid, discussoes: [disc(grupo1, neo ? 'Neoadjuvância' : 'Cirurgia', neo ? 'Neoadjuvante' : 'Curativo', '1.ª discussão')] });
    out.estudo[out.estudo.length - 1].rgoId = rgo1;
    let cir;
    if (neo) {
      const ini = addDays(grupo1, between(14, 30));
      const rec = { id: uid(), processo, nome: nm, diagnostico: `${dxTxt} c${T}${Nn === 'N0' ? 'N0' : 'N+'}`, ...dxCampos, dataDecisao: grupo1, rgoId: rgo1, notas: '' };
      if (tnt) Object.assign(rec, { tipo: 'TNT', rt: true, rtTipo: 'Curta (5 × 5 Gy)', rtDose: '25', rtFracoes: '5', rtInicio: ini, rtFim: addDays(ini, 6), qt: true, qtEsquema: 'CAPOX', qtCiclos: '6', qtInicio: addDays(ini, 20), qtFim: addDays(ini, 20 + 126) });
      else Object.assign(rec, { tipo: 'QRT longa', rt: true, rtTipo: 'Longa (QRT, 50,4 Gy em 28 fr.)', rtDose: '50.4', rtFracoes: '28', rtInicio: ini, rtFim: addDays(ini, 38), qt: true, qtEsquema: 'Capecitabina (concomitante)', qtCiclos: '', qtInicio: ini, qtFim: addDays(ini, 38) });
      rec.dataInicio = ini;
      rec.dataFim = rec.qtFim > rec.rtFim ? rec.qtFim : rec.rtFim;
      rec.cumprimento = px(['Completa como planeado', 'Completa como planeado', 'Completa como planeado', 'Completa com redução de dose ou atraso', 'Interrompida']);
      rec.toxicidade = px(['Sem toxicidade relevante', 'Grau 1–2', 'Grau 1–2', 'Grau 1–2', 'Grau 3']);
      const reestIni = addDays(rec.dataFim, tnt ? between(21, 35) : between(49, 63));
      const reestFim = addDays(reestIni, between(5, 14));
      const grupoNeo = addDays(reestFim, between(2, 8));
      const rid = uid();
      out.estudo.push({ id: rid, fase: 'reestadiamento', neoadjId: rec.id, processo, nome: nm, idade: String(idade), dataConsulta: reestIni, motivo: '', origem: 'Neoadjuvância', medicoId: '', tipoPatologia: loc, suspeita: rec.diagnostico, notas: '', alerta: '', estado: 'Concluído', rgoId: '', motivoSaida: 'Cirurgia', dataGrupo: grupoNeo, ycT: 'ycT' + pick(['2', '3', '3']), ycN: pick(['ycN0', 'ycN0', 'ycN1']), ycM: 'ycM0', resposta: pick(['Parcial', 'Parcial', 'Quase completa']), mrTrg: pick(['2', '3', '3']) });
      ['RM pélvica', 'TC TAP', 'Retoscopia / colonoscopia', 'Análises e marcadores (CEA)'].forEach((tipo, k) => out.exames.push({ id: uid(), estudoId: rid, tipo, estado: 'realizado', ordem: k + 1, dataPedido: reestIni, dataMarcada: '', dataRealizado: addDays(reestIni, Math.min(k * 4, between(3, 14))), resultado: '' }));
      rec.dataGrupo = grupoNeo; rec.reestId = rid;
      out.neoadj.push(rec);
      const rgo2 = uid();
      out.rgo.push({ id: rgo2, processo, nome: nm, tipo: 'Pós-neoadjuvância', diagnostico: rec.diagnostico + ' após neoadjuvância', dataGrupo: grupoNeo, pedidoExames: false, exames: { tc: true, rmn: true, colono: true, outro: false, outroTxt: '' }, datasPedido: {}, datasExame: {}, notas: '', status: 'Realizado', decisao: 'Cirurgia', intuito: 'Curativo', relatorio: '', relatorioFeito: true, consultaMarcada: true, historico: '', estudoId: rid, neoadjId: rec.id, discussoes: [disc(grupoNeo, 'Cirurgia', 'Curativo', 'Pós-neoadjuvância')] });
      cir = addDays(grupoNeo, between(14, 35));
    } else cir = addDays(grupo1, between(16, 48));
    if (cir > addDays(td, -40)) cir = addDays(td, -between(40, 70));
    // cirurgia
    const ab = rnd();
    const abordagem = ab < 0.8 ? 'Laparoscópica' : ab < 0.9 ? 'Aberta' : 'Robótica';
    const convertida = abordagem !== 'Aberta' && chance(0.09);
    const lap = abordagem !== 'Aberta' && !convertida;
    const v = lap ? '4' : '0';
    let cirurgia, cirTipo, codes, anast, estoma = 'Nenhum';
    if (loc === 'Cólon') {
      const [nomeCir, bp, an] = PROC_COLON[seg] || ['Colectomia segmentar', 'N', 'Colocólica'];
      cirTipo = nomeCir; codes = [pcs(`0DT${bp}${v}ZZ`)]; anast = an;
    } else if (loc === 'Recto' && seg === 'Recto inferior' && Number(dist) <= 4) {
      cirTipo = 'Amputação abdominoperineal'; codes = [pcs(`0DTP${v}ZZ`), pcs('0DTQ0ZZ'), pcs(`0D1N${v}Z4`)]; anast = 'Sem anastomose'; estoma = 'Colostomia terminal';
    } else if (loc === 'Canal anal') {
      cirTipo = 'Amputação abdominoperineal'; codes = [pcs(`0DTP${v}ZZ`), pcs('0DTQ0ZZ'), pcs(`0D1N${v}Z4`)]; anast = 'Sem anastomose'; estoma = 'Colostomia terminal';
    } else {
      const baixa = seg === 'Recto inferior' || seg === 'Recto médio';
      cirTipo = `Resseção anterior ${baixa ? 'baixa' : 'alta'} do recto`;
      codes = [pcs(`0DTP${v}ZZ`), ...(baixa ? [pcs(`0D1B${v}Z4`)] : [])]; anast = seg === 'Recto inferior' && chance(0.3) ? 'Coloanal' : 'Colorretal'; estoma = baixa ? 'Ileostomia de proteção' : 'Nenhum';
    }
    if (abordagem === 'Robótica') codes.push(pcs('8E0W4CZ'));
    cirurgia = compCirurgia(cirTipo, abordagem, '', convertida);
    const op = {
      id: uid(), processo, nome: nm, idade: String(idade), tipoPatologia: loc, diagnostico: dxTxt, ...dxCampos, cirurgia, cirTipo, tipoAdmissao: 'Convencional', oncologico: true, principal: true,
      dataLIC: addDays(neo ? cir : grupo1, neo ? -30 : 0), notas: '', ordem: '1', salaId: '', dataCir: cir, tipoSala: 'MT', local: 'Bloco Central', producao: 'Normal', listaOrigem: 'Principal', histologiaPendente: false, histologiaPronta: true, rgoId: '',
      asa: pick(['I', 'II', 'II', 'II', 'III', 'III']), urgente: false, pcs: codes, abordagem, convertida, anastomose: anast, anastTecnica: anast === 'Sem anastomose' ? '' : anast === 'Coloanal' ? 'Manual' : 'Mecânica',
      anastConfig: anast === 'Ileocólica' ? 'Látero-lateral' : anast === 'Sem anastomose' ? '' : 'Término-terminal', estoma, duracao: String(between(loc === 'Cólon' ? 110 : 170, loc === 'Cólon' ? 240 : 360))
    };
    // complicações
    const temAnast = anast !== 'Sem anastomose';
    const r = rnd();
    let clav = '0', reops = [], obitoPosOp = '';
    if (temAnast && r < 0.07) { Object.assign(op, { compDeiscencia: true, compReintervencao: true }); clav = 'IIIb'; reops = [{ id: uid(), data: addDays(cir, between(3, 8)), cirurgia: 'Relaparotomia, lavagem e desmontagem da anastomose com estoma terminal', pcs: [pcs('0WJG0ZZ'), pcs('0W9G0ZZ'), pcs('0D1N0Z4')], motivo: 'Deiscência anastomótica' }]; }
    else if (r < 0.1) { Object.assign(op, { compDrenagem: true, compDeiscencia: temAnast && chance(0.5) }); clav = 'IIIa'; }
    else if (r < 0.18) { op.compInfecao = true; clav = pick(['I', 'II']); }
    else if (r < 0.21) { op.compHemorragia = true; clav = pick(['II', 'II', 'IIIb']); if (clav === 'IIIb') { op.compReintervencao = true; reops = [{ id: uid(), data: addDays(cir, 1), cirurgia: 'Revisão de hemostase', pcs: [pcs(lap ? '0W3P4ZZ' : '0W3P0ZZ')], motivo: 'Hemorragia' }]; } }
    else if (r < 0.28) { op.compOutras = pick(['Íleo pós-operatório prolongado', 'Infeção urinária', 'Pneumonia']); clav = pick(['I', 'II']); }
    else if (r < 0.295) { op.compOutras = 'Falência multiorgânica'; clav = 'V'; obitoPosOp = addDays(cir, between(6, 25)); }
    // complicações uma a uma, coerentes com o grau (separador próprio de números aleatórios)
    const ev = [];
    const em = (a, b) => addDays(cir, bx(a, b));
    const evt = (tipo, data, tratamento, extra = {}) => { const e = { id: uid(), tipo, data, tratamento, obito: false, notas: '', ...extra }; ev.push(e); return e; };
    if (op.compDeiscencia && op.compReintervencao) reops[0].eventoId = evt('deiscencia', reops[0].data, 'Reoperação').id;
    else if (op.compDrenagem) evt(op.compDeiscencia ? 'deiscencia' : 'colecao', em(4, 9), 'Drenagem percutânea guiada por imagem');
    else if (op.compInfecao) evt('infecaoFerida', em(3, 7), clav === 'I' ? 'Abertura da ferida à cabeceira / pensos' : 'Antibioterapia');
    else if (op.compHemorragia) { const e = evt('hemorragia', clav === 'IIIb' ? reops[0].data : em(1, 3), clav === 'IIIb' ? 'Reoperação' : 'Transfusão'); if (clav === 'IIIb') reops[0].eventoId = e.id; }
    else if (op.compOutras === 'Íleo pós-operatório prolongado') evt('ileo', em(3, 5), clav === 'I' ? 'Pausa alimentar e/ou sonda nasogástrica' : 'Nutrição parentérica');
    else if (op.compOutras === 'Infeção urinária') { evt('itu', em(3, 6), 'Antibioterapia'); clav = 'II'; }
    else if (op.compOutras === 'Pneumonia') { evt('pneumonia', em(2, 5), 'Antibioterapia'); clav = 'II'; }
    else if (op.compOutras === 'Falência multiorgânica') evt('sepsis', em(3, 6), 'Disfunção multiorgânica', { obito: true });
    if (clav !== 'V' && cx(0.12)) {
      const k = px(['lra', 'retencao', 'delirium', 'itu', 'ileo']);
      const tr = { lra: 'Fluidoterapia / ajuste da medicação', retencao: 'Algaliação', delirium: 'Medidas não farmacológicas', itu: 'Antibioterapia', ileo: 'Pausa alimentar e/ou sonda nasogástrica' }[k];
      evt(k, em(2, 5), tr);
      const g = k === 'itu' ? 'II' : 'I';
      if (['0', 'I'].includes(clav) && (g === 'II' || clav === '0')) clav = g;
      op.compOutras = [op.compOutras, { lra: 'lesão renal aguda', retencao: 'retenção urinária', delirium: 'delirium', itu: 'infeção urinária', ileo: 'íleo prolongado' }[k]].filter(Boolean).join('; ');
    }
    op.complicacoes = ev; op.semComplicacoes = !ev.length;
    op.compSem = clav === '0'; op.clavien = clav; op.reops = reops;
    op.dataAlta = obitoPosOp ? '' : addDays(cir, ({ '0': between(3, 7), I: between(5, 8), II: between(6, 11), IIIa: between(9, 16), IIIb: between(12, 24) })[clav] || 7);
    if (op.compDeiscencia) Object.assign(op, { deiscenciaGrau: op.compReintervencao ? 'C' : 'B', deiscenciaData: addDays(cir, bx(3, 8)) });
    op.transfusao = clav === 'IIIb' || clav === 'V' || cx(0.06) ? 'Sim' : 'Não';
    if (op.transfusao === 'Sim') op.transfusaoUnidades = String(bx(1, 4));
    op.perfuracao = cx(0.03) ? 'Perfuração da peça (fora do tumor)' : 'Não';
    if (op.dataAlta) {
      op.reinternamento30 = cx(0.92) ? (cx(0.09) ? 'Sim' : 'Não') : '';
      if (op.reinternamento30 === 'Sim') Object.assign(op, { reinternamentoData: addDays(op.dataAlta, bx(2, 20)), reinternamentoMotivo: px(['Desidratação por ileostomia de alto débito', 'Coleção pélvica', 'Infeção da ferida', 'Íleo / suboclusão']) });
    }
    if (estoma === 'Ileostomia de proteção' && !obitoPosOp) {
      const q = rx();
      if (q < 0.78) op.estomaEncerramento = addDays(cir, bx(70, 210));
      else if (q < 0.88) op.estomaDefinitivo = true;
      if (op.estomaEncerramento > addDays(td, -5)) op.estomaEncerramento = '';
    }
    // histologia (resposta à neoadjuvância: desce o T/N)
    let pT = T, pN = Nn;
    if (neo) { const resp = rnd(); if (resp < 0.15) { pT = 'T0'; pN = 'N0'; } else if (resp < 0.6) { pT = pick(['T1', 'T2', 'T2', 'T3']); pN = chance(0.7) ? 'N0' : 'N1a'; } }
    const gg = between(neo ? 8 : 12, 32);
    const pos = pN === 'N0' ? 0 : pN === 'N1a' ? 1 : pN === 'N1b' ? between(2, 3) : pN === 'N1c' ? 0 : pN === 'N2a' ? between(4, 6) : between(7, 11);
    Object.assign(op, {
      hData: addDays(cir, between(10, 21)), hTipo: pT === 'T0' ? 'Sem neoplasia residual' : chance(0.88) ? 'Adenocarcinoma' : 'Adenocarcinoma mucinoso', hGrau: chance(0.85) ? 'Baixo grau (G1–G2)' : 'Alto grau (G3)',
      hPrefixo: neo ? 'yp' : 'p', hT: pT, hN: pN, hM: M, hGg: String(Math.max(gg, pos)), hGgPos: String(pos), hEmvi: chance(0.2) ? 'Sim' : 'Não', hLvi: chance(0.3) ? 'Sim' : 'Não', hPni: chance(0.15) ? 'Sim' : 'Não',
      hR: chance(0.94) ? 'R0' : 'R1', hCrm: loc !== 'Cólon' ? String(between(1, 14)) : '', hMargemDistal: loc !== 'Cólon' ? String(between(8, 45)) : '', hMesos: chance(0.85) ? 'Completo' : chance(0.7) ? 'Quase completo' : 'Incompleto',
      hTrg: neo ? (pT === 'T0' ? TRG0 : pick([TRG1, TRG2, TRG2, TRG3])) : '', hMmr: chance(0.85) ? 'pMMR (estável)' : 'dMMR (instável)', hNotas: ''
    });
    if (op.hR === 'R1' && loc !== 'Cólon') op.hCrm = '1';
    if (pT !== 'T0') Object.assign(op, { hDepositos: cx(0.12) ? 'Sim' : 'Não', hBudding: cx(0.85) ? px(['Bd1 (baixo)', 'Bd1 (baixo)', 'Bd2 (intermédio)', 'Bd3 (alto)']) : '' });
    // Equipa cirúrgica (demonstração): um especialista e um interno.
    op.cirurgiaoId = pick(esp); op.ajudantesIds = [out.pessoas.filter((p) => p.tipo.startsWith('Interno'))[Math.floor(rnd() * 2)].id];
    out.operados.push(op);
    // grupo pós-operatório e follow-up
    const estadio = estadioTNM(pT, pN, M);
    const adj = (/^III/.test(estadio) || (estadio === 'IIB' || estadio === 'IIC')) && !obitoPosOp;
    const grupoPos = addDays(cir, between(14, 28));
    if (!obitoPosOp) out.rgo.push({ id: uid(), processo, nome: nm, tipo: 'Pós-operatório', diagnostico: `${op.hPrefixo}${pT}${pN}${M} — estádio ${estadio || '—'}`, dataGrupo: grupoPos, pedidoExames: false, exames: { tc: false, rmn: false, colono: false, outro: false, outroTxt: '' }, datasPedido: {}, datasExame: {}, notas: '', status: 'Realizado', decisao: adj ? 'Oncologia (adjuvância)' : 'Follow-up', intuito: adj ? 'Adjuvante' : '', relatorio: '', relatorioFeito: true, consultaMarcada: true, historico: '', operadoId: op.id, discussoes: [disc(grupoPos, adj ? 'Oncologia (adjuvância)' : 'Follow-up', adj ? 'Adjuvante' : '', 'Pós-operatório')] });
    const lam = { 0: 0.015, I: 0.02, II: 0.04, III: 0.09, IV: 0.32 }[(estadio || 'II').replace(/[ABC]$/, '')] || 0.05;
    const tDeath = obitoPosOp ? null : exp(lam);
    const tRec = obitoPosOp ? null : exp(lam * 1.4);
    let dataObito = obitoPosOp, dataRec = '', dataMet = '';
    const corte = addDays(td, -between(0, 140));
    if (tDeath !== null) { const d = addDays(cir, yrs(tDeath)); if (d < corte) dataObito = d; }
    if (tRec !== null) { const d = addDays(cir, yrs(tRec) + 60); if (d < (dataObito || corte)) { if (chance(0.3)) dataRec = d; else dataMet = d; } }
    const perdido = !dataObito && chance(0.04);
    const ultima = dataObito ? addDays(dataObito, -between(10, 90)) : perdido ? addDays(cir, between(200, 500)) : corte;
    const adjIni = adj ? addDays(grupoPos, between(12, 40)) : '';
    out.followup.push({
      id: uid(), processo, nome: nm, operadoId: op.id, dataCir: cir, cirurgia, diagnostico: op.diagnostico,
      status: dataObito ? 'Falecido' : perdido ? 'Perdido para follow-up' : dataRec || dataMet ? 'Vivo com doença' : 'Vivo sem doença',
      dataUltimaConsulta: ultima > cir ? ultima : addDays(cir, 30), proximaConsulta: dataObito || perdido ? '' : addDays(ultima, between(60, 180)),
      recidivaLocal: !!dataRec, dataRecidivaLocal: dataRec, metastases: !!dataMet, dataMetastases: dataMet, localMetastases: dataMet ? [pick(['Fígado', 'Fígado', 'Pulmão', 'Peritoneu'])] : [],
      dataObito: dataObito || '', causaObito: obitoPosOp ? 'Complicação pós-operatória' : dataObito ? (dataRec || dataMet ? 'Doença oncológica' : pick(['Outra causa', 'Doença oncológica', 'Desconhecida'])) : '',
      adjuvancia: obitoPosOp ? '' : adj ? (chance(0.85) ? 'Concluída' : 'Recusada / não fez') : 'Não indicada', adjEsquema: adj ? pick(['CAPOX', 'FOLFOX', 'Capecitabina']) : '',
      adjInicio: adjIni, adjFim: adjIni ? addDays(adjIni, between(84, 170)) : '', dataConsultaOncologia: adj ? addDays(grupoPos, between(7, 25)) : '', dataDecisaoAdj: adj ? grupoPos : '',
      cea: '', notas: '', ativo: !dataObito && !perdido
    });
    const fu = out.followup[out.followup.length - 1];
    if (fu.adjuvancia === 'Recusada / não fez') { fu.adjInicio = ''; fu.adjFim = ''; }
    const dEv = fu.dataRecidivaLocal || fu.dataMetastases;
    if (dEv && cx(0.8) && addDays(dEv, 12) < td) {
      const dg = addDays(dEv, bx(5, 12));
      const dec = fu.dataObito && fu.dataObito < addDays(dg, 120) ? 'Cuidados paliativos' : px(['Cirurgia', 'QT paliativa', 'QT paliativa']);
      out.rgo.push({ id: uid(), processo, nome: nm, tipo: 'Recidiva', diagnostico: `${dxTxt} — ${fu.recidivaLocal ? 'recidiva local' : 'metástases'}`, dataGrupo: dg, pedidoExames: false, exames: {}, datasPedido: {}, datasExame: {}, notas: '', status: 'Realizado', decisao: dec, intuito: dec === 'Cirurgia' ? 'Curativo' : 'Paliativo', relatorio: '', relatorioFeito: true, consultaMarcada: true, historico: '', discussoes: [disc(dg, dec, dec === 'Cirurgia' ? 'Curativo' : 'Paliativo', 'Recidiva')] });
    }
    if (fu.recidivaLocal || fu.metastases) fu.recidivaTratamento = cx(0.85) ? (fu.dataObito ? px(['Quimioterapia paliativa', 'Cuidados de suporte']) : px(['Cirurgia com intenção curativa', 'Quimioterapia (± cirurgia depois)', 'Quimioterapia paliativa', 'Ablação ou radioterapia local'])) : '';
    if (i === 7 && !fu.dataObito) Object.assign(fu, { segundoPrimario: true, segundoPrimarioData: addDays(cir, 540), segundoPrimarioLocal: 'Próstata' });
    if (loc === 'Recto' && temAnast && !fu.dataObito && cir < addDays(td, -365) && cx(0.8)) {
      const resp = { gases: bx(0, 2), liquidas: bx(0, 2), frequencia: px([1, 2, 2, 2, 0]), fracionamento: bx(0, 2), urgencia: bx(0, 2) };
      const pts = LARS.reduce((n, q) => n + q.opcoes[resp[q.key]][1], 0);
      Object.assign(fu, { larsRespostas: resp, larsScore: pts, larsData: addDays(fu.dataUltimaConsulta, -bx(0, 60)) });
    }
  }
  // Dois doentes em watch & wait após resposta clínica completa à neoadjuvância.
  for (let k = 0; k < 2; k++) {
    const processo = proc(), nm = nome();
    const ini = addDays(td, -(k ? 420 : 260));
    const fimNeo = addDays(ini, 140);
    const grupo = addDays(fimNeo, 70);
    const dx = compDiagnostico('Adenocarcinoma', 'Recto inferior');
    out.doentes.push({ id: 'p-' + processo, processo, nome: nm, genero: k ? 'F' : 'M', dataNasc: addDays(td, -yrs(k ? 71 : 64)), dataDiagnostico: addDays(ini, -45), dataPrimeiraConsulta: addDays(ini, -38), localizacao: 'Recto', segmento: 'Recto inferior', cid10: 'C20',
      distanciaMA: k ? '4' : '5', cT: 'cT3', cN: 'cN1', cM: 'cM0', mrf: 'Livre', mrEmvi: 'Não', peso: k ? '64' : '79', altura: k ? '158' : '174', ecog: '0', charlson: k ? ['diabetes'] : [], charlsonNenhuma: !k, anticoag: 'Não',
      tabagismo: 'Ex-fumador', apresentacao: 'Eletiva', ceaDx: k ? '3.1' : '6.4', ceaDxData: addDays(ini, -36), ras: '', braf: '', glLaterais: 'Não', notas: '' });
    const rgo1 = uid(), rgo2 = uid(), neoId = uid();
    out.rgo.push({ id: rgo1, processo, nome: nm, tipo: '1.ª discussão', diagnostico: dx + ' cT3N+', dxTipo: 'Adenocarcinoma', dxLocal: 'Recto inferior', dataGrupo: addDays(ini, -20), pedidoExames: false, exames: {}, datasPedido: {}, datasExame: {}, notas: '', status: 'Realizado', decisao: 'Neoadjuvância', intuito: 'Neoadjuvante', relatorio: '', relatorioFeito: true, consultaMarcada: true, historico: '', discussoes: [disc(addDays(ini, -20), 'Neoadjuvância', 'Neoadjuvante', '1.ª discussão')] });
    out.neoadj.push({ id: neoId, processo, nome: nm, diagnostico: dx + ' cT3N+', dxTipo: 'Adenocarcinoma', dxLocal: 'Recto inferior', dataDecisao: addDays(ini, -20), rgoId: rgo1, notas: '', tipo: 'TNT', rt: true, rtTipo: 'Longa (QRT, 50,4 Gy em 28 fr.)', rtDose: '50.4', rtFracoes: '28', rtInicio: ini, rtFim: addDays(ini, 38),
      qt: true, qtEsquema: 'CAPOX', qtCiclos: '6', qtInicio: addDays(ini, 52), qtFim: fimNeo, dataInicio: ini, dataFim: fimNeo, dataGrupo: grupo, reestId: '', cumprimento: 'Completa como planeado', toxicidade: 'Grau 1–2' });
    out.rgo.push({ id: rgo2, processo, nome: nm, tipo: 'Pós-neoadjuvância', diagnostico: dx + ' após TNT — resposta clínica completa', dataGrupo: grupo, pedidoExames: false, exames: {}, datasPedido: {}, datasExame: {}, notas: '', status: 'Realizado', decisao: 'Watch & wait', intuito: '', relatorio: '', relatorioFeito: true, consultaMarcada: true, historico: '', neoadjId: neoId, discussoes: [disc(grupo, 'Watch & wait', '', 'Pós-neoadjuvância')] });
    const ult = addDays(td, -(k ? 150 : 40));
    out.followup.push({ id: uid(), processo, nome: nm, operadoId: '', dataCir: '', cirurgia: '', diagnostico: dx, status: 'Vivo sem doença', dataUltimaConsulta: ult, proximaConsulta: addDays(ult, 90),
      recidivaLocal: false, dataRecidivaLocal: '', metastases: false, dataMetastases: '', localMetastases: [], dataObito: '', causaObito: '', adjuvancia: 'Não indicada', adjEsquema: '', adjInicio: '', adjFim: '', dataConsultaOncologia: '', dataDecisaoAdj: '',
      cea: '', notas: '', ativo: true, rgoId: rgo2, ww: true, wwInicio: grupo, wwRecrescimento: false, wwRecrescimentoData: '', wwResgate: '', wwResgateData: '', larsRespostas: {}, larsScore: '', larsData: '' });
  }
  // Operados ainda internados (e um reinternamento), para o Internamento ter exemplos.
  const RECENTES = [
    { d: 1, loc: 'Recto', seg: 'Recto médio', cir: 'Resseção anterior baixa do recto', ab: 'Robótica', an: 'Colorretal', est: 'Ileostomia de proteção', cama: '12', plano: 'Levante; dieta líquida; vigiar estoma', ev: [] },
    { d: 5, loc: 'Cólon', seg: 'Cólon ascendente', cir: 'Hemicolectomia direita', ab: 'Laparoscópica', an: 'Ileocólica', est: 'Nenhum', cama: '7', plano: 'Reiniciar dieta líquida se tolerar clampagem da SNG',
      ev: [['ileo', 3, 'Pausa alimentar e/ou sonda nasogástrica'], ['itu', 4, 'Antibioterapia']] },
    { d: 9, loc: 'Recto', seg: 'Recto inferior', cir: 'Resseção anterior baixa do recto', ab: 'Laparoscópica', an: 'Colorretal', est: 'Ileostomia de proteção', cama: '15', plano: 'TC de controlo do dreno pélvico',
      ev: [['deiscencia', 5, 'Drenagem percutânea guiada por imagem'], ['lra', 5, 'Fluidoterapia / ajuste da medicação']] },
    { d: 16, loc: 'Cólon', seg: 'Cólon sigmoide', cir: 'Sigmoidectomia', ab: 'Laparoscópica', an: 'Colorretal', est: 'Nenhum', cama: '4', plano: 'Antibioterapia EV; reavaliar com TC', alta: 6, reint: 13, motivo: 'Coleção pélvica',
      ev: [['colecao', 13, 'Antibioterapia']] }
  ];
  for (const r of RECENTES) {
    const processo = proc(), nm = nome(), cir = addDays(td, -r.d);
    const dx = compDiagnostico('Adenocarcinoma', r.seg);
    out.doentes.push({ id: 'p-' + processo, processo, nome: nm, genero: r.d % 2 ? 'M' : 'F', dataNasc: addDays(td, -yrs(58 + r.d * 2)), dataDiagnostico: addDays(cir, -70), localizacao: r.loc, segmento: r.seg, cid10: r.loc === 'Recto' ? 'C20' : 'C18.' + (r.seg === 'Cólon ascendente' ? '2' : '7'),
      cT: 'cT3', cN: 'cN0', cM: 'cM0', distanciaMA: r.loc === 'Recto' ? '7' : '', peso: '74', altura: '168', ecog: '0', charlson: [], charlsonNenhuma: true, anticoag: 'Não', tabagismo: 'Nunca fumou', apresentacao: 'Eletiva', ceaDx: '2.4', notas: '' });
    const ev = r.ev.map(([tipo, dia, tratamento]) => ({ id: uid(), tipo, data: addDays(cir, dia), tratamento, obito: false, notas: '' }));
    const ordem = ['0', 'I', 'II', 'IIIa', 'IIIb'];
    const grau = { 'Pausa alimentar e/ou sonda nasogástrica': 'I', Antibioterapia: 'II', 'Drenagem percutânea guiada por imagem': 'IIIa', 'Fluidoterapia / ajuste da medicação': 'I' };
    const clav = ev.reduce((m, e) => (ordem.indexOf(grau[e.tratamento]) > ordem.indexOf(m) ? grau[e.tratamento] : m), '0');
    out.operados.push({ id: uid(), processo, nome: nm, idade: String(58 + r.d * 2), tipoPatologia: r.loc, diagnostico: dx, dxTipo: 'Adenocarcinoma', dxLocal: r.seg, cirurgia: compCirurgia(r.cir, r.ab, '', false), cirTipo: r.cir,
      tipoAdmissao: 'Convencional', oncologico: true, principal: true, dataLIC: addDays(cir, -25), notas: '', ordem: '1', salaId: '', dataCir: cir, tipoSala: 'MT', local: 'Bloco Central', producao: 'Normal', listaOrigem: 'Principal',
      histologiaPendente: true, histologiaPronta: false, rgoId: '', asa: 'II', urgente: false, pcs: [], abordagem: r.ab, convertida: false, anastomose: r.an, anastTecnica: 'Mecânica', anastConfig: r.an === 'Ileocólica' ? 'Látero-lateral' : 'Término-terminal',
      estoma: r.est, duracao: String(150 + r.d * 10), hPrefixo: 'p', enfermaria: 'Cirurgia B', cama: r.cama, plano: r.plano,
      complicacoes: ev, semComplicacoes: !ev.length && !!r.alta, clavien: ev.length ? clav : r.alta ? '0' : '', reops: [],
      compDeiscencia: ev.some((e) => e.tipo === 'deiscencia'), compDrenagem: ev.some((e) => e.tratamento.startsWith('Drenagem percutânea')), deiscenciaGrau: ev.some((e) => e.tipo === 'deiscencia') ? 'B' : '',
      deiscenciaData: (ev.find((e) => e.tipo === 'deiscencia') || {}).data || '', compOutras: ev.filter((e) => !['deiscencia', 'colecao'].includes(e.tipo)).map((e) => ({ ileo: 'íleo prolongado', itu: 'infeção urinária', lra: 'lesão renal aguda' })[e.tipo]).join('; '),
      dataAlta: r.alta ? addDays(cir, r.alta) : '', ...(r.reint ? { reinternamento30: 'Sim', reinternamentoData: addDays(cir, r.reint), reinternamentoMotivo: r.motivo, reinternamentoAlta: '', reinternadoAtivo: true } : {}) });
  }
}
const TRG0 = '0 (resposta completa)', TRG1 = '1 (quase completa)', TRG2 = '2 (parcial)', TRG3 = '3 (fraca ou ausente)';
