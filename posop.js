import { html, useState } from '../../vendor/ui.js';
import { list, choices } from '../store.js';
import { useDB, useRoute, go, PageHead, Tabs, Btn, Pt, Chip, Seg, Select, Input, Empty, Icon, toast, PtLinks, Search, Check, useLocal } from '../ui/kit.js';
import { fmt, today, diffDays, addDays } from '../dates.js';
import * as D from '../domain.js';
import { COMPLICACOES, clavienGrave, pcsTexto, abordagemTexto, abordagemDe, cdEvento, curtoEvento } from '../clinico.js';
import { abrirRegisto } from './cirurgia.js';
import { ExcelBtn, exportarOperados, exportarReops, exportarBloco } from '../listas-excel.js';

export function Outcome({ e }) {
  const [res, setRes] = useState('');
  const [hist, setHist] = useState('Sim');
  const [motivo, setMotivo] = useState('');
  const [outro, setOutro] = useState('');
  const sala = D.salaOf(e);
  const gravar = () => {
    if (res === 'Operado') {
      const o = D.registarOperado(e.id, hist === 'Sim');
      toast(hist === 'Sim' ? 'Registado como operado. Fica a aguardar histologia.' : 'Registado como operado.');
      if (o) abrirRegisto(o.id);
    } else {
      if (!motivo) return toast('Escolhe o motivo do adiamento.', 'warn');
      D.registarAdiado(e.id, motivo, outro);
      toast('Adiamento registado. O doente volta à lista de espera.');
    }
  };
  return html`<li class="row" key=${e.id}>
    <div class="row-main">
      <${Pt} processo=${e.processo} nome=${e.nome} sub=${D.subDoente(e.processo, e.idade)} />
      <p class="row-dx">${e.diagnostico}<span class="muted"> — ${e.cirurgia}</span></p>
      <div class="row-meta"><${Chip} tone=${diffDays(sala?.data, today()) > 2 ? 'warn' : 'neutral'}>${fmt(sala?.data, 'wd')}<//><span class="muted">${D.salaLabel(sala)}</span>${e.lista === 'Ambulatório' && html`<${Chip}>ambulatório<//>`}</div>
    </div>
    <div class="outcome">
      <${Seg} small value=${res} onChange=${setRes} options=${['Operado', 'Adiado']} />
      ${res === 'Operado' && html`<label class="mini">Pedida histologia? <${Seg} small value=${hist} onChange=${setHist} options=${['Sim', 'Não']} /></label>`}
      ${res === 'Adiado' && html`<${Select} value=${motivo} onChange=${setMotivo} options=${choices('motivoAdiamento')} placeholder="Motivo" />`}
      ${res === 'Adiado' && motivo === 'Outro' && html`<${Input} value=${outro} onInput=${setOutro} placeholder="Qual?" />`}
      ${res && html`<${Btn} kind="primary" small icon="check" onClick=${gravar}>Registar<//>`}
    </div>
    <div class="row-actions"><${PtLinks} processo=${e.processo} /></div>
  </li>`;
}

export function ClavienChip({ o }) {
  if (!o.clavien) return null;
  if (o.clavien === '0') return html`<${Chip} tone="ok">sem complicações<//>`;
  return html`<${Chip} tone=${clavienGrave(o.clavien) ? 'risk' : 'warn'}>Clavien-Dindo ${o.clavien}<//>`;
}

function OperadoRow({ o }) {
  const falta = D.registoEmFalta(o);
  const evs = D.eventosDe(o);
  const internamento = o.dataAlta ? diffDays(o.dataCir, o.dataAlta) : null;
  const est = D.estomaInfo(o);
  return html`<li class=${'row' + (falta.length ? ' row-warn' : '')} key=${o.id}>
    <div class="row-main">
      <${Pt} processo=${o.processo} nome=${o.nome} sub=${D.subDoente(o.processo, o.idade)} />
      <p class="row-dx">${o.cirurgia || o.diagnostico}<span class="muted"> · ${fmt(o.dataCir, 'dmY')}${o.urgente ? ' · urgente' : ''}</span></p>
      <div class="row-meta">
        ${o.asa && html`<${Chip}>ASA ${o.asa}<//>`}
        ${abordagemTexto(o) && html`<${Chip} tone=${abordagemDe(o).convertida ? 'warn' : 'neutral'}>${abordagemTexto(o).toLowerCase()}<//>`}
        ${o.anastomose && o.anastomose !== 'Sem anastomose' && html`<${Chip}>anastomose ${o.anastomose.toLowerCase()}${o.anastTecnica ? ' ' + o.anastTecnica.toLowerCase() : ''}<//>`}
        ${o.estoma && o.estoma !== 'Nenhum' && html`<${Chip} tone=${est && est.aberto && est.diasAberto > 180 ? 'warn' : 'neutral'}>${o.estoma.toLowerCase()}${est ? (est.fechado ? ' · encerrado ' + fmt(est.fechado, 'my') : est.definitivo ? ' · definitivo' : ' · aberto há ' + Math.floor(est.diasAberto / 30.44) + ' meses') : ''}<//>`}
        ${o.duracao && html`<span class="muted small">${o.duracao} min</span>`}
        ${internamento !== null && html`<span class="muted small">· ${internamento} dias internado</span>`}
      </div>
      <div class="row-meta">
        <${ClavienChip} o=${o} />
        ${evs.map((e) => { const cd = cdEvento(e); return html`<${Chip} tone=${cd && !['I', 'II'].includes(cd) ? 'risk' : 'warn'}>${curtoEvento(e).toLowerCase()}${e.tipo === 'deiscencia' && o.deiscenciaGrau ? ' ISREC ' + o.deiscenciaGrau : ''}${cd ? ' · ' + cd : ''}<//>`; })}
        ${o.reinternamento30 === 'Sim' && html`<${Chip} tone="risk">reinternamento${o.reinternamentoMotivo ? ': ' + o.reinternamentoMotivo.toLowerCase() : ''}<//>`}
        ${o.transfusao === 'Sim' && html`<${Chip} tone="warn">transfusão${o.transfusaoUnidades ? ' ' + o.transfusaoUnidades + ' U' : ''}<//>`}
        ${(o.pcs || []).length > 0 && html`<span class="muted small mono">${pcsTexto(o.pcs)}</span>`}
        ${falta.length > 0 && html`<${Chip} tone="warn">em falta: ${falta.join(', ')}<//>`}
      </div>
    </div>
    <div class="row-actions">
      <${Btn} kind=${falta.length ? 'primary' : 'ghost'} small icon="edit" onClick=${() => abrirRegisto(o.id)}>Registo<//>
      <${PtLinks} processo=${o.processo} />
    </div>
  </li>`;
}

function ReopRow({ r }) {
  return html`<li class="row" key=${r.id}>
    <div class="row-main">
      <${Pt} processo=${r.o.processo} nome=${r.o.nome} />
      <p class="row-dx">${r.cirurgia || 'Reintervenção'}<span class="muted"> · ${r.data ? fmt(r.data, 'dmY') : 'sem data'}${r.data ? ` (dia ${diffDays(r.o.dataCir, r.data)} de pós-operatório)` : ''}</span></p>
      <div class="row-meta">${r.motivo && html`<${Chip} tone="risk">${r.motivo}<//>`}<span class="muted small">após ${r.o.cirurgia} de ${fmt(r.o.dataCir, 'dmy')}</span>${(r.pcs || []).length > 0 && html`<span class="muted small mono">${pcsTexto(r.pcs)}</span>`}</div>
    </div>
    <div class="row-actions"><${Btn} kind="ghost" small icon="edit" onClick=${() => abrirRegisto(r.o.id)}>Registo<//></div>
  </li>`;
}

export function PosOpView() {
  useDB();
  const { q } = useRoute();
  const tab = q.tab || 'registar';
  const [busca, setBusca] = useState('');
  const [periodo, setPeriodo] = useLocal('posop-periodo', '365');
  const [soFalta, setSoFalta] = useLocal('posop-falta', false);
  const pend = D.posOpPendentes();
  const desde = periodo === 'todos' ? '' : addDays(today(), -Number(periodo));
  const ops = list('operados', (o) => (!desde || o.dataCir >= desde) && D.matches(busca, o.processo, o.nome, o.cirurgia, o.diagnostico)).sort((a, b) => b.dataCir.localeCompare(a.dataCir));
  const emFalta = list('operados', (o) => D.registoEmFalta(o).length > 0 && o.dataCir >= addDays(today(), -365));
  const comComp = ops.filter((o) => (o.clavien && o.clavien !== '0') || COMPLICACOES.some((c) => o[c.key]) || o.compOutras);
  const reops = ops.flatMap((o) => (o.reops || []).map((r) => ({ ...r, o })));
  const tabs = [
    { value: 'registar', label: 'Por registar', n: pend.length },
    { value: 'registo', label: 'Registo operatório', n: emFalta.length || null },
    { value: 'complicacoes', label: 'Complicações', n: comComp.length },
    { value: 'reintervencoes', label: 'Reintervenções', n: reops.length }
  ];
  const regRows = soFalta ? ops.filter((o) => D.registoEmFalta(o).length) : ops;
  const exportar = () => {
    if (tab === 'reintervencoes') return exportarReops('Reintervencoes', reops);
    exportarOperados(tab === 'complicacoes' ? 'Complicacoes' : 'Registo operatorio', tab === 'complicacoes' ? comComp : regRows, { histologia: true });
  };
  const filtros = html`<div class="toolbar">
    <${Search} value=${busca} onInput=${setBusca} />
    <${Select} value=${periodo} onChange=${setPeriodo} options=${[{ value: '30', label: 'Últimos 30 dias' }, { value: '90', label: 'Últimos 3 meses' }, { value: '365', label: 'Último ano' }, { value: 'todos', label: 'Todos' }]} />
    ${tab === 'registo' && html`<${Check} checked=${soFalta} onChange=${setSoFalta} label="Só com dados em falta" />`}
    <span class="grow"></span>
    <${ExcelBtn} small onClick=${exportar} />
  </div>`;
  const lista = (rows, Comp, vazio) => (rows.length === 0 ? html`<${Empty} icon="check" title=${vazio} />` : html`<ul class="rows">${rows.map((x) => html`<${Comp} o=${x} r=${x} key=${x.id} />`)}</ul>`);
  return html`<div>
    <${PageHead} title="Pós-operatório" sub="Resultado de cada sala, registo operatório, complicações e reintervenções" />
    <${Tabs} value=${tab} onChange=${(v) => go('posop', { tab: v })} tabs=${tabs} />
    ${tab === 'registar' && html`
      <p class="callout small"><${Icon} name="route" /><span><strong>Operado</strong> passa o doente para o registo de operados (e para Histologia, se pedida) e abre o registo operatório: ASA, procedimento, abordagem, anastomose, estoma e complicações. <strong>Adiado</strong> devolve-o à lista de espera e regista o motivo.</span></p>
      ${pend.length > 0 && html`<div class="toolbar toolbar-end"><${ExcelBtn} small onClick=${() => exportarBloco('Pos-operatorio por registar', pend)} /></div>`}
      ${pend.length === 0 ? html`<${Empty} icon="check" title="Tudo registado">Quando uma sala de bloco passar, os doentes aparecem aqui.<//>` : html`<ul class="rows">${pend.map((e) => html`<${Outcome} e=${e} key=${e.id} />`)}</ul>`}`}
    ${tab === 'registo' && html`${filtros}${lista(regRows, OperadoRow, 'Sem operados neste período')}`}
    ${tab === 'complicacoes' && html`${filtros}${lista(comComp, OperadoRow, 'Sem complicações registadas neste período')}`}
    ${tab === 'reintervencoes' && html`${filtros}${lista(reops, ReopRow, 'Sem reintervenções neste período')}`}
  </div>`;
}
