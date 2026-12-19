import { html, useState } from '../../vendor/ui.js';
import { list, get, insert, update, remove, choices, config, store } from '../store.js';
import { useDB, useRoute, setQuery, go, PageHead, Tabs, Btn, Search, Seg, Pt, Chip, Dot, InlineText, Select, Check, Empty, Icon, openDialog, toast, confirmDialog, PtLinks, Modal, Field, Input, TextArea, DateInput, DateBox } from '../ui/kit.js';
import { today, fmt, diffDays } from '../dates.js';
import * as D from '../domain.js';
import { ESTADOS_EXAME } from '../defaults.js';
import { pickRgoDate, perguntarDiscussao, DecisionDialog } from './dialogs.js';
import { CamposFicha, CamposCondicao } from './doentes.js';
import { DxPicker, dxInicial } from './padroes.js';
import { compDiagnostico, GRUPOS_COLON, labelGrupoColon } from '../clinico.js';
import { RESPOSTA, MRF, MRTRG } from '../clinico.js';
import { ageFromBirth } from '../dates.js';
import { ExcelBtn, exportarEstudos } from '../listas-excel.js';

const LABEL = Object.fromEntries(ESTADOS_EXAME.map((x) => [x.value, x.label]));
const CICLO = ['por pedir', 'pedido', 'marcado', 'realizado'];
const ICON = { 'por pedir': '', pedido: 'clock', marcado: 'calendar', realizado: 'check', dispensado: 'x' };

function avisarPassagem(rgo) {
  if (!rgo) return;
  // Estudo antigo (registo do passado): pergunta em que reunião foi discutido.
  if (rgo.antigo) return perguntarDiscussao(rgo, rgo.ref, 'Estudo completo: passou para a reunião de grupo.');
  toast(rgo.dataGrupo ? `Estudo completo: passou para a reunião de grupo de ${fmt(rgo.dataGrupo, 'wd')}.` : 'Estudo completo: passou para a reunião de grupo («Por marcar»).');
}

function dataDoEstado(x) {
  if (x.estado === 'realizado') return x.dataRealizado && ['feito a', x.dataRealizado];
  if (x.estado === 'marcado') return x.dataMarcada && ['marcado p/', x.dataMarcada];
  if (x.estado === 'pedido') return x.dataPedido && ['pedido', x.dataPedido];
  return null;
}

// Data em que o exame foi feito: a marcada, se já passou; senão hoje.
const dataFeitoProvavel = (x) => x.dataRealizado || (x.dataMarcada && x.dataMarcada <= today() ? x.dataMarcada : today());

// Ao marcar um exame como feito, pergunta a data de realização e o resultado.
function FeitoDialog({ close, id, estudoId }) {
  const x = get('exames', id);
  const lic = /\bLIC\b/i.test(x.tipo);
  const [data, setData] = useState(dataFeitoProvavel(x));
  const [res, setRes] = useState(x.resultado || '');
  const save = () => {
    if (!data) return toast('Indica a data de realização.', 'warn');
    if (data > today()) return toast('A data de realização não pode ser no futuro.', 'warn');
    update('exames', id, { estado: 'realizado', dataRealizado: data, dataPedido: x.dataPedido || data, resultado: res });
    close(true);
    avisarPassagem(D.verificarEstudo(estudoId));
  };
  return html`<${Modal} title=${x.tipo + ' — feito'} size="sm" onClose=${() => close(false)} footer=${html`
      <span class="grow"></span><${Btn} kind="ghost" onClick=${() => close(false)}>Cancelar<//><${Btn} kind="primary" onClick=${save}>Marcar como feito<//>`}>
    <div class="form-stack">
      <${Field} label=${lic ? 'Data da LIC' : 'Data de realização'}><${DateInput} value=${data} onChange=${setData} /><//>
      <${Field} label=${lic ? 'N.º da LIC' : 'Resultado'} hint=${lic ? '' : 'Opcional. Vai para o relatório do grupo.'}><${TextArea} value=${res} onInput=${setRes} rows=${lic ? 1 : 3} /><//>
    </div>
  <//>`;
}

// ── Um exame: carregar avança o estado (por pedir → pedido → marcado → feito) ──
function ExameChip({ x, estudoId }) {
  const atrasado = D.exameAtrasado(x);
  const d = dataDoEstado(x);
  const tip = [
    x.dataPedido && `pedido ${fmt(x.dataPedido, 'dm')}`, x.dataMarcada && `marcado ${fmt(x.dataMarcada, 'dm')}`,
    x.dataRealizado && `feito ${fmt(x.dataRealizado, 'dm')}`, x.resultado
  ].filter(Boolean).join(' · ');
  const avancar = () => {
    if (x.estado === 'realizado' || x.estado === 'dispensado') return openDialog(ExameDialog, { id: x.id, estudoId });
    const prox = CICLO[Math.min(CICLO.indexOf(x.estado) + 1, CICLO.length - 1)];
    if (prox === 'realizado') return openDialog(FeitoDialog, { id: x.id, estudoId });
    D.mudarEstadoExame(x, prox);
  };
  return html`<span class=${'xchip x-' + x.estado.replace(' ', '-') + (atrasado ? ' late' : '')}>
    <button type="button" class="xchip-main" title=${(tip ? tip + ' — ' : '') + 'carrega para avançar o estado'} onClick=${avancar}>
      <span class="xchip-ico">${ICON[x.estado] && html`<${Icon} name=${ICON[x.estado]} size=${13} />`}</span>
      <span class="xchip-name">${x.tipo}</span>
      ${d && html`<span class="xchip-date"><span class="xchip-when">${d[0]}</span> ${fmt(d[1], 'dm')}</span>`}
    </button>
    <button type="button" class="xchip-more" title="Detalhes, datas e resultado" onClick=${() => openDialog(ExameDialog, { id: x.id, estudoId })}><${Icon} name="edit" size=${12} /></button>
  </span>`;
}

function ExameDialog({ close, id, estudoId }) {
  const x = get('exames', id);
  const [f, setF] = useState({ ...x });
  const s = (k) => (v) => setF({ ...f, [k]: v });
  const save = () => {
    update('exames', id, { estado: f.estado, dataPedido: f.dataPedido, dataMarcada: f.dataMarcada, dataRealizado: f.estado === 'realizado' ? (f.dataRealizado || dataFeitoProvavel(f)) : f.dataRealizado, resultado: f.resultado });
    close(true);
    avisarPassagem(D.verificarEstudo(estudoId));
  };
  const lic = /\bLIC\b/i.test(x.tipo);
  return html`<${Modal} title=${x.tipo} size="md" onClose=${() => close(false)} footer=${html`
      <${Btn} kind="danger-quiet" icon="trash" onClick=${async () => { if (await confirmDialog(`Retirar «${x.tipo}» do estudo deste doente?`, { danger: true, ok: 'Retirar' })) { remove('exames', id); close(true); avisarPassagem(D.verificarEstudo(estudoId)); } }}>Retirar<//>
      <span class="grow"></span>
      <${Btn} kind="ghost" onClick=${() => close(false)}>Cancelar<//><${Btn} kind="primary" onClick=${save}>Guardar<//>`}>
    <div class="form-stack">
      <${Seg} value=${f.estado} onChange=${(v) => setF({ ...f, estado: v, dataPedido: v !== 'por pedir' && !f.dataPedido ? today() : f.dataPedido, dataRealizado: v === 'realizado' && !f.dataRealizado ? dataFeitoProvavel(f) : f.dataRealizado })} options=${ESTADOS_EXAME} />
      <div class="form-grid form-grid-3">
        <${Field} label="Pedido"><${DateInput} value=${f.dataPedido} onChange=${s('dataPedido')} /><//>
        <${Field} label="Marcado para"><${DateInput} value=${f.dataMarcada} onChange=${s('dataMarcada')} /><//>
        <${Field} label="Data de realização"><${DateInput} value=${f.dataRealizado} onChange=${s('dataRealizado')} /><//>
      </div>
      <${Field} label=${lic ? 'N.º da LIC' : 'Resultado / notas'} hint=${lic ? 'Passa para a lista de espera quando o doente for para cirurgia.' : 'Vai para o relatório do grupo.'}><${TextArea} value=${f.resultado} onInput=${s('resultado')} rows=${lic ? 1 : 3} /><//>
    </div>
  <//>`;
}

// Intervalos pedido → triagem → consulta, calculados enquanto se preenche.
function TemposAcesso({ e }) {
  const t = D.temposAcesso(e);
  const dias = (n) => (n === null ? '—' : n < 0 ? html`<span class="risk-text">datas trocadas</span>` : `${n} ${n === 1 ? 'dia' : 'dias'}`);
  return html`<div class="field tempos-acesso" aria-live="polite">
    <span class="field-label">Tempos de acesso</span>
    <dl>
      <div><dt>Pedido → triagem</dt><dd>${dias(t.pedidoTriagem)}</dd></div>
      <div><dt>Triagem → consulta</dt><dd>${dias(t.triagemConsulta)}</dd></div>
      <div class="total"><dt>Pedido → consulta</dt><dd>${dias(t.pedidoConsulta)}</dd></div>
    </dl>
  </div>`;
}

// ── Doente em estudo (novo / editar), com a lista de exames ─────────────────
function EstudoForm({ close, id, preset = '' }) {
  const cur = id ? get('estudo', id) : null;
  // Novo doente: o médico responsável é, por defeito, quem está a usar a app (se for médico).
  const euMedico = store.user?.pessoaId && D.medicosEquipa().some((p) => p.id === store.user.pessoaId) ? store.user.pessoaId : '';
  const [f, setF] = useState(cur ? { ...cur } : D.novoEstudo({ medicoId: euMedico, tipoPatologia: preset }));
  const reest = f.fase === 'reestadiamento';
  const fichaDe = (proc, loc) => { const d = D.doenteDe(proc); return D.novaFicha({ ...(d || {}), localizacao: loc || d?.localizacao || '' }); };
  const [p, setP] = useState(() => fichaDe(cur?.processo, cur?.tipoPatologia || preset));
  const [dx, setDx] = useState(() => dxInicial(f, 'suspeita'));
  const [dxTocado, setDxTocado] = useState(false);
  const setProcesso = (v) => {
    const d = D.doenteDe(v.trim());
    setF({ ...f, processo: v, ...(d && !f.nome ? { nome: d.nome } : {}) });
    if (d) setP(fichaDe(v.trim(), f.tipoPatologia || d.localizacao));
  };
  const [exames, setExames] = useState(() => (cur ? D.examesDe(id).map((x) => ({ ...x })) : D.examesPadrao(preset).map((tipo) => ({ tipo, estado: 'por pedir', dataPedido: '', dataMarcada: '', dataRealizado: '', resultado: '' }))));
  const [tocados, setTocados] = useState(!!cur);
  const [novoTipo, setNovoTipo] = useState('');
  const s = (k) => (v) => setF({ ...f, [k]: v });
  const medicos = D.pessoasPorTipo().filter((p) => p.tipo !== 'Secretariado');
  const setLocal = (v) => {
    setF({ ...f, tipoPatologia: v });
    if (p.localizacao !== v) setP({ ...p, localizacao: v, segmento: '', cid10: '' });
    if (!tocados) return setExames(D.examesPadrao(v).map((tipo) => ({ tipo, estado: 'por pedir', dataPedido: '', dataMarcada: '', dataRealizado: '', resultado: '' })));
    // recto / canal anal precisam de RM pélvica; no cólon sai, se ainda não foi pedida
    const rm = exames.find((x) => D.ehRM(x.tipo));
    if (D.precisaRM(v) && !rm) setExames([...exames, { tipo: 'RM pélvica', estado: 'por pedir', dataPedido: '', dataMarcada: '', dataRealizado: '', resultado: '' }]);
    if (!D.precisaRM(v) && rm && rm.estado === 'por pedir') setExames(exames.filter((x) => x !== rm));
  };
  const setEx = (i, patch) => { setTocados(true); setExames(exames.map((x, j) => (j === i ? { ...x, ...patch } : x))); };
  const addEx = () => {
    const t = novoTipo.trim();
    if (!t || exames.some((x) => x.tipo === t)) return;
    setTocados(true);
    setExames([...exames, { tipo: t, estado: 'por pedir', dataPedido: '', dataMarcada: '', dataRealizado: '', resultado: '' }]);
    setNovoTipo('');
  };
  const save = () => {
    if (!f.processo.trim() || !f.nome.trim()) return toast('Preenche o processo e o nome.', 'warn');
    if (!reest) {
      const t = D.temposAcesso(f);
      if (t.pedidoTriagem < 0) return toast('A data da triagem é anterior à do pedido. Confirma as datas.', 'warn');
      if (t.triagemConsulta < 0) return toast('A data da 1.ª consulta é anterior à da triagem. Confirma as datas.', 'warn');
      if (t.pedidoConsulta < 0) return toast('A data da 1.ª consulta é anterior à do pedido. Confirma as datas.', 'warn');
    }
    const idade = p.dataNasc ? String(ageFromBirth(p.dataNasc)) : p.idadeManual || f.idade || '';
    const dxCampos = dxTocado ? { dxTipo: dx.dxTipo, dxLocal: p.segmento || '', suspeita: compDiagnostico(dx.dxTipo, p.segmento, dx.dxLivre) || f.suspeita } : {};
    const rec = { ...f, ...dxCampos, processo: f.processo.trim(), nome: D.cleanNome(f.nome), idade };
    const { id: _i, createdAt: _c, updatedAt: _u, createdBy: _cb, updatedBy: _ub, _t: _tt, ...ficha } = p;
    const loc = ['Cólon', 'Recto', 'Canal anal'].includes(f.tipoPatologia) ? f.tipoPatologia : (f.tipoPatologia === 'Outra' ? 'Outra' : p.localizacao);
    const primeira = !reest && f.dataConsulta && (!D.doenteDe(rec.processo)?.dataPrimeiraConsulta || f.dataConsulta < D.doenteDe(rec.processo).dataPrimeiraConsulta) ? { dataPrimeiraConsulta: f.dataConsulta } : {};
    D.guardarDoente(rec.processo, { ...ficha, processo: rec.processo, nome: rec.nome, localizacao: loc, ...primeira });
    let eid = id;
    if (cur) update('estudo', id, rec);
    else eid = insert('estudo', rec).id;
    const antes = cur ? D.examesDe(id) : [];
    exames.forEach((x, i) => {
      const dados = { tipo: x.tipo, estado: x.estado, ordem: i + 1, dataPedido: x.dataPedido, dataMarcada: x.dataMarcada, dataRealizado: x.estado === 'realizado' ? (x.dataRealizado || dataFeitoProvavel(x)) : x.dataRealizado, resultado: x.resultado };
      if (x.id) { const o = antes.find((a) => a.id === x.id); if (o && JSON.stringify({ ...o, ...dados }) !== JSON.stringify(o)) update('exames', x.id, dados); }
      else insert('exames', { estudoId: eid, ...dados });
    });
    for (const a of antes) if (!exames.some((x) => x.id === a.id)) remove('exames', a.id);
    close(true);
    toast(cur ? 'Alterações guardadas.' : 'Doente acrescentado à Consulta.');
    avisarPassagem(D.verificarEstudo(eid));
  };
  const cancelar = async () => {
    if (await confirmDialog(`Retirar ${f.nome} da Consulta? (ex.: lesão benigna, seguido noutro hospital)`, { ok: 'Retirar do estudo', danger: true })) {
      update('estudo', id, { estado: 'Cancelado', motivoSaida: 'Retirado do estudo' });
      close(true);
    }
  };
  const disponiveis = choices('tipoExame').filter((t) => !exames.some((x) => x.tipo === t));
  return html`<${Modal} title=${reest ? 'Reestadiamento após neoadjuvância' : cur ? 'Doente da Consulta' : 'Novo doente da Consulta'} size="xl" onClose=${() => close(false)} footer=${html`
      ${cur && cur.estado === 'Em estudo' && html`<${Btn} kind="danger-quiet" icon="trash" onClick=${cancelar}>Retirar do estudo<//>`}
      <span class="grow"></span>
      <${Btn} kind="ghost" onClick=${() => close(false)}>Fechar<//>
      <${Btn} kind="primary" onClick=${save}>Guardar<//>`}>
    <div class="form-grid form-grid-4">
      <${Field} label="N.º de processo"><${Input} value=${f.processo} onInput=${setProcesso} inputmode="numeric" disabled=${reest} /><//>
      <${Field} label="Nome" className="span-2" hint="Podes colar do SClínico; o que estiver entre parênteses é removido."><${Input} value=${f.nome} onInput=${s('nome')} /><//>
      ${reest ? html`<${Field} label="Início do reestadiamento"><${DateInput} value=${f.dataConsulta} onChange=${s('dataConsulta')} /><//>`
        : html`<${Field} label="Origem"><${Select} value=${f.origem} onChange=${s('origem')} options=${choices('origemEstudo')} placeholder="—" /><//>
      <${Field} label="Data do pedido de consulta"><${DateInput} value=${f.dataPedidoConsulta} onChange=${s('dataPedidoConsulta')} /><//>
      <${Field} label="Data da triagem"><${DateInput} value=${f.dataTriagem} onChange=${s('dataTriagem')} /><//>
      <${Field} label="Data da 1.ª consulta"><${DateInput} value=${f.dataConsulta} onChange=${s('dataConsulta')} /><//>
      <${TemposAcesso} e=${f} />
      <${Field} label="Motivo de vinda à consulta" className="span-2" hint="Escolhe da lista ou escreve."><${Input} value=${f.motivo} onInput=${s('motivo')} list="motivos-consulta" placeholder="Ex.: rectorragias" /><//>
      <datalist id="motivos-consulta">${choices('motivoConsulta').map((m) => html`<option value=${m} />`)}</datalist>`}
      ${reest ? html`<${Field} label="Diagnóstico" className="span-4"><${Input} value=${f.suspeita} onInput=${s('suspeita')} /><//>`
        : html`<${DxPicker} value=${dx} onChange=${(nv) => { setDx(nv); setDxTocado(true); }} semLocal localExterno=${p.segmento} label="Diagnóstico / suspeita" spanTipo="span-1" />`}
      <${Field} label="Localização" className="span-2"><${Seg} small value=${f.tipoPatologia} onChange=${setLocal} options=${['Cólon', 'Recto', 'Canal anal', 'Outra']} /><//>
      <${Field} label="Médico responsável" className="span-2"><${Select} value=${f.medicoId} onChange=${s('medicoId')} options=${medicos.map((p) => ({ value: p.id, label: p.nome }))} placeholder="—" /><//>
      <${Field} label="Alerta" className="span-2" hint="Ex.: anticoagulado, alergias. Passa para a lista de espera."><${Input} value=${f.alerta} onInput=${s('alerta')} /><//>
      <${Field} label="Notas" className="span-2"><${Input} value=${f.notas} onInput=${s('notas')} /><//>
    </div>
    <h3 class="form-sec">Doente e diagnóstico</h3>
    <${CamposFicha} p=${{ ...p, localizacao: ['Cólon', 'Recto', 'Canal anal'].includes(f.tipoPatologia) ? f.tipoPatologia : '' }} set=${(np) => { if (np.segmento !== p.segmento && dx.dxTipo && dx.dxTipo !== 'Outro') setDxTocado(true); setP({ ...np, localizacao: p.localizacao }); }} compacto />
    ${!reest && html`<details class="sec-details" open=${!p.ecog && !p.peso}><summary>Condição do doente, apresentação e biologia <span class="muted small">(IMC, ECOG, Charlson, anticoagulação, CEA, RAS/BRAF)</span></summary>
      <${CamposCondicao} p=${p} set=${setP} /></details>`}
    ${reest && html`<h3 class="form-sec">Reestadiamento</h3>
    <div class="form-grid form-grid-4">
      <${Field} label="ycTNM"><span class="tnm-row"><${Select} value=${f.ycT} onChange=${s('ycT')} options=${['ycT0', 'ycT1', 'ycT2', 'ycT3', 'ycT4a', 'ycT4b']} placeholder="ycT" /><${Select} value=${f.ycN} onChange=${s('ycN')} options=${['ycN0', 'ycN1', 'ycN2']} placeholder="ycN" /><${Select} value=${f.ycM} onChange=${s('ycM')} options=${['ycM0', 'ycM1']} placeholder="ycM" /></span><//>
      <${Field} label="Resposta clínica"><${Select} value=${f.resposta} onChange=${s('resposta')} options=${RESPOSTA} placeholder="—" /><//>
      <${Field} label="MRF na RM"><${Select} value=${f.mrf} onChange=${s('mrf')} options=${MRF} placeholder="—" /><//>
      <${Field} label="mrTRG"><${Select} value=${f.mrTrg} onChange=${s('mrTrg')} options=${MRTRG} placeholder="—" /><//>
    </div>`}
    <div class="exam-table">
      <div class="exam-table-head"><strong>Exames e passos do estudo</strong><span class="muted small">${tocados ? '' : 'Propostos segundo a localização. '}Quando estiverem todos feitos (ou «não necessário»), o doente passa sozinho para a reunião de grupo.</span></div>
      ${exames.map((x, i) => html`<div class="exam-line" key=${x.id || x.tipo}>
        <span class="exam-name">${x.tipo}</span>
        <${Select} value=${x.estado} onChange=${(v) => setEx(i, { estado: v, dataPedido: v !== 'por pedir' && v !== 'dispensado' && !x.dataPedido ? today() : x.dataPedido, dataRealizado: v === 'realizado' && !x.dataRealizado ? dataFeitoProvavel(x) : x.dataRealizado })} options=${ESTADOS_EXAME} />
        <span class="exam-dates">
          <label>pedido <${DateBox} inline value=${x.dataPedido} onChange=${(v) => setEx(i, { dataPedido: v })} /></label>
          <label>marcado <${DateBox} inline value=${x.dataMarcada} onChange=${(v) => setEx(i, { dataMarcada: v })} /></label>
          <label class=${x.estado === 'realizado' && !x.dataRealizado ? 'need' : ''}>feito a <${DateBox} inline value=${x.dataRealizado} onChange=${(v) => setEx(i, { dataRealizado: v, ...(v && x.estado !== 'realizado' && v <= today() ? { estado: 'realizado' } : {}) })} /></label>
        </span>
        <input class="input exam-res" placeholder=${/\bLIC\b/i.test(x.tipo) ? 'N.º da LIC' : 'Resultado'} value=${x.resultado} onInput=${(e) => setEx(i, { resultado: e.target.value })} />
        <${Btn} kind="quiet" small icon="x" title="Retirar" onClick=${() => { setTocados(true); setExames(exames.filter((_, j) => j !== i)); }} />
      </div>`)}
      <div class="exam-add">
        <${Select} value=${novoTipo} onChange=${setNovoTipo} options=${disponiveis} placeholder="Acrescentar exame…" />
        <input class="input" placeholder="ou escreve outro" value=${disponiveis.includes(novoTipo) ? '' : novoTipo} onInput=${(e) => setNovoTipo(e.target.value)} />
        <${Btn} kind="ghost" small icon="plus" disabled=${!novoTipo.trim()} onClick=${addEx}>Acrescentar<//>
      </div>
    </div>
  <//>`;
}

function EstudoRow({ e }) {
  const ex = D.examesDe(e.id);
  const ficha = D.doenteDe(e.processo);
  const reest = e.fase === 'reestadiamento';
  const neo = reest && e.neoadjId ? get('neoadj', e.neoadjId) : null;
  const p = D.progressoEstudo(e);
  const medico = e.medicoId ? get('pessoas', e.medicoId) : null;
  const levarJa = async () => {
    const faltam = ex.filter((x) => !['realizado', 'dispensado'].includes(x.estado)).map((x) => x.tipo);
    const d = await pickRgoDate({ title: faltam.length ? `Levar já ao grupo (falta: ${faltam.join(', ')})` : 'Levar ao grupo', nome: `${e.processo} ${e.nome}`, initial: D.nextRgo(today(), false) });
    if (!d) return;
    const r = D.estudoParaRgo(e.id, { dataGrupo: d });
    if (d < today() && r) return openDialog(DecisionDialog, { id: r.id });
    toast(`Passou para a reunião de grupo de ${fmt(d, 'wd')}.`);
  };
  return html`<li class=${'row' + (p.atrasados || p.longo ? ' row-todo' : '')} key=${e.id}>
    <div class="row-main">
      <${Pt} processo=${e.processo} nome=${e.nome} sub=${D.subDoente(e.processo, e.idade)} />
      <div class="row-meta">
        ${e.tipoPatologia && html`<${Chip} tone="info">${(ficha?.segmento || e.tipoPatologia).toLowerCase()}${ficha?.distanciaMA ? ` · ${ficha.distanciaMA} cm da MA` : ''}<//>`}
        ${(e.voltas || 0) > 0 && html`<${Chip} tone="warn">voltou do grupo<//>`}
        <span class=${p.longo ? 'risk-text' : 'muted'}>${reest ? 'reestadiamento desde' : '1.ª consulta'} ${e.dataConsulta ? fmt(e.dataConsulta, 'dmY') : '—'}${p.dias !== null ? ` (há ${p.dias} ${p.dias === 1 ? 'dia' : 'dias'})` : ''}</span>
        ${ficha?.dataDiagnostico && !reest && html`<span class="muted">· diagnóstico ${fmt(ficha.dataDiagnostico, 'dmy')}</span>`}
        ${e.origem && html`<span class="muted">· ${e.origem}</span>`}
        ${medico && html`<span class="muted">· ${medico.abreviatura || medico.nome}</span>`}
      </div>
      ${!reest && (e.dataPedidoConsulta || e.dataTriagem) && html`<p class="row-acesso">${(() => { const t = D.temposAcesso(e); return html`
        ${e.dataPedidoConsulta && html`<span>pedido <strong>${fmt(e.dataPedidoConsulta, 'dmy')}</strong></span>`}
        ${e.dataTriagem && html`<span>${t.pedidoTriagem !== null ? html`<i>${t.pedidoTriagem} d</i>` : ''}triagem <strong>${fmt(e.dataTriagem, 'dmy')}</strong></span>`}
        ${e.dataConsulta && html`<span>${t.triagemConsulta !== null ? html`<i>${t.triagemConsulta} d</i>` : t.pedidoConsulta !== null ? html`<i>${t.pedidoConsulta} d</i>` : ''}consulta <strong>${fmt(e.dataConsulta, 'dmy')}</strong></span>`}`; })()}</p>`}
      <p class="row-dx">${e.suspeita}</p>
      ${e.motivo && html`<p class="row-motivo"><span>Motivo</span>${e.motivo}</p>`}
      ${reest && neo && html`<p class="row-motivo"><span>Neoadjuvância</span>${D.neoadjResumo(neo) || neo.tipo || '—'}</p>`}
      ${reest && (e.ycT || e.resposta) && html`<div class="row-meta">${[e.ycT, e.ycN, e.ycM].filter(Boolean).join('') && html`<${Chip} tone="info">${[e.ycT, e.ycN, e.ycM].filter(Boolean).join('')}<//>`}${e.resposta && html`<${Chip}>resposta ${e.resposta.toLowerCase()}<//>`}${e.mrTrg && html`<${Chip}>mrTRG ${e.mrTrg}<//>`}</div>`}
      ${e.alerta && html`<p class="row-alert"><${Icon} name="alert" size=${15} />${e.alerta}</p>`}
      <div class="xchips">${ex.map((x) => html`<${ExameChip} x=${x} estudoId=${e.id} key=${x.id} />`)}
        ${D.faltaRM(e) && html`<button type="button" class="xchip-add" onClick=${() => D.acrescentarExame(e.id, 'RM pélvica')}><${Icon} name="plus" size=${13} />RM pélvica em falta</button>`}</div>
      <${InlineText} value=${e.notas} placeholder="Notas" multiline onCommit=${(v) => update('estudo', e.id, { notas: v })} />
    </div>
    <div class="row-side">
      <div class="progress" title=${`${p.feitos} de ${p.total} feitos`}><span style=${{ width: (p.total ? (p.feitos / p.total) * 100 : 0) + '%' }}></span></div>
      <span class="small"><strong>${p.feitos}/${p.total}</strong> feitos${p.porPedir ? html` · <span class="warn-text">${p.porPedir} por pedir</span>` : ''}${p.atrasados ? html` · <span class="risk-text">${p.atrasados} atrasado${p.atrasados > 1 ? 's' : ''}</span>` : ''}</span>
    </div>
    <div class="row-actions">
      <${Btn} kind="ghost" small icon="group" onClick=${levarJa} title="Levar já à reunião de grupo, mesmo sem tudo feito">Grupo<//>
      <${Btn} kind="quiet" small icon="edit" title="Dados e exames" onClick=${() => openDialog(EstudoForm, { id: e.id })} />
      <${PtLinks} processo=${e.processo} />
    </div>
  </li>`;
}

// Filtro por médico responsável (especialista): «Todos», cada médico com doentes ou especialista, e «Sem médico».
const okMedico = (e, med) => !med || (med === 'sem' ? !e.medicoId : e.medicoId === med);
function opcoesMedico(base) {
  const eu = store.user?.pessoaId;
  const n = (id) => base.filter((e) => okMedico(e, id)).length;
  const meds = D.medicosEquipa().filter((p) => p.tipo === 'Especialista' || n(p.id) > 0)
    .sort((a, b) => (a.id === eu ? -1 : b.id === eu ? 1 : a.nome.localeCompare(b.nome)));
  return [{ value: '', label: 'Todos os médicos' },
    ...meds.map((p) => ({ value: p.id, label: `${p.nome}${p.id === eu ? ' (eu)' : ''} · ${n(p.id)}` })),
    ...(n('sem') ? [{ value: 'sem', label: `Sem médico atribuído · ${n('sem')}` }] : [])];
}

// Opções do filtro de localização de cada separador, com o número de doentes em cada uma.
function opcoesLocal(grupo, base) {
  const n = (k) => base.filter((e) => D.localFiltro(e) === k).length;
  const ops = grupo === 'recto' ? ['Recto', 'Canal anal'].map((k) => ({ value: k, label: k }))
    : grupo === 'colon' ? [...GRUPOS_COLON.map((g) => ({ value: g.key, label: g.key === 'outro' ? 'Outras' : g.label })), { value: 'sem', label: 'Sem segmento' }] : [];
  return ops.map((o) => ({ ...o, n: n(o.value) })).filter((o) => o.n > 0 || (o.value !== 'sem' && o.value !== 'outro'));
}

function Ativos({ q, grupo }) {
  const [busca, setBusca] = useState('');
  const filtro = q.f || 'todos';
  const loc = q.loc || '';
  const med = q.med || '';
  const doGrupo = D.estudosAtivos().filter((e) => D.grupoLocalizacao(e) === grupo);
  const locais = opcoesLocal(grupo, doGrupo);
  const rows = doGrupo
    .filter((e) => !loc || D.localFiltro(e) === loc)
    .filter((e) => okMedico(e, med))
    .filter((e) => D.matches(busca, e.processo, e.nome, e.suspeita, e.motivo))
    .filter((e) => {
      if (filtro === 'todos') return true;
      const p = D.progressoEstudo(e);
      if (filtro === 'porpedir') return p.porPedir > 0;
      if (filtro === 'atrasados') return p.atrasados > 0 || p.longo;
      return true;
    })
    .sort((a, b) => (a.dataConsulta || '').localeCompare(b.dataConsulta || ''));
  return html`
    <div class="toolbar">
      <${Seg} value=${filtro} onChange=${(v) => setQuery({ f: v })} options=${[{ value: 'todos', label: 'Todos' }, { value: 'porpedir', label: 'Com exames por pedir' }, { value: 'atrasados', label: 'Atrasados' }]} />
      <${Search} value=${busca} onInput=${setBusca} />
      <${Select} value=${med} onChange=${(v) => setQuery({ med: v })} options=${opcoesMedico(doGrupo)} title="Médico responsável" />
      <span class="count">${rows.length} ${rows.length === 1 ? 'doente' : 'doentes'}</span>
      <${ExcelBtn} small disabled=${!rows.length} onClick=${() => exportarEstudos('Consulta - ' + ({ recto: 'Recto e canal anal', colon: 'Cólon', outro: 'Outras localizações' }[grupo] || grupo) + (loc ? ' - ' + (grupo === 'colon' ? labelGrupoColon(loc) : loc) : '') + (med ? ' - ' + (med === 'sem' ? 'sem médico' : D.nomePessoa(med)) : ''), rows)} />
    </div>
    ${locais.length > 0 && html`<div class="loc-filtro" role="group" aria-label="Filtrar por localização">
      <button type="button" class=${'loc-pill' + (!loc ? ' on' : '')} aria-pressed=${!loc} onClick=${() => setQuery({ loc: '' })}>Todas <small>${doGrupo.length}</small></button>
      ${locais.map((o) => html`<button type="button" class=${'loc-pill' + (loc === o.value ? ' on' : '') + (o.n ? '' : ' vazio')} aria-pressed=${loc === o.value} onClick=${() => setQuery({ loc: loc === o.value ? '' : o.value })}>${o.label} <small>${o.n}</small></button>`)}
    </div>`}
    <p class="callout small"><${Icon} name="route" /><span>Carrega num exame para avançar o estado: <strong>por pedir → pedido → marcado → feito</strong>. O lápis abre as datas e o resultado. Quando tudo estiver feito, o doente passa sozinho para a reunião de grupo.</span></p>
    ${rows.length === 0 ? html`<${Empty} icon="search" title=${filtro === 'todos' ? 'Sem doentes nesta lista' : 'Nenhum doente com este filtro'} action=${html`<${Btn} kind="primary" icon="plus" onClick=${() => openDialog(EstudoForm, { preset: grupo === 'recto' ? 'Recto' : grupo === 'colon' ? 'Cólon' : '' })}>Novo doente<//>`}>Doentes vistos em consulta que ainda precisam de exames de estadiamento antes do grupo.<//>` : html`<ul class="rows">${rows.map((e) => html`<${EstudoRow} e=${e} key=${e.id} />`)}</ul>`}`;
}

const LOCAIS_HIST = [{ value: '', label: 'Todas as localizações' }, { value: 'Recto', label: 'Recto' }, { value: 'Canal anal', label: 'Canal anal' }, { value: 'colon', label: 'Cólon (todo)' },
  ...GRUPOS_COLON.map((g) => ({ value: g.key, label: 'Cólon · ' + (g.key === 'outro' ? 'outras' : g.label.toLowerCase()) })), { value: 'outra', label: 'Outras / por classificar' }];

function Historico({ fase = 'inicial' }) {
  const [busca, setBusca] = useState('');
  const [loc, setLoc] = useState('');
  const [med, setMed] = useState('');
  const okLoc = (e) => !loc || (loc === 'colon' ? e.tipoPatologia === 'Cólon' : D.localFiltro(e) === loc);
  const base = list('estudo', (e) => e.estado !== 'Em estudo' && (fase === 'reestadiamento') === (e.fase === 'reestadiamento'));
  const rows = base.filter((e) => okLoc(e) && okMedico(e, med) && D.matches(busca, e.processo, e.nome, e.suspeita)).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)).slice(0, loc || med ? 1000 : 200);
  const tone = { 'No grupo': 'info', 'Concluído': 'ok', 'Cancelado': 'neutral' };
  return html`
    <div class="toolbar"><${Search} value=${busca} onInput=${setBusca} />${fase !== 'reestadiamento' && html`<${Select} value=${loc} onChange=${setLoc} options=${LOCAIS_HIST} />`}<${Select} value=${med} onChange=${setMed} options=${opcoesMedico(base)} title="Médico responsável" /><span class="grow"></span><${ExcelBtn} small disabled=${!rows.length} onClick=${() => exportarEstudos(fase === 'reestadiamento' ? 'Reestadiamento - ja no grupo' : 'Consulta - ja no grupo', rows)} /></div>
    ${rows.length === 0 ? html`<${Empty} icon="search" title="Ainda nenhum doente passou ao grupo" />` : html`<div class="table-wrap"><table class="table">
      <thead><tr><th>Doente</th><th>Diagnóstico</th><th>Motivo</th><th>1.ª consulta</th><th>Exames</th><th>Estado</th><th></th></tr></thead>
      <tbody>${rows.map((e) => {
        const p = D.progressoEstudo(e);
        const rgo = e.rgoId ? get('rgo', e.rgoId) : null;
        return html`<tr key=${e.id}>
          <td><${Pt} processo=${e.processo} nome=${e.nome} /></td>
          <td>${e.suspeita}</td>
          <td>${e.motivo || ''}</td>
          <td class="nowrap">${fmt(e.dataConsulta, 'dmy')}</td>
          <td class="nowrap">${p.feitos}/${p.total}</td>
          <td><${Dot} tone=${tone[e.estado] || 'neutral'}>${e.estado}${e.estado === 'No grupo' && rgo?.dataGrupo ? ' ' + fmt(rgo.dataGrupo, 'dm') : ''}${e.motivoSaida && e.estado === 'Concluído' ? ' · ' + e.motivoSaida : ''}<//></td>
          <td class="nowrap">
            ${rgo && rgo.dataGrupo && html`<a class="btn btn-quiet btn-sm" href=${'#/rgo?tab=reuniao&data=' + rgo.dataGrupo}>Ver no grupo</a>`}
            ${e.estado === 'Cancelado' && html`<${Btn} kind="quiet" small onClick=${() => update('estudo', e.id, { estado: 'Em estudo', motivoSaida: '' })}>Reabrir<//>`}
            <${Btn} kind="quiet" small icon="edit" title="Ver" onClick=${() => openDialog(EstudoForm, { id: e.id })} />
          </td>
        </tr>`;
      })}</tbody>
    </table></div>`}`;
}

export function EstudoView() {
  useDB();
  const { q } = useRoute();
  const c = config();
  const ativos = D.estudosAtivos();
  const n = (g) => ativos.filter((e) => D.grupoLocalizacao(e) === g).length;
  const nOutro = n('outro');
  const tab = q.tab || 'recto';
  const preset = tab === 'recto' ? 'Recto' : tab === 'colon' ? 'Cólon' : '';
  const tabs = [
    { value: 'recto', label: 'Recto e canal anal', n: n('recto') },
    { value: 'colon', label: 'Cólon', n: n('colon') },
    ...(nOutro || tab === 'outro' ? [{ value: 'outro', label: 'Outras / por classificar', n: nOutro }] : []),
    { value: 'historico', label: 'Já passaram ao grupo' }
  ];
  return html`<div>
    <${PageHead} title="Consulta" sub=${`Doentes vistos em consulta a completar o estadiamento. Completo → reunião de grupo${c.estudo.paraGrupo === 'pormarcar' ? ' («Por marcar»)' : ' seguinte'}.`}>
      <${Btn} kind="primary" icon="plus" onClick=${() => openDialog(EstudoForm, { preset })}>Novo doente<//>
    <//>
    <${Tabs} value=${tab} onChange=${(v) => go('estudo', { tab: v })} tabs=${tabs} />
    ${tab === 'historico' ? html`<${Historico} />` : html`
      ${tab === 'recto' && html`<p class="muted small rm-note">Recto e canal anal: a RM pélvica faz parte do estadiamento e é acrescentada automaticamente.</p>`}
      <${Ativos} q=${q} grupo=${tab} key=${tab} />`}
  </div>`;
}

export function ReestadiamentoView() {
  useDB();
  const { q } = useRoute();
  const tab = q.tab || 'ativos';
  const [busca, setBusca] = useState('');
  const rows = D.reestAtivos().filter((e) => D.matches(busca, e.processo, e.nome, e.suspeita)).sort((a, b) => (a.dataConsulta || '').localeCompare(b.dataConsulta || ''));
  return html`<div>
    <${PageHead} title="Reestadiamento" sub="Exames após a neoadjuvância. Completo → nova reunião de grupo (pós-neoadjuvância)." />
    <${Tabs} value=${tab} onChange=${(v) => go('reestadiamento', { tab: v })} tabs=${[{ value: 'ativos', label: 'Em reestadiamento', n: rows.length }, { value: 'historico', label: 'Já passaram ao grupo' }]} />
    ${tab === 'historico' ? html`<${Historico} fase="reestadiamento" />` : html`
      <div class="toolbar"><${Search} value=${busca} onInput=${setBusca} /><span class="grow"></span><span class="count">${rows.length} ${rows.length === 1 ? 'doente' : 'doentes'}</span><${ExcelBtn} small disabled=${!rows.length} onClick=${() => exportarEstudos('Reestadiamento', rows)} /></div>
      <p class="callout small"><${Icon} name="route" /><span>Os doentes entram aqui a partir da <a href="#/neoadjuvancia">Neoadjuvância</a> («Reestadiamento»), com RM pélvica, TC TAP, retoscopia e CEA propostos. Regista o ycTNM e a resposta no lápis. Quando os exames estiverem feitos, o doente volta sozinho ao grupo.</span></p>
      ${rows.length === 0 ? html`<${Empty} icon="search" title="Sem doentes em reestadiamento">No fim da neoadjuvância, carrega em «Reestadiamento» no doente.<//>` : html`<ul class="rows">${rows.map((e) => html`<${EstudoRow} e=${e} key=${e.id} />`)}</ul>`}`}
  </div>`;
}
