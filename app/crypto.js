// Encriptação dos dados com a palavra-passe da equipa.
// PBKDF2-SHA256 (310 000 iterações) → chave AES-GCM de 256 bits. Tudo feito no browser (WebCrypto).
// A palavra-passe nunca sai do dispositivo e nunca é guardada; no máximo guarda-se a chave
// derivada, como CryptoKey não exportável, no IndexedDB deste browser.

const ITERATIONS = 310000;
const enc = new TextEncoder();
const dec = new TextDecoder();

export const FORMAT = 'hgo-colorretal';

function b64(bytes) {
  let s = '';
  const arr = new Uint8Array(bytes);
  for (let i = 0; i < arr.length; i += 0x8000) s += String.fromCharCode.apply(null, arr.subarray(i, i + 0x8000));
  return btoa(s);
}

function unb64(str) {
  const bin = atob(str);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function newSalt() {
  return b64(crypto.getRandomValues(new Uint8Array(16)));
}

export async function deriveKey(passphrase, saltB64, iterations = ITERATIONS) {
  const base = await crypto.subtle.importKey('raw', enc.encode(passphrase.normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: unb64(saltB64), iterations },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

async function gzip(bytes) {
  if (typeof CompressionStream === 'undefined') return { bytes, gz: false };
  const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'));
  return { bytes: new Uint8Array(await new Response(stream).arrayBuffer()), gz: true };
}

async function gunzip(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

// Devolve o "envelope" em texto JSON, pronto a gravar num ficheiro.
export async function seal(obj, key, salt) {
  const raw = enc.encode(JSON.stringify(obj));
  const { bytes, gz } = await gzip(raw);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes);
  return JSON.stringify({ format: FORMAT, v: 1, kdf: { name: 'PBKDF2', hash: 'SHA-256', iterations: ITERATIONS, salt }, gz, iv: b64(iv), data: b64(ct), savedAt: Date.now() });
}

export function readEnvelope(text) {
  let env;
  try { env = JSON.parse(text); } catch { throw new Error('O ficheiro não é um ficheiro de dados desta app.'); }
  if (!env || env.format !== FORMAT || !env.data) throw new Error('O ficheiro não é um ficheiro de dados desta app.');
  return env;
}

export async function open(env, key) {
  let bytes;
  try {
    bytes = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(env.iv) }, key, unb64(env.data)));
  } catch {
    const err = new Error('Palavra-passe da equipa incorreta.');
    err.code = 'BAD_KEY';
    throw err;
  }
  if (env.gz) bytes = await gunzip(bytes);
  return JSON.parse(dec.decode(bytes));
}

// Teste rápido de força da palavra-passe (orientação, não bloqueio).
export function passphraseHint(p) {
  if (!p || p.length < 10) return 'Usa pelo menos 10 caracteres.';
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(p)).length;
  if (p.length < 14 && kinds < 3) return 'Junta maiúsculas, números ou símbolos, ou usa uma frase mais longa.';
  return '';
}
