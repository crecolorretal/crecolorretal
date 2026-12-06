import { html, useState } from '../../vendor/ui.js';
import { list, get, choices } from '../store.js';
import { useDB, PageHead, Btn, Pt, Chip, Seg, Select, Input, Empty, Icon, toast, PtLinks } from '../ui/kit.js';
import { fmt, today, diffDays } from '../dates.js';
import * as D from '../domain.js';

function Outcome({ e }) {
  const [res, setRes] = useState('');
  const [hist, setHist] = useState('Sim');
  const [motivo, setMotivo] = useState('');
  const [outro, setOutro] = useState('');
  const sala = D.salaOf(e);
  const gravar = () => {
    if (res === 'Operado') {
      D.registarOperado(e.id, hist === 'Sim');
      toast(hist === 'Sim' ? 'Registado como operado. Fica a aguardar histologia.' : 'Registado como operado.');
    } else {
      if (!motivo) return toast('Escolhe o motivo do adiamento.', 'warn');
      D.registarAdiado(e.id, motivo, outro);
      toast('Adiamento registado. O doente volta à lista de espera.');
    }
  };
  return html`<li class="row" key=${e.id}>
    <div class="row-main">
      <${Pt} processo=${e.processo} nome=${e.nome} sub=${e.idade ? e.idade + ' anos' : ''} />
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

export function PosOpView() {
  useDB();
  const rows = D.posOpPendentes();
  return html`<div>
    <${PageHead} title="Pós-operatório" sub="Doentes de salas que já passaram e cujo resultado ainda não foi registado" />
    <p class="callout small"><${Icon} name="route" /><span><strong>Operado</strong> passa o doente para o registo de operados (e para Histologia, se pedida). <strong>Adiado</strong> devolve-o à lista de espera e regista o motivo para a estatística.</span></p>
    ${rows.length === 0 ? html`<${Empty} icon="check" title="Tudo registado">Quando uma sala de bloco passar, os doentes aparecem aqui.<//>` : html`<ul class="rows">${rows.map((e) => html`<${Outcome} e=${e} key=${e.id} />`)}</ul>`}
  </div>`;
}
