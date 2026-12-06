# Configurar a app (passo a passo)

São três passos, feitos uma única vez: **(1)** publicar a app no GitHub Pages, **(2)** registar a app na Microsoft com a conta Outlook da equipa e **(3)** abrir a app e criar a palavra-passe da equipa. Demora cerca de 20 minutos.

> Enquanto o passo 2 não estiver feito, a app já funciona nos modos **"Só neste dispositivo"** e **"Demonstração"**.

---

## 1. Publicar no GitHub Pages

O GitHub guarda o código e transforma-o num site com um endereço próprio. A conta do GitHub pode ser a tua conta pessoal: não precisa de ser a da equipa.

1. Cria uma conta em <https://github.com> (ou entra na tua).
2. Carrega em **+ → New repository**.
   - **Repository name:** `colorretal`
   - Escolhe **Public**. Com a conta gratuita, o GitHub Pages só funciona em repositórios públicos. O código não tem dados nem palavras-passe.
   - Carrega em **Create repository**.
3. **Descompacta o zip no computador**, porque o GitHub não abre ficheiros .zip. Entra na pasta `colorretal-hgo`, seleciona **tudo o que está lá dentro** (Ctrl+A) e arrasta para a página do repositório, em **"uploading an existing file"** (ou **Add file → Upload files**). Carrega em **Commit changes**.
   - ✅ Na página principal do repositório tens de ver **logo** `index.html`, `config.js` e as pastas `app`, `assets` e `vendor`.
   - ❌ Se vires só `colorretal-hgo.zip`, ou só uma pasta `colorretal-hgo`, os ficheiros não estão no sítio certo. Apaga e volta a carregar o **conteúdo** da pasta.
4. Usa as **definições do repositório**, não as da tua conta. Na página do repositório, no separador de cima (ao lado de *Code*), carrega em **⚙ Settings**. No telemóvel, este separador está escondido no menu **⋯**. Depois, no menu da esquerda, carrega em **Pages**.
   - Em *Build and deployment* → **Source: Deploy from a branch** → **Branch: main**, pasta **/ (root)** → **Save**.
   - Se aparecer "Upgrade or make this repository public", o repositório está privado. Corrige em **Settings → General**, ao fundo: **Change visibility → Make public**.
5. Ao fim de 1 ou 2 minutos, no topo da mesma página **Pages**, aparece *"Your site is live at …"*, com o endereço da app. Fica do género:
   `https://O-TEU-UTILIZADOR.github.io/colorretal/`
   **Guarda este endereço**, porque vais precisar dele no passo 2.

## 2. Registar a app na Microsoft (conta Outlook da equipa)

É este registo que autoriza a app a guardar os dados no OneDrive da conta da equipa e a enviar emails a partir dela.

1. Entra em <https://entra.microsoft.com> (ou <https://portal.azure.com>) **com o email Outlook da equipa**.
   - Se a Microsoft disser que a conta não tem diretório ou subscrição, cria uma conta Azure gratuita em <https://azure.microsoft.com/free>. Pode pedir um cartão, mas só para confirmar a identidade: o registo de aplicações não tem custos.
2. Abre **Aplicações → Registos de aplicações → Novo registo** (em inglês: *App registrations → New registration*).
   - **Nome:** `Colorretal HGO`
   - **Tipos de conta suportados:** *Apenas contas Microsoft pessoais* (*Personal Microsoft accounts only*)
   - **URI de redirecionamento:** escolhe a plataforma **Aplicação de página única (SPA)** e cola o endereço do passo 1.5, **com a barra no fim**, por exemplo `https://NOME-DA-CONTA.github.io/colorretal/`
   - Carrega em **Registar**.
3. Na página da aplicação, copia o **ID da aplicação (cliente)** (*Application (client) ID*). É um código do género `1a2b3c4d-…`.
4. Abre **Permissões de API → Adicionar uma permissão → Microsoft Graph → Permissões delegadas** e acrescenta:
   - `Files.ReadWrite.AppFolder`, para guardar os dados numa pasta própria da app no OneDrive;
   - `Mail.Send`, para enviar emails em nome da conta da equipa;
   - `User.Read` (normalmente já vem incluída).
   Com contas pessoais não precisas de "consentimento de administrador": a autorização é pedida no primeiro login.
5. No GitHub, abre o ficheiro `config.js`, carrega no lápis (✏️ *Edit*) e cola o ID entre as aspas:
   ```js
   clientId: "1a2b3c4d-....",
   ```
   Carrega em **Commit changes** e espera cerca de 1 minuto até o GitHub Pages atualizar.

## 3. Primeira utilização

**No primeiro computador:**
1. Abre o endereço da app e escolhe **Conta Outlook da equipa**.
2. Entra com o email da equipa e aceita as permissões.
3. Cria a **palavra-passe da equipa**. Escolhe uma frase longa, porque é ela que encripta os dados.
4. Escolhe o teu nome (ou acrescenta-te). A partir daí, cada alteração fica registada com esse nome.
5. Em **Definições**, confirma:
   - o dia do grupo oncológico e do pré-operatório;
   - os prazos do vale cirúrgico (estão os valores da app de Braga, por isso confirmem com a UHGIC);
   - as listas (locais de bloco, tipos de patologia…);
   - os atalhos para o SClínico e os resultados. Se o endereço tiver `{processo}`, a app substitui-o pelo número do doente.
6. Em **Equipa**, acrescenta os especialistas, os internos e o secretariado, com os respetivos emails.

**Nos outros computadores e telemóveis:** abre o mesmo endereço, escolhe **Conta Outlook da equipa**, entra com a mesma conta e escreve a palavra-passe da equipa.

## Usar como uma app (ícone no telemóvel e no computador)

Não há loja de aplicações: a app abre-se pelo endereço do passo 1.5 e pode ser "instalada" com um ícone próprio. Quando alguém altera o código no GitHub, atualiza-se sozinha.

- **iPhone (Safari):** abre o endereço → botão **Partilhar** (quadrado com seta) → **Adicionar ao ecrã principal**.
- **Android (Chrome):** abre o endereço → menu **⋮** → **Instalar aplicação** (ou *Adicionar ao ecrã principal*).
- **Computador (Edge):** menu **⋯** → **Aplicações** → **Instalar este site como uma aplicação**.
- **Computador (Chrome):** ícone de instalar na barra de endereço (um ecrã com uma seta), ou menu **⋮** → **Transmitir, guardar e partilhar** → **Instalar página como app**.

A app passa a abrir numa janela própria, sem barra de endereço, com o ícone azul do "percurso".

---

## Regras de segurança (importante)

- **Ativa a verificação em dois passos** na conta Outlook da equipa: <https://account.microsoft.com/security>.
- **Palavra-passe da equipa:** passa-a apenas pessoalmente, nunca por email ou WhatsApp. **Se se perder, os dados não podem ser recuperados por ninguém.** Guardem-na num local seguro.
- **Em computadores partilhados do hospital**, desmarca *"Lembrar neste dispositivo"* ao desbloquear. No fim do turno, usa **Definições → Dados e segurança → Apagar deste dispositivo**.
- **Cópias de segurança:** a app grava uma cópia por dia no OneDrive da equipa (pasta *Aplicações/…/copias*, mantida durante 60 dias). Além disso, podes descarregar uma cópia encriptada em **Definições → Dados e segurança**.
- **Proteção de dados:** esta app guarda dados de saúde identificáveis fora dos sistemas da ULS. A encriptação reduz muito o risco, mas não substitui a autorização. Falem com o Encarregado de Proteção de Dados (EPD) da ULS Almada-Seixal antes de a usarem com doentes reais.

## Problemas comuns

| Sintoma | Causa provável e solução |
|---|---|
| "Conta Outlook da equipa" aparece desativada | O `clientId` em `config.js` está vazio ou o GitHub Pages ainda não atualizou. Espera 1 minuto e recarrega com Ctrl+F5. |
| Erro da Microsoft *redirect URI mismatch* | O endereço registado no passo 2 tem de ser **exatamente** o da app, com `/` no fim. |
| Erro *unauthorized_client* ou *not enabled for consumers* | No registo, o tipo de conta tem de incluir **contas Microsoft pessoais**. |
| "Palavra-passe da equipa incorreta" num dispositivo que funcionava | Alguém mudou a palavra-passe da equipa. Pede-lhe a nova. |
| Indicador "Sem ligação" | As alterações ficam guardadas no dispositivo e são enviadas sozinhas quando a ligação voltar. |
