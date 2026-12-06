// Valores iniciais. Tudo isto é editável em Definições dentro da app.

export const COLLECTIONS = ['rgo', 'lista', 'salas', 'operados', 'neoadj', 'tarefas', 'adiamentos', 'pessoas', 'textos', 'internamento', 'config'];

export const TIPO_SALA_LABEL = { M: 'Manhã', T: 'Tarde', MT: 'Dia inteiro' };

export const ACOES_DECISAO = {
  concluir: 'Fechar discussão',
  lista: 'Inscrever na lista de espera',
  neoadj: 'Iniciar seguimento de neoadjuvância',
  remarcar: 'Voltar a discutir noutra data'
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
    rgoWeekday: 3,
    preopWeekday: 5,
    consultaWeekday: 4,
    vale: { dias: 135, alertaNormal: 90, alertaPrioritario: 20 },
    neoadj: { tntSemanas: 4, consultaSemanas: 6, reestadiamentoSemanas: 8, preopSemanas: 9, cirurgiaMinSemanas: 10, cirurgiaMaxSemanas: 12 },
    choices: {
      tipoPatologia: ['Cólon', 'Recto', 'Canal anal', 'Proctologia', 'Parede abdominal', 'Outra'],
      tipoAdmissao: ['Convencional', 'Ambulatório'],
      prioridade: ['Normal', 'Prioritário', 'Muito prioritário'],
      estadoLIC: ['Ativa', 'Sem LIC', 'Transferido (vale)', 'Readmitido'],
      tipoRgo: ['1.ª discussão', 'Pós-operatório', 'Remarcação', 'Pós-neoadjuvância', 'Recidiva', 'Outro'],
      decisao: ['Cirurgia', 'Neoadjuvância', 'Exames', 'Remarcar', 'QT paliativa', 'Vigilância', 'Cuidados paliativos', 'Outra'],
      intuito: ['Curativo', 'Paliativo', 'Neoadjuvante', 'Adjuvante'],
      tipoNeoadj: ['TNT', 'QRT longa', 'RT curta', 'QT'],
      presencial: ['Presencial', 'Não presencial'],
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
      'Exames': 'remarcar',
      'Remarcar': 'remarcar'
    },
    intuitoNeoadj: 'Neoadjuvante',
    links: [
      { nome: 'SClínico', url: '' },
      { nome: 'Resultados de exames', url: '' },
      { nome: 'Imagiologia (PACS)', url: '' }
    ],
    prepIntestinalUrl: '',
    infoDomicilio: INFO_DOMICILIO,
    emailsExtra: ''
  };
}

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
  const out = { rgo: [], lista: [], salas: [], operados: [], neoadj: [], tarefas: [], adiamentos: [], pessoas: [], textos: [], internamento: [] };

  const pessoas = [
    ['Dr. Pedro Fictício', 'PF', 'Especialista'], ['Dr.ª Marta Exemplo', 'ME', 'Especialista'], ['Dr. Nuno Teste', 'NT', 'Especialista'],
    ['Dr. Tomás Interno', 'TI', 'Interno (IFE)'], ['Dr.ª Inês Residente', 'IR', 'Interno (IFE)'], ['Sr.ª Paula Secretária', 'PS', 'Secretariado']
  ];
  for (const [n, a, t] of pessoas) out.pessoas.push({ id: uid(), nome: n, abreviatura: a, email: '', tipo: t, ativo: true });
  const esp = out.pessoas.filter((p) => p.tipo === 'Especialista').map((p) => p.id);

  const rgoNext = nextWeekday(3, td);
  for (let i = 0; i < 9; i++) {
    const [dx] = pick(DX.slice(0, 7));
    const past = i < 2;
    out.rgo.push({
      id: uid(), processo: proc(), nome: nome(), tipo: i === 3 ? 'Pós-operatório' : '1.ª discussão', diagnostico: dx,
      dataGrupo: i < 5 ? (past ? addDays(rgoNext, -7) : rgoNext) : (i === 5 ? addDays(rgoNext, 7) : ''),
      presencial: i % 3 === 0 ? 'Presencial' : 'Não presencial', pedidoExames: i > 5,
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
      dataPreOp: i >= 7 && i < 10 ? addDays(nextWeekday(5, td), -14) : i < 7 || i === 11 ? nextWeekday(5, td) : '', preOpMarcado: i < 4, estomaterapia: dx.includes('recto'), estomaMarcado: false,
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

  out.internamento.push({ id: uid(), processo: proc(), nome: nome(), idade: '71', sexo: 'F', dataInt: addDays(td, -4), enfermaria: 'Cirurgia A', cama: '12', tipoAdmissao: 'Programada', motivo: 'Neoplasia do sigmoide', cirurgia: 'Sigmoidectomia laparoscópica', atb: '', antecedentes: '', plano: 'Dieta líquida; levante', notas: '', alta: false, dataAlta: '', estadoAlta: '', reinternamento: false });
  out.internamento.push({ id: uid(), processo: proc(), nome: nome(), idade: '64', sexo: 'M', dataInt: addDays(td, -1), enfermaria: 'Cirurgia A', cama: '7', tipoAdmissao: 'Urgente', motivo: 'Oclusão intestinal', cirurgia: '', atb: '', antecedentes: '', plano: 'SNG; vigiar', notas: '', alta: false, dataAlta: '', estadoAlta: '', reinternamento: false });
  return out;
}
