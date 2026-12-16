// Dados em falta: registos incompletos dos doentes oncológicos, por área, com atalho para completar.
import { html, useState } from '../../vendor/ui.js';
import { useDB, useRoute, setQuery, go, PageHead, Tabs, Btn, Pt, Chip, Search, Select, Empty, openDialog, toast } from '../ui/kit.js';
import { fmt } from '../dates.js';
import * as D from '../domain.js';
import { AREAS, dadosEmFalta } from '../qualidade.js';
import { C, folha, descarregar, ExcelBtn } from '../listas-excel.js';
import { FichaDialog } from './doentes.js';
import { NeoadjDialog } from './neoadj.js';
import { abrirRegisto, abrirHistologia } from './cirurgia.js';
import { FollowupDialog } from './followup.js';
import { abrirComplicacoes } from './complicacoes.js';

export function abrirCompletar(l) {
  const a = l.abrir || {};
  if (a.tipo === 'ficha') return openDialog(FichaDialog, { processo: l.processo, nome: l.nome });
  if (a.tipo === 'neoadj') return openDialog(NeoadjDialog, { id: a.id });
  if (a.tipo === 'cirurgia') return abrirRegisto(a.id);
  if (a.tipo === 'internamento') return abrirComplicacoes(a.id);
  if (a.tipo === 'histologia') return abrirHistologia(a.id);
  if (a.tipo === 'followup') return openDialog(FollowupDialog, { id: a.id });
}

const COLS = [
  C('Área', 'text', (l) => AREAS.find((a) => a.key === l.area)?.label, 18), C('Processo', 'text', (l) => l.processo, 12), C('Nome', 'text', (l) => l.nome, 28),
  C('Data', 'date', (l) => l.data), C('Registo', 'text', (l) => l.sub, 30), C('N.º de campos em falta', 'num', (l) => l.campos.length, 10),
  C('Campos em falta', 'text', (l) => l.campos.join('; '), 60)
];

export function exportarDadosEmFalta(res, soArea) {
  const areas = soArea ? [res[soArea]] : Object.values(res);
  const resumo = folha('Resumo', [C('Área', 'text', (r) => r.label, 20), C('Registos verificados', 'num', (r) => r.registos, 12), C('Com dados em falta', 'num', (r) => r.linhas.length, 12),
    C('Completude (%)', 'num', (r) => r.completude ?? '', 12)], areas);
  const ranking = folha('Campos em falta', [C('Área', 'text', (x) => x[0], 20), C('Campo', 'text', (x) => x[1], 40), C('Registos sem o campo', 'num', (x) => x[2], 12), C('% dos registos', 'num', (x) => x[3], 10)],
    areas.flatMap((r) => r.ranking.map(([campo, n]) => [r.label, campo, n, r.registos ? Math.round((n / r.registos) * 1000) / 10 : ''])));
  const folhas = [resumo, ranking, ...areas.map((r) => folha(r.label.slice(0, 31), COLS, r.linhas))];
  descarregar(soArea ? 'Dados em falta - ' + res[soArea].label : 'Dados em falta', folhas);
  toast(`Excel descarregado: ${areas.reduce((n, r) => n + r.linhas.length, 0)} registos com dados em falta.`);
}

function Ranking({ r, campo }) {
  if (!r.ranking.length) return null;
  const max = r.ranking[0][1];
  return html`<section class="panel falta-rank">
    <header class="panel-head"><h2>Campos mais em falta</h2><span class="muted small">em ${r.registos} ${r.registos === 1 ? 'registo verificado' : 'registos verificados'}</span></header>
    <ul class="falta-bars">${r.ranking.slice(0, 10).map(([c, n]) => html`<li key=${c} class=${c === campo ? 'on' : ''}>
      <button type="button" onClick=${() => setQuery({ campo: c === campo ? '' : c })} title=${c === campo ? 'Mostrar todos' : 'Mostrar só os que não têm este campo'}>
        <span class="bar-label">${c}</span>
        <span class="bar-track"><span class="bar-fill" style=${`width:${Math.max(4, (n / max) * 100)}%`}></span></span>
        <span class="bar-n">${n}<small> · ${Math.round((n / r.registos) * 100)}%</small></span>
      </button></li>`)}</ul>
  </section>`;
}

export function DadosView() {
  useDB();
  const { q } = useRoute();
  const [busca, setBusca] = useState('');
  const res = dadosEmFalta();
  const area = res[q.tab] ? q.tab : AREAS.find((a) => res[a.key].linhas.length)?.key || 'ficha';
  const r = res[area];
  const campo = q.campo || '';
  const rows = r.linhas.filter((l) => (!campo || l.campos.includes(campo)) && D.matches(busca, l.processo, l.nome, l.sub));
  return html`<div>
    <${PageHead} title="Dados em falta" sub="Registos incompletos dos doentes oncológicos. Completá-los torna as estatísticas e os trabalhos fiáveis.">
      <${ExcelBtn} label="Excel de todas as áreas" onClick=${() => exportarDadosEmFalta(res)} />
    <//>
    <div class="completude">
      ${AREAS.map((a) => { const x = res[a.key]; return html`<button type="button" key=${a.key} class=${'compl' + (a.key === area ? ' on' : '')} onClick=${() => go('dados', { tab: a.key })}>
        <span class="compl-label">${a.label}</span>
        <strong class="compl-pct">${x.completude === null ? '—' : String(x.completude).replace('.', ',') + '%'}</strong>
        <span class="compl-track"><span class="compl-fill" style=${`width:${x.completude ?? 0}%`}></span></span>
        <span class="compl-sub">${x.registos ? `${x.linhas.length} de ${x.registos} com falhas` : 'sem registos'}</span>
      </button>`; })}
    </div>
    <${Tabs} value=${area} onChange=${(v) => go('dados', { tab: v })} tabs=${AREAS.map((a) => ({ value: a.key, label: a.label, n: res[a.key].linhas.length }))} />
    <p class="muted small pad-b">${r.sub}. Carrega num campo da lista «Campos mais em falta» para filtrar; «Completar» abre o registo certo.</p>
    <div class="falta-grid">
      <div>
        <div class="toolbar">
          <${Search} value=${busca} onInput=${setBusca} />
          <${Select} value=${campo} onChange=${(v) => setQuery({ campo: v })} options=${r.ranking.map(([c, n]) => ({ value: c, label: `${c} (${n})` }))} placeholder="Todos os campos" />
          <span class="grow"></span><span class="count">${rows.length} ${rows.length === 1 ? 'registo' : 'registos'}</span>
          <${ExcelBtn} small disabled=${!r.linhas.length} onClick=${() => exportarDadosEmFalta(res, area)} />
        </div>
        ${rows.length === 0 ? html`<${Empty} icon="check" title=${r.linhas.length ? 'Nenhum registo com este filtro' : 'Tudo preenchido nesta área'} />` : html`<ul class="rows">${rows.slice(0, 300).map((l) => html`<li class="row" key=${l.area + (l.abrir?.id || l.processo)}>
          <div class="row-main">
            <${Pt} processo=${l.processo} nome=${l.nome} sub=${D.subDoente(l.processo)} />
            ${(l.sub || l.data) && html`<p class="row-dx">${l.sub || ''}${l.data ? html`<span class="muted">${l.sub ? ' · ' : ''}${fmt(l.data, 'dmY')}</span>` : ''}</p>`}
            <div class="row-meta">${l.campos.map((c) => html`<${Chip} tone=${c === campo ? 'risk' : 'warn'}>${c}<//>`)}</div>
          </div>
          <div class="row-actions"><${Btn} kind="ghost" small icon="edit" onClick=${() => abrirCompletar(l)}>Completar<//></div>
        </li>`)}</ul>`}
        ${rows.length > 300 && html`<p class="muted small pad">A mostrar os primeiros 300. Usa a pesquisa, o filtro de campo ou o Excel.</p>`}
      </div>
      <${Ranking} r=${r} campo=${campo} />
    </div>
  </div>`;
}

// Cartão da 1.ª página.
export function DadosCard() {
  const res = dadosEmFalta();
  const total = AREAS.reduce((n, a) => n + res[a.key].linhas.length, 0);
  return html`<section class="panel">
    <header class="panel-head"><h2>Dados em falta</h2><a class="link" href="#/dados">Ver tudo</a></header>
    ${total === 0 ? html`<p class="muted small pad">Todos os registos verificados estão completos.</p>` : html`<ul class="compl-mini">
      ${AREAS.map((a) => { const x = res[a.key]; return x.registos ? html`<li key=${a.key}><a href=${'#/dados?tab=' + a.key}>
        <span class="cm-label">${a.label}</span>
        <span class="compl-track"><span class="compl-fill" style=${`width:${x.completude ?? 0}%`}></span></span>
        <span class="cm-n">${x.linhas.length ? `${x.linhas.length} incompletos` : 'completo'}</span>
      </a></li>` : null; })}
    </ul>`}
  </section>`;
}
