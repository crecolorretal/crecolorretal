import { html, useState } from '../../vendor/ui.js';
import { list, get, insert, update, remove, config, choices } from '../store.js';
import { useDB, useRoute, setQuery, go, PageHead, Tabs, Btn, Search, Seg, Pt, Chip, Dot, InlineText, Select, Check, Empty, Icon, openDialog, toast, confirmDialog, printHtml, printHeader, htmlTable, escapeHtml, sendEmail, PtLinks, Modal, Field, Input, DateInput, TextArea, MonthCalendar, useLocal } from '../ui/kit.js';
import { today, fmt, addDays, diffDays } from '../dates.js';
import * as D from '../domain.js';
import { TIPO_SALA_LABEL } from '../defaults.js';
import { ListaForm, pickSala } from './dialogs.js';
import { PreopChecks } from './preop.js';
import { ExcelBtn, exportarBloco, exportarOperados } from '../listas-excel.js';
import { abrirCirurgiaPassada } from './passado.js';
import { abrirRegisto, abrirHistologia } from './cirurgia.js';
import { abrirComplicacoes, CdChip } from './complicacoes.js';

// ── Sala (nova / editar) ────────────────────────────────────────────────────
function SalaForm({ close, id, data }) {
  const cur = id ? get('salas', id) : null;
  const c = config();
  const [f, setF] = useState(cur ? { ...cur, cirurgioes: [...(cur.cirurgioes || [])] } : { data: data || today(), tipoSala: 'MT', nrSala: '', local: c.choices.local[0] || '', producao: 'Normal', cirurgioes: [], completo: false, notas: '' });
  const [repetir, setRepetir] = useState(0);
  const s = (k) => (v) => setF({ ...f, [k]: v });
  const esp = D.pessoasPorTipo('Especialista');
  const toggleCir = (pid) => setF({ ...f, cirurgioes: f.cirurgioes.includes(pid) ? f.cirurgioes.filter((x) => x !== pid) : [...f.cirurgioes, pid] });
  const save = () => {
    if (!f.data) return toast('Escolhe a data.', 'warn');
    if (cur) update('salas', id, f);
    else for (let i = 0; i <= repetir; i++) insert('salas', { ...f, data: addDays(f.data, i * 7) });
    toast(cur ? 'Sala atualizada.' : repetir ? `${repetir + 1} salas criadas.` : 'Sala criada.');
    close(true);
  };
  const del = async () => {
    if (D.doentesDaSala(id).length) return toast('Primeiro desmarca os doentes desta sala.', 'warn');
    if (await confirmDialog('Apagar esta sala?', { ok: 'Apagar', danger: true })) { remove('salas', id); close(true); }
  };
  return html`<${Modal} title=${cur ? 'Editar sala' : 'Nova sala de bloco'} size="md" onClose=${() => close(false)} footer=${html`
      ${cur && html`<${Btn} kind="danger-quiet" icon="trash" onClick=${del}>Apagar<//>`}<span class="grow"></span>
      <${Btn} kind="ghost" onClick=${() => close(false)}>Cancelar<//><${Btn} kind="primary" onClick=${save}>Guardar<//>`}>
    <div class="form-grid">
      <${Field} label="Data"><${DateInput} value=${f.data} onChange=${s('data')} /><//>
      <${Field} label="Período"><${Seg} small value=${f.tipoSala} onChange=${s('tipoSala')} options=${choices('tipoSala').map((x) => ({ value: x, label: TIPO_SALA_LABEL[x] || x }))} /><//>
      <${Field} label="Local"><${Select} value=${f.local} onChange=${s('local')} options=${choices('local')} /><//>
      <${Field} label="Sala n.º"><${Input} value=${f.nrSala} onInput=${s('nrSala')} /><//>
      <${Field} label="Produção"><${Seg} small value=${f.producao} onChange=${s('producao')} options=${choices('producao')} /><//>
      ${!cur && html`<${Field} label="Repetir nas semanas seguintes"><${Select} value=${String(repetir)} onChange=${(v) => setRepetir(Number(v))} options=${[0, 1, 2, 3, 4, 5, 7, 11].map((n) => ({ value: String(n), label: n ? `+${n} ${n === 1 ? 'semana' : 'semanas'}` : 'Não repetir' }))} /><//>`}
      <div class="field field-wide"><span class="field-label">Cirurgiões</span>
        <div class="recips">${esp.length ? esp.map((p) => html`<${Check} checked=${f.cirurgioes.includes(p.id)} onChange=${() => toggleCir(p.id)} label=${p.nome} />`) : html`<span class="muted small">Acrescenta especialistas em Equipa.</span>`}</div>
      </div>
      <${Field} label="Notas" wide><${TextArea} value=${f.notas} onInput=${s('notas')} rows=${2} /><//>
    </div>
  <//>`;
}

function AddPatientDialog({ close, salaId }) {
  const [busca, setBusca] = useState('');
  const rows = list('lista', (e) => !e.salaId && e.status !== 'Cancelado' && D.matches(busca, e.processo, e.nome, e.diagnostico, e.cirurgia)).sort((a, b) => (a.dataLIC || '').localeCompare(b.dataLIC || '')).slice(0, 60);
  return html`<${Modal} title="Acrescentar doente à sala" size="lg" onClose=${() => close(null)} footer=${html`<${Btn} kind="ghost" onClick=${() => close(null)}>Fechar<//>`}>
    <${Search} value=${busca} onInput=${setBusca} />
    <ul class="pick-list">${rows.map((e) => {
      const v = D.valeInfo(e);
      return html`<li><button type="button" onClick=${() => close(e.id)}>
        <${Pt} processo=${e.processo} nome=${e.nome} />
        <span class="muted">${e.cirurgia || e.diagnostico}</span>
        <span class=${v.risco ? 'risk-text' : 'muted'}>LIC ${fmt(e.dataLIC, 'dmy')}${e.prioridade !== 'Normal' ? ' · ' + e.prioridade.toLowerCase() : ''}</span>
      </button></li>`;
    })}</ul>
    ${rows.length === 0 && html`<p class="muted">Não há doentes sem bloco com esta pesquisa.</p>`}
  <//>`;
}

function planoHtml(sala, doentes, { sec = false } = {}) {
  const pessoas = (sala.cirurgioes || []).map((id) => get('pessoas', id)?.nome).filter(Boolean).join(', ');
  const head = `<p><strong>${escapeHtml(fmt(sala.data, 'long'))}</strong> — ${escapeHtml(D.salaLabel(sala))}${pessoas ? '<br>Cirurgiões: ' + escapeHtml(pessoas) : ''}${sala.notas ? '<br>Notas: ' + escapeHtml(sala.notas) : ''}</p>`;
  const ok = (v) => (v ? '✓' : '—');
  const cols = sec ? ['#', 'Processo', 'Nome', 'Admissão', 'Diagnóstico / cirurgia', 'CI', 'Análises', 'ECG', 'RX', 'Anestesia', 'Contacto', 'Alerta'] : ['#', 'Processo', 'Nome', 'Idade', 'Admissão', 'Diagnóstico', 'Cirurgia', 'Pré-op', 'Alerta'];
  const rows = doentes.map((e) => sec
    ? [e.ordem, e.processo, e.nome, e.tipoAdmissao, `${e.diagnostico} — ${e.cirurgia}`, ok(e.consentimento), ok(e.preopAnalises), ok(e.preopEcg), ok(e.preopRx), fmt(e.sec?.anestesia, 'dm'), fmt(e.sec?.contacto, 'dm'), e.alerta]
    : [e.ordem, e.processo, e.nome, e.idade, e.tipoAdmissao, e.diagnostico, e.cirurgia, D.preopEstado(e).pronto ? 'completo' : 'falta ' + D.preopEstado(e).faltam.map((i) => i.curto).join(', '), e.alerta]);
  return head + htmlTable(cols, rows);
}

export function printPlano(sala, opts) {
  const doentes = D.doentesDaSala(sala.id);
  printHtml(printHeader('Plano operatório', fmt(sala.data, 'longY')) + planoHtml(sala, doentes, opts), { title: `Plano operatório ${fmt(sala.data, 'dmY')}` });
}

export function emailPlano(sala, opts) {
  const doentes = D.doentesDaSala(sala.id);
  sendEmail({ to: D.emailsSecretariado(), subject: `Bloco de ${fmt(sala.data, 'wd')} – ${config().equipa}`, html: planoHtml(sala, doentes, opts) });
}

function SalaDetail({ sala, marcar }) {
  const doentes = D.doentesDaSala(sala.id);
  const pend = marcar ? get('lista', marcar) : null;
  const passada = sala.data <= today();
  const operados = passada ? list('operados', (o) => o.salaId === sala.id).sort((a, b) => (Number(a.ordem) || 99) - (Number(b.ordem) || 99)) : [];
  const cir = (sala.cirurgioes || []).map((id) => get('pessoas', id)).filter(Boolean);
  const marcarAqui = () => {
    D.marcarBloco(pend.id, sala.id);
    toast(`${pend.nome} marcado para ${fmt(sala.data, 'wd')}.`);
    setQuery({ marcar: '' });
  };
  const desmarcar = async (e) => {
    if (await confirmDialog(`Desmarcar ${e.nome} do bloco de ${fmt(sala.data, 'dm')}? Volta à lista de espera como adiado.`, { ok: 'Desmarcar' })) { D.desmarcarBloco(e.id); toast('Doente desmarcado.'); }
  };
  const remarcar = async (e) => {
    const s = await pickSala(e.id);
    if (s) { D.marcarBloco(e.id, s); toast('Doente mudado de sala.'); }
  };
  const add = async () => {
    const id = await openDialog(AddPatientDialog, { salaId: sala.id });
    if (id) { D.marcarBloco(id, sala.id); toast('Doente acrescentado.'); }
  };
  return html`<section class="panel sala">
    <header class="sala-head">
      <div>
        <h2>${fmt(sala.data, 'long')}</h2>
        <p class="muted">${D.salaLabel(sala)}</p>
        <div class="chips">${cir.map((p) => html`<${Chip} title=${p.nome}>${p.abreviatura || p.nome}<//>`)}</div>
      </div>
      <div class="sala-tools">
        <${Check} checked=${sala.completo} onChange=${(v) => update('salas', sala.id, { completo: v })} label="Sala completa" />
        <${Btn} kind="quiet" small icon="edit" title="Editar sala" onClick=${() => openDialog(SalaForm, { id: sala.id })} />
        <${Btn} kind="quiet" small icon="print" title="Imprimir plano" onClick=${() => printPlano(sala)} />
        <${Btn} kind="quiet" small icon="mail" title="Enviar plano ao secretariado" onClick=${() => emailPlano(sala)} />
        <${ExcelBtn} small disabled=${!doentes.length && !operados.length} onClick=${() => (doentes.length ? exportarBloco('Bloco ' + sala.data, doentes) : exportarOperados('Operados ' + sala.data, operados, { histologia: true }))} />
      </div>
    </header>
    <${InlineText} value=${sala.notas} placeholder="Notas da sala (ex.: material, UCI, anestesista)" multiline onCommit=${(v) => update('salas', sala.id, { notas: v })} />
    ${pend && html`<div class="marcar-bar"><span>A marcar <strong>${pend.processo} ${pend.nome}</strong></span><${Btn} kind="primary" small icon="check" onClick=${marcarAqui}>Marcar nesta sala<//></div>`}
    ${passada && doentes.length > 0 && html`<p class="callout small"><${Icon} name="check" />Esta sala já passou. Regista o resultado em <a class="link" href="#/posop">Pós-operatório</a>.</p>`}
    ${passada && operados.length > 0 && html`<div class="sala-ops"><h3 class="sec-title">Operados nesta sala</h3>
      <ul class="rows compact">${operados.map((o) => html`<li class="row" key=${o.id}>
        <div class="row-main"><${Pt} processo=${o.processo} nome=${o.nome} sub=${D.subDoente(o.processo, o.idade)} />
          <p class="row-dx">${o.cirurgia || o.diagnostico}${o.retro ? html` <span class="muted small">· registo do passado</span>` : ''}</p>
          ${D.equipaTexto(o) && html`<p class="row-equipa">${D.equipaTexto(o)}</p>`}
          <div class="row-meta">${o.clavien && html`<${CdChip} cd=${o.clavien} />`}${D.registoEmFalta(o).length > 0 && html`<${Chip} tone="warn">registo incompleto<//>`}${!o.dataAlta && o.tipoAdmissao !== 'Ambulatório' && html`<${Chip} tone="warn">alta por registar<//>`}</div></div>
        <div class="row-actions">
          <${Btn} kind="quiet" small icon="edit" title="Registo operatório" onClick=${() => abrirRegisto(o.id)} />
          <${Btn} kind="quiet" small icon="bed" title="Complicações e alta" onClick=${() => abrirComplicacoes(o.id)} />
          ${o.oncologico && html`<${Btn} kind="quiet" small icon="flask" title="Histologia" onClick=${() => abrirHistologia(o.id)} />`}
        </div>
      </li>`)}</ul></div>`}
    ${passada && doentes.length === 0 && operados.length === 0 && html`<p class="muted pad">Sem doentes registados nesta sala.</p>`}
    ${doentes.length === 0 ? (passada ? '' : html`<p class="muted pad">Sem doentes marcados.</p>`) : html`<ol class="op-list">
      ${doentes.map((e, i) => html`<li key=${e.id}>
        <div class="ordem-ctl" role="group" aria-label=${'Ordem de ' + e.nome}>
          <button type="button" class="ord-btn" title="Passar para cima (mais cedo)" disabled=${i === 0} onClick=${() => D.moverNaSala(e.id, -1)}><${Icon} name="up" size=${16} /></button>
          <span class="ord-n" title=${D.tempoTxt(i + 1)}><strong>${i + 1}.º</strong><small>tempo</small></span>
          <button type="button" class="ord-btn" title="Passar para baixo (mais tarde)" disabled=${i === doentes.length - 1} onClick=${() => D.moverNaSala(e.id, 1)}><${Icon} name="down" size=${16} /></button>
        </div>
        <div class="op-main">
          <${Pt} processo=${e.processo} nome=${e.nome} sub=${D.subDoente(e.processo, e.idade)} />
          <p class="row-dx">${e.diagnostico}<span class="muted"> — ${e.cirurgia || 'cirurgia por definir'}</span>${D.cirDe(e).abordagem && !/robótic|laparosc|abert/i.test(e.cirurgia || '') ? html` <${Chip}>${D.cirDe(e).abordagem.toLowerCase()}<//>` : ''}</p>
          ${e.alerta && html`<p class="row-alert"><${Icon} name="alert" size=${15} />${e.alerta}</p>`}
          <div class="op-preop">
            <span class=${'op-preop-lbl ' + (D.preopEstado(e).pronto ? 'ok' : 'warn')}>${D.preopEstado(e).pronto ? 'Pré-op completo' : `Pré-op ${D.preopEstado(e).feitos}/${D.preopEstado(e).total}`}</span>
            <${PreopChecks} e=${e} compact />
          </div>
          <div class="row-meta">
            <${Select} value=${e.tipoAdmissao} options=${choices('tipoAdmissao')} onChange=${(v) => update('lista', e.id, { tipoAdmissao: v })} />
            <${Check} checked=${e.processoAdmin} onChange=${(v) => update('lista', e.id, { processoAdmin: v })} label="Processo pronto" />
            ${e.agendado ? html`<${Dot} tone="ok">agendado pelo secretariado<//>` : html`<${Dot} tone="warn">por agendar<//>`}
          </div>
        </div>
        <div class="row-actions">
          <${Btn} kind="quiet" small icon="swap" title="Mudar de sala" onClick=${() => remarcar(e)} />
          <${Btn} kind="quiet" small icon="undo" title="Desmarcar" onClick=${() => desmarcar(e)} />
          <${Btn} kind="quiet" small icon="edit" title="Dados do doente" onClick=${() => openDialog(ListaForm, { id: e.id })} />
          <${PtLinks} processo=${e.processo} />
        </div>
      </li>`)}
    </ol>`}
    <div class="sala-foot">
      ${passada && html`<${Btn} kind="ghost" small icon="undo" onClick=${() => abrirCirurgiaPassada({ salaId: sala.id })}>Registar doente operado nesta sala<//>`}
      <${Btn} kind="ghost" small icon="plus" onClick=${add}>Acrescentar doente da lista<//>
    </div>
  </section>`;
}

function Programacao({ q }) {
  const [local, setLocal] = useLocal('bloco-local', '');
  const [prod, setProd] = useLocal('bloco-prod', '');
  const t = today();
  // «Anteriores»: salas que já passaram, para registar o que foi operado (registo do passado).
  const anteriores = q.periodo === 'anteriores';
  const salas = list('salas', (s) => (anteriores ? s.data < t : s.data >= addDays(t, -1)) && (!local || s.local === local) && (!prod || s.producao === prod))
    .sort((a, b) => (anteriores ? b.data.localeCompare(a.data) : a.data.localeCompare(b.data)) || String(a.local).localeCompare(b.local));
  const selId = q.sala && get('salas', q.sala) ? q.sala : (anteriores ? salas[0]?.id : salas.find((s) => s.data >= t)?.id || salas[0]?.id);
  const sel = selId ? get('salas', selId) : null;
  const pend = q.marcar ? get('lista', q.marcar) : null;
  return html`
    ${pend && html`<div class="marcar-banner"><${Icon} name="scalpel" /><span>Escolhe a sala para <strong>${pend.processo} ${pend.nome}</strong> (${pend.cirurgia || pend.diagnostico})</span><${Btn} kind="ghost" small onClick=${() => setQuery({ marcar: '' })}>Cancelar<//></div>`}
    <div class="toolbar">
      <${Seg} small value=${anteriores ? 'anteriores' : 'proximas'} onChange=${(v) => setQuery({ periodo: v === 'anteriores' ? 'anteriores' : '', sala: '' })} options=${[{ value: 'proximas', label: 'Próximas' }, { value: 'anteriores', label: 'Anteriores' }]} />
      <${Select} value=${local} onChange=${setLocal} options=${choices('local')} placeholder="Todos os locais" />
      <${Select} value=${prod} onChange=${setProd} options=${choices('producao')} placeholder="Normal e adicional" />
      <span class="grow"></span>
      <${ExcelBtn} small disabled=${!salas.length} label="Excel (todas as salas)" onClick=${() => exportarBloco('Programacao do bloco', salas.filter((s) => s.data >= t).flatMap((s) => D.doentesDaSala(s.id)))} />
      <${Btn} kind="primary" small icon="plus" onClick=${() => openDialog(SalaForm, {})}>Nova sala<//>
    </div>
    ${anteriores && html`<p class="callout small"><${Icon} name="undo" /><span>Salas que já passaram. Para acrescentar uma sala antiga, usa «Nova sala» com a data dessa sala; depois regista os doentes que foram operados.</span></p>`}
    ${salas.length === 0 ? html`<${Empty} icon="scalpel" title=${anteriores ? 'Sem salas anteriores' : 'Sem salas marcadas'} action=${html`<${Btn} kind="primary" icon="plus" onClick=${() => openDialog(SalaForm, {})}>${anteriores ? 'Criar sala antiga' : 'Marcar sala'}<//>`}>${anteriores ? 'Cria a sala com a data em que aconteceu e regista os doentes operados.' : 'Cria as salas atribuídas à equipa para depois marcar doentes.'}<//>` : html`
    <div class="split">
      <ul class="sala-list">
        ${salas.map((s) => {
          const n = D.doentesDaSala(s.id).length + (s.data <= t ? list('operados', (o) => o.salaId === s.id).length : 0);
          return html`<li><button type="button" class=${'sala-item' + (s.id === selId ? ' on' : '') + (s.data < t ? ' past' : '')} onClick=${() => setQuery({ sala: s.id })}>
            <span class="room-date"><strong>${fmt(s.data, 'dm')}</strong><small>${fmt(s.data, 'wdname').split('-')[0]}</small></span>
            <span class="sala-item-info">${s.local}${s.producao === 'Adicional' ? ' · adicional' : ''}<small>${TIPO_SALA_LABEL[s.tipoSala] || s.tipoSala}${s.nrSala ? ' · sala ' + s.nrSala : ''}</small></span>
            <span class=${'room-n' + (s.completo ? ' full' : n === 0 ? ' empty' : '')}>${s.completo ? '✓' : n}</span>
          </button></li>`;
        })}
      </ul>
      ${sel && html`<${SalaDetail} sala=${sel} marcar=${q.marcar} />`}
    </div>`}`;
}

function Salas({ q }) {
  const [month, setMonth] = useState(q.dia || today());
  const [dia, setDia] = useState(q.dia || today());
  const marks = {};
  for (const s of list('salas')) marks[s.data] = { n: (marks[s.data]?.n || 0) + 1, tone: s.producao === 'Adicional' ? 'alt' : '' };
  const doDia = list('salas', (s) => s.data === dia);
  return html`<div class="split split-cal">
    <section class="panel"><${MonthCalendar} month=${month} onMonth=${setMonth} selected=${dia} onSelect=${(d) => { setDia(d); }} marks=${marks} /></section>
    <section class="panel">
      <header class="panel-head"><h2>${fmt(dia, 'long')}</h2><${Btn} kind="primary" small icon="plus" onClick=${() => openDialog(SalaForm, { data: dia })}>Nova sala<//></header>
      ${doDia.length === 0 ? html`<p class="muted pad">Sem salas neste dia.</p>` : html`<ul class="rooms">${doDia.map((s) => {
        const n = D.doentesDaSala(s.id).length;
        const cir = (s.cirurgioes || []).map((id) => get('pessoas', id)?.abreviatura).filter(Boolean).join(', ');
        return html`<li class="room-edit">
          <span class="room-info"><strong>${D.salaLabel(s)}</strong><small>${cir || 'sem cirurgiões atribuídos'}${s.notas ? ' · ' + s.notas : ''}</small></span>
          <span class=${'room-n' + (n === 0 ? ' empty' : '')}>${n} ${n === 1 ? 'doente' : 'doentes'}</span>
          <${Btn} kind="quiet" small icon="edit" title="Editar sala" onClick=${() => openDialog(SalaForm, { id: s.id })} />
          <${Btn} kind="quiet" small icon="right" title="Ver programação" onClick=${() => go('bloco', { sala: s.id })} />
        </li>`;
      })}</ul>`}
    </section>
  </div>`;
}

function OperadoForm({ close, id }) {
  const o = get('operados', id);
  const [f, setF] = useState({ ...o });
  const s = (k) => (v) => setF({ ...f, [k]: v });
  return html`<${Modal} title="Corrigir registo de cirurgia" size="md" onClose=${() => close(false)} footer=${html`
      <${Btn} kind="danger-quiet" icon="trash" onClick=${async () => { if (await confirmDialog('Apagar este registo de cirurgia?', { danger: true, ok: 'Apagar' })) { remove('operados', id); close(true); } }}>Apagar<//><span class="grow"></span>
      <${Btn} kind="ghost" onClick=${() => close(false)}>Cancelar<//><${Btn} kind="primary" onClick=${() => { update('operados', id, f); close(true); }}>Guardar<//>`}>
    <div class="form-grid">
      <${Field} label="Data da cirurgia"><${DateInput} value=${f.dataCir} onChange=${s('dataCir')} /><//>
      <${Field} label="Período"><${Select} value=${f.tipoSala} onChange=${s('tipoSala')} options=${choices('tipoSala').map((x) => ({ value: x, label: TIPO_SALA_LABEL[x] || x }))} /><//>
      <${Field} label="Local"><${Select} value=${f.local} onChange=${s('local')} options=${choices('local')} /><//>
      <${Field} label="Produção"><${Select} value=${f.producao} onChange=${s('producao')} options=${choices('producao')} /><//>
      <${Field} label="Diagnóstico" wide><${Input} value=${f.diagnostico} onInput=${s('diagnostico')} /><//>
      <${Field} label="Cirurgia" wide><${Input} value=${f.cirurgia} onInput=${s('cirurgia')} /><//>
      <${Check} checked=${f.histologiaPendente} onChange=${s('histologiaPendente')} label="Histologia pendente" />
    </div>
  <//>`;
}

function Historico() {
  const [month, setMonth] = useState(today());
  const [dia, setDia] = useState(today());
  const [busca, setBusca] = useState('');
  const marks = {};
  for (const o of list('operados')) marks[o.dataCir] = { n: (marks[o.dataCir]?.n || 0) + 1 };
  const rows = busca
    ? list('operados', (o) => D.matches(busca, o.processo, o.nome, o.diagnostico, o.cirurgia)).sort((a, b) => b.dataCir.localeCompare(a.dataCir)).slice(0, 100)
    : list('operados', (o) => o.dataCir === dia).sort((a, b) => (Number(a.ordem) || 9) - (Number(b.ordem) || 9));
  return html`<div class="split split-cal">
    <section class="panel"><${MonthCalendar} month=${month} onMonth=${setMonth} selected=${dia} onSelect=${(d) => { setDia(d); setBusca(''); }} marks=${marks} /></section>
    <section class="panel">
      <header class="panel-head"><h2>${busca ? 'Pesquisa' : 'Operados a ' + fmt(dia, 'long')}</h2><div class="head-tools"><${Search} value=${busca} onInput=${setBusca} placeholder="Procurar em todos os operados" /><${ExcelBtn} small disabled=${!rows.length} onClick=${() => exportarOperados(busca ? 'Operados - pesquisa' : 'Operados ' + dia, rows, { histologia: true })} />
        ${!busca && dia <= today() && html`<${Btn} kind="ghost" small icon="undo" onClick=${() => abrirCirurgiaPassada({ data: dia })}>Registar cirurgia neste dia<//>`}</div></header>
      ${rows.length === 0 ? html`<p class="muted pad">Sem cirurgias registadas.</p>` : html`<ul class="rows compact">${rows.map((o) => html`<li class="row" key=${o.id}>
        <div class="row-main"><${Pt} processo=${o.processo} nome=${o.nome} sub=${busca ? fmt(o.dataCir, 'dmy') : ''} /><p class="row-dx">${o.diagnostico}<span class="muted"> — ${o.cirurgia}</span></p>${D.equipaTexto(o) && html`<p class="row-equipa">${D.equipaTexto(o)}</p>`}
          <div class="row-meta"><span class="muted">${[o.local, TIPO_SALA_LABEL[o.tipoSala] || o.tipoSala, o.producao].filter(Boolean).join(' · ')}</span>${o.histologiaPendente && html`<${Chip} tone="info">histologia pendente<//>`}</div></div>
        <div class="row-actions"><${Btn} kind="quiet" small icon="edit" title="Corrigir" onClick=${() => openDialog(OperadoForm, { id: o.id })} /></div>
      </li>`)}</ul>`}
    </section>
  </div>`;
}

export function BlocoView() {
  useDB();
  const { q } = useRoute();
  const tab = q.tab || 'programacao';
  return html`<div>
    <${PageHead} title="Bloco operatório" sub="Salas da equipa e doentes marcados" />
    <${Tabs} value=${tab} onChange=${(v) => go('bloco', { tab: v })} tabs=${[{ value: 'programacao', label: 'Programação' }, { value: 'salas', label: 'Salas' }, { value: 'historico', label: 'Operados' }]} />
    ${tab === 'programacao' && html`<${Programacao} q=${q} />`}
    ${tab === 'salas' && html`<${Salas} q=${q} />`}
    ${tab === 'historico' && html`<${Historico} />`}
  </div>`;
}
