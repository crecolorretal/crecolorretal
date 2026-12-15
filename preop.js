import { html, useState } from '../../vendor/ui.js';
import { get, update, config } from '../store.js';
import { useDB, useRoute, setQuery, PageHead, Btn, Pt, Chip, Seg, InlineText, Check, Empty, Icon, openDialog, printHtml, printHeader, htmlTable, escapeHtml, sendEmail, PtLinks, Modal, RichEditor, Search } from '../ui/kit.js';
import { today, fmt, diffDays } from '../dates.js';
import * as D from '../domain.js';
import { ListaForm } from './dialogs.js';
import { ExcelBtn, exportarBloco } from '../listas-excel.js';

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

// As quatro verificações do pré-operatório (consentimento, análises com coagulação, ECG, RX tórax).
export function PreopChecks({ e, compact }) {
  return html`<div class=${'preop-checks' + (compact ? ' compact' : '')}>
    ${D.PREOP_ITENS.map((i) => html`<span class=${'pchk' + (e[i.key] ? ' done' : '')}>
      <${Check} checked=${!!e[i.key]} onChange=${(v) => D.marcarPreop(e, i.key, v)} label=${compact ? i.curto : i.label} title=${e[i.key] ? `Assinalado a ${fmt(e[i.key], 'dmY')}` : 'Por fazer'} />
      ${!compact && e[i.key] && html`<small>${fmt(e[i.key], 'dm')}</small>`}
    </span>`)}
  </div>`;
}

export function PreOpView() {
  useDB();
  const { q } = useRoute();
  const [busca, setBusca] = useState('');
  const filtro = q.f || 'todos';
  const semanas = Number(config().preopSemanas) || 4;
  const todos = D.doentesPreop();
  const rows = todos.filter((e) => (filtro === 'pendentes' ? !D.preopEstado(e).pronto : true) && D.matches(busca, e.processo, e.nome, e.diagnostico, e.cirurgia));
  const prontos = todos.filter((e) => D.preopEstado(e).pronto).length;
  const t = today();

  // agrupado por dia de bloco
  const grupos = [];
  for (const e of rows) {
    const s = D.salaOf(e);
    let g = grupos.find((x) => x.data === s.data);
    if (!g) grupos.push((g = { data: s.data, itens: [] }));
    g.itens.push(e);
  }

  const tabela = (lst) => htmlTable(['Bloco', 'Processo', 'Nome', 'Cirurgia', ...D.PREOP_ITENS.map((i) => i.curto), 'Alerta'],
    lst.map((e) => [fmt(D.salaOf(e).data, 'dm'), e.processo, e.nome, e.cirurgia || e.diagnostico, ...D.PREOP_ITENS.map((i) => (e[i.key] ? '✓' : '—')), e.alerta]));
  const imprimir = () => printHtml(printHeader('Pré-operatório', `Doentes com bloco até ${fmt(D.fimJanelaPreop(), 'longY')}`) + tabela(rows), { title: 'Pré-operatório' });
  const email = () => {
    const falta = rows.filter((e) => !D.preopEstado(e).pronto);
    sendEmail({
      to: D.emailsSecretariado(),
      subject: `Pré-operatório – pendentes até ${fmt(D.fimJanelaPreop(), 'dm')}`,
      html: `<p>Doentes com bloco nas próximas ${semanas} semanas e pré-operatório por completar:</p>` + tabela(falta)
    });
  };

  return html`<div>
    <${PageHead} title="Pré-operatório" sub=${`Doentes com bloco marcado nas próximas ${semanas} semanas`}>
      <${Btn} kind="ghost" icon="print" onClick=${imprimir} disabled=${!rows.length}>Imprimir<//>
      <${Btn} kind="ghost" icon="mail" onClick=${email} disabled=${!todos.length || prontos === todos.length}>Enviar pendentes ao secretariado<//>
      <${ExcelBtn} disabled=${!rows.length} onClick=${() => exportarBloco('Pre-operatorio', rows)} />
    <//>
    <div class="stats-row">
      <button type="button" class=${'stat' + (filtro === 'todos' ? ' on' : '')} onClick=${() => setQuery({ f: '' })}><strong>${todos.length}</strong><span>com bloco nas próximas ${semanas} semanas</span></button>
      <button type="button" class=${'stat' + (filtro === 'pendentes' ? ' on' : '')} onClick=${() => setQuery({ f: 'pendentes' })}><strong>${todos.length - prontos}</strong><span>com o pré-operatório por completar</span></button>
      <div class="stat"><strong>${prontos}</strong><span>prontos</span></div>
    </div>
    <div class="toolbar">
      <${Seg} value=${filtro} onChange=${(v) => setQuery({ f: v === 'todos' ? '' : v })} options=${[{ value: 'todos', label: 'Todos' }, { value: 'pendentes', label: 'Só por completar' }]} />
      <${Search} value=${busca} onInput=${setBusca} />
    </div>
    ${rows.length === 0 ? html`<${Empty} icon="clipboard" title=${filtro === 'pendentes' && todos.length ? 'Todos os doentes têm o pré-operatório completo' : `Sem doentes com bloco nas próximas ${semanas} semanas`}>Os doentes aparecem aqui quando são marcados numa sala de bloco.<//>` : grupos.map((g) => {
      const dias = diffDays(t, g.data);
      return html`<section class="preop-day" key=${g.data}>
        <h2 class="group-title">${fmt(g.data, 'long')} <span class=${'muted' + (dias <= 7 ? ' soon' : '')}>· ${dias === 0 ? 'hoje' : dias === 1 ? 'amanhã' : `daqui a ${dias} dias`}</span></h2>
        <ul class="rows">${g.itens.map((e) => {
          const st = D.preopEstado(e);
          const urgente = !st.pronto && dias <= 7;
          return html`<li class=${'row' + (urgente ? ' row-risk' : st.pronto ? ' row-ready' : '')} key=${e.id}>
            <div class="row-main">
              <${Pt} processo=${e.processo} nome=${e.nome} sub=${e.idade ? e.idade + ' anos' : ''} />
              <p class="row-dx">${e.diagnostico}<span class="muted"> — ${e.cirurgia || 'cirurgia por definir'}</span></p>
              <div class="row-meta"><span class="muted">${D.salaLabel(D.salaOf(e))}</span>${e.tipoAdmissao && html`<${Chip}>${e.tipoAdmissao.toLowerCase()}<//>`}${e.estomaterapia && html`<${Chip}>estomaterapia<//>`}</div>
              <${PreopChecks} e=${e} />
              <div class="two-inline">
                <${InlineText} value=${e.alerta} placeholder="Alerta (ex.: anticoagulado)" onCommit=${(v) => update('lista', e.id, { alerta: v })} className="alert-input" />
                <${InlineText} value=${e.notas} placeholder="Notas" multiline onCommit=${(v) => update('lista', e.id, { notas: v })} />
              </div>
            </div>
            <div class="row-side">
              <span class=${'preop-count' + (st.pronto ? ' ok' : urgente ? ' risk' : '')}>${st.pronto ? 'Pronto' : `${st.feitos}/${st.total}`}</span>
              ${!st.pronto && html`<span class="small muted">falta: ${st.faltam.map((i) => i.curto).join(', ')}</span>`}
            </div>
            <div class="row-actions">
              <${Btn} kind="quiet" small icon="print" title="Informação para casa" onClick=${() => openDialog(InfoDomicilioDialog, { id: e.id })} />
              <${Btn} kind="quiet" small icon="edit" title="Dados do doente" onClick=${() => openDialog(ListaForm, { id: e.id })} />
              <${PtLinks} processo=${e.processo} />
            </div>
          </li>`;
        })}</ul>
      </section>`;
    })}
  </div>`;
}
