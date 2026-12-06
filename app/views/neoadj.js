import { html, useState } from '../../vendor/ui.js';
import { list, update, remove, choices, config } from '../store.js';
import { useDB, PageHead, Btn, Pt, Chip, Search, Select, Check, Empty, Icon, toast, PtLinks, InlineText, InlineDate, sendEmail, escapeHtml, confirmDialog } from '../ui/kit.js';
import { fmt, today } from '../dates.js';
import * as D from '../domain.js';
import { pickRgoDate } from './dialogs.js';

function Timeline({ n }) {
  const tl = D.neoadjTimeline(n);
  if (!tl) return html`<p class="muted small">Regista a data de fim da neoadjuvância para calcular as datas seguintes.</p>`;
  const t = today();
  return html`<ol class="timeline">
    <li class="done"><span class="tl-dot"></span><span class="tl-label">Fim</span><strong>${fmt(n.dataFim, 'dm')}</strong></li>
    ${tl.map((s) => html`<li class=${s.data < t ? 'done' : ''}><span class="tl-dot"></span><span class="tl-label">${s.label}</span><strong>${fmt(s.data, 'dm')}${s.ate ? ' – ' + fmt(s.ate, 'dm') : ''}</strong></li>`)}
  </ol>`;
}

function Row({ n }) {
  const pedirConsulta = () => {
    const tl = D.neoadjTimeline(n);
    const consulta = tl?.find((s) => s.label === 'Consulta');
    sendEmail({
      to: D.emailsSecretariado(),
      subject: 'Consulta após neoadjuvância',
      html: `<p>Bom dia,</p><p>Por favor marquem consulta de ${escapeHtml(config().equipa)}${consulta ? ' para <strong>' + escapeHtml(fmt(consulta.data, 'long')) + '</strong>' : ''} ao doente:</p><p>${escapeHtml(n.processo)}, ${escapeHtml(n.nome)}</p><p>Obrigado.</p>`
    });
  };
  const marcarGrupo = async () => {
    const d = await pickRgoDate({ title: 'Discussão após neoadjuvância', nome: `${n.processo} ${n.nome}` });
    if (d) { D.neoadjParaRgo(n.id, d); toast(`Marcado para o grupo de ${fmt(d, 'wd')}.`); }
  };
  return html`<li class="row" key=${n.id}>
    <div class="row-main">
      <${Pt} processo=${n.processo} nome=${n.nome} />
      <p class="row-dx">${n.diagnostico}</p>
      <div class="row-meta"><span class="muted">decidido no grupo de ${fmt(n.dataDecisao, 'dmy')}</span>${n.dataGrupo && html`<${Chip} tone="ok">grupo pós-neoadjuvância ${fmt(n.dataGrupo, 'dm')}<//>`}</div>
      <${Timeline} n=${n} />
      <${InlineText} value=${n.notas} placeholder="Notas (ex.: resposta clínica, toxicidade)" multiline onCommit=${(v) => update('neoadj', n.id, { notas: v })} />
    </div>
    <div class="row-side grid-side">
      <label class="kv"><span>Esquema</span><${Select} value=${n.tipo} onChange=${(v) => update('neoadj', n.id, { tipo: v })} options=${choices('tipoNeoadj')} placeholder="—" /></label>
      <label class="kv"><span>Fim</span><${InlineDate} value=${n.dataFim} onCommit=${(v) => update('neoadj', n.id, { dataFim: v })} /></label>
    </div>
    <div class="row-actions">
      ${n.dataFim && n.tipo !== 'TNT' && html`<${Btn} kind="quiet" small icon="mail" title="Pedir consulta ao secretariado" onClick=${pedirConsulta} />`}
      ${!n.dataGrupo && html`<${Btn} kind="ghost" small icon="group" onClick=${marcarGrupo}>Grupo<//>`}
      <${Btn} kind="quiet" small icon="trash" title="Retirar do seguimento" onClick=${async () => { if (await confirmDialog(`Retirar ${n.nome} do seguimento de neoadjuvância?`, { danger: true, ok: 'Retirar' })) remove('neoadj', n.id); }} />
      <${PtLinks} processo=${n.processo} />
    </div>
  </li>`;
}

export function NeoadjView() {
  useDB();
  const [busca, setBusca] = useState('');
  const [todos, setTodos] = useState(false);
  const rows = list('neoadj', (n) => (todos || !n.dataGrupo) && D.matches(busca, n.processo, n.nome, n.diagnostico))
    .sort((a, b) => (a.dataFim || '9').localeCompare(b.dataFim || '9'));
  const w = config().neoadj;
  return html`<div>
    <${PageHead} title="Neoadjuvância" sub="Doentes em tratamento neoadjuvante até voltarem ao grupo" />
    <div class="toolbar">
      <${Search} value=${busca} onInput=${setBusca} />
      <${Check} checked=${todos} onChange=${setTodos} label="Mostrar também os que já têm grupo marcado" />
      <span class="grow"></span><span class="count">${rows.length}</span>
    </div>
    <p class="callout small"><${Icon} name="clock" /><span>Datas calculadas a partir do fim do tratamento: consulta na semana ${w.consultaSemanas}, reestadiamento na semana ${w.reestadiamentoSemanas}, pré-operatório na semana ${w.preopSemanas}, cirurgia entre as semanas ${w.cirurgiaMinSemanas} e ${w.cirurgiaMaxSemanas}. Em TNT, cirurgia a partir da semana ${w.tntSemanas}. Ajustável em Definições.</span></p>
    ${rows.length === 0 ? html`<${Empty} icon="drop" title="Sem doentes em neoadjuvância">Entram aqui quando a decisão do grupo é neoadjuvância.<//>` : html`<ul class="rows">${rows.map((n) => html`<${Row} n=${n} key=${n.id} />`)}</ul>`}
  </div>`;
}
