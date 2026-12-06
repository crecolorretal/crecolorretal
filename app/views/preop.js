import { html, useState } from '../../vendor/ui.js';
import { list, get, update, config } from '../store.js';
import { useDB, useRoute, setQuery, go, PageHead, Btn, Pt, Chip, Dot, InlineText, Check, Empty, Icon, openDialog, toast, printHtml, printHeader, htmlTable, escapeHtml, sendEmail, PtLinks, Modal, RichEditor , DateBox } from '../ui/kit.js';
import { today, fmt, addDays } from '../dates.js';
import * as D from '../domain.js';
import { ListaForm, openPreOp, pickSala } from './dialogs.js';

export function InfoDomicilioDialog({ close, id }) {
  const e = get('lista', id);
  const [txt, setTxt] = useState(config().infoDomicilio);
  const sala = D.salaOf(e);
  const imprimir = () => {
    const c = config();
    const body = `${printHeader('Informação para o doente')}
      <p class="pt-name"><strong>${escapeHtml(e.nome)}</strong> · processo ${escapeHtml(e.processo)}</p>
      ${sala ? `<p class="callout-print">Cirurgia programada para <strong>${escapeHtml(fmt(sala.data, 'long'))}</strong>.</p>` : ''}
      <div class="rich">${txt}</div>
      ${c.prepIntestinalUrl ? `<p class="small">Folheto de preparação intestinal: ${escapeHtml(c.prepIntestinalUrl)}</p>` : ''}`;
    printHtml(body, { title: `Informação ${e.processo}` });
    close(true);
  };
  return html`<${Modal} title="Informação para levar para casa" size="lg" onClose=${() => close(false)} footer=${html`
      <span class="foot-note">As alterações aqui valem só para esta impressão. O texto base edita-se em Definições.</span>
      <${Btn} kind="ghost" onClick=${() => close(false)}>Cancelar<//><${Btn} kind="primary" icon="print" onClick=${imprimir}>Imprimir<//>`}>
    <p class="dialog-pt"><strong>${e.processo}</strong> ${e.nome}${sala ? html` · bloco ${fmt(sala.data, 'wd')}` : ''}</p>
    <${RichEditor} value=${txt} onChange=${setTxt} minHeight=${260} />
  <//>`;
}

export function PreOpView() {
  useDB();
  const { q } = useRoute();
  const data = q.data || D.nextPreop();
  const rows = D.preOpNaData(data).sort((a, b) => (D.salaOf(a)?.data || '9').localeCompare(D.salaOf(b)?.data || '9'));
  const futuras = D.preOpDatasFuturas();
  const c = config();
  const imprimir = () => printHtml(printHeader('Consulta de pré-operatório', fmt(data, 'long')) + htmlTable(['Processo', 'Nome', 'Diagnóstico', 'Cirurgia', 'Bloco', 'Estomaterapia', 'Alerta', 'Notas'], rows.map((e) => [e.processo, e.nome, e.diagnostico, e.cirurgia, fmt(D.salaOf(e)?.data, 'dm'), e.estomaterapia ? 'Sim' : '', e.alerta, e.notas])), { title: `Pré-op ${fmt(data, 'dmY')}` });
  const email = () => sendEmail({
    to: D.emailsSecretariado(),
    subject: `Consulta de pré-operatório ${fmt(data, 'dm')}`,
    html: `<p>Consulta de pré-operatório de ${escapeHtml(fmt(data, 'long'))}:</p>` + htmlTable(['Processo', 'Nome', 'Data do bloco', 'Estomaterapia'], rows.map((e) => [e.processo, e.nome, fmt(D.salaOf(e)?.data, 'dm'), e.estomaterapia ? 'Sim' : '']))
  });
  return html`<div>
    <${PageHead} title="Pré-operatório" sub=${fmt(data, 'long')}>
      ${c.prepIntestinalUrl && html`<a class="btn btn-ghost" href=${c.prepIntestinalUrl} target="_blank" rel="noopener noreferrer"><${Icon} name="link" /><span>Preparação intestinal</span></a>`}
      <${Btn} kind="ghost" icon="print" onClick=${imprimir} disabled=${!rows.length}>Imprimir<//>
      <${Btn} kind="ghost" icon="mail" onClick=${email} disabled=${!rows.length}>Enviar ao secretariado<//>
    <//>
    <div class="toolbar">
      <div class="date-nav">
        <${Btn} kind="quiet" small icon="left" title="Semana anterior" onClick=${() => setQuery({ data: addDays(data, -7) })} />
        <${DateBox} value=${data} onChange=${(v) => v && setQuery({ data: v })} />
        <${Btn} kind="quiet" small icon="right" title="Semana seguinte" onClick=${() => setQuery({ data: addDays(data, 7) })} />
      </div>
      <div class="quick">${futuras.slice(0, 6).map((f) => html`<button type="button" class=${'q' + (f.data === data ? ' on' : '')} onClick=${() => setQuery({ data: f.data })}>${fmt(f.data, 'dm')} <b>${f.n}</b></button>`)}</div>
      <span class="grow"></span><span class="count">${rows.length} ${rows.length === 1 ? 'doente' : 'doentes'}</span>
    </div>
    ${rows.length === 0 ? html`<${Empty} icon="clipboard" title="Sem doentes para este dia">Marca o pré-operatório a partir da lista de espera ou da decisão do grupo.<//>` : html`
    <ul class="rows">${rows.map((e) => {
      const sala = D.salaOf(e);
      return html`<li class="row" key=${e.id}>
        <div class="row-main">
          <${Pt} processo=${e.processo} nome=${e.nome} sub=${e.idade ? e.idade + ' anos' : ''} />
          <p class="row-dx">${e.diagnostico}<span class="muted"> — ${e.cirurgia || 'cirurgia por definir'}</span></p>
          <div class="row-meta">
            <${Check} checked=${e.estomaterapia} onChange=${(v) => update('lista', e.id, { estomaterapia: v })} label="Consulta de estomaterapia" />
            ${e.preOpMarcado ? html`<${Dot} tone="ok">consulta marcada<//>` : html`<${Dot} tone="warn">secretariado por marcar<//>`}
            ${e.estomaterapia && (e.estomaMarcado ? html`<${Dot} tone="ok">estomaterapia marcada<//>` : html`<${Dot} tone="warn">estomaterapia por marcar<//>`)}
          </div>
          <div class="two-inline">
            <${InlineText} value=${e.alerta} placeholder="Alerta (ex.: anticoagulado)" onCommit=${(v) => update('lista', e.id, { alerta: v })} className="alert-input" />
            <${InlineText} value=${e.notas} placeholder="Notas" multiline onCommit=${(v) => update('lista', e.id, { notas: v })} />
          </div>
        </div>
        <div class="row-side grid-side">
          <div class="kv"><span>Bloco</span>${sala ? html`<a class="kv-btn" href=${'#/bloco?sala=' + sala.id}>${fmt(sala.data, 'wd')}</a>` : html`<button type="button" class="kv-btn add" onClick=${async () => { const s = await pickSala(e.id); if (s) { D.marcarBloco(e.id, s); toast('Doente marcado no bloco.'); } }}>marcar</button>`}</div>
          <div class="kv"><span>LIC</span><strong>${fmt(e.dataLIC, 'dmy')}</strong></div>
        </div>
        <div class="row-actions">
          <${Btn} kind="quiet" small icon="print" title="Informação para casa" onClick=${() => openDialog(InfoDomicilioDialog, { id: e.id })} />
          <${Btn} kind="quiet" small icon="calendar" title="Remarcar pré-operatório" onClick=${() => openPreOp(e.id)} />
          <${Btn} kind="quiet" small icon="edit" title="Dados do doente" onClick=${() => openDialog(ListaForm, { id: e.id })} />
          <${PtLinks} processo=${e.processo} />
        </div>
      </li>`;
    })}</ul>`}
  </div>`;
}
