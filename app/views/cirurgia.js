// Registo operatório (ASA, ICD-10-PCS, abordagem, anastomose, estoma, perfuração). Complicações, alta,
// reinternamento e reintervenções registam-se no Internamento.
// e registo da histologia (pTNM/ypTNM, gânglios, EMVI, R, CRM, mesos, TRG).
import { html, useState } from '../../vendor/ui.js';
import { get, update, uid } from '../store.js';
import { Btn, Seg, Select, Field, Input, TextArea, DateInput, Modal, Check, Chip, Icon, toast, openDialog, go } from '../ui/kit.js';
import { today, fmt, diffDays } from '../dates.js';
import * as D from '../domain.js';
import { CdChip } from './complicacoes.js';
import {
  ASA, ABORDAGEM, ANASTOMOSE, ANAST_TECNICA, ANAST_CONFIG, ESTOMA, CLAVIEN, CLAVIEN_LABEL, COMPLICACOES, PCS_FREQUENTES, pcsValido, pcsDescricao, CAUSA_OBITO,
  T_OPC, N_OPC, M_OPC, TIPO_HISTO, GRAU, RADICALIDADE, MESOS, TRG, MMR, SIM_NAO, estadioTNM, sugerirPcs,
  ISREC, PERFURACAO, BUDDING
} from '../clinico.js';
import { CirurgiaPicker, cirInicial } from './padroes.js';
import { perguntarDiscussao } from './dialogs.js';

// ── Códigos ICD-10-PCS: escolher da lista frequente ou escrever qualquer código ──
let pcsListId = 0;
export function PcsPicker({ value = [], onChange }) {
  const [txt, setTxt] = useState('');
  const [id] = useState(() => 'pcs-list-' + ++pcsListId);
  const add = () => {
    const t = txt.trim();
    if (!t) return;
    const code = t.split(/[\s—–-]+/)[0].toUpperCase();
    if (!pcsValido(code)) return toast('Código ICD-10-PCS inválido: são 7 caracteres (ex.: 0DTN4ZZ).', 'warn');
    if (value.some((p) => p.c === code)) { setTxt(''); return; }
    const resto = t.slice(t.indexOf(code) + code.length).replace(/^[\s—–-]+/, '').trim();
    onChange([...value, { c: code, d: pcsDescricao(code) || resto }]);
    setTxt('');
  };
  return html`<div class="pcs">
    ${value.length > 0 && html`<ul class="pcs-list">${value.map((p, i) => html`<li key=${p.c}>
      <code>${p.c}</code><input class="input input-plain" value=${p.d} placeholder="Descrição" onInput=${(e) => onChange(value.map((x, j) => (j === i ? { ...x, d: e.target.value } : x)))} />
      <button type="button" class="pcs-x" title=${'Retirar ' + p.c} onClick=${() => onChange(value.filter((_, j) => j !== i))}><${Icon} name="x" size=${14} /></button></li>`)}</ul>`}
    <div class="pcs-add">
      <input class="input" list=${id} value=${txt} placeholder="Escreve o código ou procura (ex.: sigmoid, ileostomia)…" onInput=${(e) => setTxt(e.target.value)} onKeyDown=${(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} />
      <datalist id=${id}>${PCS_FREQUENTES.map(([c, d]) => html`<option value=${c + ' — ' + d} />`)}</datalist>
      <${Btn} kind="ghost" small icon="plus" disabled=${!txt.trim()} onClick=${add}>Acrescentar<//>
    </div>
  </div>`;
}

// ── Registo operatório ──────────────────────────────────────────────────────
export function Reops({ reops, onChange }) {
  const set = (i, patch) => onChange(reops.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  return html`<div class="reops">
    ${reops.map((r, i) => html`<div class="reop" key=${r.id}>
      <div class="form-grid form-grid-4">
        <${Field} label="Data"><${DateInput} value=${r.data} onChange=${(v) => set(i, { data: v })} /><//>
        <${Field} label=${r.eventoId ? 'Motivo (da complicação)' : 'Motivo'} className="span-3"><${Input} value=${r.motivo} onInput=${(v) => set(i, { motivo: v })} placeholder="ex.: deiscência anastomótica" /><//>
        <${Field} label="Cirurgia realizada" className="span-4"><${Input} value=${r.cirurgia} onInput=${(v) => set(i, { cirurgia: v })} placeholder="ex.: relaparotomia, lavagem, desmontagem da anastomose e colostomia terminal" /><//>
      </div>
      <span class="field-label">Procedimento (ICD-10-PCS)</span>
      <${PcsPicker} value=${r.pcs || []} onChange=${(v) => set(i, { pcs: v })} />
      <${Btn} kind="danger-quiet" small icon="trash" onClick=${() => onChange(reops.filter((_, j) => j !== i))}>Retirar esta reintervenção<//>
    </div>`)}
    <${Btn} kind="ghost" small icon="plus" onClick=${() => onChange([...reops, { id: uid(), data: '', motivo: '', cirurgia: '', pcs: [] }])}>Acrescentar reintervenção<//>
  </div>`;
}

export function CirurgiaDialog({ close, id }) {
  const o = get('operados', id);
  const fu = D.followupDe(o.processo);
  const [cx, setCx] = useState(() => cirInicial(o));
  const sug = (c, estoma) => sugerirPcs(c.cirTipo, c.abordagem, c.convertida, estoma);
  const [pcsAuto, setPcsAuto] = useState(() => !(o.pcs || []).length);
  const [f, setF] = useState(() => {
    const base = { asa: '', urgente: false, principal: o.principal ?? !!o.oncologico, pcs: [], abordagem: '', anastomose: '', anastTecnica: '', anastConfig: '', estoma: '', duracao: '', dataAlta: '', compSem: false, compOutras: '', clavien: '', reops: [], ...o };
    const c = cirInicial(o);
    // Equipa cirúrgica: se ainda não foi registada, parte dos cirurgiões da sala do bloco.
    const sala = o.salaId ? get('salas', o.salaId) : null;
    const semEquipa = !o.cirurgiaoId && !(o.ajudantesIds || []).length;
    const equipa = semEquipa && sala?.cirurgioes?.length ? { cirurgiaoId: sala.cirurgioes[0], ajudantesIds: sala.cirurgioes.slice(1) } : { cirurgiaoId: o.cirurgiaoId || '', ajudantesIds: o.ajudantesIds || [] };
    return { ...base, ...equipa, equipaOutros: o.equipaOutros || '', anestesista: o.anestesista || '', abordagem: c.abordagem, convertida: c.convertida, cirTipo: c.cirTipo, pcs: (o.pcs || []).length ? o.pcs : sug(c, o.estoma) };
  });
  const medicos = D.medicosEquipa();
  const toggleAjudante = (pid) => setF({ ...f, ajudantesIds: (f.ajudantesIds || []).includes(pid) ? f.ajudantesIds.filter((x) => x !== pid) : [...(f.ajudantesIds || []), pid] });
  const onCir = (nv, texto) => { setCx(nv); setF({ ...f, cirurgia: texto, cirTipo: nv.cirTipo, abordagem: nv.abordagem, convertida: !!nv.convertida, ...(pcsAuto ? { pcs: sug(nv, f.estoma) } : {}) }); };
  const setEstoma = (v) => setF({ ...f, estoma: v, ...(pcsAuto ? { pcs: sug(cx, v) } : {}) });
  const s = (k) => (v) => setF({ ...f, [k]: v });
  const semAnast = !f.anastomose || f.anastomose === 'Sem anastomose';
  const save = () => {
    if (o.dataAlta && f.dataCir > o.dataAlta) return toast('A data da cirurgia fica depois da alta registada no Internamento.', 'warn');
    if (f.estomaEncerramento && f.estomaEncerramento < f.dataCir) return toast('A data de encerramento do estoma é anterior à cirurgia.', 'warn');
    const campos = ['dataCir', 'cirurgia', 'cirTipo', 'convertida', 'asa', 'urgente', 'principal', 'pcs', 'abordagem', 'anastomose', 'anastTecnica', 'anastConfig', 'estoma', 'duracao',
      'perfuracao', 'estomaEncerramento', 'estomaDefinitivo', 'cirurgiaoId', 'ajudantesIds', 'equipaOutros', 'anestesista'];
    const patch = {};
    for (const k of campos) if (JSON.stringify(f[k] ?? '') !== JSON.stringify(o[k] ?? '')) patch[k] = f[k];
    if (semAnast) { if (o.anastTecnica) patch.anastTecnica = ''; if (o.anastConfig) patch.anastConfig = ''; }
    if (Object.keys(patch).length) update('operados', id, patch);
    const novo = get('operados', id);
    toast(D.estaInternado(novo) && !o.asa ? 'Registo operatório guardado. O doente está no Internamento, onde se registam as complicações e a alta.' : 'Registo operatório guardado.');
    close(true);
  };
  const estInfo = D.estomaInfo({ ...o, ...f });
  const internado = D.estaInternado(o);
  const ev = D.eventosDe(o);
  const irInternamento = () => { close(false); go('internamento', internado ? { q: o.processo } : { tab: 'anteriores', periodo: 'todos', q: o.processo }); };
  return html`<${Modal} title="Registo operatório" size="xl" onClose=${() => close(false)} footer=${html`
      <span class="foot-note">${D.registoEmFalta(f).length ? 'Em falta: ' + D.registoEmFalta(f).join(', ') : 'Registo operatório completo.'}</span>
      <${Btn} kind="ghost" onClick=${() => close(false)}>Fechar<//><${Btn} kind="primary" onClick=${save}>Guardar<//>`}>
    <p class="dialog-pt"><strong>${o.processo}</strong> ${o.nome}<br /><span class="muted">${o.diagnostico}</span></p>
    <h3 class="form-sec">Cirurgia</h3>
    <div class="form-grid form-grid-4">
      <${Field} label="Data da cirurgia"><${DateInput} value=${f.dataCir} onChange=${s('dataCir')} /><//>
      <${Field} label="ASA" className="span-2"><${Seg} small value=${f.asa} onChange=${s('asa')} options=${ASA} /><//>
      <span></span>
      <${CirurgiaPicker} value=${cx} onChange=${onCir} label="Cirurgia realizada" conversao />
      <${Field} label="Duração (minutos)"><${Input} value=${f.duracao} onInput=${s('duracao')} inputmode="numeric" placeholder="ex.: 180" /><//>
      <span></span>
      <div class="field span-2 checks-inline"><${Check} checked=${f.urgente} onChange=${s('urgente')} label="Cirurgia urgente" /><${Check} checked=${f.principal} onChange=${s('principal')} label="Cirurgia oncológica principal (conta para a sobrevida)" /></div>
    </div>
    <span class="field-label">Procedimentos (ICD-10-PCS)</span>
    <${PcsPicker} value=${f.pcs || []} onChange=${(v) => { setPcsAuto(false); setF({ ...f, pcs: v }); }} />
    <p class="muted small">${pcsAuto && (f.pcs || []).length ? 'Códigos sugeridos a partir da cirurgia, da abordagem e do estoma — confirma-os. ' : ''}Confirma sempre com as regras de codificação do hospital.</p>
    <div class="form-grid form-grid-4">
      <${Field} label="Anastomose"><${Select} value=${f.anastomose} onChange=${s('anastomose')} options=${ANASTOMOSE} placeholder="—" /><//>
      <${Field} label="Técnica"><${Seg} small value=${semAnast ? '' : f.anastTecnica} onChange=${s('anastTecnica')} options=${ANAST_TECNICA} /><//>
      <${Field} label="Configuração"><${Select} value=${semAnast ? '' : f.anastConfig} onChange=${s('anastConfig')} options=${ANAST_CONFIG} placeholder="—" disabled=${semAnast} /><//>
      <${Field} label="Estoma"><${Select} value=${f.estoma} onChange=${setEstoma} options=${ESTOMA} placeholder="—" /><//>
      ${D.estomaTemporario(f) && html`<${Field} label=${f.estoma === 'Colostomia terminal' ? 'Reconstrução do trânsito' : 'Encerramento do estoma'} hint=${estInfo?.fechado && !f.estomaEncerramento ? `Cirurgia de reconstrução registada a ${fmt(estInfo.fechado, 'dmY')}` : 'Data da cirurgia'}><${DateInput} value=${f.estomaEncerramento} onChange=${s('estomaEncerramento')} /><//>
        <div class="field span-3 checks-inline"><${Check} checked=${!!f.estomaDefinitivo} onChange=${s('estomaDefinitivo')} label="Ficou definitivo (não vai ser encerrado nem reconstruído)" /></div>`}
      <${Field} label="Perfuração do tumor / peça" className="span-2"><${Seg} small value=${f.perfuracao} onChange=${s('perfuracao')} options=${PERFURACAO.map((x) => ({ value: x, label: x === 'Não' ? 'Não' : x.replace('Perfuração ', '') }))} /><//>
    </div>
    <h3 class="form-sec">Equipa cirúrgica</h3>
    <div class="form-grid form-grid-4">
      <${Field} label="Cirurgião principal"><${Select} value=${f.cirurgiaoId} onChange=${(v) => setF({ ...f, cirurgiaoId: v, ajudantesIds: (f.ajudantesIds || []).filter((x) => x !== v) })} options=${medicos.map((p) => ({ value: p.id, label: p.nome }))} placeholder="—" /><//>
      <div class="field span-3"><span class="field-label">Ajudantes</span>
        <div class="equipa-pills">${medicos.filter((p) => p.id !== f.cirurgiaoId).map((p) => html`<button type="button" class=${'opt-pill' + ((f.ajudantesIds || []).includes(p.id) ? ' on' : '')} aria-pressed=${(f.ajudantesIds || []).includes(p.id)} onClick=${() => toggleAjudante(p.id)}>${p.nome}<small>${p.tipo === 'Especialista' ? '' : ' · ' + p.tipo.replace('Interno ', '')}</small></button>`)}
          ${!medicos.length && html`<span class="muted small">Acrescenta as pessoas da equipa em Equipa para as escolheres aqui.</span>`}</div></div>
      <${Field} label="Outros elementos" className="span-2" hint="Quem não está na lista da Equipa, separados por vírgulas."><${Input} value=${f.equipaOutros} onInput=${s('equipaOutros')} /><//>
      <${Field} label="Anestesista" className="span-2"><${Input} value=${f.anestesista} onInput=${s('anestesista')} /><//>
    </div>
    <div class="internamento-resumo">
      <div>
        <h3 class="form-sec">Internamento</h3>
        <p class="small">${internado ? html`<strong>Internado</strong> (D${diffDays(o.dataCir, today())} pós-op)` : o.dataAlta ? html`Alta a ${fmt(o.dataAlta, 'dmY')} · ${diffDays(o.dataCir, o.dataAlta)} dias de internamento` : o.tipoAdmissao === 'Ambulatório' ? 'Ambulatório' : html`<span class="warn-text">Alta por registar</span>`}
          ${o.reinternamento30 === 'Sim' ? html` · reinternamento ${fmt(o.reinternamentoData, 'dm')}` : ''}</p>
        <div class="row-meta">${(o.clavien || ev.length > 0) && html`<${CdChip} cd=${o.clavien} prefixo="Clavien-Dindo" />`}
          ${ev.map((e) => html`<${Chip}>${D.complicacoesResumo({ ...o, complicacoes: [e], clavien: '' }) || ''}<//>`)}
          ${(o.reops || []).length > 0 && html`<${Chip} tone="risk">${(o.reops || []).length} ${(o.reops || []).length === 1 ? 'reintervenção' : 'reintervenções'}<//>`}
          ${!ev.length && !o.clavien && html`<span class="muted small">Complicações ainda não registadas.</span>`}</div>
      </div>
      <${Btn} kind="ghost" small icon="bed" onClick=${irInternamento}>${internado ? 'Ir para o Internamento' : 'Abrir no Internamento'}<//>
    </div>
    <p class="muted small">Complicações (com Clavien-Dindo automático), reintervenções, transfusões, alta e reinternamento registam-se no <strong>Internamento</strong>.</p>
  <//>`;
}

export const abrirRegisto = (id) => openDialog(CirurgiaDialog, { id });

// ── Histologia ──────────────────────────────────────────────────────────────
export function HistologiaDialog({ close, id }) {
  const o = get('operados', id);
  const loc = o.tipoPatologia || D.doenteDe(o.processo)?.localizacao || '';
  const teveNeo = o.hPrefixo === 'yp';
  const [f, setF] = useState({ hData: '', hTipo: '', hGrau: '', hPrefixo: teveNeo ? 'yp' : 'p', hT: '', hN: '', hM: 'M0', hEstadio: '', hGg: '', hGgPos: '', hEmvi: '', hLvi: '', hPni: '', hR: '', hCrm: '', hMargemDistal: '', hMesos: '', hTrg: '', hMmr: '', hNotas: '', ...o });
  const s = (k) => (v) => setF({ ...f, [k]: v });
  const auto = loc === 'Canal anal' ? '' : estadioTNM(f.hT, f.hN, f.hM || 'M0');
  const recto = loc === 'Recto' || loc === 'Canal anal';
  const save = () => {
    if (f.hGg !== '' && f.hGgPos !== '' && Number(f.hGgPos) > Number(f.hGg)) return toast('Há mais gânglios positivos do que gânglios isolados.', 'warn');
    const campos = ['hData', 'hTipo', 'hGrau', 'hPrefixo', 'hT', 'hN', 'hM', 'hEstadio', 'hGg', 'hGgPos', 'hEmvi', 'hLvi', 'hPni', 'hR', 'hCrm', 'hMargemDistal', 'hMesos', 'hTrg', 'hMmr', 'hNotas', 'hDepositos', 'hBudding'];
    const patch = { histologiaPronta: true };
    for (const k of campos) if ((f[k] ?? '') !== (o[k] ?? '')) patch[k] = f[k];
    if (!f.hData && !o.hData) patch.hData = today();
    update('operados', id, patch);
    const auto = D.histologiaParaGrupoAuto(id);
    close(true);
    if (auto?.antigo) return perguntarDiscussao(auto, f.hData || o.dataCir, 'Histologia registada: passou para a reunião de grupo pós-operatória.');
    toast(auto ? (!auto.data ? 'Histologia registada. O doente passou para a reunião de grupo («Por marcar»).' : `Histologia registada. O doente passou para a reunião de grupo de ${fmt(auto.data, 'wd')}.`) : 'Histologia registada.');
  };
  return html`<${Modal} title="Histologia" size="xl" onClose=${() => close(false)} footer=${html`
      <span class="foot-note">${auto || f.hEstadio ? `Estádio ${f.hEstadio || auto}${f.hEstadio ? ' (escrito à mão)' : ' (AJCC 8.ª ed.)'}` : ''}</span>
      <${Btn} kind="ghost" onClick=${() => close(false)}>Fechar<//><${Btn} kind="primary" onClick=${save}>Guardar<//>`}>
    <p class="dialog-pt"><strong>${o.processo}</strong> ${o.nome}<br /><span class="muted">${o.cirurgia} · ${fmt(o.dataCir, 'dmY')}</span></p>
    <div class="form-grid form-grid-4">
      <${Field} label="Data do resultado"><${DateInput} value=${f.hData} onChange=${s('hData')} /><//>
      <${Field} label="Tipo histológico" className="span-2"><${Select} value=${f.hTipo} onChange=${s('hTipo')} options=${TIPO_HISTO} placeholder="—" /><//>
      <${Field} label="Grau"><${Select} value=${f.hGrau} onChange=${s('hGrau')} options=${GRAU} placeholder="—" /><//>
    </div>
    <h3 class="form-sec">Estadiamento</h3>
    <div class="form-grid form-grid-4">
      <${Field} label="Prefixo" hint="yp após neoadjuvância"><${Seg} small value=${f.hPrefixo} onChange=${s('hPrefixo')} options=${[{ value: 'p', label: 'p' }, { value: 'yp', label: 'yp' }]} /><//>
      <${Field} label="T"><${Select} value=${f.hT} onChange=${s('hT')} options=${T_OPC.map((x) => ({ value: x, label: f.hPrefixo + x }))} placeholder="—" /><//>
      <${Field} label="N"><${Select} value=${f.hN} onChange=${s('hN')} options=${N_OPC.map((x) => ({ value: x, label: f.hPrefixo + x }))} placeholder="—" /><//>
      <${Field} label="M" hint="M0 se sem metástases conhecidas"><${Select} value=${f.hM} onChange=${s('hM')} options=${M_OPC} placeholder="—" /><//>
      <${Field} label="Gânglios isolados"><${Input} value=${f.hGg} onInput=${s('hGg')} inputmode="numeric" /><//>
      <${Field} label="Gânglios positivos"><${Input} value=${f.hGgPos} onInput=${s('hGgPos')} inputmode="numeric" /><//>
      <${Field} label="Estádio" hint=${auto ? `Calculado: ${auto}. Escreve só para corrigir.` : loc === 'Canal anal' ? 'Canal anal: escreve o estádio.' : ''}><${Input} value=${f.hEstadio} onInput=${s('hEstadio')} placeholder=${auto || '—'} /><//>
      <${Field} label="Radicalidade"><${Seg} small value=${f.hR} onChange=${s('hR')} options=${RADICALIDADE} /><//>
    </div>
    <h3 class="form-sec">Fatores de prognóstico e qualidade</h3>
    <div class="form-grid form-grid-4">
      <${Field} label="EMVI"><${Seg} small value=${f.hEmvi} onChange=${s('hEmvi')} options=${SIM_NAO} /><//>
      <${Field} label="Invasão linfovascular"><${Seg} small value=${f.hLvi} onChange=${s('hLvi')} options=${SIM_NAO} /><//>
      <${Field} label="Invasão perineural"><${Seg} small value=${f.hPni} onChange=${s('hPni')} options=${SIM_NAO} /><//>
      <${Field} label="MMR"><${Select} value=${f.hMmr} onChange=${s('hMmr')} options=${MMR} placeholder="—" /><//>
      <${Field} label="Depósitos tumorais"><${Seg} small value=${f.hDepositos} onChange=${s('hDepositos')} options=${SIM_NAO} /><//>
      <${Field} label="Budding tumoral"><${Select} value=${f.hBudding} onChange=${s('hBudding')} options=${BUDDING} placeholder="—" /><//>
      <span></span><span></span>
      <${Field} label="Margem circunferencial (mm)" hint=${f.hCrm !== '' && D.crmPositiva(f) ? 'CRM positiva (≤ 1 mm)' : recto ? '' : 'Sobretudo no recto'}><${Input} value=${f.hCrm} onInput=${s('hCrm')} inputmode="decimal" /><//>
      <${Field} label="Margem distal (mm)"><${Input} value=${f.hMargemDistal} onInput=${s('hMargemDistal')} inputmode="decimal" /><//>
      <${Field} label=${recto ? 'Qualidade do mesorreto' : 'Qualidade do mesocólon'} className="span-2"><${Seg} small value=${f.hMesos} onChange=${s('hMesos')} options=${MESOS} /><//>
      ${f.hPrefixo === 'yp' && html`<${Field} label="Grau de regressão tumoral (TRG, AJCC/CAP)" className="span-2"><${Select} value=${f.hTrg} onChange=${s('hTrg')} options=${TRG} placeholder="—" /><//>`}
      <${Field} label="Notas" className=${f.hPrefixo === 'yp' ? 'span-2' : 'span-4'}><${Input} value=${f.hNotas} onInput=${s('hNotas')} /><//>
    </div>
  <//>`;
}

export const abrirHistologia = (id) => openDialog(HistologiaDialog, { id });
