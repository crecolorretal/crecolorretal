import { html, useState } from '../../vendor/ui.js';
import { list, update, choices } from '../store.js';
import { useDB, useRoute, setQuery, go, PageHead, Btn, Search, Seg, Pt, Chip, InlineText, Select, Check, Empty, Icon, openDialog, toast, printHtml, printHeader, htmlTable, sendEmail, PtLinks } from '../ui/kit.js';
import { today, fmt } from '../dates.js';
import * as D from '../domain.js';
import { ListaForm, pickSala, estadoLicChip } from './dialogs.js';
import { ExcelBtn, exportarLista } from '../listas-excel.js';

export function filtrarLista(q, busca) {
  const t = today();
  return list('lista', (e) => {
    if (q.lista && q.lista !== 'todas' && e.lista !== q.lista) return false;
    const est = q.estado || 'pormarcar';
    if ((est === 'pormarcar' || est === 'prontos') && (e.salaId || e.status === 'Cancelado' || e.status === 'Neoadjuvância')) return false;
    if (est === 'prontos' && !D.prontoParaBloco(e).pronto) return false;
    if (est === 'ativos' && e.status === 'Cancelado') return false;
    if (!['pormarcar', 'ativos', 'prontos'].includes(est) && e.status !== est) return false;
    if (q.prioridade && e.prioridade !== q.prioridade) return false;
    if (q.patologia && e.tipoPatologia !== q.patologia) return false;
    if (q.onc === '1' && !e.oncologico) return false;
    if (q.risco === '1' && !D.valeInfo(e).risco) return false;
    return D.matches(busca, e.processo, e.nome, e.diagnostico, e.cirurgia);
  }).sort((a, b) => (a.dataLIC || '9').localeCompare(b.dataLIC || '9'));
}

function ListaRow({ e }) {
  const v = D.valeInfo(e);
  const sala = D.salaOf(e);
  const t = today();
  return html`<li class=${'row' + (v.risco ? ' row-risk' : '')} key=${e.id}>
    <div class="row-main">
      <${Pt} processo=${e.processo} nome=${e.nome} sub=${e.idade ? e.idade + ' anos' : ''} />
      <div class="row-meta">
        ${e.oncologico && html`<${Chip} tone="info">oncológico<//>`}
        ${e.prioridade && e.prioridade !== 'Normal' && html`<${Chip} tone="warn">${e.prioridade.toLowerCase()}<//>`}
        ${e.lista === 'Ambulatório' && html`<${Chip}>ambulatório<//>`}
        ${e.status === 'Adiado' && html`<${Chip} tone="warn">adiado<//>`}
        ${e.status === 'Neoadjuvância' && html`<${Chip}>em neoadjuvância<//>`}
        ${estadoLicChip(e)}
        ${e.estomaterapia && html`<${Chip}>estomaterapia<//>`}
        ${e.consentimento ? html`<${Chip} tone="ok" title=${'Assinado a ' + fmt(e.consentimento, 'dmY')}>CI assinado<//>` : e.salaId && html`<${Chip} tone="warn">sem CI<//>`}
        ${!e.salaId && e.status !== 'Neoadjuvância' && e.status !== 'Cancelado' && (D.prontoParaBloco(e).pronto ? html`<${Chip} tone="ok">pronto para marcar bloco<//>` : html`<${Chip} tone="warn" title="Para marcar bloco é preciso LIC e consentimento">falta ${D.prontoParaBloco(e).faltam.join(' e ')}<//>`)}
        ${D.cirDe(e).abordagem && !/robótic|laparosc|abert/i.test(e.cirurgia || '') && html`<${Chip}>${D.cirDe(e).abordagem.toLowerCase()}<//>`}
      </div>
      <p class="row-dx">${e.diagnostico}${e.cirurgia && html`<span class="muted"> — ${e.cirurgia}</span>`}</p>
      ${e.alerta && html`<p class="row-alert"><${Icon} name="alert" size=${15} />${e.alerta}</p>`}
      <${InlineText} value=${e.notas} placeholder="Notas" multiline onCommit=${(x) => update('lista', e.id, { notas: x })} />
    </div>
    <div class="row-side grid-side">
      <div class="kv"><span>LIC</span><strong>${fmt(e.dataLIC, 'dmy') || '—'}</strong>${v.dias !== null && html`<small>${v.dias} dias</small>`}${v.mostrarVale && html`<span class=${'vale' + (v.risco ? ' risk' : '')}>vale ${fmt(v.dataVale, 'dmy')}</span>`}</div>
      <div class="kv"><span>Bloco</span>${sala ? html`<a class="kv-btn" href=${'#/bloco?sala=' + sala.id}>${fmt(sala.data, 'dm')}${sala.producao === 'Adicional' ? ' ad.' : ''}</a>` : html`<button type="button" class="kv-btn add" onClick=${() => go('bloco', { marcar: e.id })}>marcar</button>`}</div>
    </div>
    <div class="row-actions">
      <${Btn} kind="quiet" small icon="edit" title="Dados do doente" onClick=${() => openDialog(ListaForm, { id: e.id })} />
      <${Btn} kind="quiet" small icon="scalpel" title="Escolher sala de bloco" onClick=${async () => { const s = await pickSala(e.id); if (s) { D.marcarBloco(e.id, s); toast('Doente marcado no bloco.'); } }} />
      <${PtLinks} processo=${e.processo} />
    </div>
  </li>`;
}

export function ListaView() {
  useDB();
  const { q } = useRoute();
  const [busca, setBusca] = useState('');
  const [filtros, setFiltros] = useState(!!(q.prioridade || q.patologia || q.onc));
  const rows = filtrarLista(q, busca);
  const nRisco = D.ativosNaLista().filter((e) => !e.salaId && D.valeInfo(e).risco).length;
  const nProntos = filtrarLista({ ...q, estado: 'prontos' }, '').length;
  const imprimir = () => {
    const body = printHeader('Lista de espera', `${rows.length} doentes · ${fmt(today(), 'longY')}`) + htmlTable(['Processo', 'Nome', 'Diagnóstico', 'Cirurgia', 'Prioridade', 'LIC', 'Bloco', 'Notas'], rows.map((e) => [e.processo, e.nome, e.diagnostico, e.cirurgia, e.prioridade, fmt(e.dataLIC, 'dmy'), fmt(D.salaOf(e)?.data, 'dm'), e.notas]));
    printHtml(body, { title: 'Lista de espera' });
  };
  const email = () => sendEmail({ subject: 'Lista de espera', html: '<p>Lista de espera:</p>' + htmlTable(['Processo', 'Nome', 'Diagnóstico', 'Cirurgia', 'Notas', 'Bloco'], rows.map((e) => [e.processo, e.nome, e.diagnostico, e.cirurgia, e.notas, fmt(D.salaOf(e)?.data, 'dm')])) });
  return html`<div>
    <${PageHead} title="Lista de espera" sub="Ordenada pela data de inscrição (LIC)">
      <${Btn} kind="ghost" icon="print" onClick=${imprimir}>Imprimir<//>
      <${Btn} kind="ghost" icon="mail" onClick=${email}>Email<//>
      <${ExcelBtn} disabled=${!rows.length} onClick=${() => exportarLista('Lista de espera', rows)} />
      <${Btn} kind="primary" icon="plus" onClick=${() => openDialog(ListaForm)}>Inscrever doente<//>
    <//>
    <div class="toolbar">
      <${Seg} value=${q.estado || 'pormarcar'} onChange=${(v) => setQuery({ estado: v })} options=${[{ value: 'pormarcar', label: 'Sem bloco' }, { value: 'prontos', label: `Prontos para marcar (${nProntos})` }, { value: 'Marcado', label: 'Marcados' }, { value: 'Adiado', label: 'Adiados' }, { value: 'ativos', label: 'Todos' }]} />
      <${Search} value=${busca} onInput=${setBusca} />
      <${Btn} kind=${filtros ? 'primary-quiet' : 'ghost'} small icon="filter" onClick=${() => setFiltros(!filtros)}>Filtros<//>
      <${Check} checked=${q.risco === '1'} onChange=${(v) => setQuery({ risco: v ? '1' : '' })} label=${`Risco de vale (${nRisco})`} />
      <span class="count">${rows.length} ${rows.length === 1 ? 'doente' : 'doentes'}</span>
    </div>
    ${filtros && html`<div class="filters">
      <label>Lista <${Select} value=${q.lista || 'todas'} onChange=${(v) => setQuery({ lista: v })} options=${[{ value: 'todas', label: 'Todas' }, 'Principal', 'Ambulatório']} /></label>
      <label>Prioridade <${Select} value=${q.prioridade || ''} onChange=${(v) => setQuery({ prioridade: v })} options=${choices('prioridade')} placeholder="Todas" /></label>
      <label>Patologia <${Select} value=${q.patologia || ''} onChange=${(v) => setQuery({ patologia: v })} options=${choices('tipoPatologia')} placeholder="Todas" /></label>
      <${Check} checked=${q.onc === '1'} onChange=${(v) => setQuery({ onc: v ? '1' : '' })} label="Só oncológicos" />
      <${Btn} kind="quiet" small onClick=${() => go('lista', { estado: q.estado })}>Limpar filtros<//>
    </div>`}
    ${rows.length === 0 ? html`<${Empty} icon="list" title="Nenhum doente com estes filtros" action=${html`<${Btn} kind="primary" icon="plus" onClick=${() => openDialog(ListaForm)}>Inscrever doente<//>`} />` : html`<ul class="rows">${rows.map((e) => html`<${ListaRow} e=${e} key=${e.id} />`)}</ul>`}
  </div>`;
}
