import { VERSAO_APP } from '../defaults.js';
import { html, useState, useEffect } from '../../vendor/ui.js';
import { store, setMode, createDatabase, unlock, list, setUser, insert, replaceAll } from '../store.js';
import { Btn, Field, Input, Check, Icon, Select, toast } from '../ui/kit.js';
import * as od from '../onedrive.js';
import { passphraseHint, readEnvelope, open as openEnv, deriveKey } from '../crypto.js';
import { idb } from '../idb.js';
import { config } from '../store.js';

function Frame({ title, children, back }) {
  return html`<div class="setup">
    <div class="setup-card">
      <div class="setup-brand"><img src="assets/icon.svg" alt="" width="40" height="40" /><div><strong>Percurso do doente</strong><span>${config().equipa} · ${config().hospital} · versão ${VERSAO_APP}</span></div></div>
      <h1>${title}</h1>
      ${children}
      ${back && html`<button type="button" class="link-btn" onClick=${back}>Escolher outra forma de guardar os dados</button>`}
    </div>
  </div>`;
}

export function SetupFlow({ phase, onDone, onReady }) {
  const back = () => { setMode(''); onDone(); };
  if (phase.step === 'setup') return html`<${ChooseMode} error=${phase.error} onDone=${onDone} />`;
  if (phase.step === 'signin') return html`<${SignIn} error=${phase.error} back=${back} />`;
  if (phase.step === 'create') return html`<${CreateDb} onReady=${onReady} back=${back} />`;
  if (phase.step === 'unlock') return html`<${Unlock} envelope=${phase.envelope} onReady=${onReady} back=${back} />`;
  return null;
}

function ChooseMode({ error, onDone }) {
  const configured = od.isConfigured();
  const pick = (m) => { setMode(m); onDone(); };
  const opt = (mode, icon, title, text, disabled) => html`<button type="button" class="mode" disabled=${disabled} onClick=${() => pick(mode)}>
    <${Icon} name=${icon} size=${22} /><span><strong>${title}</strong><small>${text}</small></span><${Icon} name="right" />
  </button>`;
  return html`<${Frame} title="Onde ficam os dados?">
    <p class="setup-lead">Escolhe como esta app guarda a informação dos doentes. Podes mudar mais tarde em Definições.</p>
    ${error && html`<p class="form-error">${error}</p>`}
    <div class="modes">
      ${opt('onedrive', 'cloud', 'Conta Outlook da equipa', configured ? 'Partilhado entre todos os computadores e telemóveis da equipa. Encriptado com a palavra-passe da equipa.' : 'Ainda não está configurado: falta o clientId no ficheiro config.js (ver CONFIGURAR.md).', !configured)}
      ${opt('local', 'lock', 'Só neste dispositivo', 'Fica encriptado apenas neste browser. Útil enquanto a conta da equipa não está ligada.')}
      ${opt('demo', 'eye', 'Demonstração', 'Abre com doentes fictícios para experimentar a app. Não uses dados reais neste modo.')}
    </div>
  <//>`;
}

function SignIn({ error, back }) {
  const [busy, setBusy] = useState(false);
  return html`<${Frame} title="Entrar com a conta da equipa" back=${back}>
    <p class="setup-lead">Usa o email Outlook criado para a equipa. A Microsoft vai pedir autorização para a app guardar os dados numa pasta própria do OneDrive dessa conta e enviar emails em nome da equipa.</p>
    ${error && html`<p class="form-error">${error}</p>`}
    <${Btn} kind="primary" icon="cloud" disabled=${busy} onClick=${async () => { setBusy(true); try { await od.signIn(); } catch (e) { toast(e.message, 'risk'); setBusy(false); } }}>${busy ? 'A abrir a Microsoft…' : 'Entrar com a conta Microsoft'}<//>
  <//>`;
}

function CreateDb({ onReady, back }) {
  const [p1, setP1] = useState('');
  const [p2, setP2] = useState('');
  const [remember, setRemember] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [localCache, setLocalCache] = useState(null);
  const [importLocal, setImportLocal] = useState(true);
  const [localPass, setLocalPass] = useState('');
  useEffect(() => { if (store.mode === 'onedrive') idb.get('cache-local').then((t) => t && setLocalCache(t)); }, []);
  const hint = passphraseHint(p1);
  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    if (p1.length < 10) return setErr('A palavra-passe tem de ter pelo menos 10 caracteres.');
    if (p1 !== p2) return setErr('As duas palavras-passe não coincidem.');
    setBusy(true);
    try {
      let initial = null;
      if (localCache && importLocal) {
        const env = readEnvelope(localCache);
        const key = await deriveKey(localPass || p1, env.kdf.salt, env.kdf.iterations);
        initial = await openEnv(env, key);
      }
      await createDatabase(p1, remember, initial);
      onReady();
    } catch (e2) {
      setErr(e2.code === 'BAD_KEY' ? 'A palavra-passe dos dados deste dispositivo está errada.' : e2.message);
      setBusy(false);
    }
  };
  return html`<${Frame} title="Criar a palavra-passe da equipa" back=${back}>
    <p class="setup-lead">${store.mode === 'onedrive' ? 'Ainda não há dados nesta conta. ' : ''}Esta palavra-passe encripta todos os dados antes de saírem deste browser. Partilha-a só com a equipa, pessoalmente.</p>
    <div class="callout callout-warn"><${Icon} name="alert" /><p>Se a palavra-passe se perder, os dados não podem ser recuperados por ninguém, nem pela Microsoft. Guardem-na num local seguro.</p></div>
    <form class="form-stack" onSubmit=${submit}>
      <${Field} label="Palavra-passe da equipa" hint=${p1 ? hint : 'Uma frase longa é mais fácil de lembrar e mais segura.'}><${Input} type="password" value=${p1} onInput=${setP1} autocomplete="new-password" /><//>
      <${Field} label="Repete a palavra-passe"><${Input} type="password" value=${p2} onInput=${setP2} autocomplete="new-password" /><//>
      <${Check} checked=${remember} onChange=${setRemember} label="Lembrar neste dispositivo (não voltar a pedir)" />
      ${localCache && html`<div class="callout"><${Check} checked=${importLocal} onChange=${setImportLocal} label="Levar os dados que já estão guardados só neste dispositivo" />
        ${importLocal && html`<${Field} label="Palavra-passe usada neste dispositivo" hint="Deixa vazio se for a mesma."><${Input} type="password" value=${localPass} onInput=${setLocalPass} /><//>`}</div>`}
      ${err && html`<p class="form-error">${err}</p>`}
      <${Btn} kind="primary" type="submit" disabled=${busy}>${busy ? 'A criar…' : 'Criar e começar'}<//>
    </form>
  <//>`;
}

function Unlock({ envelope, onReady, back }) {
  const [p, setP] = useState('');
  const [remember, setRemember] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setErr('');
    try { await unlock(envelope, p, remember); onReady(); }
    catch (e2) { setErr(e2.message); setBusy(false); }
  };
  return html`<${Frame} title="Desbloquear os dados" back=${back}>
    <p class="setup-lead">Escreve a palavra-passe da equipa para abrir os dados neste dispositivo.</p>
    <form class="form-stack" onSubmit=${submit}>
      <${Field} label="Palavra-passe da equipa"><${Input} type="password" value=${p} onInput=${setP} autocomplete="current-password" /><//>
      <${Check} checked=${remember} onChange=${setRemember} label="Lembrar neste dispositivo" />
      <p class="muted small">Num computador partilhado do hospital, desmarca esta opção.</p>
      ${err && html`<p class="form-error">${err}</p>`}
      <${Btn} kind="primary" type="submit" icon="lock" disabled=${busy || !p}>${busy ? 'A abrir…' : 'Desbloquear'}<//>
    </form>
  <//>`;
}

export function WhoAmI({ onDone, first }) {
  const pessoas = list('pessoas', (p) => p.ativo !== false).sort((a, b) => a.nome.localeCompare(b.nome));
  const [sel, setSel] = useState(store.user?.pessoaId || '');
  const [nome, setNome] = useState(store.user?.pessoaId ? '' : store.user?.nome || '');
  const [tipo, setTipo] = useState('Interno (IFE)');
  const submit = (e) => {
    e.preventDefault();
    if (sel) {
      const p = pessoas.find((x) => x.id === sel);
      setUser({ nome: p.nome, pessoaId: p.id, perfil: p.tipo === 'Secretariado' ? 'secretariado' : 'medico' });
    } else if (nome.trim()) {
      const p = insert('pessoas', { nome: nome.trim(), abreviatura: nome.trim().split(/\s+/).map((w) => w[0]).join('').slice(0, 3).toUpperCase(), email: '', tipo, ativo: true });
      setUser({ nome: p.nome, pessoaId: p.id, perfil: tipo === 'Secretariado' ? 'secretariado' : 'medico' });
    } else return;
    onDone && onDone();
    if (store.user.perfil === 'secretariado' && first) location.hash = '#/secretariado';
  };
  const body = html`<form class="form-stack" onSubmit=${submit}>
    ${pessoas.length > 0 && html`<${Field} label="Escolhe o teu nome"><${Select} value=${sel} onChange=${setSel} placeholder="—" options=${pessoas.map((p) => ({ value: p.id, label: `${p.nome} · ${p.tipo}` }))} /><//>`}
    ${!sel && html`<${Field} label=${pessoas.length ? 'Ou acrescenta-te à equipa' : 'O teu nome'}><${Input} value=${nome} onInput=${setNome} placeholder="Ex.: Dr. Tomás …" /><//>
      <${Field} label="Função"><${Select} value=${tipo} onChange=${setTipo} options=${config().choices.tipoPessoa} /><//>`}
    <${Btn} kind="primary" type="submit" disabled=${!sel && !nome.trim()}>Continuar<//>
  </form>`;
  if (!first) return body;
  return html`<${Frame} title="Quem está a usar este dispositivo?">
    <p class="setup-lead">Como toda a equipa entra com a mesma conta, a app regista quem criou e alterou cada registo pelo nome escolhido aqui.</p>
    ${body}
  <//>`;
}
