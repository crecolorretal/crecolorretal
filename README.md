# Percurso do doente · Cirurgia Colorretal (HGO)

App web da equipa de Cirurgia Colorretal para gerir o percurso do doente oncológico, desde a reunião de grupo até à histologia. É independente dos serviços institucionais: o código está alojado no GitHub Pages e os dados ficam, **encriptados**, no OneDrive da conta Outlook da equipa.

Foi reconstruída a partir das apps Power Apps *HB-Colorectal* e *HB-Sec* do Hospital de Braga (mesma estrutura de listas e a mesma lógica), com um design novo e sem nenhum dado de doentes do HB.

👉 **Para pôr a funcionar, segue o [CONFIGURAR.md](CONFIGURAR.md).**

## O que faz

**Percurso do doente** (o menu desenha o percurso como uma linha com paragens):

| Módulo | O que faz |
|---|---|
| **Reunião de grupo** | Doentes por marcar, com exames pedidos e datas. A reunião do dia regista a decisão e o intuito. Segundo a decisão: **Cirurgia** inscreve o doente na lista de espera (prioritário, oncológico) e propõe logo o pré-operatório; **Neoadjuvância** passa-o para o seguimento; **Exames/Remarcar** volta a marcá-lo noutra data. Inclui relatório do grupo (texto formatado), histórico, impressão e email para o secretariado. |
| **Neoadjuvância** | Data de fim do tratamento → cálculo automático da consulta, do reestadiamento, do pré-op e da janela cirúrgica (TNT à parte). Pedido de consulta por email e marcação no grupo pós-neoadjuvância. |
| **Lista de espera** | Ordenada pela LIC, com filtros (estado, prioridade, patologia, pré-op, oncológico, **risco de vale**), data do vale, estado da LIC, alerta e notas. Impressão, email e exportação CSV. |
| **Pré-operatório** | Consulta do dia, estomaterapia, alertas, informação para o doente levar para casa (imprimível) e lista para o secretariado. |
| **Bloco operatório** | Salas da equipa (calendário, repetição semanal, cirurgiões) e programação de cada sala: ordem, tipo de admissão, processo pronto, mudar de sala, desmarcar, plano operatório impresso ou por email. As alterações a menos de 8 dias geram tarefas para o secretariado, como no HB. |
| **Pós-operatório** | Salas que já passaram: **Operado** (com ou sem histologia) ou **Adiado** (com motivo, para a estatística). |
| **Histologia** | Operados à espera de resultado → levar ao grupo pós-operatório ou passar a seguimento em consulta. |

**Apoio:** Secretariado (agendamentos com datas de anestesia, análises, ECG e contacto; consultas de grupo e de pré-op; tarefas), Internamento, Textos e documentos (modelos e consentimento informado imprimível), Ferramentas (IMC, MUST, ECOG, ASA, Clavien-Dindo, limpar texto colado de PDFs), Equipa, Estatística (produção por tipo de sala, adiamentos, lista de espera, grupo) e Definições (todas as listas, os dias e os prazos são editáveis).

## Como guarda os dados

- **Conta Outlook da equipa:** um único ficheiro na pasta *Aplicações* do OneDrive dessa conta, encriptado no browser com **AES-256-GCM**. A chave é derivada da palavra-passe da equipa (PBKDF2-SHA256, 310 000 iterações). A Microsoft e o GitHub só veem texto ilegível.
- **Vários dispositivos ao mesmo tempo:** cada campo alterado leva a sua hora. Se duas pessoas mexerem em campos diferentes do mesmo doente, nenhuma das alterações se perde. Se mexerem no mesmo campo, fica a alteração mais recente. A app verifica alterações de outros dispositivos a cada 30 segundos.
- **Sem ligação:** continua a funcionar com a cópia do dispositivo e envia as alterações quando a ligação voltar.
- **Cópias:** uma por dia no OneDrive (60 dias), mais cópias encriptadas que se podem descarregar e importar.
- **Emails** enviados pela conta da equipa (Microsoft Graph). Nos modos locais, o conteúdo é copiado e abre-se o programa de email.

## Diferenças em relação às apps do HB

- **Substituído:** o envio pelo Outlook do Power Apps passou a ser feito pela conta da equipa. As ligações fixas do HB (PCE, eResults, SClínico de Braga) passaram a ser atalhos configuráveis com `{processo}`. A app externa de internamento deu lugar a um módulo próprio. A app do secretariado (que servia vários grupos) foi integrada como módulo, só para esta equipa.
- **Não portado:** listas de outros grupos do HB (Grupos 1, 3 e 4, Bariátrica, Pequena Cirurgia, IMACIRON), impressos próprios do HB (CI vídeo, IMP_UCA, IMP_BOP) e as listas de registo anual do Centro de Referência (não eram usadas em nenhum ecrã).
- **Novo:** encriptação, sincronização entre dispositivos com fusão por campo, cópias diárias, autoria de cada alteração, repetição semanal de salas, cronologia visual da neoadjuvância, ASA e Clavien-Dindo, exportações CSV, versão para telemóvel.

## Estrutura (para quem a for manter)

```
index.html            página única (CSP restritiva: só fala com a Microsoft)
config.js             clientId do registo Microsoft (único ficheiro a editar)
app/main.js           estrutura, menu e rotas (#/rgo, #/lista, …)
app/store.js          base de dados em memória, fusão, gravação local/OneDrive
app/onedrive.js       login (MSAL), ficheiro no OneDrive, envio de emails (Graph)
app/crypto.js         encriptação (WebCrypto)
app/domain.js         regras do circuito (decisões, vale, bloco, pós-op, neoadjuvância)
app/defaults.js       opções iniciais, textos-modelo e dados de demonstração
app/views/*.js        um ficheiro por módulo
app/ui/               componentes e ícones
assets/app.css        estilos (tipo de letra Atkinson Hyperlegible Next)
vendor/               Preact + htm e MSAL (empacotados, sem dependências externas)
```

Não há passo de compilação: basta editar os ficheiros e enviá-los para o GitHub. Para testar no computador, corre `python -m http.server` nesta pasta e abre `http://localhost:8000`.

Licenças de terceiros: Preact e MSAL (MIT), htm (Apache 2.0), Atkinson Hyperlegible Next (SIL OFL 1.1, em `assets/fonts/OFL.txt`).
