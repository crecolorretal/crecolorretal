import { html, useState } from '../../vendor/ui.js';
import { list, update, choices } from '../store.js';
import { useDB, useRoute, go, PageHead, Tabs, Btn, Pt, Chip, Seg, Empty, toast, PtLinks, InlineText, Search, Icon } from '../ui/kit.js';
import { fmt, today, diffDays } from '../dates.js';
import * as D from '../domain.js';
import { pickRgoDate } from './dialogs.js';
import { abrirHistologia } from './cirurgia.js';
import { ExcelBtn, exportarHistologia } from '../listas-excel.js';

function HistoChips({ o }) {
  if (!D.temHistologia(o)) return null;
  const est = D.estadioDe(o);
  return html`<div class="row-meta histo-chips">
    ${D.tnmTexto(o) && html`<${Chip} tone="info">${D.tnmTexto(o)}<//>`}
    ${est && html`<${Chip} tone="info">estádio ${est}<//>`}
    ${o.hGg && html`<${Chip}>${o.hGgPos || 0}/${o.hGg} gânglios<//>`}
    ${o.hR && html`<${Chip} tone=${o.hR === 'R0' ? 'ok' : 'risk'}>${o.hR}<//>`}
    ${o.hCrm !== undefined && o.hCrm !== '' && html`<${Chip} tone=${D.crmPositiva(o) ? 'risk' : 'ok'}>CRM ${String(o.hCrm).replace('.', ',')} mm<//>`}
    ${o.hMesos && html`<${Chip} tone=${o.hMesos === 'Completo' ? 'ok' : 'warn'}>meso ${o.hMesos.toLowerCase()}<//>`}
    ${o.hEmvi === 'Sim' && html`<${Chip} tone="warn">EMVI+<//>`}
    ${o.hTrg && html`<${Chip}>TRG ${o.hTrg.split(' ')[0]}<//>`}
    ${o.hMmr && o.hMmr.startsWith('dMMR') && html`<${Chip} tone="warn">dMMR<//>`}
  </div>`;
}

function Row({ o }) {
  const [pres, setPres] = useState('Não presencial');
  const dias = diffDays(o.dataCir, today());
  const marcar = async () => {
    const d = await pickRgoDate({ title: 'Discutir no grupo em', nome: `${o.processo} ${o.nome}`, initial: D.nextRgo(today(), false) });
    if (!d) return;
    D.histologiaParaRgo(o.id, pres, d);
    toast(`Marcado para o grupo de ${fmt(d, 'wd')}, com a histologia no relatório.`);
  };
  const tem = D.temHistologia(o);
  return html`<li class=${'row' + (tem || o.histologiaPronta ? ' row-ready' : '')} key=${o.id}>
    <div class="row-main">
      <${Pt} processo=${o.processo} nome=${o.nome} sub=${D.subDoente(o.processo, o.idade)} />
      <p class="row-dx">${o.diagnostico}<span class="muted"> — ${o.cirurgia}</span></p>
      <div class="row-meta"><span class="muted">operado a ${fmt(o.dataCir, 'dmy')} · há ${dias} dias</span>${o.oncologico && html`<${Chip} tone="info">oncológico<//>`}${o.hPrefixo === 'yp' && !tem && html`<${Chip}>após neoadjuvância<//>`}</div>
      <${HistoChips} o=${o} />
      <${InlineText} value=${o.notas} placeholder="Notas (ex.: resultado preliminar)" multiline onCommit=${(v) => update('operados', o.id, { notas: v })} />
    </div>
    <div class="outcome">
      <${Btn} kind=${tem ? 'ghost' : 'primary'} small icon="flask" onClick=${() => abrirHistologia(o.id)}>${tem ? 'Ver / corrigir histologia' : 'Registar histologia'}<//>
      <${Seg} small value=${pres} onChange=${setPres} options=${choices('presencial')} />
      <${Btn} kind=${tem ? 'primary' : 'ghost'} small icon="group" onClick=${marcar}>Levar ao grupo<//>
      <${Btn} kind="quiet" small onClick=${() => { update('operados', o.id, { histologiaPendente: false }); toast('Saiu das histologias pendentes.'); }}>Não vai ao grupo<//>
    </div>
    <div class="row-actions"><${PtLinks} processo=${o.processo} /></div>
  </li>`;
}

function RegistadaRow({ o }) {
  return html`<li class="row" key=${o.id}>
    <div class="row-main">
      <${Pt} processo=${o.processo} nome=${o.nome} sub=${D.subDoente(o.processo, o.idade)} />
      <p class="row-dx">${o.cirurgia}<span class="muted"> · ${fmt(o.dataCir, 'dmY')}${o.hData ? ' · resultado ' + fmt(o.hData, 'dmy') : ''}</span></p>
      <${HistoChips} o=${o} />
    </div>
    <div class="row-actions"><${Btn} kind="ghost" small icon="edit" onClick=${() => abrirHistologia(o.id)}>Histologia<//></div>
  </li>`;
}

export function HistologiaView() {
  useDB();
  const { q } = useRoute();
  const tab = q.tab || 'pendentes';
  const [busca, setBusca] = useState('');
  const rows = list('operados', (o) => o.histologiaPendente).sort((a, b) => (D.temHistologia(b) - D.temHistologia(a)) || (b.histologiaPronta - a.histologiaPronta) || a.dataCir.localeCompare(b.dataCir));
  const reg = list('operados', (o) => D.temHistologia(o) && D.matches(busca, o.processo, o.nome, o.cirurgia, o.hT, o.hN)).sort((a, b) => b.dataCir.localeCompare(a.dataCir));
  return html`<div>
    <${PageHead} title="Histologia" sub="Resultado anatomopatológico dos operados e passagem ao grupo pós-operatório" />
    <${Tabs} value=${tab} onChange=${(v) => go('histologia', { tab: v })} tabs=${[{ value: 'pendentes', label: 'A aguardar / por discutir', n: rows.length }, { value: 'registadas', label: 'Registadas', n: reg.length }]} />
    ${tab === 'pendentes' && html`
      <p class="callout small"><${Icon} name="route" /><span>Regista a histologia (pTNM, gânglios, R, CRM, mesos…) e leva o doente ao grupo: o resumo da cirurgia, das complicações e da histologia entra no relatório. No grupo decide-se <strong>Oncologia (adjuvância)</strong> ou <strong>Follow-up</strong>.</span></p>
      ${rows.length === 0 ? html`<${Empty} icon="flask" title="Sem histologias pendentes">Os doentes registados como operados com histologia pedida aparecem aqui.<//>` : html`<ul class="rows">${rows.map((o) => html`<${Row} o=${o} key=${o.id} />`)}</ul>`}`}
    <div class="toolbar toolbar-end"><${ExcelBtn} small disabled=${!(tab === 'registadas' ? reg : rows).length} onClick=${() => exportarHistologia(tab === 'registadas' ? 'Histologias registadas' : 'Histologias pendentes', tab === 'registadas' ? reg : rows)} /></div>
    ${tab === 'registadas' && html`<div class="toolbar"><${Search} value=${busca} onInput=${setBusca} /></div>
      ${reg.length === 0 ? html`<${Empty} icon="flask" title="Sem histologias registadas" />` : html`<ul class="rows">${reg.map((o) => html`<${RegistadaRow} o=${o} key=${o.id} />`)}</ul>`}`}
  </div>`;
}
