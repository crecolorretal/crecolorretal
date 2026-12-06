import { html, useState } from '../../vendor/ui.js';
import { list, update, choices } from '../store.js';
import { useDB, PageHead, Btn, Pt, Chip, Seg, Check, Empty, toast, PtLinks, InlineText } from '../ui/kit.js';
import { fmt, today, diffDays } from '../dates.js';
import * as D from '../domain.js';
import { pickRgoDate } from './dialogs.js';

function Row({ o }) {
  const [pres, setPres] = useState('Não presencial');
  const dias = diffDays(o.dataCir, today());
  const marcar = async () => {
    const d = await pickRgoDate({ title: 'Discutir no grupo em', nome: `${o.processo} ${o.nome}`, initial: D.nextRgo(today(), false) });
    if (!d) return;
    D.histologiaParaRgo(o.id, pres, d);
    toast(`Marcado para o grupo de ${fmt(d, 'wd')}.`);
  };
  return html`<li class=${'row' + (o.histologiaPronta ? ' row-ready' : '')} key=${o.id}>
    <div class="row-main">
      <${Pt} processo=${o.processo} nome=${o.nome} />
      <p class="row-dx">${o.diagnostico}<span class="muted"> — ${o.cirurgia}</span></p>
      <div class="row-meta"><span class="muted">operado a ${fmt(o.dataCir, 'dmy')} · há ${dias} dias</span>${o.oncologico && html`<${Chip} tone="info">oncológico<//>`}</div>
      <${InlineText} value=${o.notas} placeholder="Notas (ex.: resultado preliminar)" multiline onCommit=${(v) => update('operados', o.id, { notas: v })} />
    </div>
    <div class="outcome">
      <${Check} checked=${o.histologiaPronta} onChange=${(v) => update('operados', o.id, { histologiaPronta: v })} label="Resultado disponível" />
      <${Seg} small value=${pres} onChange=${setPres} options=${choices('presencial')} />
      <${Btn} kind="primary" small onClick=${marcar}>Levar ao grupo<//>
      <${Btn} kind="ghost" small onClick=${() => { update('operados', o.id, { histologiaPendente: false }); toast('Passa a seguimento em consulta.'); }}>Seguimento em consulta<//>
    </div>
    <div class="row-actions"><${PtLinks} processo=${o.processo} /></div>
  </li>`;
}

export function HistologiaView() {
  useDB();
  const rows = list('operados', (o) => o.histologiaPendente).sort((a, b) => (b.histologiaPronta - a.histologiaPronta) || a.dataCir.localeCompare(b.dataCir));
  return html`<div>
    <${PageHead} title="Histologia" sub="Operados à espera do resultado anatomopatológico" />
    ${rows.length === 0 ? html`<${Empty} icon="flask" title="Sem histologias pendentes">Os doentes registados como operados com histologia pedida aparecem aqui.<//>` : html`<ul class="rows">${rows.map((o) => html`<${Row} o=${o} key=${o.id} />`)}</ul>`}
  </div>`;
}
