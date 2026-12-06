import { html, useState } from '../../vendor/ui.js';
import { list, get } from '../store.js';
import { useDB, PageHead, Tabs, Btn, Select, Empty, useLocal, download } from '../ui/kit.js';
import { today, fmt, diffDays, monthNames } from '../dates.js';
import * as D from '../domain.js';
import { TIPO_SALA_LABEL } from '../defaults.js';

function median(arr) {
  if (!arr.length) return null;
  const s = [...arr].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
}

// Colunas simples (uma série): valor ao passar o rato, sem legenda.
function Columns({ data, unit = '', onPick, active }) {
  const [hover, setHover] = useState(null);
  const raw = Math.max(1, ...data.map((d) => d.value));
  const step = raw <= 5 ? 1 : raw <= 10 ? 2 : raw <= 25 ? 5 : raw <= 50 ? 10 : Math.ceil(raw / 50) * 10;
  const max = Math.ceil(raw / step) * step;
  const W = 640, H = 180, pad = 22, bw = (W - pad) / data.length;
  const ticks = [];
  for (let v = 0; v <= max; v += step) ticks.push(v);
  return html`<figure class="chart">
    <svg viewBox=${`0 0 ${W} ${H + 26}`} role="img" aria-label="Gráfico de colunas">
      ${ticks.map((t) => { const y = H - (t / max) * (H - 12); return html`<g><line x1=${pad} x2=${W} y1=${y} y2=${y} class="grid" /><text x=${pad - 6} y=${y + 4} class="tick" text-anchor="end">${t}</text></g>`; })}
      ${data.map((d, i) => {
        const h = (d.value / max) * (H - 12);
        const x = pad + i * bw + bw * 0.22;
        const w = bw * 0.56;
        const y = H - h;
        return html`<g class=${'col' + (active === i ? ' on' : '') + (hover === i ? ' hover' : '')} onMouseEnter=${() => setHover(i)} onMouseLeave=${() => setHover(null)} onClick=${() => onPick && onPick(i)}>
          <rect x=${pad + i * bw} y="0" width=${bw} height=${H} fill="transparent" />
          ${d.value > 0 && html`<path d=${`M${x},${H} V${y + 4} a4,4 0 0 1 4,-4 h${w - 8} a4,4 0 0 1 4,4 V${H} Z`} class="bar" />`}
          <text x=${x + w / 2} y=${H + 17} class="tick" text-anchor="middle">${d.label}</text>
          ${hover === i && html`<text x=${x + w / 2} y=${Math.max(12, y - 6)} class="val" text-anchor="middle">${d.value}${unit}</text>`}
        </g>`;
      })}
      <line x1=${pad} x2=${W} y1=${H} y2=${H} class="axis" />
    </svg>
  </figure>`;
}

function Bars({ rows }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (!rows.length) return html`<p class="muted small pad">Sem dados no período.</p>`;
  return html`<table class="bars"><tbody>${rows.map((r) => html`<tr>
    <th>${r.label}</th>
    <td class="bar-cell"><span class="hbar" style=${{ width: (r.value / max) * 100 + '%' }}></span></td>
    <td class="num">${r.value}</td>
  </tr>`)}</tbody></table>`;
}

const countBy = (arr, fn) => {
  const m = new Map();
  for (const x of arr) { const k = fn(x) || '—'; m.set(k, (m.get(k) || 0) + 1); }
  return [...m.entries()].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
};

export function EstatisticaView() {
  useDB();
  const t = today();
  const [ano, setAno] = useLocal('est-ano', t.slice(0, 4));
  const [mes, setMes] = useLocal('est-mes', t.slice(5, 7));
  const [tab, setTab] = useLocal('est-tab', 'producao');
  const pref = mes === 'ano' ? ano : `${ano}-${mes}`;
  const inP = (d) => d && d.startsWith(pref);
  const periodo = mes === 'ano' ? `ano de ${ano}` : `${monthNames[Number(mes) - 1]} de ${ano}`;

  const operados = list('operados', (o) => inP(o.dataCir));
  const anoOps = list('operados', (o) => o.dataCir?.startsWith(ano));
  const porMes = monthNames.map((m, i) => ({ label: m.slice(0, 3), value: anoOps.filter((o) => o.dataCir.slice(5, 7) === String(i + 1).padStart(2, '0')).length }));

  // salas: as do calendário no período + as referidas pelos operados
  const salaKey = (o) => o.salaId || `${o.dataCir}|${o.local}|${o.tipoSala}|${o.producao}`;
  const grupos = new Map();
  for (const o of operados) {
    const g = `${o.producao || '—'}|${o.local || '—'}|${o.tipoSala || '—'}`;
    if (!grupos.has(g)) grupos.set(g, { producao: o.producao || '—', local: o.local || '—', tipoSala: o.tipoSala || '—', salas: new Set(), doentes: 0 });
    const x = grupos.get(g);
    x.salas.add(salaKey(o));
    x.doentes++;
  }
  const prod = [...grupos.values()].map((g) => ({ ...g, nSalas: g.salas.size, racio: g.doentes / (g.salas.size * (g.tipoSala === 'MT' ? 2 : 1)) }))
    .sort((a, b) => a.producao.localeCompare(b.producao) || a.local.localeCompare(b.local));
  const salasPeriodo = list('salas', (s) => inP(s.data) && s.data < t);
  const salasVazias = salasPeriodo.filter((s) => !operados.some((o) => o.salaId === s.id)).length;

  const adiados = list('adiamentos', (a) => inP(a.dataSala || new Date(a.createdAt).toISOString().slice(0, 10)));
  const esperaOnc = median(operados.filter((o) => o.oncologico && o.dataLIC).map((o) => diffDays(o.dataLIC, o.dataCir)));
  const esperaNonc = median(operados.filter((o) => !o.oncologico && o.dataLIC).map((o) => diffDays(o.dataLIC, o.dataCir)));

  const ativos = D.ativosNaLista();
  const semBloco = ativos.filter((e) => !e.salaId);
  const rgo = list('rgo', (r) => inP(r.dataGrupo));

  const exportar = () => {
    const cols = ['dataCir', 'processo', 'nome', 'diagnostico', 'cirurgia', 'tipoAdmissao', 'oncologico', 'dataLIC', 'local', 'tipoSala', 'producao'];
    const csv = [cols.join(';'), ...operados.map((o) => cols.map((c) => `"${String(o[c] ?? '').replace(/"/g, '""')}"`).join(';'))].join('\r\n');
    download(`operados-${pref}.csv`, '﻿' + csv, 'text/csv;charset=utf-8');
  };

  const anos = [...new Set([t.slice(0, 4), ...list('operados').map((o) => o.dataCir?.slice(0, 4)).filter(Boolean)])].sort().reverse();
  return html`<div>
    <${PageHead} title="Estatística" sub=${periodo}>
      <${Select} value=${mes} onChange=${setMes} options=${[{ value: 'ano', label: 'Ano inteiro' }, ...monthNames.map((m, i) => ({ value: String(i + 1).padStart(2, '0'), label: m }))]} />
      <${Select} value=${ano} onChange=${setAno} options=${anos} />
      <${Btn} kind="ghost" icon="download" onClick=${exportar} disabled=${!operados.length}>Exportar operados (CSV)<//>
    <//>
    <${Tabs} value=${tab} onChange=${setTab} tabs=${[{ value: 'producao', label: 'Produção' }, { value: 'adiamentos', label: 'Adiamentos', n: adiados.length }, { value: 'lista', label: 'Lista de espera' }, { value: 'grupo', label: 'Grupo oncológico' }]} />
    ${tab === 'producao' && html`
      <div class="stats-row">
        <div class="stat"><strong>${operados.length}</strong><span>doentes operados</span></div>
        <div class="stat"><strong>${new Set(operados.map(salaKey)).size}</strong><span>salas com cirurgia</span></div>
        <div class="stat"><strong>${salasVazias}</strong><span>salas marcadas sem operados registados</span></div>
        <div class="stat"><strong>${esperaOnc ?? '—'}</strong><span>dias de espera (mediana), oncológicos</span></div>
        <div class="stat"><strong>${esperaNonc ?? '—'}</strong><span>dias de espera (mediana), não oncológicos</span></div>
      </div>
      <section class="panel">
        <header class="panel-head"><h2>Operados por mês, ${ano}</h2><span class="muted small">Carrega num mês para o ver em detalhe</span></header>
        <${Columns} data=${porMes} active=${mes === 'ano' ? null : Number(mes) - 1} onPick=${(i) => setMes(String(i + 1).padStart(2, '0'))} />
      </section>
      <section class="panel">
        <header class="panel-head"><h2>Produção por tipo de sala</h2><span class="muted small">Rácio = doentes ÷ salas (dia inteiro conta como 2)</span></header>
        ${prod.length === 0 ? html`<p class="muted pad">Sem operados registados no período.</p>` : html`<div class="table-wrap"><table class="table">
          <thead><tr><th>Produção</th><th>Local</th><th>Período</th><th class="num">Salas</th><th class="num">Doentes</th><th class="num">Rácio</th></tr></thead>
          <tbody>${prod.map((g) => html`<tr><td>${g.producao}</td><td>${g.local}</td><td>${TIPO_SALA_LABEL[g.tipoSala] || g.tipoSala}</td><td class="num">${g.nSalas}</td><td class="num">${g.doentes}</td><td class="num">${g.racio.toFixed(2).replace('.', ',')}</td></tr>`)}</tbody>
        </table></div>`}
      </section>`}
    ${tab === 'adiamentos' && html`
      <section class="panel"><header class="panel-head"><h2>Motivos</h2></header><${Bars} rows=${countBy(adiados, (a) => a.motivo)} /></section>
      <section class="panel"><header class="panel-head"><h2>Doentes adiados</h2></header>
        ${adiados.length === 0 ? html`<p class="muted pad">Sem adiamentos no período.</p>` : html`<div class="table-wrap"><table class="table"><thead><tr><th>Data</th><th>Doente</th><th>Diagnóstico</th><th>Motivo</th><th>Sala</th></tr></thead>
        <tbody>${adiados.sort((a, b) => (a.dataSala || '').localeCompare(b.dataSala || '')).map((a) => html`<tr><td class="nowrap">${fmt(a.dataSala, 'dmy')}</td><td>${a.processo} ${a.nome}</td><td>${a.diagnostico}</td><td>${a.motivo}${a.outroMotivo ? ': ' + a.outroMotivo : ''}</td><td>${[a.local, TIPO_SALA_LABEL[a.tipoSala] || a.tipoSala, a.producao].filter(Boolean).join(' · ')}</td></tr>`)}</tbody></table></div>`}
      </section>`}
    ${tab === 'lista' && html`
      <p class="muted small">Situação atual (não depende do período escolhido).</p>
      <div class="stats-row">
        <div class="stat"><strong>${ativos.length}</strong><span>doentes ativos na lista</span></div>
        <div class="stat"><strong>${semBloco.length}</strong><span>sem bloco marcado</span></div>
        <div class="stat"><strong>${semBloco.filter((e) => D.valeInfo(e).risco).length}</strong><span>em risco de vale</span></div>
        <div class="stat"><strong>${median(semBloco.map((e) => D.valeInfo(e).dias).filter((x) => x !== null)) ?? '—'}</strong><span>dias de espera (mediana), sem bloco</span></div>
      </div>
      <div class="split split-even">
        <section class="panel"><header class="panel-head"><h2>Por prioridade</h2></header><${Bars} rows=${countBy(semBloco, (e) => e.prioridade)} /></section>
        <section class="panel"><header class="panel-head"><h2>Por tipo de patologia</h2></header><${Bars} rows=${countBy(semBloco, (e) => e.tipoPatologia)} /></section>
      </div>`}
    ${tab === 'grupo' && html`
      <div class="stats-row">
        <div class="stat"><strong>${rgo.length}</strong><span>discussões no período</span></div>
        <div class="stat"><strong>${new Set(rgo.map((r) => r.processo)).size}</strong><span>doentes diferentes</span></div>
        <div class="stat"><strong>${rgo.filter((r) => r.presencial === 'Presencial').length}</strong><span>com consulta presencial</span></div>
      </div>
      <div class="split split-even">
        <section class="panel"><header class="panel-head"><h2>Decisões</h2></header><${Bars} rows=${countBy(rgo.filter((r) => r.decisao), (r) => r.decisao)} /></section>
        <section class="panel"><header class="panel-head"><h2>Tipo de discussão</h2></header><${Bars} rows=${countBy(rgo, (r) => r.tipo)} /></section>
      </div>`}
  </div>`;
}
