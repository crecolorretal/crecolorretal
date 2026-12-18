import { html, useState } from '../../vendor/ui.js';
import { list, insert, update, remove, store, config } from '../store.js';
import { useDB, Icon, Btn, Check, InlineText, go, Empty, Dot } from '../ui/kit.js';
import { today, fmt, addDays, diffDays } from '../dates.js';
import * as D from '../domain.js';
import * as Q from '../qualidade.js';
import { DadosCard } from './dados.js';

export function TaskList({ destino, title = 'Para fazer' }) {
  useDB();
  const [novo, setNovo] = useState('');
  const tarefas = list('tarefas', (t) => t.destino === destino).sort((a, b) => (a.feito - b.feito) || (b.createdAt - a.createdAt));
  const add = (e) => {
    e.preventDefault();
    if (!novo.trim()) return;
    insert('tarefas', { texto: novo.trim(), destino, feito: false, processo: '' });
    setNovo('');
  };
  return html`<section class="panel tasks">
    <header class="panel-head"><h2>${title}</h2><span class="muted">${tarefas.filter((t) => !t.feito).length} por fazer</span></header>
    <form class="task-add" onSubmit=${add}>
      <input class="input" placeholder="Nova tarefa" value=${novo} onInput=${(e) => setNovo(e.target.value)} />
      <${Btn} kind="primary" small icon="plus" type="submit" title="Acrescentar tarefa" disabled=${!novo.trim()} />
    </form>
    ${tarefas.length === 0 && html`<p class="muted small pad">Sem tarefas. Acrescenta a primeira acima.</p>`}
    <ul class="task-list">
      ${tarefas.map((t) => html`<li class=${t.feito ? 'done' : ''} key=${t.id}>
        <${Check} checked=${t.feito} onChange=${(v) => update('tarefas', t.id, { feito: v })} title="Marcar como feita" />
        <${InlineText} value=${t.texto} multiline onCommit=${(v) => update('tarefas', t.id, { texto: v })} />
        ${t.feito && html`<${Btn} kind="quiet" small icon="trash" title="Apagar tarefa" onClick=${() => remove('tarefas', t.id)} />`}
      </li>`)}
    </ul>
  </section>`;
}

function Route() {
  const rgo = D.nextRgo();
  const t = today();
  const lim = addDays(t, 14);
  const stations = [
    { n: D.estudosAtivos().length, label: 'Consulta', sub: 'a completar exames', href: 'estudo' },
    { n: D.rgoPorMarcar().length, label: 'Por marcar no grupo', sub: 'sem data de reunião', href: 'rgo', q: { tab: 'marcar' } },
    { n: rgo ? D.rgoNaData(rgo).filter((r) => !r.decisao).length : 0, label: 'Reunião de grupo', sub: rgo ? fmt(rgo, 'wd') : 'sem reunião marcada', href: 'rgo', q: { tab: rgo ? 'reuniao' : 'calendario' } },
    { n: list('neoadj', D.neoEmCurso).length, label: 'Em neoadjuvância', sub: 'em tratamento', href: 'neoadjuvancia' },
    { n: D.reestAtivos().length, label: 'Rees\u00ADtadia\u00ADmento', sub: 'exames após neoadjuvância', href: 'reestadiamento' },
    { n: D.ativosNaLista().filter((e) => !e.salaId).length, label: 'Lista de espera', sub: 'sem bloco marcado', href: 'lista' },
    { n: D.preopPendentes().length, label: 'Pré-operatório', sub: `por completar (${config().preopSemanas || 4} sem.)`, href: 'preop' },
    { n: list('lista', (e) => { const s = D.salaOf(e); return s && s.data > t && s.data <= lim; }).length, label: 'Bloco', sub: 'próximas 2 semanas', href: 'bloco' },
    { n: D.posOpPendentes().length, label: 'Pós-operatório', sub: 'por registar', href: 'posop', alert: true },
    { n: D.operadosInternados().length, label: 'Internamento', sub: 'operados internados', href: 'internamento' },
    { n: list('operados', (o) => o.histologiaPendente).length, label: 'Histologia', sub: 'a aguardar', href: 'histologia' },
    { n: list('followup', D.fuEmAtraso).length, label: 'Follow-up', sub: 'consultas em atraso', href: 'followup', q: { tab: 'atraso' }, alert: true }
  ];
  return html`<section class="route" aria-label="Percurso do doente">
    <ol class="route-line">
      ${stations.map((s) => html`<li class=${'stop' + (s.n > 0 ? ' busy' : '') + (s.alert && s.n > 0 ? ' alert' : '')}>
        <a href=${'#/' + s.href + (s.q ? '?' + new URLSearchParams(s.q) : '')}>
          <span class="stop-n">${s.n}</span>
          <span class="stop-dot" aria-hidden="true"></span>
          <span class="stop-label">${s.label}</span>
          <span class="stop-sub">${s.sub}</span>
        </a>
      </li>`)}
    </ol>
  </section>`;
}

function AlertList({ items }) {
  return html`<ul class="alerts">
    ${items.map((i) => html`<li><a href=${'#/' + i.href}><${Dot} tone=${i.tone} /><span class="alert-text">${i.text}</span><${Icon} name="right" size=${16} /></a></li>`)}
  </ul>`;
}

function Urgente() {
  const items = Q.alertasUrgentes();
  return html`<section class=${'panel urgente' + (items.length ? ' has' : '')} aria-label="Urgente">
    <header class="panel-head"><h2><${Icon} name="alert" size=${18} />Urgente</h2>${items.length > 0 && html`<span class="urg-n">${items.length}</span>`}</header>
    ${items.length === 0 ? html`<p class="muted small pad">Sem urgências: pré-operatórios, vales, recidivas, watch & wait, adjuvância e neoadjuvância em dia.</p>` : html`<${AlertList} items=${items} />`}
  </section>`;
}

function Alerts() {
  const items = Q.alertasAtencao();
  return html`<section class="panel">
    <header class="panel-head"><h2>Atenção</h2></header>
    ${items.length === 0 ? html`<p class="muted small pad">Nada pendente. Bom trabalho.</p>` : html`<${AlertList} items=${items} />`}
  </section>`;
}

function NextRooms() {
  const t = today();
  const salas = list('salas', (s) => s.data >= t).sort((a, b) => a.data.localeCompare(b.data)).slice(0, 6);
  return html`<section class="panel">
    <header class="panel-head"><h2>Próximos blocos</h2><a class="link" href="#/bloco">Programação</a></header>
    ${salas.length === 0 ? html`<p class="muted small pad">Ainda não há salas marcadas. <a class="link" href="#/bloco?tab=salas">Marcar salas</a></p>` : html`<ul class="rooms">
      ${salas.map((s) => {
        const n = D.doentesDaSala(s.id).length;
        return html`<li><a href=${'#/bloco?sala=' + s.id}>
          <span class="room-date"><strong>${fmt(s.data, 'dm')}</strong><small>${fmt(s.data, 'wdname').split('-')[0]}</small></span>
          <span class="room-info">${D.salaLabel(s)}</span>
          <span class=${'room-n' + (s.completo ? ' full' : n === 0 ? ' empty' : '')}>${s.completo ? 'completo' : n + (n === 1 ? ' doente' : ' doentes')}</span>
        </a></li>`;
      })}
    </ul>`}
  </section>`;
}

export function Home() {
  useDB();
  const hour = new Date().getHours();
  const hi = hour < 13 ? 'Bom dia' : hour < 20 ? 'Boa tarde' : 'Boa noite';
  const first = (store.user?.nome || '').replace(/^(Dr\.?ª?|Dra\.?|Sr\.?ª?|Enf\.?ª?)\s+/i, '').split(' ')[0];
  const links = (config().links || []).filter((l) => l.url && !l.url.includes('{processo}'));
  return html`<div class="home">
    <header class="home-head">
      <h1>${hi}${first ? ', ' + first : ''}</h1>
      <p class="page-sub">${fmt(today(), 'long')}</p>
      ${links.length > 0 && html`<div class="home-links">${links.map((l) => html`<a class="btn btn-ghost btn-sm" href=${l.url} target="_blank" rel="noopener noreferrer"><${Icon} name="link" size=${14} /><span>${l.nome}</span></a>`)}</div>`}
    </header>
    <${Route} />
    <${Urgente} />
    <div class="home-grid">
      <${Alerts} />
      <${TaskList} destino="equipa" />
      <${NextRooms} />
      <${DadosCard} />
    </div>
  </div>`;
}
