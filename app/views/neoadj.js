import { html, useState } from '../../vendor/ui.js';
import { list, get, update, remove, choices, config } from '../store.js';
import { useDB, PageHead, Btn, Pt, Chip, Search, Select, Check, Empty, Icon, toast, PtLinks, InlineText, sendEmail, escapeHtml, confirmDialog, openDialog, Modal, Field, Input, DateInput, go } from '../ui/kit.js';
import { fmt, today, diffDays } from '../dates.js';
import * as D from '../domain.js';
import { RT_TIPO, RT_DOSE, QT_ESQUEMA, CUMPRIMENTO, TOXICIDADE } from '../clinico.js';
import { pickRgoDate, DecisionDialog } from './dialogs.js';
import { ExcelBtn, exportarNeoadj } from '../listas-excel.js';

function Timeline({ n }) {
  const tl = D.neoadjTimeline(n);
  if (!tl) return html`<p class="muted small">Regista as datas do tratamento para calcular as datas seguintes.</p>`;
  const t = today();
  return html`<ol class="timeline">
    <li class="done"><span class="tl-dot"></span><span class="tl-label">Fim</span><strong>${fmt(n.dataFim, 'dm')}</strong></li>
    ${tl.map((s) => html`<li class=${s.data < t ? 'done' : ''}><span class="tl-dot"></span><span class="tl-label">${s.label}</span><strong>${fmt(s.data, 'dm')}${s.ate ? ' – ' + fmt(s.ate, 'dm') : ''}</strong></li>`)}
  </ol>`;
}

// Tratamento neoadjuvante: radioterapia e quimioterapia, com doses e datas.
export function NeoadjDialog({ close, id }) {
  const n = get('neoadj', id);
  const [f, setF] = useState({ ...D.novaNeoadj(), ...n });
  const s = (k) => (v) => setF({ ...f, [k]: v });
  const setRtTipo = (v) => { const d = RT_DOSE[v]; setF({ ...f, rtTipo: v, ...(d ? { rtDose: d[0], rtFracoes: d[1] } : {}) }); };
  const save = () => {
    for (const [a, b, nome] of [[f.rtInicio, f.rtFim, 'radioterapia'], [f.qtInicio, f.qtFim, 'quimioterapia']]) if (a && b && b < a) return toast(`A data de fim da ${nome} é anterior à de início.`, 'warn');
    const datas = D.datasNeoadj(f);
    const campos = ['tipo', 'rt', 'rtTipo', 'rtDose', 'rtFracoes', 'rtInicio', 'rtFim', 'qt', 'qtEsquema', 'qtCiclos', 'qtInicio', 'qtFim', 'notas', 'cumprimento', 'toxicidade'];
    const patch = {};
    for (const k of campos) if ((f[k] ?? '') !== (n[k] ?? '')) patch[k] = f[k];
    if (datas.dataInicio !== (n.dataInicio || '')) patch.dataInicio = datas.dataInicio;
    if (datas.dataFim && datas.dataFim !== (n.dataFim || '')) patch.dataFim = datas.dataFim;
    if (Object.keys(patch).length) update('neoadj', id, patch);
    toast('Tratamento guardado.');
    close(true);
  };
  return html`<${Modal} title="Tratamento neoadjuvante" size="lg" onClose=${() => close(false)} footer=${html`<span class="grow"></span><${Btn} kind="ghost" onClick=${() => close(false)}>Fechar<//><${Btn} kind="primary" onClick=${save}>Guardar<//>`}>
    <p class="dialog-pt"><strong>${n.processo}</strong> ${n.nome}<br /><span class="muted">${n.diagnostico}</span></p>
    <div class="form-grid form-grid-4">
      <${Field} label="Estratégia" className="span-2"><${Select} value=${f.tipo} onChange=${s('tipo')} options=${choices('tipoNeoadj')} placeholder="—" /><//>
      <${Field} label="Decisão do grupo"><span class="input input-static">${fmt(n.dataDecisao, 'dmY') || '—'}</span><//>
    </div>
    <section class=${'tx-block' + (f.rt ? ' on' : '')}>
      <${Check} checked=${f.rt} onChange=${s('rt')} label="Radioterapia" />
      ${f.rt && html`<div class="form-grid form-grid-4">
        <${Field} label="Esquema" className="span-2"><${Select} value=${f.rtTipo} onChange=${setRtTipo} options=${RT_TIPO} placeholder="—" /><//>
        <${Field} label="Dose total (Gy)"><${Input} value=${f.rtDose} onInput=${s('rtDose')} inputmode="decimal" /><//>
        <${Field} label="Frações"><${Input} value=${f.rtFracoes} onInput=${s('rtFracoes')} inputmode="numeric" /><//>
        <${Field} label="Início"><${DateInput} value=${f.rtInicio} onChange=${s('rtInicio')} /><//>
        <${Field} label="Fim"><${DateInput} value=${f.rtFim} onChange=${s('rtFim')} /><//>
      </div>`}
    </section>
    <section class=${'tx-block' + (f.qt ? ' on' : '')}>
      <${Check} checked=${f.qt} onChange=${s('qt')} label="Quimioterapia" />
      ${f.qt && html`<div class="form-grid form-grid-4">
        <${Field} label="Esquema" className="span-2"><${Select} value=${f.qtEsquema} onChange=${s('qtEsquema')} options=${QT_ESQUEMA} placeholder="—" /><//>
        <${Field} label="N.º de ciclos"><${Input} value=${f.qtCiclos} onInput=${s('qtCiclos')} inputmode="numeric" /><//>
        <span></span>
        <${Field} label="Início"><${DateInput} value=${f.qtInicio} onChange=${s('qtInicio')} /><//>
        <${Field} label="Fim"><${DateInput} value=${f.qtFim} onChange=${s('qtFim')} /><//>
      </div>`}
    </section>
    <div class="form-grid form-grid-4">
      <${Field} label="Cumprimento do tratamento" className="span-2"><${Select} value=${f.cumprimento} onChange=${s('cumprimento')} options=${CUMPRIMENTO} placeholder="—" /><//>
      <${Field} label="Toxicidade máxima (CTCAE)" className="span-2"><${Select} value=${f.toxicidade} onChange=${s('toxicidade')} options=${TOXICIDADE} placeholder="—" /><//>
    </div>
    <${Field} label="Notas (resposta clínica, tipo de toxicidade…)" wide><${Input} value=${f.notas} onInput=${s('notas')} /><//>
  <//>`;
}

function Row({ n }) {
  const resumo = D.neoadjResumo(n);
  const reest = n.reestId ? get('estudo', n.reestId) : null;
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
    const d = await pickRgoDate({ title: 'Discussão após neoadjuvância (sem reestadiamento na app)', nome: `${n.processo} ${n.nome}` });
    if (d) { const r = D.neoadjParaRgo(n.id, d); if (d < today() && r) openDialog(DecisionDialog, { id: r.id }); else toast(`Marcado para o grupo de ${fmt(d, 'wd')}.`); }
  };
  const reestadiar = () => {
    D.iniciarReestadiamento(n.id);
    toast('Passou para o Reestadiamento com os exames propostos.');
    go('reestadiamento');
  };
  return html`<li class="row" key=${n.id}>
    <div class="row-main">
      <${Pt} processo=${n.processo} nome=${n.nome} sub=${D.subDoente(n.processo)} />
      <p class="row-dx">${n.diagnostico}</p>
      <div class="row-meta"><span class="muted">decidido no grupo de ${fmt(n.dataDecisao, 'dmy')}</span>${n.tipo && html`<${Chip} tone="info">${n.tipo}<//>`}
        ${reest && reest.estado === 'Em estudo' && html`<${Chip} tone="warn">em reestadiamento<//>`}${n.dataGrupo && html`<${Chip} tone="ok">grupo pós-neoadjuvância ${fmt(n.dataGrupo, 'dm')}<//>`}
        ${n.cumprimento && n.cumprimento !== 'Completa como planeado' && html`<${Chip} tone="warn">${n.cumprimento.toLowerCase()}<//>`}
        ${['Grau 3', 'Grau 4', 'Grau 5 (óbito)'].includes(n.toxicidade) && html`<${Chip} tone="risk">toxicidade ${n.toxicidade.toLowerCase()}<//>`}</div>
      ${resumo ? html`<p class="neo-resumo">${resumo}</p>` : html`<p class="muted small">Sem detalhes do tratamento. Carrega em «Tratamento» para registar RT/QT, doses e datas.</p>`}
      <${Timeline} n=${n} />
      <${InlineText} value=${n.notas} placeholder="Notas (ex.: resposta clínica, toxicidade)" multiline onCommit=${(v) => update('neoadj', n.id, { notas: v })} />
    </div>
    <div class="row-actions">
      <${Btn} kind=${resumo ? 'ghost' : 'primary'} small icon="edit" onClick=${() => openDialog(NeoadjDialog, { id: n.id })}>Tratamento<//>
      ${!n.dataGrupo && !(reest && reest.estado === 'Em estudo') && html`<${Btn} kind=${n.dataFim ? 'primary' : 'ghost'} small icon="search" onClick=${reestadiar}>Reestadiamento<//>`}
      ${n.dataFim && n.tipo !== 'TNT' && html`<${Btn} kind="quiet" small icon="mail" title="Pedir consulta ao secretariado" onClick=${pedirConsulta} />`}
      ${!n.dataGrupo && html`<${Btn} kind="quiet" small icon="group" title="Levar já ao grupo, sem reestadiamento na app" onClick=${marcarGrupo} />`}
      <${Btn} kind="quiet" small icon="trash" title="Retirar do seguimento" onClick=${async () => { if (await confirmDialog(`Retirar ${n.nome} do seguimento de neoadjuvância?`, { danger: true, ok: 'Retirar' })) remove('neoadj', n.id); }} />
      <${PtLinks} processo=${n.processo} />
    </div>
  </li>`;
}

export function NeoadjView() {
  useDB();
  const [busca, setBusca] = useState('');
  const [todos, setTodos] = useState(false);
  const rows = list('neoadj', (n) => (todos || D.neoEmCurso(n)) && D.matches(busca, n.processo, n.nome, n.diagnostico))
    .sort((a, b) => (a.dataFim || '9').localeCompare(b.dataFim || '9'));
  const w = config().neoadj;
  return html`<div>
    <${PageHead} title="Neoadjuvância" sub="Doentes em tratamento neoadjuvante, até ao reestadiamento" />
    <div class="toolbar">
      <${Search} value=${busca} onInput=${setBusca} />
      <${Check} checked=${todos} onChange=${setTodos} label="Mostrar também os que já estão em reestadiamento ou no grupo" />
      <span class="grow"></span><span class="count">${rows.length}</span>
      <${ExcelBtn} small disabled=${!rows.length} onClick=${() => exportarNeoadj('Neoadjuvancia', rows)} />
    </div>
    <p class="callout small"><${Icon} name="clock" /><span>Datas calculadas a partir do fim do tratamento: consulta na semana ${w.consultaSemanas}, reestadiamento na semana ${w.reestadiamentoSemanas}, pré-operatório na semana ${w.preopSemanas}, cirurgia entre as semanas ${w.cirurgiaMinSemanas} e ${w.cirurgiaMaxSemanas}. Em TNT, cirurgia a partir da semana ${w.tntSemanas}. No fim do tratamento, «Reestadiamento» passa o doente para os exames de reestadiamento; quando estiverem feitos, volta sozinho ao grupo.</span></p>
    ${rows.length === 0 ? html`<${Empty} icon="drop" title="Sem doentes em neoadjuvância">Entram aqui quando a decisão do grupo é neoadjuvância.<//>` : html`<ul class="rows">${rows.map((n) => html`<${Row} n=${n} key=${n.id} />`)}</ul>`}
  </div>`;
}
