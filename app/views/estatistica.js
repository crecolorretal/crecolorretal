import { html, useState } from '../../vendor/ui.js';
import { list, get } from '../store.js';
import { useDB, PageHead, Tabs, Btn, Select, Seg, Empty, useLocal, lerLocal, download, openDialog, Modal, Check, Icon, toast } from '../ui/kit.js';
import { ExcelBtn, folha, descarregar, folhaOperados, C } from '../listas-excel.js';
import * as A from '../analise.js';
import { exportarExcel } from '../exportar.js';
import { today, fmt, diffDays, monthNames } from '../dates.js';
import * as D from '../domain.js';
import { COMP_CAT, compCat, CLAVIEN_LABEL, ABORDAGEM, curtoEvento, GRUPOS_COLON, labelGrupoColon, SEGMENTOS, DX_ONCOLOGICOS } from '../clinico.js';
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

  const consultas = list('estudo', (e) => ehConsulta(e) && inP(e.dataConsulta));
  const consultasAno = list('estudo', (e) => ehConsulta(e) && e.dataConsulta?.startsWith(ano === 'todos' ? t.slice(0, 4) : ano));
  const consultasSemData = list('estudo', (e) => ehConsulta(e) && !e.dataConsulta).length;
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
  const exportarStats = () => {
    try {
      const f = folhasEstatistica({ periodo, inP, operados, porMes, ano, prod, salasVazias, esperaOnc, esperaNonc, adiados, ativos, semBloco, rgo, salaKey, consultas, consultasAno });
      descarregar('Estatisticas ' + (pref || 'todos os anos'), f);
      toast(`Estatísticas descarregadas: ${f.length} folhas.`);
    } catch (e) { console.error(e); toast('Não foi possível exportar: ' + e.message, 'risk'); }
  };
  return html`<div>
    <${PageHead} title="Estatística" sub=${periodo}>
      ${tab !== 'sobrevida' && html`${ano !== 'todos' && html`<${Select} value=${mes} onChange=${setMes} options=${[{ value: 'ano', label: 'Ano inteiro' }, ...monthNames.map((m, i) => ({ value: String(i + 1).padStart(2, '0'), label: m }))]} />`}
      <${Select} value=${ano} onChange=${setAno} options=${[{ value: 'todos', label: 'Todos os anos' }, ...anos]} />`}
      <${ExcelBtn} label="Estatísticas em Excel" onClick=${exportarStats} />
      <${Btn} kind="primary" icon="download" onClick=${() => openDialog(ExportDialog)}>Base de dados em Excel<//>
    <//>
    <${Tabs} value=${tab} onChange=${setTab} tabs=${[{ value: 'consultas', label: 'Consultas', n: consultas.length }, { value: 'producao', label: 'Produção' }, { value: 'adiamentos', label: 'Adiamentos', n: adiados.length }, { value: 'lista', label: 'Lista de espera' }, { value: 'grupo', label: 'Grupo oncológico' },
      { value: 'tempos', label: 'Tempos do percurso' }, { value: 'cirurgia', label: 'Morbimortalidade' }, { value: 'complicacoes', label: 'Complicações por cirurgia' }, { value: 'indicadores', label: 'Indicadores' }, { value: 'sobrevida', label: 'Sobrevida' }]} />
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
      </section>
      <div class="split split-even">
        <section class="panel"><header class="panel-head"><h2>Por cirurgião principal</h2></header><${Bars} rows=${porCirurgiao(operados)} /></section>
        <section class="panel"><header class="panel-head"><h2>Participação na equipa</h2><span class="muted small">cirurgião ou ajudante</span></header><${Bars} rows=${porParticipacao(operados)} /></section>
      </div>`}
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
      </div>
      <div class="split split-even">
        <section class="panel"><header class="panel-head"><h2>Decisões</h2></header><${Bars} rows=${countBy(rgo.filter((r) => r.decisao), (r) => r.decisao)} /></section>
        <section class="panel"><header class="panel-head"><h2>Tipo de discussão</h2></header><${Bars} rows=${countBy(rgo, (r) => r.tipo)} /></section>
      </div>`}
    ${tab === 'consultas' && html`<${Consultas} rows=${consultas} anoRows=${consultasAno} ano=${ano} semData=${consultasSemData} />`}
    ${tab === 'tempos' && html`<${Tempos} inP=${inP} periodo=${periodo} />`}
    ${tab === 'cirurgia' && html`<${Morbimortalidade} ops=${opsPeriodo} periodo=${periodo} />`}
    ${tab === 'indicadores' && html`<${Indicadores} ops=${opsPeriodo} inP=${inP} periodo=${periodo} />`}
    ${tab === 'complicacoes' && html`<${ComplicacoesCirurgia} ops=${opsPeriodo} periodo=${periodo} />`}
    ${tab === 'sobrevida' && html`<${Sobrevida} anos=${anos} />`}
  </div>`;
}

// ── Formatação ──────────────────────────────────────────────────────────────
const n1 = (x, d = 1) => (x === null || x === undefined || Number.isNaN(x) ? '—' : Number(x).toFixed(d).replace('.', ','));
const pctTxt = (x, d = 1) => (x === null || x === undefined ? '—' : n1(x * 100, d) + ' %');
const fracTxt = (p) => (p && p.de ? `${pctTxt(p.taxa)} (${p.n}/${p.de})` : '—');
const fracCel = (p) => (p && p.de ? html`${pctTxt(p.taxa)}<small class="ic">${p.n}/${p.de}</small>` : '—');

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
        <tbody>${linhas.map(({ iv, r }, i) => html`${(i === 0 || linhas[i - 1].iv.grupo !== iv.grupo) && html`<tr class="iv-grupo"><th colspan="7">${iv.grupo}</th></tr>`}<tr>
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
    <section class="panel"><header class="panel-head"><h2>Por abordagem</h2><span class="muted small">robótica, laparoscópica e aberta lado a lado</span></header>
      <div class="table-wrap"><table class="table table-abord">
        <thead><tr><th>Abordagem</th><th class="num">n</th><th class="num">Conversão</th><th class="num">Complicações</th><th class="num">Clavien-Dindo<br />≥ III</th><th class="num">Deiscência</th><th class="num">Reintervenção</th><th class="num">Duração<br />(mediana)</th><th class="num">Internamento<br />(mediana)</th><th class="num">Mortalidade<br />30 dias</th></tr></thead>
        <tbody>${A.porAbordagem(base).map((r) => html`<tr>
          <th>${r.abordagem}</th><td class="num">${r.n}</td>
          <td class="num">${['Robótica', 'Laparoscópica'].includes(r.abordagem) ? fracCel(r.conversao) : '—'}</td>
          <td class="num">${fracCel(r.complicacoes)}</td><td class="num">${fracCel(r.graves)}</td><td class="num">${fracCel(r.deiscencia)}</td><td class="num">${fracCel(r.reintervencao)}</td>
          <td class="num">${r.duracao.n ? n1(r.duracao.mediana, 0) + ' min' : '—'}</td><td class="num">${r.internamento.n ? n1(r.internamento.mediana, 0) + ' d' : '—'}</td>
          <td class="num">${fracCel(r.mort30)}</td>
        </tr>`)}</tbody>
      </table></div>
      <p class="muted small pad">Comparação descritiva, sem ajuste para o tipo de doente nem de cirurgia.</p>
    </section>
    ${m.cirurgias.length > 0 && html`<section class="panel"><header class="panel-head"><h2>Cirurgias</h2><span class="muted small">pela lista padronizada</span></header><${Bars} rows=${m.cirurgias.sort((a, b) => b.value - a.value)} /></section>`}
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

// ── Complicações por tipo de cirurgia ───────────────────────────────────────
const icTxt = (r) => (r && r.de && r.ic && r.ic[0] !== null ? `${n1(r.ic[0] * 100)}–${n1(r.ic[1] * 100)} %` : '—');
export const filtrarComp = (ops, f) => ops.filter((o) => (!f.abord || D.cirDe(o).abordagem === f.abord) && (f.urg === 'todas' || (f.urg === 'urgentes' ? !!o.urgente : !o.urgente)) && (!f.onco || o.oncologico));

function ComplicacoesCirurgia({ ops, periodo }) {
  const [abord, setAbord] = useLocal('comp-abord', '');
  const [urg, setUrg] = useLocal('comp-urg', 'todas');
  const [onco, setOnco] = useLocal('comp-onco', false);
  const [tipo, setTipo] = useLocal('comp-tipo', 'deiscencia');
  const base = filtrarComp(ops, { abord, urg, onco });
  const { linhas, total } = A.complicacoesPorCirurgia(base);
  const legado = base.filter((o) => o.clavien && o.clavien !== '0' && !Array.isArray(o.complicacoes)).length;
  const cat = compCat(tipo) || COMP_CAT[0];
  const comEventos = COMP_CAT.filter((c) => total.tipos[c.key].n > 0);
  return html`
    <div class="toolbar">
      <${Select} value=${abord} onChange=${setAbord} options=${ABORDAGEM} placeholder="Todas as abordagens" />
      <${Seg} small value=${urg} onChange=${setUrg} options=${[{ value: 'todas', label: 'Todas' }, { value: 'eletivas', label: 'Eletivas' }, { value: 'urgentes', label: 'Urgentes' }]} />
      <${Check} checked=${onco} onChange=${setOnco} label="Só oncológicas" />
      <span class="grow"></span><span class="muted small">${base.length} cirurgias · ${periodo}</span>
    </div>
    ${!base.length ? html`<${Empty} icon="chart" title="Sem cirurgias com estes filtros" />` : html`
    <div class="stats-row">
      <div class="stat"><strong>${total.aval}</strong><span>cirurgias com complicações avaliadas (de ${total.n})</span></div>
      <div class="stat"><strong>${pctTxt(total.qualquer.taxa)}</strong><span>com complicações (IC 95% ${icTxt(total.qualquer)})</span></div>
      <div class="stat"><strong>${pctTxt(total.graves.taxa)}</strong><span>Clavien-Dindo ≥ III (IC 95% ${icTxt(total.graves)})</span></div>
      <div class="stat"><strong>${n1(total.cciMedia)}</strong><span>CCI médio${total.cci.n ? ` · mediana ${n1(total.cci.mediana)}` : ''}</span></div>
      <div class="stat"><strong>${pctTxt(total.reintervencao.taxa)}</strong><span>reintervenção (${total.reintervencao.n}/${total.reintervencao.de})</span></div>
    </div>
    <section class="panel"><header class="panel-head"><h2>Complicações por tipo de cirurgia</h2><span class="muted small">percentagem (n/N)</span></header>
      <div class="table-wrap"><table class="table table-comp">
        <thead><tr><th>Cirurgia</th><th class="num">N</th><th class="num">Qualquer</th><th class="num">CD ≥ III</th><th class="num">CCI médio</th>
          ${A.COLUNAS_TIPO.map((k) => html`<th class="num">${curtoEvento({ tipo: k })}${k === 'deiscencia' ? '*' : ''}</th>`)}
          <th class="num">Reinter- venção</th><th class="num">Reinter- namento</th><th class="num">Mortalidade 30 d</th><th class="num">Internamento (mediana)</th></tr></thead>
        <tbody>${[...linhas, total].map((l, i) => html`<tr class=${i === linhas.length ? 'tot' : l.n < 10 ? 'poucos' : ''}>
          <td>${l.label}${l.n < 10 && i < linhas.length ? html`<small class="np">n pequeno</small>` : ''}</td><td class="num">${l.n}</td>
          <td class="num">${fracCel(l.qualquer)}</td><td class="num">${fracCel(l.graves)}</td><td class="num">${n1(l.cciMedia)}</td>
          ${A.COLUNAS_TIPO.map((k) => html`<td class="num">${fracCel(l.tipos[k])}</td>`)}
          <td class="num">${fracCel(l.reintervencao)}</td><td class="num">${fracCel(l.reinternamento)}</td><td class="num">${fracCel(l.mort30)}</td><td class="num">${l.internamento.n ? n1(l.internamento.mediana, 0) + ' d' : '—'}</td>
        </tr>`)}</tbody>
      </table></div>
      <p class="muted small pad">* Deiscência: só cirurgias com anastomose. O denominador de cada coluna conta as cirurgias com as complicações registadas; coleção, íleo, LRA e pneumonia só entram nos registos feitos complicação a complicação${legado ? ` (${legado} registos antigos, só com as caixas de seleção, ficam fora destas colunas)` : ''}. «n pequeno»: menos de 10 cirurgias.</p>
    </section>
    <section class="panel"><header class="panel-head"><h2>Uma complicação em todos os tipos de cirurgia</h2>
        <${Select} value=${tipo} onChange=${setTipo} options=${COMP_CAT.map((c) => ({ value: c.key, label: c.label + (total.tipos[c.key].n ? ` (${total.tipos[c.key].n})` : '') }))} /></header>
      <div class="table-wrap"><table class="table table-comp">
        <thead><tr><th>Cirurgia</th><th class="num">Doentes / N</th><th class="num">%</th><th class="num">IC 95% (Wilson)</th><th>Graus de Clavien-Dindo</th><th>Tratamentos</th></tr></thead>
        <tbody>${[...linhas, total].filter((l) => l.tipos[tipo].de > 0).map((l, i, arr) => { const r = l.tipos[tipo]; return html`<tr class=${i === arr.length - 1 ? 'tot' : ''}>
          <td>${l.label}</td><td class="num">${r.n}/${r.de}</td><td class="num strong">${pctTxt(r.taxa)}</td><td class="num muted">${icTxt(r)}</td>
          <td class="small">${r.graus.map((g) => `${CLAVIEN_LABEL[g.label] || g.label}: ${g.value}`).join(' · ') || '—'}</td>
          <td class="small">${r.tratamentos.map((t) => `${t.label.toLowerCase()} (${t.value})`).join('; ') || '—'}</td></tr>`; })}</tbody>
      </table></div>
      <p class="muted small pad">${cat.anast ? 'Denominador: cirurgias com anastomose e complicações registadas. ' : ''}O IC 95% de Wilson mostra a incerteza da percentagem; com poucos doentes é largo.</p>
    </section>
    <div class="split split-even">
      <section class="panel"><header class="panel-head"><h2>Clavien-Dindo por tipo de cirurgia</h2></header>
        <div class="table-wrap"><table class="table table-comp">
          <thead><tr><th>Cirurgia</th>${['0', 'I', 'II', 'IIIa', 'IIIb', 'IVa', 'IVb', 'V'].map((g) => html`<th class="num">${g === '0' ? 'Sem' : g}</th>`)}</tr></thead>
          <tbody>${[...linhas, total].map((l, i) => html`<tr class=${i === linhas.length ? 'tot' : ''}><td>${l.label}</td>${l.clavien.map((g) => html`<td class="num">${g.value || html`<span class="muted">·</span>`}</td>`)}</tr>`)}</tbody>
        </table></div>
      </section>
      <section class="panel"><header class="panel-head"><h2>Complicações registadas</h2><span class="muted small">doentes com cada complicação (todas as cirurgias filtradas)</span></header>
        <${Bars} rows=${comEventos.map((c) => ({ label: c.label, value: total.tipos[c.key].n })).sort((a, b) => b.value - a.value)} />
      </section>
    </div>`}`;
}

// ── Indicadores de qualidade ────────────────────────────────────────────────
const resultadoTxt = (r) => (r.valor !== undefined ? r.valor : r.de ? pctTxt(r.taxa) : '—');
const nTxt = (r) => (r.valor !== undefined ? (r.de ? `n = ${r.de}` : '') : r.de ? `${r.n}/${r.de}` : 'sem dados');

function Indicadores({ ops, inP, periodo }) {
  const linhas = A.tabelaIndicadores(ops, inP);
  const onc = ops.filter((o) => o.oncologico || o.principal);
  const to = A.textbookOutcome(onc);
  const fichas = [...new Set(onc.map((o) => o.processo))].map((p) => D.doenteDe(p)).filter(Boolean);
  const lars = A.larsResumo();
  const comAnast = onc.filter((o) => o.compDeiscencia);
  const pick = (nome) => linhas.find((l) => l.nome === nome) || {};
  const areas = [...new Set(linhas.map((l) => l.area))];
  return html`
    <div class="toolbar"><span class="muted small">Cirurgias oncológicas de ${periodo}. Os indicadores marcados «todos os períodos» não dependem do filtro.</span></div>
    ${!onc.length ? html`<${Empty} icon="chart" title="Sem cirurgias oncológicas no período" />` : html`
    <div class="stats-row">
      <div class="stat"><strong>${resultadoTxt(pick('Textbook outcome'))}</strong><span>textbook outcome (${nTxt(pick('Textbook outcome'))})</span></div>
      <div class="stat"><strong>${resultadoTxt(pick('Discutidos em grupo antes do 1.º tratamento (eletivos)'))}</strong><span>discutidos em grupo antes do 1.º tratamento (${nTxt(pick('Discutidos em grupo antes do 1.º tratamento (eletivos)'))})</span></div>
      <div class="stat"><strong>${resultadoTxt(pick('Reinternamento até 30 dias após a alta'))}</strong><span>reinternamento a 30 dias (${nTxt(pick('Reinternamento até 30 dias após a alta'))})</span></div>
      <div class="stat"><strong>${resultadoTxt(pick('Deiscência ISREC B ou C'))}</strong><span>deiscência ISREC B/C (${nTxt(pick('Deiscência ISREC B ou C'))})</span></div>
      <div class="stat"><strong>${resultadoTxt(pick('Estoma permanente ao fim de 1 ano'))}</strong><span>estoma permanente a 1 ano (${nTxt(pick('Estoma permanente ao fim de 1 ano'))})</span></div>
    </div>
    <section class="panel"><header class="panel-head"><h2>Indicadores de qualidade</h2><span class="muted small">resultado, numerador/denominador e definição</span></header>
      <div class="table-wrap"><table class="table table-ind">
        <thead><tr><th>Indicador</th><th class="num">Resultado</th><th class="num">n/N</th><th>Definição</th></tr></thead>
        ${areas.map((a) => html`<tbody key=${a}><tr class="ind-area"><th colspan="4">${a}</th></tr>
          ${linhas.filter((l) => l.area === a).map((l) => html`<tr><td>${l.nome}</td><td class="num strong">${resultadoTxt(l)}</td><td class="num muted">${nTxt(l)}</td><td class="muted small">${l.def}</td></tr>`)}</tbody>`)}
      </table></div>
      <p class="muted small pad">Indicadores descritivos, sem ajuste para o risco. O denominador conta só os registos com o campo preenchido; a completude está em «Dados em falta».</p>
    </section>
    <div class="split split-even">
      <section class="panel"><header class="panel-head"><h2>Textbook outcome</h2><span class="muted small">${to.avaliaveis} de ${to.total} cirurgias avaliáveis</span></header>
        <table class="bars to-bars"><tbody>${to.componentes.map((c) => html`<tr>
          <th>${c.label}</th><td class="bar-cell"><span class="hbar" style=${{ width: (c.taxa || 0) * 100 + '%' }}></span></td><td class="num">${fracCel(c)}</td></tr>`)}
          <tr class="to-total"><th>Todos os componentes</th><td class="bar-cell"><span class="hbar" style=${{ width: (to.to.taxa || 0) * 100 + '%' }}></span></td><td class="num">${fracCel(to.to)}</td></tr>
        </tbody></table>
        <p class="muted small pad">Adaptado de Kolfschoten et al., 2013. Cada barra mostra a proporção de cirurgias que cumpre o componente.</p>
      </section>
      <section class="panel"><header class="panel-head"><h2>Deiscência por grau ISREC</h2><span class="muted small">${comAnast.length} deiscências</span></header>
        <${Bars} rows=${['A', 'B', 'C', ''].map((g) => ({ label: g ? 'Grau ' + g : 'Grau por registar', value: comAnast.filter((o) => (o.deiscenciaGrau || '') === g).length })).filter((x) => x.value)} />
      </section>
    </div>
    <div class="split split-even">
      <section class="panel"><header class="panel-head"><h2>Apresentação</h2><span class="muted small">doentes operados no período</span></header><${Bars} rows=${countBy(fichas.filter((d) => d.apresentacao), (d) => d.apresentacao)} /></section>
      <section class="panel"><header class="panel-head"><h2>ECOG</h2></header><${Bars} rows=${countBy(fichas.filter((d) => d.ecog !== '' && d.ecog !== undefined), (d) => 'ECOG ' + d.ecog).sort((a, b) => a.label.localeCompare(b.label))} /></section>
    </div>
    <div class="split split-even">
      <section class="panel"><header class="panel-head"><h2>Função intestinal (LARS)</h2><span class="muted small">${lars.n} doentes · mediana ${lars.mediana.n ? n1(lars.mediana.mediana, 0) : '—'} pontos · todos os períodos</span></header>
        <${Bars} rows=${['Sem LARS', 'LARS minor', 'LARS major'].map((c) => ({ label: c, value: (lars.cat.find((x) => x.label === c) || {}).value || 0 }))} /></section>
      <section class="panel"><header class="panel-head"><h2>Neoadjuvância</h2><span class="muted small">tratamentos terminados no período</span></header>
        <${Bars} rows=${countBy(list('neoadj', (n) => n.dataFim && inP(n.dataFim) && n.cumprimento), (n) => n.cumprimento)} /></section>
    </div>`}`;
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

// ── Exportação das estatísticas (o que está nos separadores, com os filtros atuais) ──
const pctN = (p) => (p && p.de ? Math.round((p.taxa * 1000)) / 10 : '');
// ── Equipa cirúrgica ──
const porCirurgiao = (ops) => countBy(ops, (o) => D.equipaCirurgica(o).cirurgiao || 'Sem cirurgião registado');
function porParticipacao(ops) {
  const m = new Map();
  for (const o of ops) {
    const e = D.equipaCirurgica(o);
    for (const nome of new Set([e.cirurgiao, ...e.ajudantes].filter(Boolean))) m.set(nome, (m.get(nome) || 0) + 1);
  }
  return [...m].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
}

// ── Consultas (1.ªs consultas, contadas pela data da consulta) ───────────────
const LOCS = ['Cólon', 'Recto', 'Canal anal', 'Outra'];
const locDe = (e) => (['Cólon', 'Recto', 'Canal anal'].includes(e.tipoPatologia) ? e.tipoPatologia : 'Outra');
const locLabel = (l) => (l === 'Outra' ? 'Outra / por classificar' : l);
const dxDe = (e) => e.dxTipo || 'Por classificar';
const ehConsulta = (e) => e.fase !== 'reestadiamento' && e.estado !== 'Cancelado';

export function contagensConsultas(rows) {
  const colon = rows.filter((e) => locDe(e) === 'Cólon');
  const recto = rows.filter((e) => locDe(e) === 'Recto');
  const segsRecto = SEGMENTOS.Recto.map(([x]) => x);
  const porDx = countBy(rows, dxDe);
  return {
    porLocal: LOCS.map((l) => ({ label: locLabel(l), value: rows.filter((e) => locDe(e) === l).length })).filter((r) => r.value || r.label !== locLabel('Outra')),
    porSegmento: [...GRUPOS_COLON.map((g) => g.key), 'sem'].map((k) => ({ label: labelGrupoColon(k), value: colon.filter((e) => D.localFiltro(e) === k).length })).filter((r) => r.value || !['sem', labelGrupoColon('outro')].includes(r.label)),
    porRecto: [...segsRecto, ''].map((sg) => ({ label: sg || 'Sem segmento registado', value: recto.filter((e) => { const x = D.segmentoEstudo(e); return sg ? x === sg : !segsRecto.includes(x); }).length })).filter((r) => r.value || r.label !== 'Sem segmento registado'),
    porDx,
    porMotivo: countBy(rows, (e) => e.motivo || 'Sem motivo registado'),
    porOrigem: countBy(rows, (e) => e.origem || 'Sem origem registada'),
    porMedico: countBy(rows, (e) => D.nomeCompletoPessoa(e.medicoId) || 'Sem médico atribuído'),
    cruz: porDx.map((d) => ({ dx: d.label, ...Object.fromEntries(LOCS.map((l) => [l, rows.filter((e) => dxDe(e) === d.label && locDe(e) === l).length])), total: d.value }))
  };
}

function Consultas({ rows, anoRows, ano, semData }) {
  const c = contagensConsultas(rows);
  const onc = rows.filter((e) => DX_ONCOLOGICOS.includes(e.dxTipo)).length;
  const grupo = rows.filter((e) => e.rgoId).length;
  const pc = median(rows.map((e) => D.temposAcesso(e).pedidoConsulta).filter((x) => x !== null && x !== undefined && x >= 0));
  const porMes = monthNames.map((m, i) => ({ label: m.slice(0, 3), value: anoRows.filter((e) => e.dataConsulta.slice(5, 7) === String(i + 1).padStart(2, '0')).length }));
  const pctTot = (n) => (rows.length ? ` (${Math.round((n / rows.length) * 100)} %)` : '');
  return html`
    <div class="stats-row">
      <div class="stat"><strong>${rows.length}</strong><span>1.ªs consultas no período</span></div>
      <div class="stat"><strong>${new Set(rows.map((e) => e.processo)).size}</strong><span>doentes diferentes</span></div>
      <div class="stat"><strong>${onc}</strong><span>com diagnóstico oncológico${pctTot(onc)}</span></div>
      <div class="stat"><strong>${grupo}</strong><span>já passaram à reunião de grupo${pctTot(grupo)}</span></div>
      <div class="stat"><strong>${pc ?? '—'}</strong><span>dias do pedido à consulta (mediana)</span></div>
    </div>
    ${semData > 0 && html`<p class="muted small">Contadas pela data da 1.ª consulta (não inclui reestadiamentos nem estudos cancelados). ${semData} ${semData === 1 ? 'consulta não tem' : 'consultas não têm'} data e não ${semData === 1 ? 'entra' : 'entram'} na contagem.</p>`}
    <section class="panel">
      <header class="panel-head"><h2>1.ªs consultas por mês, ${ano === 'todos' ? today().slice(0, 4) : ano}</h2></header>
      <${Columns} data=${porMes} />
    </section>
    <div class="split split-even">
      <section class="panel"><header class="panel-head"><h2>Por localização</h2></header><${Bars} rows=${c.porLocal} /></section>
      <section class="panel"><header class="panel-head"><h2>Cólon, por segmento</h2></header><${Bars} rows=${c.porSegmento} /></section>
      <section class="panel"><header class="panel-head"><h2>Recto, por segmento</h2></header><${Bars} rows=${c.porRecto} /></section>
      <section class="panel"><header class="panel-head"><h2>Por diagnóstico</h2></header><${Bars} rows=${c.porDx} /></section>
      <section class="panel"><header class="panel-head"><h2>Por motivo da consulta</h2></header><${Bars} rows=${c.porMotivo} /></section>
      <section class="panel"><header class="panel-head"><h2>Por origem</h2></header><${Bars} rows=${c.porOrigem} /></section>
      <section class="panel"><header class="panel-head"><h2>Por médico responsável</h2></header><${Bars} rows=${c.porMedico} /></section>
    </div>
    <section class="panel">
      <header class="panel-head"><h2>Diagnóstico por localização</h2></header>
      ${rows.length === 0 ? html`<p class="muted pad">Sem consultas no período.</p>` : html`<div class="table-wrap"><table class="table">
        <thead><tr><th>Diagnóstico</th>${LOCS.map((l) => html`<th class="num">${locLabel(l)}</th>`)}<th class="num">Total</th></tr></thead>
        <tbody>${c.cruz.map((r) => html`<tr><td>${r.dx}</td>${LOCS.map((l) => html`<td class=${'num' + (r[l] ? '' : ' muted')}>${r[l] || '·'}</td>`)}<td class="num"><strong>${r.total}</strong></td></tr>`)}</tbody>
        <tfoot><tr><th>Total</th>${LOCS.map((l) => html`<th class="num">${rows.filter((e) => locDe(e) === l).length}</th>`)}<th class="num">${rows.length}</th></tr></tfoot>
      </table></div>`}
    </section>`;
}

function folhaContagem(nome, titulo, rows) {
  return folha(nome, [C(titulo, 'text', (r) => r.label, 34), C('n', 'num', (r) => r.value, 8)], rows);
}

export function folhasEstatistica(ctx) {
  const { periodo, inP, operados, porMes, ano, prod, salasVazias, esperaOnc, esperaNonc, adiados, ativos, semBloco, rgo, salaKey, consultas = [], consultasAno = [] } = ctx;
  const folhas = [];
  const soOnc = lerLocal('morb-onc', true);
  const base = operados.filter((o) => !soOnc || o.oncologico || o.principal);
  const m = A.morbilidade(base);
  const mort = A.mortalidadePosOp(base);
  const h = A.qualidadeHistologia(base);
  const kv = (rows) => folha('Resumo', [C('Indicador', 'text', (r) => r[0], 58), C('Valor', 'num', (r) => r[1], 12), C('Notas', 'text', (r) => r[2] || '', 40)], rows);
  folhas.push(kv([
    ['Período', '', periodo], ['Exportado em', '', fmt(today(), 'dmY')],
    ['Doentes operados', operados.length], ['Salas com cirurgia', new Set(operados.map(salaKey)).size], ['Salas marcadas sem operados registados', salasVazias],
    ['Espera LIC → cirurgia, oncológicos (mediana, dias)', esperaOnc ?? ''], ['Espera LIC → cirurgia, não oncológicos (mediana, dias)', esperaNonc ?? ''],
    ['Doentes ativos na lista de espera (hoje)', ativos.length], ['Sem bloco marcado (hoje)', semBloco.length], ['Em risco de vale (hoje)', semBloco.filter((e) => D.valeInfo(e).risco).length],
    ['1.ªs consultas', consultas.length], ['Discussões no grupo', rgo.length], ['Doentes diferentes discutidos', new Set(rgo.map((r) => r.processo)).size], ['Adiamentos', adiados.length],
    ['Cirurgias na morbimortalidade', base.length, soOnc ? 'só oncológicas' : 'todas'], ['Com complicações (%)', pctN(m.complicacoes), `${m.complicacoes.n}/${m.complicacoes.de}`],
    ['Clavien-Dindo ≥ III (%)', pctN(m.graves), `${m.graves.n}/${m.graves.de}`], ['Mortalidade a 30 dias (%)', pctN(mort[30]), `${mort[30].m}/${mort[30].n}`], ['Mortalidade a 90 dias (%)', pctN(mort[90]), `${mort[90].m}/${mort[90].n}`]
  ]));
  // Consultas
  const cc = contagensConsultas(consultas);
  folhas.push(folha('Consultas por mes', [C('Mês', 'text', (r) => r.label, 10), C(`1.ªs consultas (${ano === 'todos' ? 'ano atual' : ano})`, 'num', (r) => r.value, 16)],
    monthNames.map((m, i) => ({ label: m, value: consultasAno.filter((e) => e.dataConsulta.slice(5, 7) === String(i + 1).padStart(2, '0')).length }))));
  folhas.push(folhaContagem('Consultas - localizacao', 'Localização', cc.porLocal));
  folhas.push(folhaContagem('Consultas - segmento colon', 'Cólon, segmento', cc.porSegmento));
  folhas.push(folhaContagem('Consultas - segmento recto', 'Recto, segmento', cc.porRecto));
  folhas.push(folhaContagem('Consultas - diagnostico', 'Diagnóstico', cc.porDx));
  folhas.push(folhaContagem('Consultas - motivo', 'Motivo da consulta', cc.porMotivo));
  folhas.push(folhaContagem('Consultas - origem', 'Origem', cc.porOrigem));
  folhas.push(folhaContagem('Consultas - medico', 'Médico responsável', cc.porMedico));
  folhas.push(folha('Consultas - dx x local', [C('Diagnóstico', 'text', (r) => r.dx, 34), ...LOCS.map((l) => C(locLabel(l), 'num', (r) => r[l], 12)), C('Total', 'num', (r) => r.total, 8)], cc.cruz));
  folhas.push(folha('Operados por mes', [C('Mês', 'text', (r) => r.label, 10), C(`Operados (${ano === 'todos' ? 'ano atual' : ano})`, 'num', (r) => r.value, 14)], porMes));
  folhas.push(folhaContagem('Producao - cirurgiao', 'Cirurgião principal', porCirurgiao(operados)));
  folhas.push(folhaContagem('Producao - participacao', 'Cirurgião ou ajudante', porParticipacao(operados)));
  folhas.push(folha('Producao por sala', [C('Produção', 'text', (g) => g.producao, 12), C('Local', 'text', (g) => g.local, 18), C('Período', 'text', (g) => TIPO_SALA_LABEL[g.tipoSala] || g.tipoSala, 14),
    C('Salas', 'num', (g) => g.nSalas, 8), C('Doentes', 'num', (g) => g.doentes, 8), C('Rácio', 'num', (g) => Math.round(g.racio * 100) / 100, 8)], prod));
  folhas.push(folhaOperados('Operados no periodo', operados, { histologia: true }));
  folhas.push(folhaContagem('Adiamentos - motivos', 'Motivo', countBy(adiados, (a) => a.motivo)));
  folhas.push(folha('Adiamentos', [C('Data da sala', 'date', (a) => a.dataSala), C('Processo', 'text', (a) => a.processo, 12), C('Nome', 'text', (a) => a.nome, 26), C('Diagnóstico', 'text', (a) => a.diagnostico, 28),
    C('Motivo', 'text', (a) => a.motivo, 22), C('Outro motivo', 'text', (a) => a.outroMotivo, 20), C('Sala', 'text', (a) => [a.local, TIPO_SALA_LABEL[a.tipoSala] || a.tipoSala, a.producao].filter(Boolean).join(' · '), 24)], adiados));
  folhas.push(folhaContagem('Lista - prioridade', 'Prioridade (sem bloco, hoje)', countBy(semBloco, (e) => e.prioridade)));
  folhas.push(folhaContagem('Lista - patologia', 'Tipo de patologia (sem bloco, hoje)', countBy(semBloco, (e) => e.tipoPatologia)));
  folhas.push(folhaContagem('Grupo - decisoes', 'Decisão', countBy(rgo.filter((r) => r.decisao), (r) => r.decisao)));
  folhas.push(folhaContagem('Grupo - tipo', 'Tipo de discussão', countBy(rgo, (r) => r.tipo)));
  // Tempos
  const loc = lerLocal('tempos-loc', '');
  const pcs = A.processosOncologicos().map(A.percurso).filter((pc) => !loc || pc.localizacao === loc);
  const resumos = A.INTERVALOS.map((iv) => ({ iv, r: A.resumo(pcs.filter((pc) => inP(pc[iv.ate])).map((pc) => A.intervalo(pc, iv)).filter((v) => v !== null)) }));
  const r1 = (x) => (x === null || x === undefined ? '' : Math.round(x * 10) / 10);
  folhas.push(folha('Tempos - resumo', [C('Intervalo' + (loc ? ` (${loc})` : ''), 'text', (x) => x.iv.label, 52), C('n', 'num', (x) => x.r.n, 6), C('Mediana (dias)', 'num', (x) => r1(x.r.mediana), 10),
    C('P25', 'num', (x) => r1(x.r.p25), 8), C('P75', 'num', (x) => r1(x.r.p75), 8), C('Média', 'num', (x) => r1(x.r.media), 8), C('Mínimo', 'num', (x) => x.r.min ?? '', 8), C('Máximo', 'num', (x) => x.r.max ?? '', 8)], resumos));
  const pcsP = pcs.filter((pc) => A.INTERVALOS.some((iv) => inP(pc[iv.ate])));
  folhas.push(folha('Tempos - por doente', [C('Processo', 'text', (pc) => pc.processo, 12), C('Nome', 'text', (pc) => pc.nome, 26), C('Localização', 'text', (pc) => pc.localizacao, 11),
    C('Origem', 'text', (pc) => pc.origemConsulta, 16), C('Pedido de consulta', 'date', (pc) => pc.pedidoConsulta), C('Triagem', 'date', (pc) => pc.triagem),
    C('Diagnóstico', 'date', (pc) => pc.diagnostico), C('1.ª consulta', 'date', (pc) => pc.primeiraConsulta), C('Estadiamento completo', 'date', (pc) => pc.estadiamento), C('1.º grupo', 'date', (pc) => pc.grupo1),
    C('Início neoadjuvância', 'date', (pc) => pc.neoInicio), C('Fim neoadjuvância', 'date', (pc) => pc.neoFim), C('Decisão de cirurgia', 'date', (pc) => pc.decisaoCirurgia), C('Cirurgia', 'date', (pc) => pc.cirurgia),
    C('Grupo pós-operatório', 'date', (pc) => pc.grupoPosOp), C('Início adjuvância', 'date', (pc) => pc.adjInicio), C('Última consulta', 'date', (pc) => pc.ultimaConsulta),
    ...A.INTERVALOS.map((iv) => C('Dias: ' + iv.label, 'num', (pc) => A.intervalo(pc, iv) ?? '', 14))], pcsP));
  // Morbimortalidade
  folhas.push(folha('Complicacoes', [C('Indicador', 'text', (r) => r[0], 46), C('n', 'num', (r) => r[1], 8), C('Denominador', 'num', (r) => r[2], 11), C('%', 'num', (r) => r[3], 8)], [
    ['Complicações (qualquer)', m.complicacoes.n, m.complicacoes.de, pctN(m.complicacoes)], ['Clavien-Dindo ≥ III', m.graves.n, m.graves.de, pctN(m.graves)],
    ...m.porTipo.map((c) => [c.label + (c.key === 'compDeiscencia' ? ' (das anastomoses)' : ''), c.n, c.de, pctN(c)]),
    ['Conversão (das laparoscópicas e robóticas)', m.conversao.n, m.conversao.de, pctN(m.conversao)], ['Mortalidade a 30 dias', mort[30].m, mort[30].n, pctN(mort[30])], ['Mortalidade a 90 dias', mort[90].m, mort[90].n, pctN(mort[90])],
    ['Duração da cirurgia, mediana (min)', r1(m.duracao.mediana), m.duracao.n, ''], ['Internamento, mediana (dias)', r1(m.internamento.mediana), m.internamento.n, '']
  ]));
  folhas.push(folha('Por abordagem', [C('Abordagem', 'text', (r) => r.abordagem, 22), C('n', 'num', (r) => r.n, 6), C('Conversão (%)', 'num', (r) => pctN(r.conversao), 10), C('Complicações (%)', 'num', (r) => pctN(r.complicacoes), 12),
    C('Clavien-Dindo ≥ III (%)', 'num', (r) => pctN(r.graves), 12), C('Deiscência (%)', 'num', (r) => pctN(r.deiscencia), 10), C('Reintervenção (%)', 'num', (r) => pctN(r.reintervencao), 12),
    C('Duração mediana (min)', 'num', (r) => r1(r.duracao.mediana), 12), C('Internamento mediano (dias)', 'num', (r) => r1(r.internamento.mediana), 12), C('Mortalidade 30 d (%)', 'num', (r) => pctN(r.mort30), 12)], A.porAbordagem(base)));
  folhas.push(folhaContagem('Clavien-Dindo', 'Clavien-Dindo', m.clavien));
  folhas.push(folhaContagem('ASA', 'ASA', m.asa));
  folhas.push(folhaContagem('Cirurgias', 'Cirurgia (padronizada)', m.cirurgias.sort((a, b) => b.value - a.value)));
  folhas.push(folhaContagem('Estomas', 'Estoma', m.estoma));
  folhas.push(folha('Histologia - qualidade', [C('Indicador', 'text', (r) => r[0], 46), C('n', 'num', (r) => r[1], 8), C('Denominador', 'num', (r) => r[2], 11), C('%', 'num', (r) => r[3], 8)], [
    ['Gânglios isolados, mediana', r1(h.gg.mediana), h.gg.n, ''], ['≥ 12 gânglios', h.gg12.n, h.gg12.de, pctN(h.gg12)], ['R0', h.r0.n, h.r0.de, pctN(h.r0)], ['CRM positiva (≤ 1 mm)', h.crm.n, h.crm.de, pctN(h.crm)],
    ['Meso completo', h.mesos.n, h.mesos.de, pctN(h.mesos)], ['Resposta patológica completa (após neoadjuvância)', h.pcr.n, h.pcr.de, pctN(h.pcr)], ['EMVI positiva', h.emvi.n, h.emvi.de, pctN(h.emvi)],
    ...h.estadio.map((e) => ['Estádio ' + e.label, e.value, h.n, h.n ? Math.round((e.value / h.n) * 1000) / 10 : ''])
  ]));
  // Complicações por tipo de cirurgia (com os filtros do separador)
  const fComp = { abord: lerLocal('comp-abord', ''), urg: lerLocal('comp-urg', 'todas'), onco: lerLocal('comp-onco', false) };
  const opsComp = filtrarComp(operados, fComp);
  const cp = A.complicacoesPorCirurgia(opsComp);
  const fr = (r) => (r.de ? `${r.n}/${r.de}` : '');
  const linhasCp = [...cp.linhas, cp.total];
  folhas.push(folha('Complicações por cirurgia', [C('Cirurgia', 'text', (l) => l.label, 34), C('N', 'num', (l) => l.n, 6), C('Avaliáveis', 'num', (l) => l.aval, 8),
    C('Qualquer complicação (%)', 'num', (l) => pctN(l.qualquer), 10), C('Qualquer (n/N)', 'text', (l) => fr(l.qualquer), 9), C('CD ≥ III (%)', 'num', (l) => pctN(l.graves), 9), C('CD ≥ III (n/N)', 'text', (l) => fr(l.graves), 9),
    C('CCI médio', 'num', (l) => (l.cciMedia === null ? '' : Math.round(l.cciMedia * 10) / 10), 8), C('CCI mediana', 'num', (l) => (l.cci.n ? l.cci.mediana : ''), 8),
    ...COMP_CAT.flatMap((c) => [C(c.label + ' (%)', 'num', (l) => pctN(l.tipos[c.key]), 10), C(c.label + ' (n/N)', 'text', (l) => fr(l.tipos[c.key]), 9)]),
    C('Reintervenção (%)', 'num', (l) => pctN(l.reintervencao), 9), C('Reinternamento 30 d (%)', 'num', (l) => pctN(l.reinternamento), 9), C('Mortalidade 30 d (%)', 'num', (l) => pctN(l.mort30), 9),
    C('Internamento, mediana (dias)', 'num', (l) => (l.internamento.n ? l.internamento.mediana : ''), 9)], linhasCp));
  folhas.push(folha('Complicação × cirurgia', [C('Cirurgia', 'text', (x) => x.l.label, 34), C('Complicação', 'text', (x) => x.c.label, 40), C('Doentes com a complicação', 'num', (x) => x.r.n, 10),
    C('Denominador', 'num', (x) => x.r.de, 10), C('%', 'num', (x) => pctN(x.r), 8), C('IC 95% inferior (%)', 'num', (x) => (x.r.ic[0] === null ? '' : Math.round(x.r.ic[0] * 1000) / 10), 9),
    C('IC 95% superior (%)', 'num', (x) => (x.r.ic[1] === null ? '' : Math.round(x.r.ic[1] * 1000) / 10), 9), C('Graus de Clavien-Dindo', 'text', (x) => x.r.graus.map((g) => `${g.label}: ${g.value}`).join('; '), 24),
    C('Tratamentos', 'text', (x) => x.r.tratamentos.map((t) => `${t.label} (${t.value})`).join('; '), 50)],
    linhasCp.flatMap((l) => COMP_CAT.map((c) => ({ l, c, r: l.tipos[c.key] }))).filter((x) => x.r.de > 0)));
  folhas.push(folha('Clavien-Dindo por cirurgia', [C('Cirurgia', 'text', (l) => l.label, 34), ...['0', 'I', 'II', 'IIIa', 'IIIb', 'IVa', 'IVb', 'V'].map((g, i) => C(g === '0' ? 'Sem complicações' : 'CD ' + g, 'num', (l) => l.clavien[i].value, 9))], linhasCp));
  folhas.push(folha('Complicações (eventos)', [C('Processo', 'text', (x) => x.o.processo, 12), C('Nome', 'text', (x) => x.o.nome, 26), C('Data da cirurgia', 'date', (x) => x.o.dataCir), C('Tipo de cirurgia', 'text', (x) => A.grupoCirurgia(x.o), 30),
    C('Abordagem', 'text', (x) => D.cirDe(x.o).abordagem, 13), C('Urgente', 'text', (x) => (x.o.urgente ? 'Sim' : 'Não'), 7), C('Complicação', 'text', (x) => compCat(x.e.tipo)?.label || x.e.tipo, 36), C('Especificação', 'text', (x) => x.e.notas, 24),
    C('Data', 'date', (x) => x.e.data), C('Dia pós-operatório', 'num', (x) => x.dia ?? '', 8), C('Tratamento', 'text', (x) => x.e.tratamento, 40), C('Clavien-Dindo da complicação', 'text', (x) => x.cd || '', 9),
    C('Levou ao óbito', 'text', (x) => (x.e.obito ? 'Sim' : 'Não'), 7), C('Clavien-Dindo do doente', 'text', (x) => x.o.clavien, 9), C('CCI do doente', 'num', (x) => D.cciDoOperado(x.o) ?? '', 7)], A.eventosLista(opsComp)));
  // Indicadores e textbook outcome
  const ind = A.tabelaIndicadores(base, inP);
  folhas.push(folha('Indicadores', [C('Área', 'text', (l) => l.area, 14), C('Indicador', 'text', (l) => l.nome, 52), C('Resultado (%)', 'num', (l) => (l.valor !== undefined ? '' : l.de ? Math.round(l.taxa * 1000) / 10 : ''), 11),
    C('Valor', 'text', (l) => l.valor || '', 18), C('Numerador', 'num', (l) => l.n ?? '', 10), C('Denominador', 'num', (l) => l.de ?? '', 11), C('Definição', 'text', (l) => l.def, 60)], ind));
  const to = A.textbookOutcome(base);
  const sim = (v) => (v === null ? '' : v ? 'Sim' : 'Não');
  folhas.push(folha('Textbook outcome', [C('Data da cirurgia', 'date', (l) => l.o.dataCir), C('Processo', 'text', (l) => l.o.processo, 12), C('Nome', 'text', (l) => l.o.nome, 26), C('Cirurgia', 'text', (l) => l.o.cirurgia, 30),
    ...A.TO_COMPONENTES.map((k) => C(k.label, 'text', (l) => sim(l.c[k.key]), 12)),
    C('Textbook outcome', 'text', (l) => (Object.values(l.c).some((v) => v === null) ? 'Dados incompletos' : Object.values(l.c).every(Boolean) ? 'Sim' : 'Não'), 14)], to.linhas));
  // Sobrevida (filtros do separador Sobrevida)
  const origem = lerLocal('sv-origem', 'diagnostico');
  const filtros = { origem, loc: lerLocal('sv-loc', ''), estadio: lerLocal('sv-est', ''), anoDe: lerLocal('sv-de', ''), anoAte: lerLocal('sv-ate', '') };
  const rows = A.coorteSobrevida(filtros);
  const os = A.kaplanMeier(rows.map((r) => r.os));
  const dfs = A.kaplanMeier(rows.filter((r) => r.dfs).map((r) => r.dfs));
  const pc = (x) => (x === null || x === undefined ? '' : Math.round(x * 1000) / 10);
  const linhas = [];
  for (const [nome, km, inv] of [['Sobrevida global', os, false], ['Mortalidade', os, true], ['Sobrevida livre de doença', dfs, false]]) {
    for (const y of [1, 2, 3, 4, 5]) {
      const v = A.kmEm(km, y * A.ANO);
      const ok = v && !v.semSeguimento;
      linhas.push({ nome, y, est: ok ? pc(inv ? 1 - v.s : v.s) : '', lo: ok && v.lo !== null ? pc(inv ? 1 - v.hi : v.lo) : '', hi: ok && v.lo !== null ? pc(inv ? 1 - v.lo : v.hi) : '', risco: v ? v.nRisco : 0, ev: v?.eventos ?? '' });
    }
  }
  const desc = [`origem: ${origem === 'cirurgia' ? 'cirurgia' : 'diagnóstico'}`, filtros.loc && 'localização ' + filtros.loc, filtros.estadio && 'estádio ' + filtros.estadio, (filtros.anoDe || filtros.anoAte) && `operados ${filtros.anoDe || '…'}–${filtros.anoAte || '…'}`].filter(Boolean).join('; ');
  folhas.push(folha('Sobrevida', [C(`Indicador (${desc})`, 'text', (r) => r.nome, 40), C('Ano', 'num', (r) => r.y, 6), C('Estimativa (%)', 'num', (r) => r.est, 12), C('IC 95% inferior', 'num', (r) => r.lo, 12), C('IC 95% superior', 'num', (r) => r.hi, 12),
    C('Em risco', 'num', (r) => r.risco, 9), C('Eventos acumulados', 'num', (r) => r.ev, 11)], linhas));
  const passos = (km) => km.steps.map((st) => ({ ...st, ci: A.kmEm(km, st.t) }));
  const colsKm = [C('Tempo (dias)', 'num', (st) => st.t, 10), C('Tempo (meses)', 'num', (st) => Math.round((st.t / 30.4375) * 10) / 10, 10), C('Sobrevida (%)', 'num', (st) => pc(st.s), 11),
    C('IC 95% inferior', 'num', (st) => (st.ci?.lo !== null && st.ci?.lo !== undefined ? pc(st.ci.lo) : ''), 11), C('IC 95% superior', 'num', (st) => (st.ci?.hi !== null && st.ci?.hi !== undefined ? pc(st.ci.hi) : ''), 11),
    C('Em risco', 'num', (st) => st.n, 9), C('Eventos', 'num', (st) => st.d, 8)];
  folhas.push(folha('Curva SG', colsKm, passos(os)));
  folhas.push(folha('Curva SLD', colsKm, passos(dfs)));
  folhas.push(folha('Sobrevida - por doente', [C('Processo', 'text', (r) => r.processo, 12), C('Nome', 'text', (r) => r.pc.nome, 26), C('Localização', 'text', (r) => r.pc.localizacao, 11), C('Estádio', 'text', (r) => r.pc.estadio, 8),
    C('Diagnóstico', 'date', (r) => r.pc.diagnostico), C('Cirurgia', 'date', (r) => r.pc.cirurgia), C('Último contacto', 'date', (r) => r.pc.ultimoContacto), C('Óbito', 'date', (r) => r.pc.obito),
    C('Recidiva local', 'date', (r) => r.pc.recidiva), C('Metástases', 'date', (r) => r.pc.metastase), C('SG: tempo (meses)', 'num', (r) => Math.round((r.os.t / 30.4375) * 10) / 10, 10), C('SG: óbito (1/0)', 'num', (r) => r.os.e, 8),
    C('SLD: tempo (meses)', 'num', (r) => (r.dfs ? Math.round((r.dfs.t / 30.4375) * 10) / 10 : ''), 10), C('SLD: evento (1/0)', 'num', (r) => (r.dfs ? r.dfs.e : ''), 8)], rows));
  return folhas;
}
