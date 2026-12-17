import { html, useState } from '../../vendor/ui.js';
import { list, get, update, config, choices } from '../store.js';
import { useDB, useRoute, setQuery, go, PageHead, Tabs, Btn, Search, Seg, Pt, Chip, Dot, InlineText, InlineDate, Select, Check, Empty, Icon, openDialog, toast, confirmDialog, RichEditor, RichView, printHtml, printHeader, htmlTable, escapeHtml, sendEmail, copyRich, copyText, PtLinks, Modal, TextArea , DateBox } from '../ui/kit.js';
import { today, fmt, addDays } from '../dates.js';
import * as D from '../domain.js';
import { RgoForm, DecisionDialog, pickRgoDate } from './dialogs.js';
import { ExcelBtn, exportarRgo } from '../listas-excel.js';

const statusTone = { Espera: 'warn', Realizado: 'ok', Cancelado: 'neutral', [D.ESTADO_RGO_ESTUDO]: 'info' };

function ExamChips({ r }) {
  const ex = D.examesTexto(r);
  if (!ex.length) return null;
  const tip = ['tc', 'rmn', 'colono'].filter((k) => r.exames?.[k]).map((k) => `${{ tc: 'TC', rmn: 'RM', colono: 'Colono' }[k]}: pedido ${fmt(r.datasPedido?.[k], 'dm') || '—'}${r.datasExame?.[k] ? ', feito ' + fmt(r.datasExame[k], 'dm') : ''}`).join(' · ');
  return html`<span class="chips" title=${tip}>${ex.map((x) => html`<${Chip} tone="info">${x}<//>`)}</span>`;
}

function PorMarcar({ q }) {
  const filtro = q.f || 'marcar';
  const [busca, setBusca] = useState('');
  const t = today();
  let rows = list('rgo', (r) => {
    if (filtro === 'marcar') return r.status === 'Espera' && (!r.dataGrupo || r.dataGrupo < t);
    if (filtro === 'espera') return r.status === 'Espera';
    return r.status !== 'Cancelado';
  }).filter((r) => D.matches(busca, r.processo, r.nome, r.diagnostico));
  rows.sort((a, b) => (a.dataGrupo || '0').localeCompare(b.dataGrupo || '0') || a.createdAt - b.createdAt);
  const quick = D.rgoOptions(3);
  return html`
    <div class="toolbar">
      <${Seg} value=${filtro} onChange=${(v) => setQuery({ f: v })} options=${[{ value: 'marcar', label: 'Sem data' }, { value: 'espera', label: 'À espera' }, { value: 'todos', label: 'Todos' }]} />
      <${Search} value=${busca} onInput=${setBusca} />
      <span class="count">${rows.length} ${rows.length === 1 ? 'doente' : 'doentes'}</span>
      <${ExcelBtn} small disabled=${!rows.length} onClick=${() => exportarRgo('Grupo - por marcar', rows)} />
    </div>
    ${rows.length === 0 ? html`<${Empty} icon="group" title=${filtro === 'marcar' ? 'Todos os doentes têm data de grupo' : 'Sem doentes'} action=${html`<${Btn} kind="primary" icon="plus" onClick=${() => openDialog(RgoForm)}>Novo doente<//>`}>Os doentes acrescentados aparecem aqui até terem data de reunião.<//>` : html`
    <ul class="rows">
      ${rows.map((r) => html`<li class="row" key=${r.id}>
        <div class="row-main">
          <${Pt} processo=${r.processo} nome=${r.nome} />
          <div class="row-meta"><${Chip}>${r.tipo}<//><span class="muted">pedido ${fmt(new Date(r.createdAt), 'dm')}</span><${ExamChips} r=${r} /></div>
          <p class="row-dx">${r.diagnostico}</p>
          <${InlineText} value=${r.notas} placeholder="Notas" multiline onCommit=${(v) => update('rgo', r.id, { notas: v })} />
        </div>
        <div class="row-side">
          <span class="side-label">Data do grupo</span>
          <${InlineDate} value=${r.dataGrupo} onCommit=${(v) => update('rgo', r.id, { dataGrupo: v, consultaMarcada: false })} />
          <div class="quick">${quick.map((d) => html`<button type="button" class=${'q' + (r.dataGrupo === d ? ' on' : '')} onClick=${() => update('rgo', r.id, { dataGrupo: d, consultaMarcada: false })}>${fmt(d, 'dm')}</button>`)}</div>
        </div>
        <div class="row-actions">
          <${Btn} kind="quiet" small icon="edit" title="Editar" onClick=${() => openDialog(RgoForm, { id: r.id })} />
          <${Btn} kind="quiet" small icon="mail" title="Email sobre este doente" onClick=${() => sendEmail({ subject: `${r.processo}, ${r.nome}`, html: `<p>${escapeHtml(r.processo)}, ${escapeHtml(r.nome)}</p>` })} />
          <${PtLinks} processo=${r.processo} />
        </div>
      </li>`)}
    </ul>`}`;
}

function Reuniao({ q }) {
  const semDecisao = q.semdecisao === '1';
  const data = q.data || D.nextRgo();
  const rows = (semDecisao ? D.rgoSemDecisao() : D.rgoNaData(data)).sort((a, b) => (a.dataGrupo || '').localeCompare(b.dataGrupo || '') || String(a.nome).localeCompare(b.nome));
  const decididos = rows.filter((r) => r.decisao).length;
  const setData = (d) => setQuery({ data: d, semdecisao: '' });

  const remarcar = async (r) => {
    const d = await pickRgoDate({ title: 'Remarcar para', nome: `${r.processo} ${r.nome}` });
    if (d) { update('rgo', r.id, { dataGrupo: d, consultaMarcada: false, historico: `${r.historico ? r.historico + '\n' : ''}Remarcado de ${fmt(r.dataGrupo, 'dmY')} para ${fmt(d, 'dmY')}` }); toast(`Remarcado para ${fmt(d, 'wd')}.`); }
  };
  const desmarcar = async (r) => {
    if (await confirmDialog(`Tirar ${r.nome} da reunião de ${fmt(r.dataGrupo, 'dm')}? Volta para «Por marcar».`, { ok: 'Desmarcar' })) update('rgo', r.id, { dataGrupo: '', consultaMarcada: false });
  };
  const imprimir = () => {
    const body = printHeader('Reunião de grupo oncológico', fmt(data, 'long')) + htmlTable(['Processo', 'Nome', 'Tipo', 'Diagnóstico', 'Decisão'], rows.map((r) => [r.processo, r.nome, r.tipo, r.diagnostico, r.decisao ? `${r.decisao}${r.intuito ? ' (' + r.intuito + ')' : ''}` : '']));
    printHtml(body, { title: `RGO ${fmt(data, 'dmY')}` });
  };
  const email = () => sendEmail({
    to: D.emailsSecretariado(),
    subject: `Consulta de grupo ${fmt(data, 'dm')}`,
    html: `<p>Doentes da reunião de grupo de ${escapeHtml(fmt(data, 'long'))}:</p><ul>${rows.map((r) => `<li>${escapeHtml(r.processo)}, ${escapeHtml(r.nome)}</li>`).join('')}</ul>`
  });

  return html`
    <div class="toolbar">
      ${!semDecisao && html`<div class="date-nav">
        <${Btn} kind="quiet" small icon="left" title="Semana anterior" onClick=${() => setData(addDays(data, -7))} />
        <${DateBox} value=${data} onChange=${(v) => v && setData(v)} />
        <${Btn} kind="quiet" small icon="right" title="Semana seguinte" onClick=${() => setData(addDays(data, 7))} />
        ${data !== D.nextRgo() && html`<${Btn} kind="ghost" small onClick=${() => setQuery({ data: '' })}>Próxima reunião<//>`}
      </div>`}
      <${Check} checked=${semDecisao} onChange=${(v) => setQuery({ semdecisao: v ? '1' : '' })} label=${`Sem decisão registada (${D.rgoSemDecisao().length})`} />
      ${!semDecisao && html`<${Btn} kind="ghost" small icon="plus" onClick=${() => openDialog(RgoForm, { preset: { dataGrupo: data } })}>${data < today() ? 'Acrescentar doente discutido' : 'Acrescentar doente'}<//>`}
      <span class="grow"></span>
      <span class="count">${rows.length} doentes · ${decididos} decididos</span>
      ${!semDecisao && rows.length > 0 && html`<${Btn} kind="ghost" small icon="print" onClick=${imprimir}>Imprimir<//><${Btn} kind="ghost" small icon="mail" onClick=${email}>Enviar ao secretariado<//>`}
      <${ExcelBtn} small disabled=${!rows.length} onClick=${() => exportarRgo(semDecisao ? 'Grupo - sem decisao' : 'Grupo ' + data, rows)} />
    </div>
    ${!semDecisao && data < today() && html`<p class="callout small"><${Icon} name="undo" /><span>Reunião que já passou. Para registar o que foi decidido, usa «Acrescentar doente discutido»: ao guardar, registas logo a decisão.</span></p>`}
    ${rows.length === 0 ? html`<${Empty} icon="group" title=${semDecisao ? 'Todas as decisões estão registadas' : `Sem doentes para ${fmt(data, 'long')}`}>${semDecisao ? '' : data < today() ? 'Acrescenta os doentes que foram discutidos nesta reunião.' : 'Marca doentes em «Por marcar».'}<//>` : html`
    <ul class="rows">
      ${rows.map((r) => html`<li class=${'row' + (r.decisao ? ' row-done' : '')} key=${r.id}>
        <div class="row-main">
          <${Pt} processo=${r.processo} nome=${r.nome} sub=${semDecisao ? 'grupo de ' + fmt(r.dataGrupo, 'dm') : ''} />
          <div class="row-meta"><${Chip}>${r.tipo}<//><${ExamChips} r=${r} />${r.consultaMarcada && html`<${Dot} tone="ok">consulta marcada pelo secretariado<//>`}</div>
          <p class="row-dx">${r.diagnostico}</p>
          <${InlineText} value=${r.notas} placeholder="Notas" multiline onCommit=${(v) => update('rgo', r.id, { notas: v })} />
        </div>
        <div class="row-side">
          ${r.decisao ? html`<button type="button" class="decision" onClick=${() => openDialog(DecisionDialog, { id: r.id })}><${Icon} name="check" size=${16} /><span><strong>${r.decisao}</strong>${r.intuito && html`<small>${r.intuito}</small>`}</span></button>`
            : html`<${Btn} kind="primary" small onClick=${() => openDialog(DecisionDialog, { id: r.id })}>Registar decisão<//>`}
          <${Check} checked=${r.relatorioFeito} onChange=${(v) => update('rgo', r.id, { relatorioFeito: v })} label="Relatório feito" />
        </div>
        <div class="row-actions">
          <${Btn} kind="quiet" small icon="note" title="Relatório do grupo" onClick=${() => go('rgo/relatorio/' + r.id)} />
          <${Btn} kind="quiet" small icon="calendar" title="Remarcar" onClick=${() => remarcar(r)} />
          <${Btn} kind="quiet" small icon="undo" title="Desmarcar" onClick=${() => desmarcar(r)} />
          <${Btn} kind="quiet" small icon="edit" title="Editar" onClick=${() => openDialog(RgoForm, { id: r.id })} />
          <${PtLinks} processo=${r.processo} />
        </div>
      </li>`)}
    </ul>`}`;
}

function Historico() {
  const [busca, setBusca] = useState('');
  const [estado, setEstado] = useState('');
  const rows = list('rgo', (r) => (!estado || r.status === estado) && D.matches(busca, r.processo, r.nome, r.diagnostico, r.decisao))
    .sort((a, b) => (b.dataGrupo || '').localeCompare(a.dataGrupo || ''));
  const shown = rows.slice(0, 200);
  return html`
    <div class="toolbar">
      <${Search} value=${busca} onInput=${setBusca} />
      <${Select} value=${estado} onChange=${setEstado} options=${['Espera', D.ESTADO_RGO_ESTUDO, 'Realizado', 'Cancelado']} placeholder="Todos os estados" />
      <span class="count">${rows.length} registos${rows.length > 200 ? ' (a mostrar 200)' : ''}</span>
      <${ExcelBtn} small disabled=${!rows.length} onClick=${() => exportarRgo('Grupo - historico', rows)} />
    </div>
    <div class="table-wrap"><table class="table">
      <thead><tr><th>Doente</th><th>Diagnóstico</th><th>Tipo</th><th>Grupo</th><th>Estado</th><th>Decisão</th><th></th></tr></thead>
      <tbody>${shown.map((r) => html`<tr key=${r.id}>
        <td><${Pt} processo=${r.processo} nome=${r.nome} /></td>
        <td>${r.diagnostico}${r.historico && html`<div class="hist-mini">${r.historico.split('\n').map((l) => html`<span>${l}</span>`)}</div>`}</td>
        <td>${r.tipo}</td><td class="nowrap">${fmt(r.dataGrupo, 'dmy')}</td>
        <td><${Dot} tone=${statusTone[r.status] || 'neutral'}>${r.status}<//></td>
        <td>${r.decisao}${r.intuito && html`<small class="muted"> · ${r.intuito}</small>`}</td>
        <td class="nowrap"><${Btn} kind="quiet" small icon="note" title="Relatório" onClick=${() => go('rgo/relatorio/' + r.id)} /><${Btn} kind="quiet" small icon="edit" title="Editar" onClick=${() => openDialog(RgoForm, { id: r.id })} /></td>
      </tr>`)}</tbody>
    </table></div>`;
}

function Formatter({ close }) {
  const [t, setT] = useState('');
  const out = t.replace(/\r?\n/g, ' ').replace(/\s{2,}/g, ' ').trim();
  return html`<${Modal} title="Tirar quebras de linha" size="md" onClose=${() => close()} footer=${html`<${Btn} kind="ghost" onClick=${() => close()}>Fechar<//><${Btn} kind="primary" icon="copy" disabled=${!out} onClick=${async () => { await copyText(out); toast('Texto copiado.'); close(); }}>Copiar texto limpo<//>`}>
    <p class="muted small">Cola aqui texto copiado de um PDF (ex.: relatório de imagem). As quebras de linha são removidas e o texto fica pronto a colar.</p>
    <${TextArea} value=${t} onInput=${setT} rows=${8} />
  <//>`;
}

function Relatorio({ id }) {
  const r = get('rgo', id);
  const [txt, setTxt] = useState(r?.relatorio || '');
  const [dirty, setDirty] = useState(false);
  if (!r) return html`<${Empty} title="Registo não encontrado" />`;
  const save = () => { update('rgo', id, { relatorio: txt }); setDirty(false); toast('Relatório guardado.'); };
  const imprimir = () => printHtml(printHeader('Relatório de reunião de grupo oncológico', `${r.processo} · ${r.nome} · ${fmt(r.dataGrupo, 'longY')}`) + `<div class="rich">${txt}</div>` + (r.decisao ? `<p><strong>Decisão:</strong> ${escapeHtml(r.decisao)}${r.intuito ? ' (' + escapeHtml(r.intuito) + ')' : ''}</p>` : ''), { title: `Relatório RGO ${r.processo}` });
  return html`<div class="report">
    <${PageHead} title="Relatório do grupo" sub=${`${r.processo} · ${r.nome} · ${r.dataGrupo ? fmt(r.dataGrupo, 'long') : 'sem data'}`}>
      <${Btn} kind="ghost" icon="left" onClick=${() => history.back()}>Voltar<//>
      <${Btn} kind="ghost" icon="swap" onClick=${() => openDialog(Formatter)}>Limpar texto colado<//>
      <${Btn} kind="ghost" icon="copy" onClick=${async () => { await copyRich(txt); toast('Relatório copiado.'); }}>Copiar<//>
      <${Btn} kind="ghost" icon="print" onClick=${imprimir}>Imprimir<//>
      <${Btn} kind="primary" icon="check" onClick=${save} disabled=${!dirty}>${dirty ? 'Guardar' : 'Guardado'}<//>
    <//>
    <div class="report-grid">
      <div><${RichEditor} value=${txt} onChange=${(v) => { setTxt(v); setDirty(true); }} minHeight=${380} placeholder="Resumo clínico, estadiamento, discussão…" /></div>
      <aside class="panel report-side">
        <dl class="facts">
          <dt>Diagnóstico</dt><dd>${r.diagnostico || '—'}</dd>
          <dt>Tipo</dt><dd>${r.tipo}</dd>
          <dt>Exames</dt><dd>${D.examesTexto(r).join(', ') || '—'}</dd>
          <dt>Decisão</dt><dd>${r.decisao ? `${r.decisao}${r.intuito ? ' · ' + r.intuito : ''}` : 'Por registar'}</dd>
          ${r.historico && html`<dt>Histórico</dt><dd><pre class="hist">${r.historico}</pre></dd>`}
        </dl>
        <${Btn} kind=${r.decisao ? 'ghost' : 'primary'} onClick=${() => openDialog(DecisionDialog, { id })}>${r.decisao ? 'Alterar decisão' : 'Registar decisão'}<//>
        <${Check} checked=${r.relatorioFeito} onChange=${(v) => update('rgo', id, { relatorioFeito: v })} label="Relatório feito no processo" />
        <${PtLinks} processo=${r.processo} />
      </aside>
    </div>
  </div>`;
}

export function RgoView({ parts }) {
  useDB();
  const { q } = useRoute();
  if (parts[0] === 'relatorio') return html`<${Relatorio} id=${parts[1]} />`;
  const tab = q.tab || (q.semdecisao ? 'reuniao' : 'marcar');
  const prox = D.nextRgo();
  return html`<div>
    <${PageHead} title="Reunião de grupo oncológico" sub=${`Próxima reunião: ${fmt(prox, 'long')}`}>
      <${Btn} kind="primary" icon="plus" onClick=${() => openDialog(RgoForm)}>Novo doente<//>
    <//>
    <${Tabs} value=${tab} onChange=${(v) => go('rgo', { tab: v })} tabs=${[
      { value: 'marcar', label: 'Por marcar', n: D.rgoPorMarcar().length },
      { value: 'reuniao', label: 'Reunião', n: D.rgoNaData(prox).length },
      { value: 'historico', label: 'Histórico' }
    ]} />
    ${tab === 'marcar' && html`<${PorMarcar} q=${q} />`}
    ${tab === 'reuniao' && html`<${Reuniao} q=${q} />`}
    ${tab === 'historico' && html`<${Historico} />`}
  </div>`;
}
