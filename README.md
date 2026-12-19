# Percurso do doente · Cirurgia Colorretal (HGO)

App web da equipa de Cirurgia Colorretal para gerir o percurso do doente oncológico, desde a primeira consulta até ao follow-up, com a estatística de tempos, morbimortalidade e sobrevida. É independente dos serviços institucionais: o código está alojado no GitHub Pages e os dados ficam, **encriptados**, no OneDrive da conta Outlook da equipa.

Foi reconstruída a partir das apps Power Apps *HB-Colorectal* e *HB-Sec* do Hospital de Braga (mesma estrutura de listas e a mesma lógica), com um design novo e sem nenhum dado de doentes do HB.

👉 **Para pôr a funcionar, segue o [CONFIGURAR.md](CONFIGURAR.md).**

## O que faz

**Percurso do doente** (o menu desenha o percurso como uma linha com paragens):

| Módulo | O que faz |
|---|---|
| **Consulta** | Ficha do doente (género, data de nascimento e idade, data do diagnóstico, segmento e CID-10, distância à margem anal, cTNM, MRF, EMVI e gânglios laterais na RM; **peso, altura e IMC, ECOG, índice de Charlson com e sem idade, antiagregação/anticoagulação, tabagismo, apresentação eletiva ou urgente — oclusão, stent, perfuração, hemorragia —, CEA ao diagnóstico, RAS e BRAF**), **datas do pedido de consulta, da triagem e da 1.ª consulta, com os intervalos pedido → triagem → consulta calculados**, motivo e origem (inclui «Reunião de grupo»). Doentes vistos em consulta que ainda precisam de estadiamento, separados em **Recto e canal anal** (com RM pélvica) e **Cólon**: colonoscopia com biópsias, análises e marcadores, revisão de lâminas, TC TAP (e RM pélvica no recto), consentimento e LIC. Cada exame tem um estado (por pedir → pedido → marcado → feito, ou não necessário), datas e resultado. **Quando está tudo feito, o doente passa sozinho para a reunião de grupo seguinte**, levando os resultados para o relatório. Se o grupo decidir **Exames**, volta à Consulta com os exames pedidos e regressa ao grupo quando estiverem feitos. Se a decisão for **Cirurgia**, entra na lista de espera com a data e o n.º da LIC e a data do consentimento. |
| **Reunião de grupo** | Doentes por marcar, com exames pedidos e datas. A reunião do dia regista a decisão e o intuito. Segundo a decisão: **Cirurgia** inscreve o doente na lista de espera (prioritário, oncológico) e propõe logo o pré-operatório; **Neoadjuvância** passa-o para o seguimento; **Exames** devolve-o à Consulta (ou ao Reestadiamento) com os exames pedidos; **Oncologia (adjuvância)** e **Follow-up** passam-no ao Follow-up; **Watch & wait** passa-o ao Follow-up em vigilância ativa (reavaliação a 3 meses); **Remarcar** volta a marcá-lo noutra data. Inclui relatório do grupo (texto formatado), histórico, impressão e email para o secretariado. |
| **Neoadjuvância** | Radioterapia (esquema, dose em Gy, frações, início e fim) e quimioterapia (esquema, ciclos, início e fim), **cumprimento do tratamento e toxicidade máxima (CTCAE)**. Do fim do tratamento calcula a consulta, o reestadiamento, o pré-op e a janela cirúrgica (TNT à parte). Pedido de consulta por email. |
| **Reestadiamento** | Exames após a neoadjuvância (RM pélvica, TC TAP, retoscopia, CEA), ycTNM, resposta clínica, MRF e mrTRG. Quando estão feitos, o doente volta sozinho ao grupo (discussão pós-neoadjuvância). |
| **Lista de espera** | Ordenada pela LIC, só com a marcação de bloco; separador **Prontos para marcar** (com LIC e consentimento); filtros (estado, prioridade, patologia, oncológico, **risco de vale**), data do vale, estado da LIC, alerta e notas. Impressão, email e exportação CSV. |
| **Pré-operatório** | Doentes com bloco marcado nas próximas 4 semanas (configurável), agrupados por dia de cirurgia, com quatro verificações: **consentimento, análises com coagulação, ECG e RX de tórax**. Destaca a vermelho quem é operado nos próximos 7 dias sem tudo feito. Informação para casa imprimível e lista de pendentes para o secretariado. |
| **Bloco operatório** | Salas da equipa (calendário, repetição semanal, cirurgiões) e programação de cada sala: **ordem dos doentes com setas (1.º, 2.º, 3.º tempo…)**, caixas do pré-operatório (CI, análises, ECG, RX) em cada doente, tipo de admissão, processo pronto, mudar de sala, desmarcar, plano operatório impresso ou por email. As alterações a menos de 8 dias geram tarefas para o secretariado, como no HB. |
| **Pós-operatório** | Salas que já passaram: **Operado** ou **Adiado** (com motivo). Registo operatório: ASA, procedimentos em **ICD-10-PCS**, abordagem, anastomose (tipo, técnica, configuração), estoma, duração, alta, complicações (deiscência com **grau ISREC A/B/C** e data, infeção da ferida, hemorragia, reintervenção, drenagem radiológica, outras), **Clavien-Dindo**, **transfusão, perfuração do tumor/peça, reinternamento a 30 dias** (data e motivo) e **encerramento do estoma** temporário (de proteção ou Hartmann; também reconhecido quando se regista a cirurgia de reconstrução) ou estoma definitivo. Reintervenções com a cirurgia feita e o código ICD-10-PCS. Separadores de complicações e reintervenções. |
| **Histologia** | pTNM/ypTNM com **estádio AJCC 8.ª ed. calculado**, gânglios isolados e positivos, EMVI, invasão linfovascular e perineural, radicalidade (R0/R1/R2), margem circunferencial e distal, qualidade do mesorreto/mesocólon, TRG, MMR, **depósitos tumorais e budding**. Ao levar ao grupo, a cirurgia, as complicações e a histologia entram no relatório. |
| **Follow-up** | Entram pela decisão do grupo pós-operatório (**Oncologia (adjuvância)** ou **Follow-up**) ou à mão (doentes antigos). Estado (vivo sem doença, vivo com doença, falecido, perdido), tempo desde a cirurgia, última e próxima consulta, recidiva local, metástases (data e local), óbito (data e causa), adjuvância (esquema e datas), **tratamento da recidiva, segundo tumor primário, LARS score** (questionário de 5 perguntas, com o resultado calculado) e **watch & wait** (início, recrescimento, tratamento de resgate). Alerta de consultas em atraso; botão **Levar ao grupo** para recidivas ainda não rediscutidas. |

**Apoio:** Doentes (lista de todos os doentes com a ficha e a cronologia do percurso; carregar no nome de um doente em qualquer ecrã abre a ficha), **Dados em falta** (completude por área — ficha, neoadjuvância, registo operatório, histologia, follow-up —, campos mais em falta, filtro por campo, «Completar» abre o registo certo, Excel), Secretariado (agendamentos com datas de anestesia, análises, ECG e contacto; consultas de grupo e de pré-op; tarefas), Internamento, Textos e documentos (modelos e consentimento informado imprimível), Ferramentas (IMC, MUST, ECOG, ASA, Clavien-Dindo, limpar texto colado de PDFs), Equipa, Estatística e Definições (todas as listas, os dias e os prazos são editáveis).

**Estatística:** produção por tipo de sala, adiamentos, lista de espera e grupo; **tempos do percurso** (acesso: pedido de consulta → triagem → 1.ª consulta; 1.ª consulta → estadiamento → grupo → neoadjuvância/cirurgia → grupo pós-operatório → adjuvância, e diagnóstico → última consulta), com mediana, P25–P75, média e mínimo–máximo; **morbimortalidade** (complicações, Clavien-Dindo ≥ III, deiscência, conversão, duração, internamento, mortalidade a 30 e 90 dias) e qualidade da histologia (gânglios, R0, CRM, meso, resposta completa); **indicadores de qualidade** numa tabela padronizada (discussão em grupo antes do 1.º tratamento, apresentação urgente, IMC, ECOG, Charlson, cumprimento e toxicidade da neoadjuvância, ypT0N0, abordagem minimamente invasiva, conversão, complicações, deiscência ISREC B/C, reintervenção, reinternamento, transfusão, perfuração, mortalidade, estomas encerrados e estoma permanente a 1 ano, R0, gânglios, CRM, mesorreto, **textbook outcome**, LARS e recrescimento em watch & wait), cada um com numerador, denominador e definição; **sobrevida** global, mortalidade e sobrevida livre de doença a 1, 2, 3, 4 e 5 anos (Kaplan-Meier com IC 95 %, curvas, filtros por localização, estádio e ano). **Exportação de tudo para Excel** (.xlsx), com uma folha por módulo, uma linha por doente pronta para SPSS/R e opção de anonimizar.

**Padronização:** diagnósticos e cirurgias escolhem-se de listas (editáveis em Definições), com a localização do tumor e a abordagem (robótica, laparoscópica, aberta, transanal/perineal) à parte; a conversão para aberta é registada como tal. Os textos antigos são lidos e encaixados na lista sempre que possível. No registo operatório, os códigos ICD-10-PCS são sugeridos a partir da cirurgia, da abordagem e do estoma.

**Passagens automáticas:** Consulta completa → reunião de grupo; decisão de cirurgia → lista de espera (com LIC e consentimento da Consulta); fim da neoadjuvância → reestadiamento → reunião de grupo; histologia registada num doente oncológico → grupo pós-operatório; decisão Oncologia/Follow-up → follow-up. A app verifica estas passagens ao abrir e de minuto a minuto.

**1.ª página:** linha do percurso; painel **Urgente** (pré-operatório incompleto a ≤ 7 dias do bloco, bloco desta semana sem LIC, risco de vale, recidiva/metástases/recrescimento sem rediscussão no grupo, watch & wait com reavaliação em atraso, adjuvância proposta há > 3 semanas sem consulta de Oncologia, neoadjuvância terminada há mais do que a janela cirúrgica sem voltar ao grupo, decisões do grupo por registar); painel **Atenção** (exames, registos e histologias pendentes, estomas abertos há > 6 meses, follow-up em atraso, salas vazias, adiados); tarefas; próximos blocos; resumo de **Dados em falta**.

**Excel:** todas as listas de doentes têm um botão **Excel** que descarrega exatamente o que está no ecrã (com os filtros). Em Estatística, **Estatísticas em Excel** exporta todos os quadros (produção, tempos, morbimortalidade, comparação por abordagem, sobrevida com as curvas) e **Base de dados em Excel** exporta tudo, uma linha por doente.

## Como guarda os dados

- **Conta Outlook da equipa:** um único ficheiro na pasta *Aplicações* do OneDrive dessa conta, encriptado no browser com **AES-256-GCM**. A chave é derivada da palavra-passe da equipa (PBKDF2-SHA256, 310 000 iterações). A Microsoft e o GitHub só veem texto ilegível.
- **Vários dispositivos ao mesmo tempo:** cada campo alterado leva a sua hora. Se duas pessoas mexerem em campos diferentes do mesmo doente, nenhuma das alterações se perde. Se mexerem no mesmo campo, fica a alteração mais recente. A app verifica alterações de outros dispositivos a cada 30 segundos.
- **Sem ligação:** continua a funcionar com a cópia do dispositivo e envia as alterações quando a ligação voltar.
- **Cópias:** uma por dia no OneDrive (60 dias), mais cópias encriptadas que se podem descarregar e importar.
- **Emails** enviados pela conta da equipa (Microsoft Graph). Nos modos locais, o conteúdo é copiado e abre-se o programa de email.

## Diferenças em relação às apps do HB

- **Substituído:** o envio pelo Outlook do Power Apps passou a ser feito pela conta da equipa. As ligações fixas do HB (PCE, eResults, SClínico de Braga) passaram a ser atalhos configuráveis com `{processo}`. A app externa de internamento deu lugar a um módulo próprio. A app do secretariado (que servia vários grupos) foi integrada como módulo, só para esta equipa.
- **Não portado:** listas de outros grupos do HB (Grupos 1, 3 e 4, Bariátrica, Pequena Cirurgia, IMACIRON), impressos próprios do HB (CI vídeo, IMP_UCA, IMP_BOP) e as listas de registo anual do Centro de Referência (não eram usadas em nenhum ecrã).
- **Novo:** ficha do doente, módulo «Consulta» (doentes em estudo antes do grupo), reestadiamento, registo operatório com ICD-10-PCS, histologia estruturada, follow-up, estatística de tempos e sobrevida, exportação para Excel, pré-operatório por lista de verificação, encriptação, sincronização entre dispositivos com fusão por campo, cópias diárias, autoria de cada alteração, repetição semanal de salas, cronologia visual da neoadjuvância, ASA e Clavien-Dindo, exportações CSV, versão para telemóvel.

## Estrutura (para quem a for manter)

```
index.html            página única (CSP restritiva: só fala com a Microsoft)
config.js             clientId do registo Microsoft (único ficheiro a editar)
app/main.js           estrutura, menu e rotas (#/rgo, #/lista, …)
app/store.js          base de dados em memória, fusão, gravação local/OneDrive
app/onedrive.js       login (MSAL), ficheiro no OneDrive, envio de emails (Graph)
app/crypto.js         encriptação (WebCrypto)
app/domain.js         regras do circuito (decisões, vale, bloco, pós-op, neoadjuvância, ficha, follow-up)
app/clinico.js        referências clínicas (CID-10, ICD-10-PCS, TNM/estádio AJCC, Clavien-Dindo…)
app/analise.js        datas do percurso, intervalos, Kaplan-Meier, morbimortalidade, indicadores, textbook outcome
app/qualidade.js      painel de dados em falta e alertas da 1.ª página (critérios escritos num só sítio)
app/retro.js          registo retrospetivo (doente com o percurso já feito, cobertura do ano mês a mês)
app/exportar.js       exportação para Excel (folhas e dicionário de variáveis)
app/xlsx.js           escritor de .xlsx sem bibliotecas externas
app/listas-excel.js   botão Excel de cada lista (colunas por módulo)
app/views/padroes.js  escolha padronizada de diagnóstico, cirurgia e abordagem
app/defaults.js       opções iniciais, textos-modelo e dados de demonstração
app/views/*.js        um ficheiro por módulo
app/ui/               componentes e ícones
assets/app.css        estilos (tipo de letra Atkinson Hyperlegible Next)
vendor/               Preact + htm e MSAL (empacotados, sem dependências externas)
```

Não há passo de compilação: basta editar os ficheiros e enviá-los para o GitHub. Para testar no computador, corre `python -m http.server` nesta pasta e abre `http://localhost:8000`.

Licenças de terceiros: Preact e MSAL (MIT), htm (Apache 2.0), Atkinson Hyperlegible Next (SIL OFL 1.1, em `assets/fonts/OFL.txt`).

### Internamento e complicações (16/12/2026)

- **Percurso:** Bloco → **Pós-operatório** (resultado da sala e registo operatório: ASA, ICD-10-PCS, abordagem, anastomose, estoma, perfuração) → **Internamento** (no menu do percurso, logo a seguir ao Pós-operatório, e na linha do percurso da 1.ª página). Quando a cirurgia é registada como «Operado», o doente passa sozinho para o Internamento e sai com a alta.
- **Internamento**, com quatro separadores: *Internados* (cartões com cama, dia pós-operatório, complicações, Clavien-Dindo, CCI, reintervenções e plano; «Dar alta»; outros internamentos não cirúrgicos), *Altas e anteriores* (operados já com alta, ambulatório ou óbito, para completar complicações até aos 30 dias, a alta e reinternamentos), *Complicações* e *Reintervenções*. **Reinternamento** reabre um operado com alta nos últimos 30 dias.
- **Complicações uma a uma**, cada uma com data, tratamento e notas. O **Clavien-Dindo é automático**: o tratamento escolhido define o grau (ex.: coleção — antibioterapia II, drenagem percutânea IIIa, drenagem cirúrgica IIIb; lesão renal aguda — fluidos I, diálise IVa) e o doente fica com o grau mais alto. Calcula o **CCI** (Comprehensive Complication Index) e o **grau ISREC** da deiscência. Tratamentos cirúrgicos acrescentam a **reintervenção** para completar com a cirurgia e o código ICD-10-PCS. O mesmo diálogo tem a alta, a transfusão e o reinternamento a 30 dias. Há correção manual para casos especiais e para registos antigos (que mantêm o grau até se indicar o tratamento de cada complicação).
- **Estatística → Complicações por cirurgia:** tabela padronizada por tipo de cirurgia, uma complicação em todos os tipos de cirurgia com IC 95% de Wilson, graus e tratamentos, e Clavien-Dindo por cirurgia; filtros de abordagem, eletivas/urgentes e oncológicas. No Excel: matriz por cirurgia, «Complicação × cirurgia» em formato longo e uma linha por complicação.
- **Dados em falta** tem a área *Internamento* separada do *Registo operatório*.

### Registo retrospetivo (17/12/2026)

Para lançar doentes e acontecimentos que já passaram (por exemplo, todo o ano de 2026), com as datas verdadeiras de cada etapa, de forma a entrarem na estatística como os outros.

- **Apoio → Registo retrospetivo:** um formulário por doente com a ficha, a 1.ª consulta (pedido, triagem, consulta e datas da colonoscopia, TC e RM), as **reuniões de grupo com a decisão** de cada uma (o tipo — 1.ª discussão, pós-neoadjuvância, pós-operatório — é sugerido pela data), a neoadjuvância (tipo, início, fim), a cirurgia (data, sala do bloco se existir, cirurgia e abordagem, urgente, LIC, alta, «sem complicações») e o estado atual (follow-up, adjuvância, óbito). Depois de registar, abre logo o registo operatório, as complicações e alta, a histologia, a neoadjuvância e o follow-up para completar. A página mostra **quantos registos há em cada mês do ano** (1.ªs consultas, discussões no grupo, cirurgias), para ver que meses faltam, e a lista dos doentes registados assim, com o que falta completar.
- **Reunião de grupo que já passou:** em *Reunião*, recua até à data e usa «Acrescentar doente discutido»; ao guardar abre-se logo a decisão. As datas do grupo podem ser escolhidas no passado em todos os sítios («Levar ao grupo» na Consulta, Histologia, Neoadjuvância e Follow-up); se a data escolhida já passou, regista-se logo a decisão.
- **Bloco que já passou:** em *Bloco → Programação → Anteriores* aparecem as salas passadas (para uma sala antiga, cria-a com a data). Em cada sala passada: «Registar doente operado nesta sala» (entra diretamente nos operados, sem passar pela lista de espera) e a lista dos operados dessa sala. Em *Bloco → Operados* há «Registar cirurgia neste dia».
- **Decisão «Cirurgia» numa reunião com mais de um mês:** pergunta se o doente já foi operado e, se sim, regista logo a cirurgia.
- **Sem efeitos para a frente:** acontecimentos com mais de 30 dias não criam tarefas para o secretariado (bloco, Oncologia), não marcam o doente para a próxima reunião (estudo ou histologia antigos perguntam em que reunião foi discutido) e uma neoadjuvância antiga não abre reestadiamento. Uma neoadjuvância seguida de cirurgia deixa de aparecer como «em curso».

### Reunião de grupo: calendário e envio das decisões (18/12/2026)

- **Reuniões marcadas sozinhas.** Todas as sextas-feiras às 12:00 (Definições → Geral → Reunião de grupo), exceto feriados: nacionais, Sexta-feira Santa, Corpo de Deus e o municipal de Almada (24 de junho). O calendário vai de janeiro de 2026 até um ano à frente e renova-se sozinho. Para tirar uma reunião (tolerância de ponto, congresso), apaga-se em *Reunião de grupo → Calendário* e não volta a ser criada. Também se podem acrescentar reuniões extra.
- **Sem limite de doentes.** A escolha de data, as setas da *Reunião* e do *Secretariado* e os botões rápidos de «Por marcar» só propõem dias de reunião. Uma data fora do calendário mostra um aviso, e os doentes marcados para dias sem reunião passam para a seguinte num clique. Duas horas depois da hora da reunião, a «próxima reunião» passa a ser a seguinte.
- **A passagem para o grupo é automática, a data não.** Estudo completo e histologia passam o doente para a reunião de grupo, em «Por marcar»; a reunião em que é discutido marca-a a equipa. Na *Reunião*, «Adiar para …» passa o doente para a reunião seguinte (por exemplo, sem anatomia patológica).
- **As decisões saem da lista.** Ao registar a decisão, o doente passa para «Decididos».
- **Envio das decisões do dia.** Quando todas as decisões estão registadas, «Enviar decisões» manda um email (pela conta da equipa) com processo, nome, tipo, decisão, intuito e notas. Vai para a conta da equipa, o secretariado (pessoas com função Secretariado e «Emails extra do secretariado») e os endereços em «Emails para as decisões do grupo» (Definições → Atalhos e documentos), mais os especialistas com email na Equipa. Se uma decisão for alterada depois, volta a ficar por enviar; a 1.ª página avisa quando há decisões por enviar.

### Consulta: filtros por localização e estatística das consultas (19/12/2026)

- **Filtros na Consulta.** Em *Recto e canal anal*: Recto | Canal anal. Em *Cólon*: Cego e ascendente | Ângulo hepático | Transverso | Ângulo esplénico | Descendente | Sigmoide (e «Outras» / «Sem segmento» quando existem), cada um com o número de doentes. O Excel da lista respeita o filtro. Em *Já passaram ao grupo* há um filtro de localização com as mesmas opções. O segmento é o da ficha do doente.
- **Estatística → Consultas.** 1.ªs consultas do período (pela data da consulta, sem reestadiamentos nem estudos cancelados): total, doentes diferentes, oncológicas, quantas já passaram ao grupo, mediana do pedido à consulta; consultas por mês; por localização; cólon e recto por segmento; por diagnóstico, motivo e origem; e a tabela diagnóstico × localização. Tudo também em «Estatísticas em Excel» (folhas «Consultas …»).

### Médico responsável e equipa cirúrgica (19/12/2026 · 2)

- **Consulta, filtro por médico.** Em *Recto e canal anal*, *Cólon* e *Já passaram ao grupo* há uma caixa «Todos os médicos» com cada especialista (e quem tiver doentes atribuídos), o número de doentes de cada um e «Sem médico atribuído». Junta-se aos filtros de localização e ao Excel. Num doente novo, o médico responsável é, por defeito, quem está a usar a app. *Estatística → Consultas* tem «Por médico responsável» (também no Excel).
- **Equipa cirúrgica no registo operatório:** cirurgião principal, ajudantes (escolhidos da Equipa, especialistas e internos), outros elementos fora da lista e anestesista. Se ainda não estiver preenchida, parte dos cirurgiões da sala do bloco. Aparece nas listas de operados, no Excel dos operados e na base de dados («Cirurgião principal», «Ajudantes», «Anestesista»), e em *Estatística → Produção* («Por cirurgião principal» e «Participação na equipa», cirurgião ou ajudante — útil para a caderneta dos internos).
- **Excel com todos os dados.** Em *Doentes* (e em *Estatística*) há «Excel com todos os dados»: uma folha *Doentes* com uma linha por doente (ficha, consulta e médico responsável, grupo, neoadjuvância, cirurgia e equipa cirúrgica, complicações, histologia, follow-up, intervalos do percurso e sobrevida, e se foi registo retrospetivo), uma folha por módulo e um dicionário das colunas. Pode ser anonimizado para trabalhos.

