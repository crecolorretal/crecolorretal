// Follow-up dos doentes operados (ou em vigilância): estado, consultas, recidiva, metástases, óbito e adjuvância.
import { html, useState } from '../../vendor/ui.js';
import { list, get, update, insert, remove, config } from '../store.js';
import { useDB, useRoute, go, PageHead, Tabs, Btn, Pt, Chip, Seg, Select, Field, Input, TextArea, DateInput, Modal, Check, Empty, Icon, toast, openDialog, PtLinks, Search, confirmDialog, InlineDate } from '../ui/kit.js';
import { today, fmt, diffDays, addMonths } from '../dates.js';
import * as D from '../domain.js';
import { STATUS_FU, LOCAL_METS, CAUSA_OBITO, ADJUVANCIA, ADJ_ESQUEMA } from '../clinico.js';
import { ExcelBtn, exportarFollowup } from '../listas-excel.js';

const TOM = { 'Vivo sem doença': 'ok', 'Vivo com doença': 'warn', 'Falecido': 'risk', 'Perdido para follow-up': 'neutral' };

export function tempoDesde(d, ate = today()) {
  if (!d) return '';
  const m = Math.floor(diffDays(d, ate) / 30.4375);
  if (m < 1) return `${diffDays(d, ate)} dias`;
  if (m < 24) return `${m} ${m === 1 ? 'mês' : 'meses'}`;
  const a = Math.floor(m / 12), r = m % 12;
  return `${a} anos${r ? ' e ' + r + (r === 1 ? ' mês' : ' meses') : ''}`;
}

export function FollowupDialog({ close, id, novo }) {
  const cur = id ? get('followup', id) : null;
  const [f, setF] = useState(() => D.novoFollowup({ dataUltimaConsulta: '', ...(cur || {}) }));
  const op = f.operadoId ? get('operados', f.operadoId) : (f.processo ? D.operadoIndice(f.processo) : null);
  const s = (k) => (v) => setF({ ...f, [k]: v });
  const toggleMet = (l) => { const a = f.localMetastases || []; setF({ ...f, localMetastases: a.includes(l) ? a.filter((x) => x !== l) : [...a, l] }); };
  const setProcesso = (v) => { const d = D.doenteDe(v.trim()); const o = D.operadoIndice(v.trim()); setF({ ...f, processo: v, ...(d && !f.nome ? { nome: d.nome } : {}), ...(o ? { operadoId: o.id, dataCir: o.dataCir, cirurgia: o.cirurgia, diagnostico: o.diagnostico } : {}) }); };
  const save = () => {
    if (!f.processo.trim() || !f.nome.trim()) return toast('Preenche o processo e o nome.', 'warn');
    if (f.dataObito && f.dataCir && f.dataObito < f.dataCir) return toast('A data do óbito é anterior à da cirurgia.', 'warn');
    if (f.recidivaLocal && !f.dataRecidivaLocal) return toast('Indica a data da recidiva local (é usada na sobrevida livre de doença).', 'warn');
    if (f.metastases && !f.dataMetastases) return toast('Indica a data em que as metástases foram diagnosticadas.', 'warn');
    const status = D.statusSugerido(f);
    const rec = { ...f, processo: f.processo.trim(), nome: D.cleanNome(f.nome), status, ativo: status !== 'Falecido' && status !== 'Perdido para follow-up' ? f.ativo !== false : false };
    if (!rec.recidivaLocal) rec.dataRecidivaLocal = '';
    if (!rec.metastases) { rec.dataMetastases = ''; rec.localMetastases = []; }
    const { id: _i, createdAt, updatedAt, createdBy, updatedBy, _t, ...dados } = rec;
    if (cur) {
      const patch = {};
      for (const [k, v] of Object.entries(dados)) if (JSON.stringify(v ?? '') !== JSON.stringify(cur[k] ?? '')) patch[k] = v;
      if (Object.keys(patch).length) update('followup', cur.id, patch);
    } else {
      if (D.followupDe(rec.processo)) return toast('Este doente já está no follow-up.', 'warn');
      D.garantirDoente(rec.processo, rec.nome);
      insert('followup', dados);
    }
    toast(status !== f.status ? `Guardado. Estado: ${status}.` : 'Guardado.');
    close(true);
  };
  const apagar = async () => {
    if (await confirmDialog(`Retirar ${f.nome} do follow-up? Os dados de recidiva, óbito e adjuvância deste doente são apagados.`, { danger: true, ok: 'Retirar' })) { remove('followup', cur.id); close(true); }
  };
  return html`<${Modal} title=${cur ? 'Follow-up' : 'Acrescentar doente ao follow-up'} size="xl" onClose=${() => close(false)} footer=${html`
      ${cur && html`<${Btn} kind="danger-quiet" icon="trash" onClick=${apagar}>Retirar do follow-up<//>`}
      <span class="grow"></span>
      <${Btn} kind="ghost" onClick=${() => close(false)}>Fechar<//><${Btn} kind="primary" onClick=${save}>Guardar<//>`}>
    <div class="form-grid form-grid-4">
      <${Field} label="N.º de processo"><${Input} value=${f.processo} onInput=${setProcesso} disabled=${!!cur} inputmode="numeric" /><//>
      <${Field} label="Nome" className="span-3"><${Input} value=${f.nome} onInput=${s('nome')} /><//>
      <${Field} label="Data da cirurgia" hint=${op ? 'Do registo de operados.' : 'Para doentes operados antes de usarem a app.'}><${DateInput} value=${f.dataCir} onChange=${s('dataCir')} /><//>
      <${Field} label="Cirurgia" className="span-2"><${Input} value=${f.cirurgia} onInput=${s('cirurgia')} /><//>
      <${Field} label="Estádio" hint=${op && D.estadioDe(op) ? `Da histologia: ${D.estadioDe(op)}` : 'Se não houver histologia na app'}><${Input} value=${op && D.estadioDe(op) ? D.estadioDe(op) : f.estadioManual} onInput=${s('estadioManual')} disabled=${!!(op && D.estadioDe(op))} placeholder="ex.: IIIB" /><//>
    </div>
    <h3 class="form-sec">Consultas e estado</h3>
    <div class="form-grid form-grid-4">
      <${Field} label="Última consulta"><${DateInput} value=${f.dataUltimaConsulta} onChange=${s('dataUltimaConsulta')} /><//>
      <${Field} label="Próxima consulta"><${DateInput} value=${f.proximaConsulta} onChange=${s('proximaConsulta')} /><//>
      <${Field} label="CEA (último)"><${Input} value=${f.cea} onInput=${s('cea')} placeholder="ex.: 2,1 ng/mL" /><//>
      <${Field} label="Estado"><${Select} value=${D.statusSugerido(f)} onChange=${s('status')} options=${STATUS_FU} /><//>
    </div>
    <div class="fu-events">
      <div class=${'fu-ev' + (f.recidivaLocal ? ' on' : '')}><${Check} checked=${f.recidivaLocal} onChange=${s('recidivaLocal')} label="Recidiva local" />
        ${f.recidivaLocal && html`<${Field} label="Data do diagnóstico da recidiva"><${DateInput} value=${f.dataRecidivaLocal} onChange=${s('dataRecidivaLocal')} /><//>`}</div>
      <div class=${'fu-ev' + (f.metastases ? ' on' : '')}><${Check} checked=${f.metastases} onChange=${s('metastases')} label="Metástases à distância" />
        ${f.metastases && html`<${Field} label="Data do diagnóstico"><${DateInput} value=${f.dataMetastases} onChange=${s('dataMetastases')} /><//>
          <div class="exam-pick">${LOCAL_METS.map((l) => html`<${Check} checked=${(f.localMetastases || []).includes(l)} onChange=${() => toggleMet(l)} label=${l} />`)}</div>`}</div>
      <div class=${'fu-ev' + (f.dataObito ? ' on' : '')}><span class="field-label">Óbito</span>
        <${Field} label="Data do óbito"><${DateInput} value=${f.dataObito} onChange=${s('dataObito')} /><//>
        ${f.dataObito && html`<${Field} label="Causa"><${Select} value=${f.causaObito} onChange=${s('causaObito')} options=${CAUSA_OBITO} placeholder="—" /><//>`}</div>
    </div>
    <h3 class="form-sec">Oncologia e adjuvância</h3>
    <div class="form-grid form-grid-4">
      <${Field} label="Adjuvância"><${Select} value=${f.adjuvancia} onChange=${s('adjuvancia')} options=${ADJUVANCIA} placeholder="—" /><//>
      <${Field} label="Decisão no grupo"><${DateInput} value=${f.dataDecisaoAdj} onChange=${s('dataDecisaoAdj')} /><//>
      <${Field} label="1.ª consulta de Oncologia"><${DateInput} value=${f.dataConsultaOncologia} onChange=${s('dataConsultaOncologia')} /><//>
      <${Field} label="Esquema"><${Select} value=${f.adjEsquema} onChange=${s('adjEsquema')} options=${ADJ_ESQUEMA} placeholder="—" /><//>
      <${Field} label="Início da adjuvância"><${DateInput} value=${f.adjInicio} onChange=${s('adjInicio')} /><//>
      <${Field} label="Fim da adjuvância"><${DateInput} value=${f.adjFim} onChange=${s('adjFim')} /><//>
      <${Field} label="Notas" className="span-2"><${Input} value=${f.notas} onInput=${s('notas')} /><//>
    </div>
  <//>`;
}

function Row({ f }) {
  const op = f.operadoId ? get('operados', f.operadoId) : D.operadoIndice(f.processo);
  const est = (op && D.estadioDe(op)) || f.estadioManual;
  const atraso = D.fuEmAtraso(f);
  const status = D.statusSugerido(f);
  const consultaHoje = () => {
    const prox = addMonths(today(), Number(D.mesesEntre(f.dataCir) || 0) < 24 ? 3 : 6);
    update('followup', f.id, { dataUltimaConsulta: today(), proximaConsulta: prox });
    toast(`Consulta registada hoje. Próxima proposta: ${fmt(prox, 'dmY')} (podes alterar).`);
  };
  return html`<li class=${'row' + (atraso ? ' row-todo' : '')} key=${f.id}>
    <div class="row-main">
      <${Pt} processo=${f.processo} nome=${f.nome} sub=${D.subDoente(f.processo)} />
      <p class="row-dx">${f.cirurgia || f.diagnostico || '—'}${f.dataCir && html`<span class="muted"> · operado a ${fmt(f.dataCir, 'dmY')}, há ${tempoDesde(f.dataCir, f.dataObito || today())}</span>`}</p>
      <div class="row-meta">
        <${Chip} tone=${TOM[status] || 'neutral'}>${status}<//>
        ${est && html`<${Chip} tone="info">estádio ${est}<//>`}
        ${f.recidivaLocal && html`<${Chip} tone="risk">recidiva local ${fmt(f.dataRecidivaLocal, 'my')}<//>`}
        ${f.metastases && html`<${Chip} tone="risk">metástases${(f.localMetastases || []).length ? ' (' + f.localMetastases.join(', ').toLowerCase() + ')' : ''} ${fmt(f.dataMetastases, 'my')}<//>`}
        ${f.dataObito && html`<${Chip} tone="risk">óbito ${fmt(f.dataObito, 'dmy')}${f.causaObito ? ' · ' + f.causaObito.toLowerCase() : ''}<//>`}
        ${f.adjuvancia && f.adjuvancia !== 'Não indicada' && html`<${Chip} tone=${f.adjuvancia === 'Proposta' ? 'warn' : 'neutral'}>adjuvância: ${f.adjuvancia.toLowerCase()}${f.adjEsquema ? ' · ' + f.adjEsquema : ''}<//>`}
      </div>
    </div>
    <div class="row-side grid-side">
      <label class="kv"><span>Última consulta</span><${InlineDate} value=${f.dataUltimaConsulta} onCommit=${(v) => update('followup', f.id, { dataUltimaConsulta: v })} /></label>
      <span class="muted small kv-note">${f.dataUltimaConsulta ? 'há ' + tempoDesde(f.dataUltimaConsulta) : 'sem consulta registada'}</span>
      <label class="kv"><span>Próxima</span><${InlineDate} value=${f.proximaConsulta} onCommit=${(v) => update('followup', f.id, { proximaConsulta: v })} /></label>
      ${atraso && html`<span class="risk-text small">consulta em atraso</span>`}
    </div>
    <div class="row-actions">
      ${!f.dataObito && html`<${Btn} kind="ghost" small icon="check" title="Registar consulta hoje" onClick=${consultaHoje}>Consulta hoje<//>`}
      <${Btn} kind="quiet" small icon="edit" title="Editar follow-up" onClick=${() => openDialog(FollowupDialog, { id: f.id })} />
      <${PtLinks} processo=${f.processo} />
    </div>
  </li>`;
}

export function FollowupView() {
  useDB();
  const { q } = useRoute();
  const tab = q.tab || 'ativos';
  const [busca, setBusca] = useState('');
  const todos = list('followup');
  const ativos = D.followupAtivos();
  const atraso = ativos.filter(D.fuEmAtraso);
  const doenca = ativos.filter((f) => f.recidivaLocal || f.metastases);
  const fora = todos.filter((f) => f.dataObito || f.status === 'Perdido para follow-up' || f.ativo === false);
  const base = { ativos, atraso, doenca, fora }[tab] || ativos;
  const rows = base.filter((f) => D.matches(busca, f.processo, f.nome, f.cirurgia, f.diagnostico)).sort((a, b) => (a.proximaConsulta || a.dataUltimaConsulta || a.dataCir || '').localeCompare(b.proximaConsulta || b.dataUltimaConsulta || b.dataCir || ''));
  return html`<div>
    <${PageHead} title="Follow-up" sub="Doentes operados em vigilância: consultas, recidiva, metástases, óbito e adjuvância">
      <${Btn} kind="ghost" icon="plus" onClick=${() => openDialog(FollowupDialog, { novo: true })}>Acrescentar doente<//>
    <//>
    <${Tabs} value=${tab} onChange=${(v) => go('followup', { tab: v })} tabs=${[
      { value: 'ativos', label: 'Em follow-up', n: ativos.length }, { value: 'atraso', label: 'Consulta em atraso', n: atraso.length },
      { value: 'doenca', label: 'Com recidiva / metástases', n: doenca.length }, { value: 'fora', label: 'Óbitos e perdidos', n: fora.length }]} />
    <div class="toolbar"><${Search} value=${busca} onInput=${setBusca} /><span class="grow"></span><span class="count">${rows.length} ${rows.length === 1 ? 'doente' : 'doentes'}</span><${ExcelBtn} small disabled=${!rows.length} onClick=${() => exportarFollowup('Follow-up - ' + ({ ativos: 'em follow-up', atraso: 'consulta em atraso', doenca: 'com doenca', fora: 'obitos e perdidos' })[tab], rows)} /></div>
    ${tab === 'ativos' && html`<p class="callout small"><${Icon} name="route" /><span>Os doentes entram aqui quando o grupo pós-operatório decide <strong>Follow-up</strong> ou <strong>Oncologia (adjuvância)</strong>. Doentes operados antes de usarem a app: «Acrescentar doente». «Consulta em atraso» = a próxima consulta já passou ou, sem próxima marcada, a última foi há mais de ${config().followup.alertaMeses} meses (ajustável em Definições).</span></p>`}
    ${rows.length === 0 ? html`<${Empty} icon="check" title="Sem doentes nesta lista" />` : html`<ul class="rows">${rows.map((f) => html`<${Row} f=${f} key=${f.id} />`)}</ul>`}
  </div>`;
}
