import { html, useState, useEffect } from '../../vendor/ui.js';
import { list, get, insert, update, remove, config, choices } from '../store.js';
import { useDB, useRoute, setQuery, go, PageHead, Tabs, Btn, Search, Seg, Pt, Chip, Dot, InlineText, InlineDate, Select, Check, Empty, Icon, openDialog, toast, confirmDialog, RichEditor, RichView, printHtml, printHeader, htmlTable, escapeHtml, sendEmail, copyRich, copyText, PtLinks, Modal, TextArea , DateBox, MonthCalendar, Field, Input, DateInput, useLocal } from '../ui/kit.js';
import { today, fmt, addDays, weekday, nextWeekday } from '../dates.js';
import * as D from '../domain.js';
import { RgoForm, DecisionDialog, pickRgoDate, avisoDiaRod } from './dialogs.js';
import { ExcelBtn, exportarRgo } from '../listas-excel.js';
import { getAccount } from '../onedrive.js';

const statusTone = { Espera: 'warn', Realizado: 'ok', Cancelado: 'neutral', [D.ESTADO_RGO_ESTUDO]: 'info' };

// ── Envio das decisões do dia (secretariado e especialistas) ────────────────
export async function enviarDecisoesRod(data, rows) {
  if (!rows.length) return;
  const linhas = rows.map((r) => [r.processo, r.nome, r.tipo || '', r.decisao || '', r.intuito || '', r.notas || '']);
  const ok = await sendEmail({
    to: D.emailsDecisoes(getAccount()?.username),
    subject: `Decisões da reunião de grupo de ${fmt(data, 'dmY')}`,
    html: `<p>Decisões da reunião de grupo oncológico de ${escapeHtml(fmt(data, 'long'))}:</p>${htmlTable(['Processo', 'Nome', 'Tipo', 'Decisão', 'Intuito', 'Notas'], linhas)}`
  });
  if (!ok) return;
  const quando = new Date().toISOString();
  for (const r of rows) update('rgo', r.id, { decisaoEnviada: quando });
  toast(`${rows.length === 1 ? 'Decisão enviada' : rows.length + ' decisões enviadas'}.`);
}

// ── Dias de reunião (calendário, como as salas do bloco) ────────────────────
const REPETIR = [0, 1, 2, 3, 4, 5, 7, 11, 25, 51];
export function RodForm({ close, id, data }) {
  const cur = id ? get('reunioes', id) : null;
  const ultima = list('reunioes').sort((a, b) => b.data.localeCompare(a.data))[0];
  const rc = config().rod || {};
  const [f, setF] = useState(cur ? { ...cur } : { data: data || D.nextRgo() || today(), hora: rc.hora || ultima?.hora || '', local: rc.local || ultima?.local || '', notas: '' });
  const [repetir, setRepetir] = useState(0);
  const s = (k) => (v) => setF({ ...f, [k]: v });
  const doentes = cur ? D.rgoNaData(cur.data) : [];
  const save = async () => {
    if (!f.data) return toast('Escolhe a data.', 'warn');
    const outra = list('reunioes', (r) => r.data === f.data && r.id !== id)[0];
    if (outra) return toast(`Já há uma reunião marcada a ${fmt(f.data, 'dmY')}.`, 'warn');
    if (cur) {
      if (cur.data !== f.data && doentes.length && !(await confirmDialog(`Mudar a reunião de ${fmt(cur.data, 'dm')} para ${fmt(f.data, 'dm')}? Os ${doentes.length} doentes marcados mudam também.`, { ok: 'Mudar a reunião' }))) return;
      update('reunioes', id, f);
      if (cur.data !== f.data) for (const r of doentes) update('rgo', r.id, { dataGrupo: f.data, consultaMarcada: false, historico: `${r.historico ? r.historico + '\n' : ''}Reunião mudada de ${fmt(cur.data, 'dmY')} para ${fmt(f.data, 'dmY')}` });
      toast('Reunião atualizada.');
    } else {
      let n = 0;
      for (let i = 0; i <= repetir; i++) {
        const d = addDays(f.data, i * 7);
        if (D.rodDoDia(d)) continue;
        insert('reunioes', { ...f, data: d }); n++;
      }
      toast(n === 1 ? 'Reunião marcada.' : `${n} reuniões marcadas.`);
    }
    close(true);
  };
  const del = async () => {
    const msg = doentes.length ? `Há ${doentes.length} ${doentes.length === 1 ? 'doente marcado' : 'doentes marcados'} para esta reunião. Ao apagá-la, ${doentes.length === 1 ? 'passa' : 'passam'} para «Por marcar».` : 'Apagar esta reunião do calendário?';
    if (!(await confirmDialog(msg, { ok: 'Apagar a reunião', danger: true }))) return;
    for (const r of doentes) if (!r.decisao) update('rgo', r.id, { dataGrupo: '', consultaMarcada: false });
    remove('reunioes', id);
    close(true);
  };
  return html`<${Modal} title=${cur ? 'Editar reunião de grupo' : 'Marcar reunião de grupo'} size="md" onClose=${() => close(false)} footer=${html`
      ${cur && html`<${Btn} kind="danger-quiet" icon="trash" onClick=${del}>Apagar<//>`}<span class="grow"></span>
      <${Btn} kind="ghost" onClick=${() => close(false)}>Cancelar<//><${Btn} kind="primary" onClick=${save}>Guardar<//>`}>
    <div class="form-grid">
      <${Field} label="Data" hint=${f.data ? fmt(f.data, 'wdname') + (D.feriado(f.data) ? ' · feriado: ' + D.feriado(f.data) : '') : ''}><${DateInput} value=${f.data} onChange=${s('data')} /><//>
      <${Field} label="Hora"><${Input} value=${f.hora} onInput=${s('hora')} placeholder="ex.: 14:00" /><//>
      <${Field} label="Local"><${Input} value=${f.local} onInput=${s('local')} /><//>
      ${cur?.auto && html`<p class="muted small field-wide">Reunião marcada automaticamente. Se a apagares (feriado local, tolerância de ponto, congresso), não volta a ser criada.</p>`}
      ${!cur && html`<${Field} label="Repetir nas semanas seguintes"><${Select} value=${String(repetir)} onChange=${(v) => setRepetir(Number(v))} options=${REPETIR.map((n) => ({ value: String(n), label: n ? `+${n} ${n === 1 ? 'semana' : 'semanas'}${f.data ? ' (até ' + fmt(addDays(f.data, n * 7), 'dmY') + ')' : ''}` : 'Não repetir' }))} /><//>`}
      <${Field} label="Notas" wide><${TextArea} value=${f.notas} onInput=${s('notas')} rows=${2} placeholder="ex.: reunião conjunta com Oncologia" /><//>
    </div>
  <//>`;
}

function Calendario({ q }) {
  const cal = D.calendarioRod();
  const rc = config().rod || {};
  const [month, setMonth] = useState(q.dia || D.nextRgo() || today());
  const [dia, setDia] = useState(q.dia || D.nextRgo() || today());
  useEffect(() => { if (q.dia) { setDia(q.dia); setMonth(q.dia); } }, [q.dia]);
  const marks = {};
  for (const r of list('reunioes')) { const l = D.lotacaoRod(r.data); marks[r.data] = { n: l.n, tone: l.cheia ? 'cheia' : '' }; }
  if (cal) for (const r of list('rgo', (x) => x.dataGrupo && x.status !== 'Cancelado' && !x.decisao)) if (!marks[r.dataGrupo]) marks[r.dataGrupo] = { n: D.rgoNaData(r.dataGrupo).length, tone: 'sem' };
  const rod = D.rodDoDia(dia);
  const doentes = D.rgoNaData(dia).sort((a, b) => String(a.nome).localeCompare(b.nome));
  const lot = D.lotacaoRod(dia);
  const proximas = D.reunioesDesde(today(), 8);
  const dw = fmt(D.nextRgo() || today(), 'wdname');
  const semReuniao = cal ? [...new Set(list('rgo', (x) => x.dataGrupo && x.dataGrupo >= today() && x.status === 'Espera' && !D.rodDoDia(x.dataGrupo)).map((x) => x.dataGrupo))].sort() : [];
  return html`
    ${rc.automatico ? html`<p class="callout small"><${Icon} name="calendar" /><span>As reuniões marcam-se sozinhas: todas as ${fmt(nextWeekday(Number(rc.weekday ?? 5), today()), 'wdname')}s${rc.hora ? ' às ' + rc.hora : ''}, exceto feriados, até um ano à frente. Para tirar uma reunião (tolerância de ponto, congresso), abre-a e apaga-a: não volta a ser criada. Os doentes marcam-se em «Por marcar».</span></p>`
      : !cal && html`<div class="callout"><${Icon} name="calendar" /><span>Ainda não há dias de reunião no calendário: a app usa todas as semanas o dia definido em Definições (${dw}).</span>
      <${Btn} kind="primary" small icon="plus" onClick=${() => openDialog(RodForm, { data: D.nextRgo() })}>Marcar reuniões<//></div>`}
    ${semReuniao.length > 0 && html`<p class="callout callout-warn small"><${Icon} name="alert" /><span>Há doentes marcados para dias sem reunião: ${semReuniao.map((d) => fmt(d, 'dm') + (D.feriado(d) ? ' (' + D.feriado(d) + ')' : '')).join(', ')}.</span><${Btn} kind="ghost" small onClick=${() => { const n = D.corrigirDiasSemReuniao(); toast(n === 1 ? '1 doente passou para a reunião seguinte.' : `${n} doentes passaram para a reunião seguinte.`); }}>Passar para a reunião seguinte<//></p>`}
    <div class="split split-cal">
      <section class="panel">
        <${MonthCalendar} month=${month} onMonth=${setMonth} selected=${dia} onSelect=${setDia} marks=${marks} />
        ${proximas.length > 0 && html`<div class="rod-proximas"><h3 class="sec-title">Próximas reuniões</h3><ul>
          ${proximas.map((d) => { const l = D.lotacaoRod(d); return html`<li><button type="button" class=${d === dia ? 'on' : ''} onClick=${() => { setDia(d); setMonth(d); }}><strong>${fmt(d, 'wd')}</strong><span class=${l.cheia ? 'cheia' : ''}>${l.max ? `${l.n}/${l.max}` : `${l.n} ${l.n === 1 ? 'doente' : 'doentes'}`}</span></button></li>`; })}
        </ul></div>`}
      </section>
      <section class="panel">
        <header class="panel-head"><h2>${fmt(dia, 'long')}</h2>
          ${rod ? html`<div class="head-tools"><${Btn} kind="ghost" small icon="edit" onClick=${() => openDialog(RodForm, { id: rod.id })}>Editar<//><${Btn} kind="primary" small icon="right" onClick=${() => go('rgo', { tab: 'reuniao', data: dia })}>Abrir a reunião<//></div>`
            : html`<${Btn} kind="primary" small icon="plus" onClick=${() => openDialog(RodForm, { data: dia })}>Marcar reunião<//>`}
        </header>
        ${rod ? html`<div class="pad rod-dia">
            <p>${[rod.hora && 'às ' + rod.hora, rod.local].filter(Boolean).join(' · ') || html`<span class="muted">Sem hora nem local indicados.</span>`}</p>
            <p><strong>${lot.n}</strong> ${lot.n === 1 ? 'doente marcado' : 'doentes marcados'}${lot.max ? html` de ${lot.max} ${lot.cheia ? html`<${Chip} tone="warn">cheia<//>` : html`<span class="muted">(${lot.livres} ${lot.livres === 1 ? 'lugar' : 'lugares'})</span>`}` : ''}</p>
            ${rod.notas && html`<p class="muted">${rod.notas}</p>`}
          </div>`
          : html`<p class="muted pad">${D.feriado(dia) ? `Feriado (${D.feriado(dia)}): sem reunião.` : cal ? 'Sem reunião marcada neste dia.' : weekday(dia) === Number(config().rgoWeekday) ? 'Dia habitual de reunião (calendário ainda vazio).' : 'Não é dia de reunião.'}</p>`}
        ${doentes.length > 0 && html`<ul class="rows compact">${doentes.map((r) => html`<li class=${'row' + (r.decisao ? ' row-done' : '')} key=${r.id}><div class="row-main"><${Pt} processo=${r.processo} nome=${r.nome} /><p class="row-dx">${r.tipo} · ${r.diagnostico}${r.decisao ? ' — ' + r.decisao : ''}</p></div></li>`)}</ul>`}
      </section>
    </div>`;
}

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
          ${r.dataGrupo && r.dataGrupo >= today() && avisoDiaRod(r.dataGrupo, true) && html`<span class="side-warn">${avisoDiaRod(r.dataGrupo, true)}</span>`}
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
  const data = q.data || D.reuniaoEmCurso() || D.nextRgo() || today();
  const rows = (semDecisao ? D.rgoSemDecisao() : D.rgoNaData(data)).sort((a, b) => (a.dataGrupo || '').localeCompare(b.dataGrupo || '') || String(a.nome).localeCompare(b.nome));
  // Depois da decisão, o doente sai da lista do dia e passa para «Decididos».
  const porDecidir = semDecisao ? rows : rows.filter((r) => !r.decisao);
  const decididosRows = semDecisao ? [] : rows.filter((r) => r.decisao);
  const decididos = decididosRows.length;
  const [verDecididos, setVerDecididos] = useLocal('rgo-ver-decididos', false);
  const porEnviar = semDecisao ? [] : D.decisoesPorEnviar(data);
  const rod = D.rodDoDia(data);
  const cal = D.calendarioRod();
  const lot = D.lotacaoRod(data);
  const setData = (d) => setQuery({ data: d, semdecisao: '' });

  const remarcar = async (r) => {
    const d = await pickRgoDate({ title: 'Remarcar para', nome: `${r.processo} ${r.nome}` });
    if (d) { update('rgo', r.id, { dataGrupo: d, consultaMarcada: false, historico: `${r.historico ? r.historico + '\n' : ''}Remarcado de ${fmt(r.dataGrupo, 'dmY')} para ${fmt(d, 'dmY')}` }); toast(`Remarcado para ${fmt(d, 'wd')}.`); }
  };
  // Sem anatomia patológica, por exemplo: passa para a reunião seguinte do calendário.
  const adiar = (r) => {
    const d = D.rodSeguinte(r.dataGrupo || data);
    update('rgo', r.id, { dataGrupo: d, consultaMarcada: false, historico: `${r.historico ? r.historico + '\n' : ''}Adiado de ${fmt(r.dataGrupo, 'dmY')} para ${fmt(d, 'dmY')}` });
    toast(`${r.nome}: passou para a reunião de ${fmt(d, 'wd')}.`);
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
  const enviarDecisoes = () => enviarDecisoesRod(data, porEnviar.length ? porEnviar : decididosRows);

  return html`
    <div class="toolbar">
      ${!semDecisao && html`<div class="date-nav">
        <${Btn} kind="quiet" small icon="left" title="Reunião anterior" onClick=${() => setData(D.rodAnterior(data))} />
        <${DateBox} value=${data} onChange=${(v) => v && setData(v)} />
        <${Btn} kind="quiet" small icon="right" title="Reunião seguinte" onClick=${() => setData(D.rodSeguinte(data))} />
        ${D.nextRgo() && data !== D.nextRgo() && html`<${Btn} kind="ghost" small onClick=${() => setQuery({ data: '' })}>Próxima reunião<//>`}
      </div>`}
      <${Check} checked=${semDecisao} onChange=${(v) => setQuery({ semdecisao: v ? '1' : '' })} label=${`Sem decisão registada (${D.rgoSemDecisao().length})`} />
      ${!semDecisao && html`<${Btn} kind="ghost" small icon="plus" onClick=${() => openDialog(RgoForm, { preset: { dataGrupo: data } })}>${data < today() ? 'Acrescentar doente discutido' : 'Acrescentar doente'}<//>`}
      <span class="grow"></span>
      <span class="count">${semDecisao ? `${rows.length} doentes` : `${porDecidir.length} por decidir · ${decididos} decididos`}${lot.max ? ` · lotação ${lot.n}/${lot.max}` : ''}</span>
      ${!semDecisao && rows.length > 0 && html`<${Btn} kind="ghost" small icon="print" onClick=${imprimir}>Imprimir<//><${Btn} kind="ghost" small icon="mail" title="Lista de doentes da reunião, para o secretariado marcar as consultas" onClick=${email}>Lista ao secretariado<//>`}
      ${!semDecisao && decididos > 0 && html`<${Btn} kind=${porEnviar.length ? 'primary' : 'ghost'} small icon="mail" onClick=${enviarDecisoes}>${porEnviar.length ? `Enviar decisões (${porEnviar.length})` : 'Reenviar decisões'}<//>`}
      <${ExcelBtn} small disabled=${!rows.length} onClick=${() => exportarRgo(semDecisao ? 'Grupo - sem decisao' : 'Grupo ' + data, rows)} />
    </div>
    ${!semDecisao && rod && (rod.hora || rod.local || rod.notas) && html`<p class="rod-info"><${Icon} name="group" size=${15} /><span>${[rod.hora, rod.local, rod.notas].filter(Boolean).join(' · ')}</span></p>`}
    ${!semDecisao && cal && !rod && html`<p class="callout callout-warn small"><${Icon} name="alert" /><span>${D.feriado(data) ? `${D.feriado(data)}: não há reunião.` : `Não há reunião marcada no calendário para ${fmt(data, 'long')}.`}${rows.length ? ' Estes doentes estão marcados para um dia sem reunião.' : ''}</span><${Btn} kind="ghost" small icon="plus" onClick=${() => openDialog(RodForm, { data })}>Marcar reunião neste dia<//></p>`}
    ${!semDecisao && data < today() && html`<p class="callout small"><${Icon} name="undo" /><span>Reunião que já passou. Para registar o que foi decidido, usa «Acrescentar doente discutido»: ao guardar, registas logo a decisão.</span></p>`}
    ${!semDecisao && rows.length > 0 && porDecidir.length === 0 && porEnviar.length > 0 && data >= D.INICIO_ENVIO_DECISOES && html`<div class="rod-envio"><${Icon} name="check" /><span><strong>Todas as decisões desta reunião estão registadas.</strong> Falta enviá-las ao secretariado e à equipa (${porEnviar.length} ${porEnviar.length === 1 ? 'decisão' : 'decisões'}).</span><${Btn} kind="primary" small icon="mail" onClick=${enviarDecisoes}>Enviar decisões<//></div>`}
    ${rows.length > 0 && porDecidir.length === 0 && !semDecisao ? html`<p class="muted pad small">Já não há doentes por decidir nesta reunião.</p>` : ''}
    ${rows.length === 0 ? html`<${Empty} icon="group" title=${semDecisao ? 'Todas as decisões estão registadas' : `Sem doentes para ${fmt(data, 'long')}`}>${semDecisao ? '' : data < today() ? 'Acrescenta os doentes que foram discutidos nesta reunião.' : 'Marca doentes em «Por marcar».'}<//>` : html`
    ${porDecidir.length > 0 && html`<ul class="rows">${porDecidir.map((r) => linha(r))}</ul>`}
    ${decididos > 0 && html`<section class="decididos">
      <button type="button" class="decididos-head" aria-expanded=${verDecididos ? 'true' : 'false'} onClick=${() => setVerDecididos(!verDecididos)}>
        <${Icon} name=${verDecididos ? 'down' : 'right'} size=${16} /><strong>Decididos (${decididos})</strong>
        <span class="muted small">${porEnviar.length ? `${porEnviar.length} por enviar` : 'decisões enviadas'}</span>
      </button>
      ${verDecididos && html`<ul class="rows">${decididosRows.map((r) => linha(r))}</ul>`}
    </section>`}`}`;

  function linha(r) {
    return html`<li class=${'row' + (r.decisao ? ' row-done' : '')} key=${r.id}>
        <div class="row-main">
          <${Pt} processo=${r.processo} nome=${r.nome} sub=${semDecisao ? 'grupo de ' + fmt(r.dataGrupo, 'dm') : ''} />
          <div class="row-meta"><${Chip}>${r.tipo}<//><${ExamChips} r=${r} />${r.consultaMarcada && html`<${Dot} tone="ok">consulta marcada pelo secretariado<//>`}</div>
          <p class="row-dx">${r.diagnostico}</p>
          <${InlineText} value=${r.notas} placeholder="Notas" multiline onCommit=${(v) => update('rgo', r.id, { notas: v })} />
        </div>
        <div class="row-side">
          ${r.decisao ? html`<button type="button" class="decision" onClick=${() => openDialog(DecisionDialog, { id: r.id })}><${Icon} name="check" size=${16} /><span><strong>${r.decisao}</strong>${r.intuito && html`<small>${r.intuito}</small>`}</span></button>`
            : html`<${Btn} kind="primary" small onClick=${() => openDialog(DecisionDialog, { id: r.id })}>Registar decisão<//>
              ${!semDecisao && html`<${Btn} kind="ghost" small icon="right" title="Ainda não pode ser discutido (ex.: falta a anatomia patológica)" onClick=${() => adiar(r)}>Adiar para ${fmt(D.rodSeguinte(r.dataGrupo || data), 'dm')}<//>`}`}
          <${Check} checked=${r.relatorioFeito} onChange=${(v) => update('rgo', r.id, { relatorioFeito: v })} label="Relatório feito" />
        </div>
        <div class="row-actions">
          <${Btn} kind="quiet" small icon="note" title="Relatório do grupo" onClick=${() => go('rgo/relatorio/' + r.id)} />
          <${Btn} kind="quiet" small icon="calendar" title="Remarcar" onClick=${() => remarcar(r)} />
          <${Btn} kind="quiet" small icon="undo" title="Desmarcar" onClick=${() => desmarcar(r)} />
          <${Btn} kind="quiet" small icon="edit" title="Editar" onClick=${() => openDialog(RgoForm, { id: r.id })} />
          <${PtLinks} processo=${r.processo} />
        </div>
      </li>`;
  }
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
    <${PageHead} title="Reunião de grupo oncológico" sub=${prox ? `Próxima reunião: ${fmt(prox, 'long')}` : 'Sem reuniões marcadas no calendário'}>
      <${Btn} kind="primary" icon="plus" onClick=${() => openDialog(RgoForm)}>Novo doente<//>
    <//>
    <${Tabs} value=${tab} onChange=${(v) => go('rgo', { tab: v })} tabs=${[
      { value: 'marcar', label: 'Por marcar', n: D.rgoPorMarcar().length },
      { value: 'reuniao', label: 'Reunião', n: prox ? D.rgoNaData(prox).filter((r) => !r.decisao).length : 0 },
      { value: 'calendario', label: 'Calendário' },
      { value: 'historico', label: 'Histórico' }
    ]} />
    ${tab === 'marcar' && html`<${PorMarcar} q=${q} />`}
    ${tab === 'reuniao' && html`<${Reuniao} q=${q} />`}
    ${tab === 'calendario' && html`<${Calendario} q=${q} />`}
    ${tab === 'historico' && html`<${Historico} />`}
  </div>`;
}
