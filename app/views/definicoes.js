import { html, useState, useEffect } from '../../vendor/ui.js';
import { store, config, setConfig, list, persist, pullRemote, exportEncrypted, importFile, changePassphrase, forgetKey, setMode, seedDemo, restoreSnapshot, wipeDevice } from '../store.js';
import { useDB, useRoute, go, PageHead, Tabs, Btn, Field, Input, Select, Check, Icon, InlineText, RichEditor, Modal, openDialog, toast, confirmDialog, download, Chip, Seg } from '../ui/kit.js';
import { fmt, fmtTime, today, weekdayNames } from '../dates.js';
import { ACOES_DECISAO } from '../defaults.js';
import * as D from '../domain.js';
import * as od from '../onedrive.js';
import { passphraseHint } from '../crypto.js';
import { WhoAmI } from './setup.js';
import { ExportDialog } from './estatistica.js';

const LISTAS = [
  ['dxTipo', 'Diagnósticos padronizados (deixa «Outro» no fim)'], ['cirurgiaTipo', 'Cirurgias padronizadas, sem a abordagem (deixa «Outra» no fim)'],
  ['tipoExame', 'Exames e passos do estudo (Consulta)'], ['origemEstudo', 'Origem dos doentes da Consulta'], ['motivoConsulta', 'Motivos de vinda à Consulta'],
  ['tipoPatologia', 'Tipos de patologia'], ['tipoAdmissao', 'Tipos de admissão'], ['prioridade', 'Prioridades (a primeira é a «normal»)'],
  ['tipoRgo', 'Tipos de discussão no grupo'], ['decisao', 'Decisões do grupo'], ['intuito', 'Intuito'], ['tipoNeoadj', 'Esquemas de neoadjuvância'],
  ['local', 'Locais de bloco'], ['motivoAdiamento', 'Motivos de adiamento'], ['tipoTexto', 'Categorias de textos'], ['tipoPessoa', 'Funções na equipa'],
  ['enfermaria', 'Enfermarias'], ['estadoLIC', 'Estados da LIC']
];

function ChipsEditor({ name, label }) {
  const c = config();
  const items = c.choices[name] || [];
  const [novo, setNovo] = useState('');
  const save = (arr) => setConfig({ choices: { ...c.choices, [name]: arr } });
  return html`<div class="chips-editor">
    <span class="field-label">${label}</span>
    <div class="chips">
      ${items.map((it, i) => html`<span class="chip chip-edit">${it}
        ${i > 0 && html`<button type="button" title="Mover para a esquerda" onClick=${() => { const a = [...items]; [a[i - 1], a[i]] = [a[i], a[i - 1]]; save(a); }}>‹</button>`}
        <button type="button" title=${'Remover ' + it} onClick=${() => save(items.filter((x) => x !== it))}>×</button></span>`)}
      <form class="chip-add" onSubmit=${(e) => { e.preventDefault(); const v = novo.trim(); if (v && !items.includes(v)) save([...items, v]); setNovo(''); }}>
        <input class="input" value=${novo} placeholder="Acrescentar…" onInput=${(e) => setNovo(e.target.value)} />
      </form>
    </div>
  </div>`;
}

function Geral() {
  const c = config();
  const wd = weekdayNames.map((n, i) => ({ value: String(i), label: n }));
  const onLogo = (e) => {
    const f = e.target.files[0];
    if (!f) return;
    if (f.size > 300000) return toast('Escolhe uma imagem com menos de 300 KB.', 'warn');
    const r = new FileReader();
    r.onload = () => setConfig({ logo: r.result });
    r.readAsDataURL(f);
  };
  return html`<div class="settings">
    <section class="panel"><header class="panel-head"><h2>Identificação</h2></header><div class="form-grid pad">
      <${Field} label="Equipa"><${InlineText} value=${c.equipa} onCommit=${(v) => setConfig({ equipa: v })} className="boxed" /><//>
      <${Field} label="Serviço"><${InlineText} value=${c.servico} onCommit=${(v) => setConfig({ servico: v })} className="boxed" /><//>
      <${Field} label="Hospital"><${InlineText} value=${c.hospital} onCommit=${(v) => setConfig({ hospital: v })} className="boxed" /><//>
      <${Field} label="Localidade (documentos)"><${InlineText} value=${c.cidade} onCommit=${(v) => setConfig({ cidade: v })} className="boxed" /><//>
      <div class="field"><span class="field-label">Logótipo (impressões e menu)</span>
        <div class="logo-row">${c.logo ? html`<img src=${c.logo} alt="Logótipo" class="logo-prev" />` : html`<span class="muted small">Sem logótipo</span>`}
          <label class="btn btn-ghost btn-sm"><input type="file" accept="image/png,image/jpeg,image/svg+xml" hidden onChange=${onLogo} /><span>Escolher imagem</span></label>
          ${c.logo && html`<${Btn} kind="quiet" small onClick=${() => setConfig({ logo: '' })}>Remover<//>`}</div></div>
    </div></section>
    <section class="panel"><header class="panel-head"><h2>Reunião de grupo (ROD)</h2></header><div class="form-grid pad">
      <${Field} label="Dia da semana"><${Select} value=${String(c.rod.weekday ?? c.rgoWeekday)} onChange=${(v) => { setConfig({ rgoWeekday: Number(v), rod: { ...c.rod, weekday: Number(v) } }); const n = D.mudarDiaRod(Number(v)); D.garantirCalendarioRod(); toast(n ? `Reuniões passaram para ${weekdayNames[Number(v)]}. ${n} reuniões sem doentes do dia antigo foram retiradas.` : `Reuniões passaram para ${weekdayNames[Number(v)]}.`); }} options=${wd} /><//>
      <${Field} label="Hora"><${InlineText} value=${c.rod.hora} onCommit=${(v) => setConfig({ rod: { ...c.rod, hora: v.trim() } })} className="boxed" placeholder="12:00" /><//>
      <${Field} label="Local"><${InlineText} value=${c.rod.local} onCommit=${(v) => setConfig({ rod: { ...c.rod, local: v.trim() } })} className="boxed" placeholder="(opcional)" /><//>
      <div class="field field-wide"><${Check} checked=${c.rod.automatico} onChange=${(v) => { setConfig({ rod: { ...c.rod, automatico: v } }); if (v) D.garantirCalendarioRod(); }} label="Marcar as reuniões automaticamente, todas as semanas, exceto feriados (até um ano à frente)" />
        <span class="field-hint">Feriados nacionais, Sexta-feira Santa, Corpo de Deus e o feriado municipal (24 de junho). Uma reunião apagada no Calendário não volta a ser criada.</span></div>
    </div></section>
    <section class="panel"><header class="panel-head"><h2>Calendário da equipa</h2></header><div class="form-grid pad">
      <${Field} label="Pré-operatório (cronologia da neoadjuvância)"><${Select} value=${String(c.preopWeekday)} onChange=${(v) => setConfig({ preopWeekday: Number(v) })} options=${wd} /><//>
      <${Field} label="Consulta após neoadjuvância"><${Select} value=${String(c.consultaWeekday)} onChange=${(v) => setConfig({ consultaWeekday: Number(v) })} options=${wd} /><//>
    </div></section>
  </div>`;
}

function Listas() {
  const c = config();
  return html`<div class="settings">
    <section class="panel"><header class="panel-head"><h2>Opções das listas</h2><span class="muted small">Alterar aqui não muda registos antigos.</span></header>
      <div class="pad stack">${LISTAS.map(([n, l]) => html`<${ChipsEditor} name=${n} label=${l} />`)}</div>
    </section>
    <section class="panel"><header class="panel-head"><h2>O que acontece a cada decisão do grupo</h2></header>
      <div class="pad stack">
        ${c.choices.decisao.map((d) => html`<div class="form-row"><span class="w-label">${d}</span><${Select} value=${c.acoesDecisao[d] || 'concluir'} onChange=${(v) => setConfig({ acoesDecisao: { ...c.acoesDecisao, [d]: v } })} options=${Object.entries(ACOES_DECISAO).map(([value, label]) => ({ value, label }))} /></div>`)}
        <div class="form-row"><span class="w-label">Intuito que leva à neoadjuvância</span><${Select} value=${c.intuitoNeoadj} onChange=${(v) => setConfig({ intuitoNeoadj: v })} options=${c.choices.intuito} placeholder="Nenhum" /></div>
      </div>
    </section>
  </div>`;
}

function NumField({ label, value, onCommit, hint }) {
  return html`<${Field} label=${label} hint=${hint}><input class="input" type="number" min="0" value=${value} onChange=${(e) => onCommit(Number(e.target.value))} /><//>`;
}

function Regras() {
  const c = config();
  const v = c.vale, n = c.neoadj;
  const sv = (k) => (x) => setConfig({ vale: { ...v, [k]: x } });
  const sn = (k) => (x) => setConfig({ neoadj: { ...n, [k]: x } });
  return html`<div class="settings">
    <section class="panel"><header class="panel-head"><h2>Vale cirúrgico</h2></header>
      <p class="callout small pad-x"><${Icon} name="alert" /><span>Valores herdados da app do Hospital de Braga (vale aos 135 dias da LIC). Confirmem os prazos em vigor com a UHGIC do hospital: as regras de tempos máximos de resposta foram revistas em 2026.</span></p>
      <div class="form-grid pad">
        <${NumField} label="Dias desde a LIC até ao vale" value=${v.dias} onCommit=${sv('dias')} />
        <${NumField} label="Alerta – doentes de prioridade normal (dias)" value=${v.alertaNormal} onCommit=${sv('alertaNormal')} hint="A partir daqui aparece a data do vale." />
        <${NumField} label="Alerta – prioritários e oncológicos (dias)" value=${v.alertaPrioritario} onCommit=${sv('alertaPrioritario')} />
      </div>
    </section>
    <section class="panel"><header class="panel-head"><h2>Consulta (doentes em estudo)</h2></header>
      <div class="form-grid form-grid-3 pad">
        <div class="field"><span class="field-label">Quando todos os exames estão feitos</span><span class="muted small">O doente passa sozinho para a reunião de grupo, em «Por marcar»; a reunião em que é discutido marca-se à mão.</span></div>
        <${NumField} label="Alerta: exame pedido há mais de (dias)" value=${c.estudo.alertaExameDias} onCommit=${(x) => setConfig({ estudo: { ...c.estudo, alertaExameDias: x } })} />
        <${NumField} label="Alerta: doente na Consulta há mais de (dias)" value=${c.estudo.alertaTotalDias} onCommit=${(x) => setConfig({ estudo: { ...c.estudo, alertaTotalDias: x } })} />
      </div>
    </section>
    <section class="panel"><header class="panel-head"><h2>Pré-operatório</h2></header>
      <div class="form-grid form-grid-3 pad">
        <${NumField} label="Mostrar doentes com bloco nas próximas (semanas)" value=${c.preopSemanas} onCommit=${(x) => setConfig({ preopSemanas: Math.max(1, x) })} />
      </div>
    </section>
    <section class="panel"><header class="panel-head"><h2>Follow-up</h2></header>
      <div class="form-grid form-grid-3 pad">
        <${NumField} label="Consulta em atraso se, sem próxima marcada, a última foi há mais de (meses)" value=${c.followup.alertaMeses} onCommit=${(x) => setConfig({ followup: { ...c.followup, alertaMeses: Math.max(1, x) } })} />
      </div>
    </section>
    <section class="panel"><header class="panel-head"><h2>Após o fim da neoadjuvância (semanas)</h2></header>
      <div class="form-grid form-grid-3 pad">
        <${NumField} label="Consulta" value=${n.consultaSemanas} onCommit=${sn('consultaSemanas')} />
        <${NumField} label="Reestadiamento" value=${n.reestadiamentoSemanas} onCommit=${sn('reestadiamentoSemanas')} />
        <${NumField} label="Pré-operatório" value=${n.preopSemanas} onCommit=${sn('preopSemanas')} />
        <${NumField} label="Cirurgia a partir de" value=${n.cirurgiaMinSemanas} onCommit=${sn('cirurgiaMinSemanas')} />
        <${NumField} label="Cirurgia até" value=${n.cirurgiaMaxSemanas} onCommit=${sn('cirurgiaMaxSemanas')} />
        <${NumField} label="TNT: cirurgia a partir de" value=${n.tntSemanas} onCommit=${sn('tntSemanas')} />
      </div>
    </section>
  </div>`;
}

function Ligacoes() {
  const c = config();
  const links = c.links || [];
  const setLinks = (l) => setConfig({ links: l });
  const [info, setInfo] = useState(c.infoDomicilio);
  return html`<div class="settings">
    <section class="panel"><header class="panel-head"><h2>Atalhos externos</h2><span class="muted small">Usa {processo} no endereço para abrir diretamente o doente.</span></header>
      <div class="pad stack">
        ${links.map((l, i) => html`<div class="link-row">
          <input class="input" value=${l.nome} placeholder="Nome" onChange=${(e) => setLinks(links.map((x, j) => (j === i ? { ...x, nome: e.target.value } : x)))} />
          <input class="input" value=${l.url} placeholder="https://…?doente={processo}" onChange=${(e) => setLinks(links.map((x, j) => (j === i ? { ...x, url: e.target.value.trim() } : x)))} />
          <${Btn} kind="quiet" small icon="trash" title="Remover" onClick=${() => setLinks(links.filter((_, j) => j !== i))} />
        </div>`)}
        <div><${Btn} kind="ghost" small icon="plus" onClick=${() => setLinks([...links, { nome: '', url: '' }])}>Acrescentar atalho<//></div>
      </div>
    </section>
    <section class="panel"><header class="panel-head"><h2>Emails e documentos</h2></header>
      <div class="form-grid pad">
        <${Field} label="Emails extra do secretariado" hint="Separados por ;  — juntam-se às pessoas com função Secretariado." wide><${InlineText} value=${c.emailsExtra} onCommit=${(v) => setConfig({ emailsExtra: v })} className="boxed" /><//>
        <${Field} label="Emails para as decisões do grupo" hint="Separados por ;  — o email com as decisões vai sempre também para a conta da equipa e para o secretariado." wide><${InlineText} value=${c.emailsDecisoes} onCommit=${(v) => setConfig({ emailsDecisoes: v })} className="boxed" placeholder="ex.: especialistas da equipa" /><//>
        <${Field} label="Folheto de preparação intestinal (endereço)" wide><${InlineText} value=${c.prepIntestinalUrl} onCommit=${(v) => setConfig({ prepIntestinalUrl: v.trim() })} className="boxed" placeholder="https://…" /><//>
      </div>
    </section>
    <section class="panel"><header class="panel-head"><h2>Informação para o doente levar para casa</h2><${Btn} kind="primary" small onClick=${() => { setConfig({ infoDomicilio: info }); toast('Texto guardado.'); }}>Guardar texto<//></header>
      <div class="pad"><${RichEditor} value=${info} onChange=${setInfo} minHeight=${220} /></div>
    </section>
  </div>`;
}

function PassDialog({ close }) {
  const [p1, setP1] = useState('');
  const [p2, setP2] = useState('');
  const [busy, setBusy] = useState(false);
  const go_ = async () => {
    if (p1.length < 10) return toast('Pelo menos 10 caracteres.', 'warn');
    if (p1 !== p2) return toast('As palavras-passe não coincidem.', 'warn');
    setBusy(true);
    try { await changePassphrase(p1); toast('Palavra-passe alterada. Os outros dispositivos vão pedir a nova.'); close(true); }
    catch (e) { toast(e.message, 'risk'); setBusy(false); }
  };
  return html`<${Modal} title="Mudar a palavra-passe da equipa" size="sm" onClose=${() => close(false)} footer=${html`<${Btn} kind="ghost" onClick=${() => close(false)}>Cancelar<//><${Btn} kind="primary" disabled=${busy} onClick=${go_}>Mudar<//>`}>
    <div class="form-stack">
      <${Field} label="Nova palavra-passe" hint=${passphraseHint(p1)}><${Input} type="password" value=${p1} onInput=${setP1} autocomplete="new-password" /><//>
      <${Field} label="Repete"><${Input} type="password" value=${p2} onInput=${setP2} autocomplete="new-password" /><//>
    </div>
  <//>`;
}

function ImportDialog({ close }) {
  const [text, setText] = useState('');
  const [name, setName] = useState('');
  const [p, setP] = useState('');
  const run = async () => {
    try { const r = await importFile(text, p); toast(r.brought ? 'Dados importados e juntados aos atuais.' : 'Nada de novo nesta cópia.'); close(true); }
    catch (e) { toast(e.message, 'risk'); }
  };
  return html`<${Modal} title="Importar uma cópia" size="sm" onClose=${() => close(false)} footer=${html`<${Btn} kind="ghost" onClick=${() => close(false)}>Cancelar<//><${Btn} kind="primary" disabled=${!text} onClick=${run}>Importar<//>`}>
    <div class="form-stack">
      <p class="muted small">Os registos da cópia juntam-se aos atuais; quando o mesmo registo existe nos dois, fica a versão mais recente.</p>
      <label class="btn btn-ghost"><input type="file" accept=".db,.json" hidden onChange=${(e) => { const f = e.target.files[0]; if (!f) return; setName(f.name); f.text().then(setText); }} /><${Icon} name="upload" /><span>${name || 'Escolher ficheiro .db'}</span></label>
      <${Field} label="Palavra-passe com que a cópia foi feita"><${Input} type="password" value=${p} onInput=${setP} /><//>
    </div>
  <//>`;
}

function Backups({ close }) {
  const [items, setItems] = useState(null);
  useEffect(() => { od.listBackups().then(setItems).catch((e) => { toast(e.message, 'risk'); setItems([]); }); }, []);
  const restore = async (it) => {
    if (!(await confirmDialog(`Repor os dados como estavam em ${it.name.match(/\d{4}-\d{2}-\d{2}/)?.[0] || it.name}? Tudo o que foi alterado depois disso será substituído, em todos os dispositivos.`, { danger: true, ok: 'Repor esta cópia' }))) return;
    try { await restoreSnapshot(await od.downloadItem(it.id)); toast('Cópia reposta.'); close(true); }
    catch (e) { toast(e.code === 'BAD_KEY' ? 'Esta cópia foi feita com outra palavra-passe. Usa «Importar uma cópia».' : e.message, 'risk'); }
  };
  return html`<${Modal} title="Cópias diárias no OneDrive" size="md" onClose=${() => close(false)} footer=${html`<${Btn} kind="ghost" onClick=${() => close(false)}>Fechar<//>`}>
    ${items === null ? html`<p class="muted">A carregar…</p>` : items.length === 0 ? html`<p class="muted">Ainda não há cópias. A primeira é feita na primeira gravação de cada dia.</p>` : html`<ul class="pick-list">${items.map((it) => html`<li><button type="button" onClick=${() => restore(it)}><strong>${it.name.match(/\d{4}-\d{2}-\d{2}/)?.[0] ? fmt(it.name.match(/\d{4}-\d{2}-\d{2}/)[0], 'long') : it.name}</strong><span class="muted">${Math.round(it.size / 1024)} KB</span></button></li>`)}</ul>`}
  <//>`;
}

function Dados() {
  const s = store.status;
  const acc = od.getAccount();
  const modo = { onedrive: 'Conta Outlook da equipa (OneDrive)', local: 'Só neste dispositivo (encriptado)', demo: 'Demonstração (dados fictícios)' }[store.mode];
  const counts = { 'Doentes': list('doentes').length, 'Consulta': list('estudo').length, 'Grupo oncológico': list('rgo').length, 'Lista de espera': list('lista').length, 'Operados': list('operados').length, 'Follow-up': list('followup').length, 'Salas': list('salas').length };
  const exportar = async () => download(`colorretal-copia-${today()}.db`, await exportEncrypted());
  const exportarCsv = () => {
    const cols = ['processo', 'nome', 'idade', 'diagnostico', 'cirurgia', 'prioridade', 'oncologico', 'dataLIC', 'consentimento', 'preopAnalises', 'preopEcg', 'preopRx', 'status', 'notas'];
    const rows = list('lista', (e) => e.status !== 'Cancelado');
    const csv = [cols.join(';'), ...rows.map((e) => cols.map((c) => `"${String(e[c] ?? '').replace(/"/g, '""')}"`).join(';'))].join('\r\n');
    download(`lista-de-espera-${today()}.csv`, '﻿' + csv, 'text/csv;charset=utf-8');
  };
  const mudarModo = async () => {
    if (!(await confirmDialog('Voltar ao ecrã inicial para escolher outra forma de guardar os dados? Os dados atuais continuam onde estão.', { ok: 'Continuar' }))) return;
    setMode('');
    location.reload();
  };
  const apagarDispositivo = async () => {
    if (!(await confirmDialog(store.mode === 'local' ? 'Isto apaga DEFINITIVAMENTE os dados guardados só neste dispositivo. Descarrega antes uma cópia se precisares deles.' : 'Apaga deste browser a cópia local, a palavra-passe lembrada e a sessão Microsoft. Os dados na conta da equipa não são afetados.', { danger: true, ok: 'Apagar deste dispositivo' }))) return;
    await wipeDevice();
    location.reload();
  };
  return html`<div class="settings">
    <section class="panel"><header class="panel-head"><h2>Onde estão os dados</h2></header>
      <dl class="facts pad">
        <dt>Modo</dt><dd>${modo}</dd>
        ${acc && html`<dt>Conta</dt><dd>${acc.username}</dd>`}
        <dt>Estado</dt><dd>${s.message}${s.lastSync ? ' · ' + fmtTime(s.lastSync) : ''}</dd>
        <dt>Registos</dt><dd>${Object.entries(counts).map(([k, v]) => `${k}: ${v}`).join(' · ')}</dd>
      </dl>
      <div class="btn-row pad">
        ${store.mode === 'onedrive' && html`<${Btn} kind="ghost" icon="refresh" onClick=${async () => { await pullRemote(); await persist(); toast('Sincronizado.'); }}>Sincronizar agora<//>
          <${Btn} kind="ghost" icon="clock" onClick=${() => openDialog(Backups)}>Cópias diárias<//>`}
        ${store.mode !== 'demo' && html`<${Btn} kind="ghost" icon="download" onClick=${exportar}>Descarregar cópia encriptada<//>`}
        <${Btn} kind="ghost" icon="upload" onClick=${() => openDialog(ImportDialog)}>Importar uma cópia<//>
        <${Btn} kind="ghost" icon="download" onClick=${() => openDialog(ExportDialog)}>Exportar tudo para Excel<//>
        <${Btn} kind="ghost" icon="download" onClick=${exportarCsv}>Lista de espera em CSV<//>
      </div>
    </section>
    ${store.mode !== 'demo' && html`<section class="panel"><header class="panel-head"><h2>Segurança</h2></header>
      <div class="btn-row pad">
        <${Btn} kind="ghost" icon="lock" onClick=${() => openDialog(PassDialog)}>Mudar a palavra-passe da equipa<//>
        <${Btn} kind="ghost" onClick=${async () => { await forgetKey(); toast('Este dispositivo vai voltar a pedir a palavra-passe.'); }}>Não lembrar a palavra-passe neste dispositivo<//>
        ${store.mode === 'onedrive' && html`<${Btn} kind="ghost" icon="cloudOff" onClick=${() => od.signOut()}>Terminar sessão Microsoft<//>`}
      </div>
      <p class="muted small pad-x">Num computador partilhado, usa «Apagar deste dispositivo» no fim do turno.</p>
    </section>`}
    ${store.mode === 'demo' && html`<section class="panel"><header class="panel-head"><h2>Demonstração</h2></header>
      <div class="btn-row pad"><${Btn} kind="ghost" icon="refresh" onClick=${async () => { if (await confirmDialog('Repor os doentes fictícios de demonstração?')) seedDemo(); }}>Repor dados fictícios<//></div></section>`}
    <section class="panel"><header class="panel-head"><h2>Este dispositivo</h2></header>
      <div class="btn-row pad">
        <${Btn} kind="ghost" icon="swap" onClick=${mudarModo}>Escolher outra forma de guardar<//>
        <${Btn} kind="danger-quiet" icon="trash" onClick=${apagarDispositivo}>Apagar deste dispositivo<//>
      </div>
    </section>
  </div>`;
}

export function DefinicoesView() {
  useDB();
  const { q } = useRoute();
  const tab = q.tab || 'geral';
  return html`<div>
    <${PageHead} title="Definições" />
    <${Tabs} value=${tab} onChange=${(v) => go('definicoes', { tab: v })} tabs=${[
      { value: 'geral', label: 'Geral' }, { value: 'listas', label: 'Listas e decisões' }, { value: 'regras', label: 'Prazos' },
      { value: 'ligacoes', label: 'Atalhos e documentos' }, { value: 'dados', label: 'Dados e segurança' }, { value: 'eu', label: 'Quem sou' }
    ]} />
    ${tab === 'geral' && html`<${Geral} />`}
    ${tab === 'listas' && html`<${Listas} />`}
    ${tab === 'regras' && html`<${Regras} />`}
    ${tab === 'ligacoes' && html`<${Ligacoes} />`}
    ${tab === 'dados' && html`<${Dados} />`}
    ${tab === 'eu' && html`<section class="panel narrow-panel"><header class="panel-head"><h2>Quem está a usar este dispositivo</h2></header><div class="pad"><p class="muted small">Fica registado em cada alteração. Atualmente: <strong>${store.user?.nome || '—'}</strong></p><${WhoAmI} onDone=${() => toast('Guardado.')} /></div></section>`}
  </div>`;
}
