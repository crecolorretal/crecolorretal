// Complicações pós-operatórias, uma a uma, com Clavien-Dindo e CCI calculados pelo tratamento.
// Usado no Internamento e no Registo operatório.
import { html, useState } from '../../vendor/ui.js';
import { get, uid, update } from '../store.js';
import { Field, Select, DateInput, Input, Btn, Chip, Check, Seg, Modal, toast, openDialog } from '../ui/kit.js';
import { COMP_CAT, compCat, cdEvento, flagsEvento, cciDe, cdMaior, COMP_RAPIDAS, CLAVIEN, CLAVIEN_LABEL, clavienGrave, CAUSA_OBITO, curtoEvento } from '../clinico.js';
import { diffDays, fmt, today, addDays } from '../dates.js';
import * as D from '../domain.js';
import { Reops } from './cirurgia.js';

export function CdChip({ cd, prefixo = 'CD' }) {
  if (!cd) return html`<${Chip}>${prefixo} por calcular<//>`;
  if (cd === '0') return html`<${Chip} tone="ok">sem complicações<//>`;
  return html`<${Chip} tone=${clavienGrave(cd) ? 'risk' : 'warn'}>${prefixo} ${CLAVIEN_LABEL[cd] || cd}<//>`;
}

const OPCOES_TIPO = ['Cirúrgica', 'Médica', 'Outra'].flatMap((g) => COMP_CAT.filter((c) => c.grupo === g).map((c) => ({ value: c.key, label: (g === 'Outra' ? '' : g + ' — ') + c.label })));
const diaPos = (dataCir, d) => (dataCir && d ? diffDays(dataCir, d) : null);

// Reintervenção criada automaticamente quando o tratamento escolhido é cirúrgico; retirada se ficar vazia.
function acertarReops(eventos, reops) {
  let out = [...(reops || [])];
  for (const ev of eventos) {
    const precisa = !!flagsEvento(ev).reop;
    const ligada = out.find((r) => r.eventoId === ev.id);
    if (precisa && !ligada) out.push({ id: uid(), eventoId: ev.id, data: ev.data || '', motivo: curtoEvento(ev), cirurgia: '', pcs: [] });
    if (precisa && ligada && !ligada.data && ev.data) out = out.map((r) => (r === ligada ? { ...r, data: ev.data } : r));
    if (!precisa && ligada && !ligada.cirurgia && !(ligada.pcs || []).length) out = out.filter((r) => r !== ligada);
  }
  const ids = new Set(eventos.map((e) => e.id));
  return out.filter((r) => !r.eventoId || ids.has(r.eventoId) || r.cirurgia || (r.pcs || []).length);
}

export function ComplicacoesEditor({ eventos, onChange, dataCir }) {
  const set = (i, patch) => onChange(eventos.map((e, j) => (j === i ? { ...e, ...patch } : e)));
  const add = (tipo) => onChange([...eventos, D.novoEvento(tipo, today() < dataCir ? dataCir : today())]);
  return html`<div class="comp-ev">
    ${eventos.map((ev, i) => {
      const cat = compCat(ev.tipo) || {};
      const cd = cdEvento(ev);
      const dp = diaPos(dataCir, ev.data);
      const fl = flagsEvento(ev);
      return html`<div class=${'ev' + (cd && clavienGrave(cd) ? ' ev-grave' : '') + (!cd ? ' ev-falta' : '')} key=${ev.id}>
        <div class="ev-head">
          <${Select} value=${ev.tipo} onChange=${(v) => set(i, { tipo: v, tratamento: compCat(v)?.trat.length === 1 ? compCat(v).trat[0][0] : '' })} options=${OPCOES_TIPO} aria-label="Complicação" />
          <div class="ev-data"><${DateInput} value=${ev.data} onChange=${(v) => set(i, { data: v })} /><span class="muted small">${dp !== null ? (dp >= 0 ? `D${dp} pós-op` : 'antes da cirurgia?') : 'data'}</span></div>
          <${CdChip} cd=${cd} />
          <${Btn} kind="quiet" small icon="trash" title="Retirar esta complicação" onClick=${() => onChange(eventos.filter((_, j) => j !== i))} />
        </div>
        ${cat.livre && html`<${Input} value=${ev.notas} onInput=${(v) => set(i, { notas: v })} placeholder="Qual? (ex.: pancreatite, hérnia interna)" />`}
        <div class="opt-pills" role="radiogroup" aria-label="Tratamento">
          ${(cat.trat || []).map(([t, g]) => html`<label class=${'opt-pill' + (ev.tratamento === t ? ' on' : '')}><input type="radio" name=${'trat-' + ev.id} checked=${ev.tratamento === t} onChange=${() => set(i, { tratamento: t })} /><span>${t}</span><small>${g}</small></label>`)}
        </div>
        <div class="ev-foot">
          <${Check} checked=${!!ev.obito} onChange=${(v) => set(i, { obito: v })} label="Levou ao óbito (Clavien-Dindo V)" />
          ${fl.isrec && html`<span class="muted small">ISREC ${fl.isrec}</span>`}
          ${!cd && html`<span class="warn-text small">Escolhe o tratamento para calcular o Clavien-Dindo.</span>`}
          ${!cat.livre && html`<${Input} value=${ev.notas} onInput=${(v) => set(i, { notas: v })} placeholder="Notas (opcional)" />`}
        </div>
      </div>`;
    })}
    <div class="ev-add">
      <span class="muted small">Acrescentar:</span>
      ${COMP_RAPIDAS.map((k) => html`<button type="button" class="chip-btn" onClick=${() => add(k)}>+ ${k === 'outra' ? 'Outra' : curtoEvento({ tipo: k })}</button>`)}
      <${Select} value="" onChange=${(v) => v && add(v)} options=${OPCOES_TIPO.filter((o) => !COMP_RAPIDAS.includes(o.value))} placeholder="Mais complicações…" />
    </div>
  </div>`;
}

// Estado partilhado entre o Internamento e o Registo operatório.
export function estadoComplicacoes(o) {
  const ev = D.eventosDe(o).map((e) => ({ ...e, id: e.legado ? uid() : e.id }));
  const legadoIncompleto = !Array.isArray(o.complicacoes) && ev.some((e) => !cdEvento(e));
  return {
    complicacoes: ev, reops: o.reops || [],
    semComplicacoes: !!o.semComplicacoes || (!ev.length && o.clavien === '0'),
    clavienManual: o.clavienManual || (legadoIncompleto ? o.clavien || '' : '')
  };
}

export function ResumoComplicacoes({ st, setSt, obito, setObito }) {
  const auto = D.clavienAuto(st);
  const final = st.complicacoes.some((e) => e.obito) ? 'V' : st.clavienManual || auto;
  const graus = st.complicacoes.map(cdEvento).filter(Boolean);
  const cci = final === '0' ? 0 : graus.length ? cciDe(graus) : final ? cciDe([final]) : null;
  const [manual, setManual] = useState(!!st.clavienManual);
  return html`<div class="comp-sum">
    ${!st.complicacoes.length && html`<${Check} checked=${st.semComplicacoes} onChange=${(v) => setSt({ ...st, semComplicacoes: v })} label="Sem complicações até à alta / 30 dias" />`}
    <div class="comp-sum-cd">
      <span>Clavien-Dindo</span><strong>${final ? CLAVIEN_LABEL[final] || final : '—'}</strong>
      <span class="muted small">${st.clavienManual ? 'corrigido à mão' : auto ? 'automático (grau mais alto)' : st.complicacoes.length ? 'falta o tratamento' : 'regista as complicações ou assinala «Sem complicações»'}</span>
      ${cci !== null && html`<span class="comp-sum-cci">CCI <strong>${String(cci).replace('.', ',')}</strong></span>`}
      <${Btn} kind="quiet" small onClick=${() => { if (manual) setSt({ ...st, clavienManual: '' }); setManual(!manual); }}>${manual ? 'Voltar ao automático' : 'Corrigir à mão'}<//>
    </div>
    ${manual && html`<div class="comp-sum-man"><${Select} value=${st.clavienManual} onChange=${(v) => setSt({ ...st, clavienManual: v })} options=${CLAVIEN.map((c) => ({ value: c, label: c === '0' ? 'Sem complicações' : 'Clavien-Dindo ' + (CLAVIEN_LABEL[c] || c) }))} placeholder="Escolhe o grau" />
      <span class="muted small">Usa só quando o registo das complicações está incompleto (por exemplo, registos antigos).</span></div>`}
    ${final === 'V' && obito && html`<div class="form-grid form-grid-4">
      <${Field} label="Data do óbito"><${DateInput} value=${obito.data} onChange=${(v) => setObito({ ...obito, data: v })} /><//>
      <${Field} label="Causa" className="span-2"><${Select} value=${obito.causa} onChange=${(v) => setObito({ ...obito, causa: v })} options=${CAUSA_OBITO} /><//>
    </div>`}
  </div>`;
}

export const clavienFinal = (st) => (st.complicacoes.some((e) => e.obito) ? 'V' : st.clavienManual || D.clavienAuto(st));

export function validarComplicacoes(st, obito, dataCir) {
  const fin = clavienFinal(st);
  if (fin === 'V' && obito && !obito.data) return 'Clavien-Dindo V: indica a data do óbito.';
  if (st.complicacoes.some((e) => e.data && dataCir && e.data < dataCir)) return 'Há uma complicação com data anterior à cirurgia.';
  if (st.complicacoes.some((e) => e.tipo === 'outra' && !(e.notas || '').trim())) return 'Em «Outra complicação», escreve qual foi.';
  return '';
}

// Diálogo do Internamento: alta, reinternamento, transfusão, complicações e reintervenções de uma cirurgia.
export function ComplicacoesDialog({ close, id, tipoNovo }) {
  const o = get('operados', id);
  const fu = D.followupDe(o.processo);
  const [st, setSt0] = useState(() => {
    const e = estadoComplicacoes(o);
    if (tipoNovo) e.complicacoes = [...e.complicacoes, D.novoEvento(tipoNovo, today())];
    return { ...e, reops: acertarReops(e.complicacoes, e.reops) };
  });
  const setSt = (n) => setSt0({ ...n, reops: acertarReops(n.complicacoes, n.reops) });
  const [obito, setObito] = useState({ data: fu?.dataObito || today(), causa: fu?.causaObito || 'Complicação pós-operatória' });
  const [f, setF] = useState(() => ({ dataAlta: o.dataAlta || '', transfusao: o.transfusao || '', transfusaoUnidades: o.transfusaoUnidades || '', reinternamento30: o.reinternamento30 || '',
    reinternamentoData: o.reinternamentoData || '', reinternamentoMotivo: o.reinternamentoMotivo || '', reinternamentoAlta: o.reinternamentoAlta || '' }));
  const sf = (k) => (v) => setF({ ...f, [k]: v });
  const save = () => {
    const erro = validarComplicacoes(st, obito, o.dataCir);
    if (erro) return toast(erro, 'warn');
    if (f.dataAlta && f.dataAlta < o.dataCir) return toast('A data da alta é anterior à da cirurgia.', 'warn');
    if (f.reinternamento30 === 'Sim' && !f.reinternamentoData) return toast('Indica a data do reinternamento.', 'warn');
    if (f.reinternamento30 === 'Sim' && f.dataAlta && f.reinternamentoData < f.dataAlta) return toast('O reinternamento é anterior à alta.', 'warn');
    if (f.reinternamentoAlta && f.reinternamentoAlta < f.reinternamentoData) return toast('A alta do reinternamento é anterior ao reinternamento.', 'warn');
    if (f.reinternamento30 === 'Sim' && !f.dataAlta) return toast('Para registar um reinternamento, indica primeiro a data da alta.', 'warn');
    const reint = f.reinternamento30 === 'Sim';
    const extra = { ...f, ...(reint ? {} : { reinternamentoData: '', reinternamentoMotivo: '', reinternamentoAlta: '' }), ...(f.transfusao === 'Sim' ? {} : { transfusaoUnidades: '' }),
      reinternadoAtivo: reint && !!f.reinternamentoData && !f.reinternamentoAlta && f.reinternamentoData >= addDays(today(), -30) };
    const patch = {};
    for (const [k, v] of Object.entries(extra)) if (JSON.stringify(v ?? '') !== JSON.stringify(o[k] ?? '')) patch[k] = v;
    if (Object.keys(patch).length) update('operados', id, patch);
    const rec = D.guardarComplicacoes(id, st);
    if (rec?.clavien === 'V') D.registarObito(o.processo, o.nome, obito.data, obito.causa, id);
    const falta = st.complicacoes.filter((e) => !cdEvento(e)).length;
    toast(falta ? `Guardado. Falta o tratamento em ${falta} ${falta === 1 ? 'complicação' : 'complicações'}.` : `Guardado: ${rec?.clavien === '0' ? 'sem complicações' : rec?.clavien ? 'Clavien-Dindo ' + (CLAVIEN_LABEL[rec.clavien] || rec.clavien) : 'complicações por registar'}.`, falta ? 'warn' : 'ok');
    close(true);
  };
  const internado = D.estaInternado(o);
  const dp = o.dataCir ? diffDays(o.dataCir, f.dataAlta || today()) : null;
  const temReop = st.reops.length > 0;
  return html`<${Modal} title="Internamento: complicações e alta" size="xl" onClose=${() => close(false)} footer=${html`
      <span class="foot-note">O Clavien-Dindo do doente é o grau mais alto das complicações; o CCI soma todas.</span>
      <${Btn} kind="ghost" onClick=${() => close(false)}>Cancelar<//><${Btn} kind="primary" onClick=${save}>Guardar<//>`}>
    <p class="dialog-pt"><strong>${o.processo}</strong> ${o.nome}<br /><span class="muted">${o.cirurgia} · ${fmt(o.dataCir, 'dmY')}${internado && !f.dataAlta ? ` (D${dp})` : ''}</span></p>
    <h3 class="form-sec">Complicações até à alta e aos 30 dias</h3>
    <${ComplicacoesEditor} eventos=${st.complicacoes} onChange=${(v) => setSt({ ...st, complicacoes: v, semComplicacoes: v.length ? false : st.semComplicacoes })} dataCir=${o.dataCir} />
    <${ResumoComplicacoes} st=${st} setSt=${setSt} obito=${obito} setObito=${setObito} />
    <h3 class="form-sec">Reintervenções</h3>
    ${!temReop && html`<p class="muted small">Quando escolhes um tratamento cirúrgico (reoperação, drenagem cirúrgica, desbridamento no bloco…), a reintervenção é acrescentada aqui para completares a cirurgia e o código ICD-10-PCS.</p>`}
    <${Reops} reops=${st.reops} onChange=${(v) => setSt0({ ...st, reops: v })} />
    <h3 class="form-sec">Alta, transfusão e reinternamento</h3>
    <div class="form-grid form-grid-4">
      <${Field} label="Data da alta" hint=${f.dataAlta ? `${diffDays(o.dataCir, f.dataAlta)} dias de internamento` : internado ? 'Ainda internado' : ''}><${DateInput} value=${f.dataAlta} onChange=${sf('dataAlta')} /><//>
      <${Field} label="Transfusão (até 30 dias)"><${Seg} small value=${f.transfusao} onChange=${sf('transfusao')} options=${['Sim', 'Não']} /><//>
      ${f.transfusao === 'Sim' ? html`<${Field} label="Unidades de concentrado eritrocitário" className="span-2"><${Input} value=${f.transfusaoUnidades} onInput=${sf('transfusaoUnidades')} inputmode="numeric" /><//>` : html`<span class="span-2"></span>`}
      <${Field} label="Reinternamento até 30 dias após a alta"><${Seg} small value=${f.reinternamento30} onChange=${sf('reinternamento30')} options=${['Sim', 'Não']} /><//>
      ${f.reinternamento30 === 'Sim' && html`<${Field} label="Data do reinternamento"><${DateInput} value=${f.reinternamentoData} onChange=${sf('reinternamentoData')} /><//>
        <${Field} label="Alta do reinternamento"><${DateInput} value=${f.reinternamentoAlta} onChange=${sf('reinternamentoAlta')} /><//>
        <${Field} label="Motivo" className="span-4"><${Input} value=${f.reinternamentoMotivo} onInput=${sf('reinternamentoMotivo')} placeholder="ex.: desidratação por ileostomia de alto débito" /><//>`}
    </div>
  <//>`;
}

export const abrirComplicacoes = (id, tipoNovo) => openDialog(ComplicacoesDialog, { id, tipoNovo });
export { acertarReops };
