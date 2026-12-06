import { html, useState } from '../../vendor/ui.js';
import { list, get, update, choices, config } from '../store.js';
import { useDB, useRoute, setQuery, go, PageHead, Tabs, Btn, Pt, Chip, Dot, Check, Select, Empty, Icon, InlineText, InlineDate, toast, escapeHtml, sendEmail, Search , DateBox } from '../ui/kit.js';
import { today, fmt, addDays, diffDays } from '../dates.js';
import * as D from '../domain.js';
import { TaskList } from './home.js';
import { printPlano, emailPlano } from './bloco.js';

function marcarAgendado(e, v) {
  update('lista', e.id, { agendado: v });
  if (v) for (const t of list('tarefas', (t) => t.destino === 'secretariado' && !t.feito && t.processo === e.processo)) update('tarefas', t.id, { feito: true });
}

function SecDates({ e }) {
  const s = e.sec || {};
  const set = (k) => (v) => update('lista', e.id, { sec: { ...s, [k]: v } });
  return html`<div class="sec-dates">
    <label><span>Anestesia</span><${InlineDate} value=${s.anestesia} onCommit=${set('anestesia')} /></label>
    <label><span>Análises</span><${InlineDate} value=${s.analises} onCommit=${set('analises')} /></label>
    <label><span>ECG</span><${InlineDate} value=${s.ecg} onCommit=${set('ecg')} /></label>
    <label><span>Contacto</span><${InlineDate} value=${s.contacto} onCommit=${set('contacto')} /></label>
  </div>`;
}

function Agenda({ q }) {
  const t = today();
  const so = q.so || 'todos';
  const [busca, setBusca] = useState('');
  const lim = addDays(t, 14);
  const salas = list('salas', (s) => s.data >= t).sort((a, b) => a.data.localeCompare(b.data));
  const cv = config().vale;
  const valeAAgendar = D.ativosNaLista().filter((e) => { const v = D.valeInfo(e); return e.status === 'Marcado' && !e.agendado && v.dias > cv.alertaNormal && v.dias < cv.dias; });
  const aAgendar = list('lista', (e) => !e.agendado && e.salaId && (() => { const s = D.salaOf(e); return s && s.data > t && s.data <= lim; })());
  return html`
    <div class="stats-row">
      <button type="button" class=${'stat' + (so === 'semana' ? ' on' : '')} onClick=${() => setQuery({ so: so === 'semana' ? '' : 'semana' })}><strong>${aAgendar.length}</strong><span>por agendar nas próximas 2 semanas</span></button>
      <button type="button" class=${'stat' + (so === 'vale' ? ' on' : '')} onClick=${() => setQuery({ so: so === 'vale' ? '' : 'vale' })}><strong>${valeAAgendar.length}</strong><span>com risco de vale, marcados e por agendar</span></button>
      <button type="button" class=${'stat' + (so === 'pendentes' ? ' on' : '')} onClick=${() => setQuery({ so: so === 'pendentes' ? '' : 'pendentes' })}><strong>${list('lista', (e) => e.salaId && !e.agendado && D.salaOf(e)?.data > t).length}</strong><span>por agendar no total</span></button>
    </div>
    <div class="toolbar"><${Search} value=${busca} onInput=${setBusca} /></div>
    ${salas.length === 0 && html`<${Empty} icon="desk" title="Sem salas de bloco futuras" />`}
    ${salas.map((s) => {
      let doentes = D.doentesDaSala(s.id).filter((e) => D.matches(busca, e.processo, e.nome, e.diagnostico));
      if (so === 'semana') doentes = s.data <= lim ? doentes.filter((e) => !e.agendado) : [];
      if (so === 'pendentes') doentes = doentes.filter((e) => !e.agendado);
      if (so === 'vale') doentes = doentes.filter((e) => valeAAgendar.includes(e));
      if (!doentes.length && (so !== 'todos' || busca)) return null;
      return html`<section class="panel sec-sala" key=${s.id}>
        <header class="panel-head">
          <h2>${fmt(s.data, 'long')}<small class="muted"> · ${D.salaLabel(s)}</small></h2>
          <div><${Btn} kind="quiet" small icon="print" title="Imprimir plano com datas" onClick=${() => printPlano(s, { sec: true })} /><${Btn} kind="quiet" small icon="mail" title="Enviar plano" onClick=${() => emailPlano(s, { sec: true })} /></div>
        </header>
        ${s.notas && html`<p class="muted small pad">${s.notas}</p>`}
        ${doentes.length === 0 ? html`<p class="muted small pad">Sem doentes marcados.</p>` : html`<ul class="rows flat">${doentes.map((e) => {
          const v = D.valeInfo(e);
          return html`<li class=${'row' + (!e.agendado ? ' row-todo' : '')} key=${e.id}>
            <div class="row-main">
              <${Pt} processo=${e.processo} nome=${e.nome} sub=${'#' + (e.ordem || '–') + ' · ' + (e.tipoAdmissao || '')} />
              <p class="row-dx">${e.diagnostico}<span class="muted"> — ${e.cirurgia}</span></p>
              <div class="row-meta"><span class="muted">pré-op ${e.dataPreOp ? fmt(e.dataPreOp, 'dm') : '—'}</span>${v.mostrarVale && html`<${Chip} tone=${v.risco ? 'risk' : 'warn'}>vale ${fmt(v.dataVale, 'dm')}<//>`}${e.estadoLIC === 'Transferido (vale)' && html`<${Chip} tone="risk">vale emitido<//>`}</div>
              ${e.alerta && html`<p class="row-alert"><${Icon} name="alert" size=${15} />${e.alerta}</p>`}
              <${SecDates} e=${e} />
              <${InlineText} value=${e.sec?.notas} placeholder="Notas do secretariado" multiline onCommit=${(x) => update('lista', e.id, { sec: { ...(e.sec || {}), notas: x } })} />
            </div>
            <div class="outcome"><${Check} checked=${e.agendado} onChange=${(x) => marcarAgendado(e, x)} label="Agendado" /></div>
          </li>`;
        })}</ul>`}
      </section>`;
    })}`;
}

function Grupo({ q }) {
  const data = q.data || D.nextRgo();
  const rows = D.rgoNaData(data).sort((a, b) => a.nome.localeCompare(b.nome));
  const email = () => sendEmail({ subject: `Consulta de grupo ${fmt(data, 'dm')}`, html: `<p>${escapeHtml(fmt(data, 'long'))}</p><ul>${rows.map((r) => `<li>${escapeHtml(r.processo)}, ${escapeHtml(r.nome)}${r.presencial === 'Presencial' ? ' — consulta presencial' : ''}</li>`).join('')}</ul>` });
  return html`
    <div class="toolbar">
      <div class="date-nav">
        <${Btn} kind="quiet" small icon="left" title="Semana anterior" onClick=${() => setQuery({ data: addDays(data, -7) })} />
        <${DateBox} value=${data} onChange=${(v) => v && setQuery({ data: v })} />
        <${Btn} kind="quiet" small icon="right" title="Semana seguinte" onClick=${() => setQuery({ data: addDays(data, 7) })} />
      </div>
      <span class="grow"></span>
      <span class="count">${rows.filter((r) => r.consultaMarcada).length} de ${rows.length} marcados</span>
      <${Btn} kind="ghost" small icon="mail" onClick=${email} disabled=${!rows.length}>Email<//>
    </div>
    ${rows.length === 0 ? html`<${Empty} icon="group" title=${'Sem doentes para ' + fmt(data, 'long')} />` : html`<ul class="rows">${rows.map((r) => html`<li class=${'row' + (!r.consultaMarcada ? ' row-todo' : '')} key=${r.id}>
      <div class="row-main"><${Pt} processo=${r.processo} nome=${r.nome} /><p class="row-dx">${r.diagnostico}</p>
        <div class="row-meta">${r.presencial === 'Presencial' ? html`<${Chip} tone="info">consulta presencial<//>` : html`<${Chip}>não presencial<//>`}<${Chip}>${r.tipo}<//></div>
        <${InlineText} value=${r.notas} placeholder="Notas" multiline onCommit=${(v) => update('rgo', r.id, { notas: v })} /></div>
      <div class="outcome"><${Check} checked=${r.consultaMarcada} onChange=${(v) => update('rgo', r.id, { consultaMarcada: v })} label="Consulta marcada" /></div>
    </li>`)}</ul>`}`;
}

function PreOp({ q }) {
  const futuras = D.preOpDatasFuturas();
  const data = q.data || futuras[0]?.data || D.nextPreop();
  const rows = D.preOpNaData(data);
  return html`
    <div class="toolbar">
      <div class="date-nav"><${DateBox} value=${data} onChange=${(v) => v && setQuery({ data: v })} /></div>
      <div class="quick">${futuras.slice(0, 6).map((f) => html`<button type="button" class=${'q' + (f.data === data ? ' on' : '')} onClick=${() => setQuery({ data: f.data })}>${fmt(f.data, 'dm')} <b>${f.n}</b></button>`)}</div>
    </div>
    ${rows.length === 0 ? html`<${Empty} icon="clipboard" title="Sem doentes neste dia" />` : html`<ul class="rows">${rows.map((e) => html`<li class=${'row' + (!e.preOpMarcado ? ' row-todo' : '')} key=${e.id}>
      <div class="row-main"><${Pt} processo=${e.processo} nome=${e.nome} /><p class="row-dx">${e.diagnostico}<span class="muted"> — ${e.cirurgia}</span></p>
        <div class="row-meta"><span class="muted">bloco ${D.salaOf(e) ? fmt(D.salaOf(e).data, 'wd') : 'por marcar'}</span></div></div>
      <div class="outcome">
        <${Check} checked=${e.preOpMarcado} onChange=${(v) => update('lista', e.id, { preOpMarcado: v })} label="Consulta marcada" />
        ${e.estomaterapia && html`<${Check} checked=${e.estomaMarcado} onChange=${(v) => update('lista', e.id, { estomaMarcado: v })} label="Estomaterapia marcada" />`}
      </div>
    </li>`)}</ul>`}`;
}

export function SecretariadoView() {
  useDB();
  const { q } = useRoute();
  const tab = q.tab || 'agenda';
  const nTar = list('tarefas', (t) => t.destino === 'secretariado' && !t.feito).length;
  return html`<div>
    <${PageHead} title="Secretariado" sub="Agendamentos, consultas de grupo e de pré-operatório" />
    <${Tabs} value=${tab} onChange=${(v) => go('secretariado', { tab: v })} tabs=${[
      { value: 'agenda', label: 'Bloco' }, { value: 'grupo', label: 'Grupo oncológico' }, { value: 'preop', label: 'Pré-operatório' }, { value: 'tarefas', label: 'Tarefas', n: nTar }
    ]} />
    ${tab === 'agenda' && html`<${Agenda} q=${q} />`}
    ${tab === 'grupo' && html`<${Grupo} q=${q} />`}
    ${tab === 'preop' && html`<${PreOp} q=${q} />`}
    ${tab === 'tarefas' && html`<div class="narrow"><${TaskList} destino="secretariado" title="Tarefas do secretariado" /></div>`}
  </div>`;
}
