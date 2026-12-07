import { html, useState } from '../../vendor/ui.js';
import { list, get } from '../store.js';
import { useDB, PageHead, Tabs, Btn, Select, Seg, Empty, useLocal, download, openDialog, Modal, Check, Icon, toast } from '../ui/kit.js';
import * as A from '../analise.js';
import { exportarExcel } from '../exportar.js';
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
  const pref = ano === 'todos' ? '' : mes === 'ano' ? ano : `${ano}-${mes}`;
  const inP = (d) => !!d && d.startsWith(pref);
  const periodo = ano === 'todos' ? 'todos os anos' : mes === 'ano' ? `ano de ${ano}` : `${monthNames[Number(mes) - 1]} de ${ano}`;

  const operados = list('operados', (o) => inP(o.dataCir));
  const anoOps = list('operados', (o) => o.dataCir?.startsWith(ano === 'todos' ? t.slice(0, 4) : ano));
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
  const rgo = D.todasDiscussoes().filter((d) => inP(d.data)).map((d) => ({ ...d, ...(get('rgo', d.rgoId) || {}), dataGrupo: d.data, decisao: d.decisao, tipo: d.tipo || get('rgo', d.rgoId)?.tipo }));

  const exportar = () => {
    const cols = ['dataCir', 'processo', 'nome', 'diagnostico', 'cirurgia', 'tipoAdmissao', 'oncologico', 'dataLIC', 'local', 'tipoSala', 'producao'];
    const csv = [cols.join(';'), ...operados.map((o) => cols.map((c) => `"${String(o[c] ?? '').replace(/"/g, '""')}"`).join(';'))].join('\r\n');
    download(`operados-${pref}.csv`, '﻿' + csv, 'text/csv;charset=utf-8');
  };

  const anos = [...new Set([t.slice(0, 4), ...list('operados').map((o) => o.dataCir?.slice(0, 4)).filter(Boolean)])].sort().reverse();
  const opsPeriodo = operados;
  return html`<div>
    <${PageHead} title="Estatística" sub=${periodo}>
      ${tab !== 'sobrevida' && html`${ano !== 'todos' && html`<${Select} value=${mes} onChange=${setMes} options=${[{ value: 'ano', label: 'Ano inteiro' }, ...monthNames.map((m, i) => ({ value: String(i + 1).padStart(2, '0'), label: m }))]} />`}
      <${Select} value=${ano} onChange=${setAno} options=${[{ value: 'todos', label: 'Todos os anos' }, ...anos]} />`}
      <${Btn} kind="primary" icon="download" onClick=${() => openDialog(ExportDialog)}>Exportar tudo para Excel<//>
    <//>
    <${Tabs} value=${tab} onChange=${setTab} tabs=${[{ value: 'producao', label: 'Produção' }, { value: 'adiamentos', label: 'Adiamentos', n: adiados.length }, { value: 'lista', label: 'Lista de espera' }, { value: 'grupo', label: 'Grupo oncológico' },
      { value: 'tempos', label: 'Tempos do percurso' }, { value: 'cirurgia', label: 'Morbimortalidade' }, { value: 'sobrevida', label: 'Sobrevida' }]} />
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
    ${tab === 'tempos' && html`<${Tempos} inP=${inP} periodo=${periodo} />`}
    ${tab === 'cirurgia' && html`<${Morbimortalidade} ops=${opsPeriodo} periodo=${periodo} />`}
    ${tab === 'sobrevida' && html`<${Sobrevida} anos=${anos} />`}
  </div>`;
}

// ── Formatação ──────────────────────────────────────────────────────────────
const n1 = (x, d = 1) => (x === null || x === undefined || Number.isNaN(x) ? '—' : Number(x).toFixed(d).replace('.', ','));
const pctTxt = (x, d = 1) => (x === null || x === undefined ? '—' : n1(x * 100, d) + ' %');
const fracTxt = (p) => (p && p.de ? `${pctTxt(p.taxa)} (${p.n}/${p.de})` : '—');

// ── Exportar para Excel ─────────────────────────────────────────────────────
export function ExportDialog({ close }) {
  const [anon, setAnon] = useState(false);
  const go = () => {
    try {
      const f = exportarExcel({ anonimizar: anon });
      toast(`Excel descarregado: ${f.length} folhas, ${f[0].rows.length} doentes.`);
      close(true);
    } catch (e) { toast('Não foi possível exportar: ' + e.message, 'risk'); }
  };
  return html`<${Modal} title="Exportar todos os dados para Excel" size="md" onClose=${() => close(false)} footer=${html`<span class="grow"></span><${Btn} kind="ghost" onClick=${() => close(false)}>Cancelar<//><${Btn} kind="primary" icon="download" onClick=${go}>Descarregar .xlsx<//>`}>
    <p>Um ficheiro com uma folha por módulo (Consulta, exames, reuniões de grupo, neoadjuvância, cirurgias, reintervenções, follow-up, lista de espera, adiamentos) e uma folha <strong>Doentes</strong> com uma linha por doente: datas do percurso, intervalos em dias, cirurgia, complicações, histologia, follow-up e as variáveis de sobrevida (tempo em meses e evento 0/1), prontas para SPSS, R ou Excel. A folha <strong>Dicionário</strong> explica cada coluna.</p>
    <div class="export-opt"><${Check} checked=${anon} onChange=${setAnon} label="Anonimizar (para trabalhos e partilha)" />
      <p class="muted small">Retira o nome e a data de nascimento e troca o n.º de processo por um código (D0001…). As datas clínicas mantêm-se, porque são precisas para os intervalos e a sobrevida.</p></div>
    ${!anon && html`<p class="callout callout-warn small"><${Icon} name="alert" /><span>Sem anonimizar, o ficheiro tem dados identificáveis de doentes e <strong>não fica encriptado</strong>. Guarda-o só em locais autorizados pelo hospital.</span></p>`}
  <//>`;
}

// ── Tempos do percurso ──────────────────────────────────────────────────────
function BoxStrip({ r, max }) {
  if (!r.n) return null;
  const W = 220, x = (v) => 4 + (Math.min(v, max) / max) * (W - 8);
  return html`<svg class="boxstrip" viewBox=${`0 0 ${W} 18`} width=${W} height="18" role="img" aria-label=${`mediana ${n1(r.mediana, 0)} dias`}>
    <line x1=${x(r.min)} x2=${x(r.max)} y1="9" y2="9" class="bx-w" />
    <rect x=${x(r.p25)} y="3" width=${Math.max(2, x(r.p75) - x(r.p25))} height="12" rx="3" class="bx-b" />
    <line x1=${x(r.mediana)} x2=${x(r.mediana)} y1="1" y2="17" class="bx-m" />
  </svg>`;
}

function Tempos({ inP, periodo }) {
  const [loc, setLoc] = useLocal('tempos-loc', '');
  const pcs = A.processosOncologicos().map(A.percurso).filter((pc) => !loc || pc.localizacao === loc);
  const linhas = A.INTERVALOS.map((iv) => {
    const vals = pcs.filter((pc) => inP(pc[iv.ate])).map((pc) => A.intervalo(pc, iv)).filter((v) => v !== null);
    return { iv, r: A.resumo(vals) };
  });
  const max = Math.max(30, ...linhas.filter((l) => l.iv.id !== 'diagnostico_ultima' && l.r.n).map((l) => l.r.p75 * 1.6 || l.r.max));
  const axis = max <= 60 ? 60 : max <= 120 ? 120 : max <= 180 ? 180 : Math.ceil(max / 90) * 90;
  return html`
    <div class="toolbar"><${Seg} value=${loc} onChange=${setLoc} options=${[{ value: '', label: 'Todas as localizações' }, 'Cólon', 'Recto', 'Canal anal']} /></div>
    <section class="panel">
      <header class="panel-head"><h2>Intervalos entre etapas (dias)</h2><span class="muted small">Doentes cujo intervalo termina no período (${periodo})</span></header>
      <div class="table-wrap"><table class="table table-tempos">
        <thead><tr><th>Intervalo</th><th class="num">n</th><th class="num">Mediana</th><th class="num">P25–P75</th><th class="num">Média</th><th class="num">Mín–máx</th><th>Distribuição (0–${axis} dias)</th></tr></thead>
        <tbody>${linhas.map(({ iv, r }) => html`<tr>
          <td>${iv.label}</td><td class="num">${r.n}</td>
          <td class="num"><strong>${r.n ? n1(r.mediana, 0) : '—'}</strong></td>
          <td class="num">${r.n ? `${n1(r.p25, 0)}–${n1(r.p75, 0)}` : '—'}</td>
          <td class="num">${r.n ? n1(r.media, 0) : '—'}</td>
          <td class="num">${r.n ? `${r.min}–${r.max}` : '—'}</td>
          <td>${iv.id === 'diagnostico_ultima' ? html`<span class="muted small">${r.n ? `mediana ${n1(r.mediana / 30.4375, 1)} meses` : ''}</span>` : html`<${BoxStrip} r=${r} max=${axis} />`}</td>
        </tr>`)}</tbody>
      </table></div>
      ${linhas.every((l) => !l.r.n) && html`<p class="callout small pad-x"><${Icon} name="clock" /><span>Sem intervalos completos neste período. Escolhe «Ano inteiro» ou «Todos os anos» em cima.</span></p>`}
      <p class="muted small pad">Caixa = percentis 25 a 75; traço = mediana; linha = mínimo a máximo. A data do diagnóstico, quando falta na ficha, é estimada pela colonoscopia ou pela 1.ª consulta. O detalhe por doente está no Excel (folha Doentes).</p>
    </section>`;
}

// ── Morbimortalidade cirúrgica e qualidade da histologia ────────────────────
function Morbimortalidade({ ops, periodo }) {
  const [soOnc, setSoOnc] = useLocal('morb-onc', true);
  const base = ops.filter((o) => !soOnc || o.oncologico || o.principal);
  const m = A.morbilidade(base);
  const mort = A.mortalidadePosOp(base);
  const h = A.qualidadeHistologia(base);
  const ord = (rows, ordem) => [...rows].sort((a, b) => ordem.indexOf(a.label) - ordem.indexOf(b.label));
  return html`
    <div class="toolbar"><${Check} checked=${soOnc} onChange=${setSoOnc} label="Só cirurgias oncológicas" /><span class="grow"></span><span class="muted small">${periodo}</span></div>
    ${!base.length ? html`<${Empty} icon="scalpel" title="Sem cirurgias registadas no período" />` : html`
    <div class="stats-row">
      <div class="stat"><strong>${m.n}</strong><span>cirurgias (${m.completos} com registo completo)</span></div>
      <div class="stat"><strong>${pctTxt(m.complicacoes.taxa)}</strong><span>com complicações (${m.complicacoes.n}/${m.complicacoes.de})</span></div>
      <div class="stat"><strong>${pctTxt(m.graves.taxa)}</strong><span>Clavien-Dindo ≥ III (${m.graves.n}/${m.graves.de})</span></div>
      <div class="stat"><strong>${pctTxt(mort[30].taxa)}</strong><span>mortalidade a 30 dias (${mort[30].m}/${mort[30].n})</span></div>
      <div class="stat"><strong>${pctTxt(mort[90].taxa)}</strong><span>mortalidade a 90 dias (${mort[90].m}/${mort[90].n})</span></div>
    </div>
    <div class="split split-even">
      <section class="panel"><header class="panel-head"><h2>Complicações</h2></header>
        <table class="table"><tbody>
          ${m.porTipo.map((c) => html`<tr><td>${c.label}${c.key === 'compDeiscencia' ? html`<span class="muted small"> (das anastomoses)</span>` : ''}</td><td class="num">${fracTxt(c)}</td></tr>`)}
          <tr><td>N.º de reintervenções</td><td class="num">${m.reintervencoes}</td></tr>
          <tr><td>Conversão (das laparoscópicas e robóticas)</td><td class="num">${fracTxt(m.conversao)}</td></tr>
          <tr><td>Duração da cirurgia (mediana, P25–P75)</td><td class="num">${m.duracao.n ? `${n1(m.duracao.mediana, 0)} min (${n1(m.duracao.p25, 0)}–${n1(m.duracao.p75, 0)})` : '—'}</td></tr>
          <tr><td>Internamento (mediana, P25–P75)</td><td class="num">${m.internamento.n ? `${n1(m.internamento.mediana, 0)} dias (${n1(m.internamento.p25, 0)}–${n1(m.internamento.p75, 0)})` : '—'}</td></tr>
        </tbody></table>
      </section>
      <section class="panel"><header class="panel-head"><h2>Clavien-Dindo</h2></header><${Bars} rows=${ord(m.clavien, ['0', 'I', 'II', 'IIIa', 'IIIb', 'IVa', 'IVb', 'V']).map((x) => ({ ...x, label: x.label === '0' ? 'Sem complicações' : x.label }))} /></section>
    </div>
    <div class="split split-even">
      <section class="panel"><header class="panel-head"><h2>Abordagem</h2></header><${Bars} rows=${m.abordagem.sort((a, b) => b.value - a.value)} /></section>
      <section class="panel"><header class="panel-head"><h2>ASA</h2></header><${Bars} rows=${ord(m.asa, ['ASA I', 'ASA II', 'ASA III', 'ASA IV', 'ASA V'])} /></section>
    </div>
    <section class="panel"><header class="panel-head"><h2>Qualidade da histologia</h2><span class="muted small">${h.n} peças com histologia registada</span></header>
      <div class="stats-row pad">
        <div class="stat"><strong>${h.gg.n ? n1(h.gg.mediana, 0) : '—'}</strong><span>gânglios isolados (mediana)</span></div>
        <div class="stat"><strong>${pctTxt(h.gg12.taxa)}</strong><span>com ≥ 12 gânglios (${h.gg12.n}/${h.gg12.de})</span></div>
        <div class="stat"><strong>${pctTxt(h.r0.taxa)}</strong><span>R0 (${h.r0.n}/${h.r0.de})</span></div>
        <div class="stat"><strong>${pctTxt(h.crm.taxa)}</strong><span>CRM positiva ≤ 1 mm (${h.crm.n}/${h.crm.de})</span></div>
        <div class="stat"><strong>${pctTxt(h.mesos.taxa)}</strong><span>meso completo (${h.mesos.n}/${h.mesos.de})</span></div>
        <div class="stat"><strong>${pctTxt(h.pcr.taxa)}</strong><span>resposta patológica completa após neoadjuvância (${h.pcr.n}/${h.pcr.de})</span></div>
      </div>
      <div class="pad-x"><${Bars} rows=${ord(h.estadio, ['0', 'I', 'II', 'III', 'IV', '—']).map((x) => ({ ...x, label: x.label === '—' ? 'Sem estádio' : 'Estádio ' + x.label }))} /></div>
    </section>`}`;
}

// ── Sobrevida (Kaplan-Meier) ────────────────────────────────────────────────
const COR_SG = '#1D5AA6', COR_SLD = '#C2541B';

function KmChart({ curvas, anosMax = 5 }) {
  const [hover, setHover] = useState(null);
  const W = 1000, H = 330, L = 48, R = 18, T = 14, B = 38;
  const tMax = anosMax * A.ANO;
  const x = (t) => L + (Math.min(t, tMax) / tMax) * (W - L - R);
  const y = (s) => T + (1 - s) * (H - T - B);
  const path = (km) => {
    let d = `M${x(0)},${y(1)}`;
    let s = 1;
    for (const st of km.steps.slice(1)) { if (st.t > tMax) break; d += ` H${x(st.t)} V${y(st.s)}`; s = st.s; }
    return d + ` H${x(Math.min(km.maxT, tMax))}`;
  };
  const onMove = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    if (px < L || px > W - R) return setHover(null);
    setHover(((px - L) / (W - L - R)) * tMax);
  };
  return html`<figure class="chart km">
    <svg viewBox=${`0 0 ${W} ${H}`} role="img" aria-label="Curvas de Kaplan-Meier" onMouseMove=${onMove} onMouseLeave=${() => setHover(null)}>
      ${[0, 0.25, 0.5, 0.75, 1].map((v) => html`<g><line x1=${L} x2=${W - R} y1=${y(v)} y2=${y(v)} class="grid" /><text x=${L - 6} y=${y(v) + 4} class="tick" text-anchor="end">${v * 100}%</text></g>`)}
      ${Array.from({ length: anosMax + 1 }, (_, i) => html`<text x=${x(i * A.ANO)} y=${H - B + 18} class="tick" text-anchor="middle">${i}</text>`)}
      <text x=${(L + W - R) / 2} y=${H - 4} class="tick" text-anchor="middle">anos</text>
      <line x1=${L} x2=${W - R} y1=${y(0)} y2=${y(0)} class="axis" />
      ${curvas.map((c) => html`<g>
        <path d=${path(c.km)} fill="none" stroke=${c.cor} stroke-width="2" stroke-dasharray=${c.dash || ''} />
        ${c.km.censuras.filter((z) => z.t <= tMax).map((z) => html`<line x1=${x(z.t)} x2=${x(z.t)} y1=${y(z.s) - 4} y2=${y(z.s) + 4} stroke=${c.cor} stroke-width="1.5" />`)}
      </g>`)}
      ${hover !== null && html`<g class="km-hover">
        <line x1=${x(hover)} x2=${x(hover)} y1=${T} y2=${H - B} class="crosshair" />
        ${curvas.map((c, i) => { const v = A.kmEm(c.km, hover); return v && !v.semSeguimento ? html`<circle cx=${x(hover)} cy=${y(v.s)} r="4" fill=${c.cor} stroke="#fff" stroke-width="2" />` : null; })}
      </g>`}
    </svg>
    ${hover !== null && html`<div class="km-tip" style=${{ left: Math.min(78, (x(hover) / W) * 100) + '%' }}>
      <strong>${n1(hover / A.ANO, 1)} anos</strong>
      ${curvas.map((c) => { const v = A.kmEm(c.km, hover); return html`<span><i style=${{ background: c.cor }}></i>${c.nome}: ${v && !v.semSeguimento ? pctTxt(v.s) + ` · ${v.nRisco} em risco` : '—'}</span>`; })}
    </div>`}
    <figcaption class="legend">${curvas.map((c) => html`<span><svg width="22" height="8"><line x1="0" x2="22" y1="4" y2="4" stroke=${c.cor} stroke-width="2" stroke-dasharray=${c.dash || ''} /></svg>${c.nome} (n = ${c.km.n}, ${c.km.eventos} eventos)</span>`)}<span class="muted">| traço vertical = doente censurado</span></figcaption>
  </figure>`;
}

function medianaSeguimento(rows) {
  // Kaplan-Meier inverso: a censura passa a ser o «evento».
  const km = A.kaplanMeier(rows.map((r) => ({ t: r.os.t, e: r.os.e ? 0 : 1 })));
  const st = km.steps.find((x) => x.s <= 0.5);
  return st ? st.t : null;
}

function Sobrevida({ anos }) {
  const [origem, setOrigem] = useLocal('sv-origem', 'diagnostico');
  const [loc, setLoc] = useLocal('sv-loc', '');
  const [est, setEst] = useLocal('sv-est', '');
  const [de, setDe] = useLocal('sv-de', '');
  const [ate, setAte] = useLocal('sv-ate', '');
  const rows = A.coorteSobrevida({ origem, loc, estadio: est, anoDe: de, anoAte: ate });
  const os = A.kaplanMeier(rows.map((r) => r.os));
  const dfsRows = rows.filter((r) => r.dfs);
  const dfs = A.kaplanMeier(dfsRows.map((r) => r.dfs));
  const segMed = medianaSeguimento(rows);
  const mort = A.mortalidadePosOp(rows.map((r) => r.pc.op).filter(Boolean));
  const anosOpc = [...anos].sort();
  const linha = (km, y) => A.kmEm(km, y * A.ANO);
  const ic = (v) => (v && v.lo !== null ? `${n1(v.lo * 100, 0)}–${n1(v.hi * 100, 0)}` : '');
  return html`
    <div class="toolbar toolbar-wrap">
      <${Seg} value=${origem} onChange=${setOrigem} options=${[{ value: 'diagnostico', label: 'Desde o diagnóstico' }, { value: 'cirurgia', label: 'Desde a cirurgia' }]} />
      <${Select} value=${loc} onChange=${setLoc} options=${['Cólon', 'Recto', 'Canal anal']} placeholder="Todas as localizações" />
      <${Select} value=${est} onChange=${setEst} options=${['0', 'I', 'II', 'III', 'IV'].map((x) => ({ value: x, label: 'Estádio ' + x }))} placeholder="Todos os estádios" />
      <span class="muted small">Operados de</span><${Select} value=${de} onChange=${setDe} options=${anosOpc} placeholder="—" /><span class="muted small">a</span><${Select} value=${ate} onChange=${setAte} options=${anosOpc} placeholder="—" />
    </div>
    ${!rows.length ? html`<${Empty} icon="chart" title="Sem doentes para analisar">A sobrevida usa os doentes operados com follow-up registado (data da última consulta, óbito, recidiva ou metástases).<//>` : html`
    <div class="stats-row">
      <div class="stat"><strong>${rows.length}</strong><span>doentes operados</span></div>
      <div class="stat"><strong>${os.eventos}</strong><span>óbitos</span></div>
      <div class="stat"><strong>${dfs.eventos}</strong><span>eventos de SLD (recidiva, metástases ou óbito; n = ${dfs.n})</span></div>
      <div class="stat"><strong>${segMed !== null ? n1(segMed / 30.4375, 0) : '—'}</strong><span>meses de seguimento (mediana, KM inverso)</span></div>
      <div class="stat"><strong>${pctTxt(mort[30].taxa)}</strong><span>mortalidade pós-operatória a 30 dias (a 90 dias: ${pctTxt(mort[90].taxa)})</span></div>
    </div>
    <section class="panel">
      <header class="panel-head"><h2>Sobrevida global, mortalidade e sobrevida livre de doença</h2><span class="muted small">Kaplan-Meier, ${origem === 'cirurgia' ? 'desde a cirurgia' : 'desde o diagnóstico'} (SLD sempre desde a cirurgia)</span></header>
      <div class="table-wrap"><table class="table table-km">
        <thead><tr><th></th>${[1, 2, 3, 4, 5].map((y) => html`<th class="num">${y} ${y === 1 ? 'ano' : 'anos'}</th>`)}</tr></thead>
        <tbody>
          <tr><th>Sobrevida global</th>${[1, 2, 3, 4, 5].map((y) => { const v = linha(os, y); return html`<td class="num">${v && !v.semSeguimento ? html`<strong>${pctTxt(v.s, 1)}</strong><span class="ic">${ic(v)}</span>` : '—'}</td>`; })}</tr>
          <tr><th>Mortalidade</th>${[1, 2, 3, 4, 5].map((y) => { const v = linha(os, y); return html`<td class="num">${v && !v.semSeguimento ? html`<strong>${pctTxt(1 - v.s, 1)}</strong><span class="ic">${v.lo !== null ? `${n1((1 - v.hi) * 100, 0)}–${n1((1 - v.lo) * 100, 0)}` : ''}</span>` : '—'}</td>`; })}</tr>
          <tr><th>Sobrevida livre de doença</th>${[1, 2, 3, 4, 5].map((y) => { const v = linha(dfs, y); return html`<td class="num">${v && !v.semSeguimento ? html`<strong>${pctTxt(v.s, 1)}</strong><span class="ic">${ic(v)}</span>` : '—'}</td>`; })}</tr>
          <tr class="muted"><th>Em risco (SG / SLD)</th>${[1, 2, 3, 4, 5].map((y) => { const a = linha(os, y), b = linha(dfs, y); return html`<td class="num">${a ? a.nRisco : 0} / ${b ? b.nRisco : 0}</td>`; })}</tr>
        </tbody>
      </table></div>
      <${KmChart} curvas=${[{ nome: 'Sobrevida global', km: os, cor: COR_SG }, { nome: 'Sobrevida livre de doença', km: dfs, cor: COR_SLD, dash: '6 4' }]} />
      <p class="muted small pad">Valores em % com intervalo de confiança a 95 % (Greenwood, log-log). «—» quando já não há doentes seguidos até esse ano. Com menos de ~10 doentes em risco a estimativa é pouco fiável. SLD: só doentes sem metástases (M0) e sem doença residual macroscópica (R2); evento = recidiva local, metástases ou óbito. Mortalidade = 1 − sobrevida global.</p>
    </section>`}`;
}
