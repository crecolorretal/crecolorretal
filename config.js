// ─────────────────────────────────────────────────────────────────────────────
// Configuração técnica da app. É o ÚNICO ficheiro que tens de editar depois de
// registar a app no portal da Microsoft (ver CONFIGURAR.md, passo 2).
// Não coloques aqui palavras-passe nem dados de doentes: este ficheiro é público.
// ─────────────────────────────────────────────────────────────────────────────
window.APP_CONFIG = {
  // "Application (client) ID" que o portal Azure te dá ao registar a app.
  // Enquanto estiver vazio, só os modos "Só neste dispositivo" e "Demonstração" ficam disponíveis.
  clientId: "f733f5d2-c6be-48ea-9525-6243c88185d6",

  // Contas pessoais (@outlook.com / @hotmail.com) usam "consumers".
  // Se um dia usarem uma conta de trabalho, mudem para "common".
  authority: "https://login.microsoftonline.com/consumers",

  // Nome do ficheiro de dados dentro do OneDrive da conta da equipa
  // (fica na pasta Aplicações/<nome da app>). Não precisas de mudar.
  dataFile: "hgo-colorretal.db",

  // Intervalo (segundos) entre verificações de alterações feitas noutros computadores.
  syncIntervalSeconds: 30
};
