// Ligação à conta Microsoft (Outlook) da equipa: login (MSAL), ficheiro de dados no OneDrive
// (pasta "Aplicações" da conta) e envio de emails. Usa apenas o Microsoft Graph.

const GRAPH = 'https://graph.microsoft.com/v1.0';
const SCOPES = ['User.Read', 'Files.ReadWrite.AppFolder', 'Mail.Send'];

let msal = null;
let msalLib = null;
let account = null;

const cfg = () => window.APP_CONFIG || {};
// Só para testes automáticos (simulação do OneDrive); nunca é ativado em uso normal.
const fake = () => window.__HGO_FAKE_GRAPH__ === true;
const base = () => `${GRAPH}/me/drive/special/approot`;
const fileName = () => cfg().dataFile || 'hgo-colorretal.db';

export function isConfigured() {
  return fake() || !!(cfg().clientId && cfg().clientId.trim());
}

export async function init() {
  if (fake()) { account = account || { username: 'equipa.teste@outlook.com' }; return account; }
  if (msal) return account;
  msalLib = await import('../vendor/msal.js');
  msal = new msalLib.PublicClientApplication({
    auth: {
      clientId: cfg().clientId.trim(),
      authority: cfg().authority || 'https://login.microsoftonline.com/consumers',
      redirectUri: location.origin + location.pathname.replace(/index\.html$/, ''),
      navigateToLoginRequestUrl: false
    },
    cache: { cacheLocation: 'localStorage' }
  });
  await msal.initialize();
  const res = await msal.handleRedirectPromise();
  if (res && res.account) msal.setActiveAccount(res.account);
  account = msal.getActiveAccount() || msal.getAllAccounts()[0] || null;
  if (account) msal.setActiveAccount(account);
  return account;
}

export function getAccount() {
  return account;
}

export async function signIn() {
  await init();
  await msal.loginRedirect({ scopes: SCOPES, prompt: 'select_account' });
}

export async function signOut() {
  await init();
  const acc = account;
  account = null;
  await msal.logoutRedirect({ account: acc, postLogoutRedirectUri: location.origin + location.pathname.replace(/index\.html$/, '') });
}

async function token() {
  if (fake()) return 'teste';
  await init();
  if (!account) throw Object.assign(new Error('Sessão Microsoft terminada. Entra de novo com a conta da equipa.'), { code: 'NO_ACCOUNT' });
  try {
    const r = await msal.acquireTokenSilent({ scopes: SCOPES, account });
    return r.accessToken;
  } catch (e) {
    if (e instanceof msalLib.InteractionRequiredAuthError) {
      await msal.acquireTokenRedirect({ scopes: SCOPES, account });
      return new Promise(() => {}); // a página vai ser redirecionada
    }
    throw e;
  }
}

async function graph(path, { method = 'GET', headers = {}, body, raw = false } = {}) {
  const t = await token();
  let res;
  try {
    res = await fetch(path.startsWith('http') ? path : GRAPH + path, {
      method,
      headers: { Authorization: `Bearer ${t}`, ...headers },
      body,
      cache: 'no-store'
    });
  } catch (e) {
    throw Object.assign(new Error('Sem ligação à Internet ou ao OneDrive.'), { code: 'OFFLINE' });
  }
  if (raw) return res;
  if (!res.ok) {
    let msg = `Erro ${res.status} do Microsoft Graph`;
    try { const j = await res.json(); msg = j.error?.message || msg; } catch {}
    throw Object.assign(new Error(msg), { status: res.status });
  }
  if (res.status === 204) return null;
  const ct = res.headers.get('content-type') || '';
  return ct.includes('json') ? res.json() : res.text();
}

export async function me() {
  return graph('/me?$select=displayName,mail,userPrincipalName');
}

// Metadados do ficheiro de dados (eTag e endereço de descarga) ou null se ainda não existir.
export async function head() {
  const res = await graph(`${base()}:/${encodeURIComponent(fileName())}`, { raw: true });
  if (res.status === 404) return null;
  if (!res.ok) throw Object.assign(new Error(`Erro ${res.status} ao ler o ficheiro de dados`), { status: res.status });
  return res.json();
}

// Num browser, o conteúdo descarrega-se pelo endereço pré-autenticado (downloadUrl), sem cabeçalho
// de autorização: é a forma indicada pela Microsoft para aplicações JavaScript (evita problemas de CORS).
async function fetchDownload(meta) {
  const url = meta['@microsoft.graph.downloadUrl'];
  let res;
  try {
    res = url ? await fetch(url, { cache: 'no-store' }) : await graph(`/me/drive/items/${meta.id}/content`, { raw: true });
  } catch {
    throw Object.assign(new Error('Sem ligação à Internet ou ao OneDrive.'), { code: 'OFFLINE' });
  }
  if (!res.ok) throw Object.assign(new Error(`Erro ${res.status} ao descarregar os dados`), { status: res.status });
  return res.text();
}

export async function load() {
  const meta = await head();
  if (!meta) return null;
  return { text: await fetchDownload(meta), etag: meta.eTag };
}

// Grava; se `etag` não corresponder à versão no OneDrive, lança erro com code 'CONFLICT'.
export async function save(text, etag) {
  const url = etag
    ? `${base()}:/${encodeURIComponent(fileName())}:/content`
    : `${base()}:/${encodeURIComponent(fileName())}:/content?@microsoft.graph.conflictBehavior=fail`;
  const headers = { 'Content-Type': 'application/octet-stream' };
  if (etag) headers['If-Match'] = etag;
  const res = await graph(url, { method: 'PUT', headers, body: text, raw: true });
  if (res.status === 412 || res.status === 409) throw Object.assign(new Error('Os dados foram alterados noutro dispositivo.'), { code: 'CONFLICT' });
  if (!res.ok) {
    let msg = `Erro ${res.status} ao gravar no OneDrive`;
    try { const j = await res.json(); msg = j.error?.message || msg; } catch {}
    throw Object.assign(new Error(msg), { status: res.status });
  }
  const item = await res.json();
  return item.eTag;
}

export async function backup(text, dateIso) {
  try {
    await graph(`${base()}/children`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'copias', folder: {}, '@microsoft.graph.conflictBehavior': 'fail' }),
      raw: true
    });
  } catch {}
  const name = `${fileName().replace(/\.db$/, '')}-${dateIso}.db`;
  await graph(`${base()}:/copias/${encodeURIComponent(name)}:/content`, {
    method: 'PUT', headers: { 'Content-Type': 'application/octet-stream' }, body: text, raw: true
  });
  // Mantém as cópias dos últimos 60 dias.
  try {
    const list = await graph(`${base()}:/copias:/children?$select=id,name&$top=500`);
    const limit = new Date(Date.now() - 60 * 86400000).toISOString().slice(0, 10);
    for (const it of list.value || []) {
      const m = it.name.match(/(\d{4}-\d{2}-\d{2})\.db$/);
      if (m && m[1] < limit) await graph(`/me/drive/items/${it.id}`, { method: 'DELETE', raw: true });
    }
  } catch {}
}

export async function listBackups() {
  const list = await graph(`${base()}:/copias:/children?$select=id,name,size,lastModifiedDateTime&$top=500`, { raw: true });
  if (list.status === 404) return [];
  const j = await list.json();
  return (j.value || []).sort((a, b) => b.name.localeCompare(a.name));
}

export async function downloadItem(id) {
  const meta = await graph(`/me/drive/items/${id}`);
  return fetchDownload(meta);
}

export async function sendMail({ to, cc = [], subject, html }) {
  const rec = (list) => list.filter(Boolean).map((address) => ({ emailAddress: { address } }));
  await graph('/me/sendMail', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: { subject, body: { contentType: 'HTML', content: html }, toRecipients: rec(to), ccRecipients: rec(cc) },
      saveToSentItems: true
    })
  });
}
