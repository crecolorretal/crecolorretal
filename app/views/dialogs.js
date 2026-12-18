import { html, useState } from '../../vendor/ui.js';
import { get, insert, update, remove, list, config, choices } from '../store.js';
import { Modal, Btn, Field, Input, TextArea, DateInput, Select, Check, Seg, toast, confirmDialog, openDialog, Icon, Chip } from '../ui/kit.js';
import { today, fmt, addDays, diffDays, ageFromBirth } from '../dates.js';
import * as D from '../domain.js';
import { DxPicker, CirurgiaPicker, dxInicial, cirInicial } from './padroes.js';
import { DX_ONCOLOGICOS, grupoDoSegmento } from '../clinico.js';

const set = (state, setState) => (k) => (v) => setState({ ...state, [k]: v });

// ── Doente para o grupo oncológico (novo / editar) ─────────────────────────
export function RgoForm({ close, id, preset }) {
  const cur = id ? get('rgo', id) : null;
  const [f, setF] = useState(cur ? JSON.parse(JSON.stringify(cur)) : D.novoRgo({ dataGrupo: D.nextRgo(), ...(preset || {}) }));
  const s = set(f, setF);
  const [dx, setDx] = useState(() => dxInicial(f));
  const onDx = (nv, texto) => { setDx(nv); setF({ ...f, diagnostico: texto, dxTipo: nv.dxTipo, dxLocal: nv.dxLocal }); };
  const ex = f.exames || {};
  const setEx = (k, v) => {
    const exames = { ...ex, [k]: v };
    const datasPedido = { ...(f.datasPedido || {}) };
    if (v && ['tc', 'rmn', 'colono'].includes(k) && !datasPedido[k]) datasPedido[k] = today();
    setF({ ...f, exames, datasPedido, pedidoExames: !!(exames.tc || exames.rmn || exames.colono || exames.outro) });
  };
  const setDataEx = (k, v) => setF({ ...f, datasExame: { ...(f.datasExame || {}), [k]: v } });
  // Reunião que já passou e ainda sem decisão: grava e abre logo a decisão (registo do passado).
  const passada = !!f.dataGrupo && f.dataGrupo < today() && f.status === 'Espera' && !f.decisao;
  const save = () => {
    if (!f.processo.trim() || !f.nome.trim()) return toast('Preenche o processo e o nome.', 'warn');
    const rec = { ...f, processo: f.processo.trim(), nome: D.cleanNome(f.nome) };
    const gravado = cur ? update('rgo', id, rec) : insert('rgo', rec);
    D.garantirDoente(rec.processo, rec.nome);
    close(true);
    if (passada) openDialog(DecisionDialog, { id: gravado.id });
    else toast(cur ? 'Alterações guardadas.' : 'Doente acrescentado ao grupo.');
  };
  const cancelar = async () => {
    if (await confirmDialog(`Cancelar ${f.nome} no grupo oncológico? Deixa de aparecer nas listas.`, { ok: 'Cancelar doente', danger: true })) {
      update('rgo', id, { status: 'Cancelado' });
      close(true);
    }
  };
  const exRow = (k, label) => html`<div class="exam-row">
    <${Check} checked=${ex[k]} onChange=${(v) => setEx(k, v)} label=${label} />
    ${ex[k] && html`<label class="mini">pedido <${DateInput} value=${f.datasPedido?.[k]} onChange=${(v) => setF({ ...f, datasPedido: { ...(f.datasPedido || {}), [k]: v } })} /></label>
      <label class="mini">realizado <${DateInput} value=${f.datasExame?.[k]} onChange=${(v) => setDataEx(k, v)} /></label>`}
  </div>`;
  return html`<${Modal} title=${cur ? 'Editar doente do grupo' : 'Novo doente para o grupo oncológico'} size="lg" onClose=${() => close(false)} footer=${html`
      ${cur && cur.status !== 'Cancelado' && html`<${Btn} kind="danger-quiet" icon="trash" onClick=${cancelar}>Cancelar doente<//>`}
      <span class="grow"></span>
      <${Btn} kind="ghost" onClick=${() => close(false)}>Fechar<//>
      <${Btn} kind="primary" onClick=${save}>${passada ? 'Guardar e registar a decisão' : 'Guardar'}<//>`}>
    ${passada && html`<p class="callout small"><${Icon} name="undo" /><span>Reunião de ${fmt(f.dataGrupo, 'long')}, que já passou: ao guardar, registas logo a decisão que foi tomada.</span></p>`}
    <div class="form-grid">
      <${Field} label="N.º de processo"><${Input} value=${f.processo} onInput=${(v) => { const d = D.doenteDe(v.trim()); setF({ ...f, processo: v, ...(d && !f.nome ? { nome: d.nome } : {}) }); }} inputmode="numeric" /><//>
      <${Field} label="Nome" hint="Podes colar do SClínico: o que estiver entre parênteses é removido."><${Input} value=${f.nome} onInput=${s('nome')} /><//>
      <${Field} label="Tipo de discussão"><${Select} value=${f.tipo} onChange=${s('tipo')} options=${choices('tipoRgo')} /><//>
      <${Field} label="Data do grupo" hint=${avisoDiaRod(f.dataGrupo, cur?.dataGrupo === f.dataGrupo)}><${DateInput} value=${f.dataGrupo} onChange=${s('dataGrupo')} /><//>
      <${DxPicker} value=${dx} onChange=${onDx} spanTipo="" />
      ${f.diagnostico && dx.dxTipo !== 'Outro' && f.diagnostico !== D.textoDx(dx) && html`<p class="field field-wide muted small">Texto registado: ${f.diagnostico}</p>`}
      <${Field} label="Estado"><${Select} value=${f.status} onChange=${s('status')} options=${['Espera', D.ESTADO_RGO_ESTUDO, 'Realizado', 'Cancelado']} /><//>
      <div class="field field-wide"><span class="field-label">Exames pedidos</span>
        ${exRow('tc', 'TC')}${exRow('rmn', 'RM')}${exRow('colono', 'Colonoscopia')}
        <div class="exam-row"><${Check} checked=${ex.outro} onChange=${(v) => setEx('outro', v)} label="Outro" />${ex.outro && html`<${Input} value=${ex.outroTxt} onInput=${(v) => setF({ ...f, exames: { ...ex, outroTxt: v } })} placeholder="Qual?" />`}</div>
      </div>
      <${Field} label="Notas" wide><${TextArea} value=${f.notas} onInput=${s('notas')} /><//>
      ${f.historico && html`<div class="field field-wide"><span class="field-label">Histórico de discussões</span><pre class="hist">${f.historico}</pre></div>`}
    </div>
  <//>`;
}

// ── Doente da lista de espera (novo / editar) ──────────────────────────────
export function ListaForm({ close, id, preset }) {
  const cur = id ? get('lista', id) : null;
  const [f, setF] = useState(cur ? JSON.parse(JSON.stringify(cur)) : D.novaEntradaLista(preset));
  const s = set(f, setF);
  const [dx, setDx] = useState(() => dxInicial(f));
  const [cx, setCx] = useState(() => cirInicial(f));
  const onDx = (nv, texto) => {
    setDx(nv);
    const grupo = grupoDoSegmento(nv.dxLocal);
    setF({ ...f, diagnostico: texto, dxTipo: nv.dxTipo, dxLocal: nv.dxLocal, ...(DX_ONCOLOGICOS.includes(nv.dxTipo) ? { oncologico: true } : {}), ...(grupo ? { tipoPatologia: grupo } : {}) });
  };
  const onCir = (nv, texto) => { setCx(nv); setF({ ...f, cirurgia: texto, cirTipo: nv.cirTipo, abordagem: nv.abordagem, convertida: false }); };
  const save = () => {
    if (!f.processo.trim() || !f.nome.trim()) return toast('Preenche o processo e o nome.', 'warn');
    const rec = { ...f, processo: f.processo.trim(), nome: D.cleanNome(f.nome), idade: f.idade || (f.dataNasc ? String(ageFromBirth(f.dataNasc)) : '') };
    if (cur) update('lista', id, rec);
    else {
      const dup = list('lista', (e) => e.processo === rec.processo && e.status !== 'Cancelado')[0];
      if (dup) toast('Atenção: este processo já está na lista de espera.', 'warn');
      insert('lista', rec);
    }
    toast(cur ? 'Alterações guardadas.' : 'Doente inscrito na lista de espera.');
    close(true);
  };
  const apagar = async () => {
    if (await confirmDialog(`Retirar ${f.nome} da lista de espera? O registo deixa de aparecer em todas as vistas.`, { ok: 'Retirar da lista', danger: true })) {
      const sala = D.salaOf(cur);
      if (sala) update('salas', sala.id, { completo: false });
      remove('lista', id);
      toast('Doente retirado da lista.');
      close(true);
    }
  };
  const sala = D.salaOf(f);
  return html`<${Modal} title=${cur ? 'Dados do doente' : 'Inscrever na lista de espera'} size="xl" onClose=${() => close(false)} footer=${html`
      ${cur && html`<${Btn} kind="danger-quiet" icon="trash" onClick=${apagar}>Retirar da lista<//>`}
      <span class="grow"></span>
      <${Btn} kind="ghost" onClick=${() => close(false)}>Fechar<//>
      <${Btn} kind="primary" onClick=${save}>Guardar<//>`}>
    <div class="form-grid form-grid-4">
      <${Field} label="N.º de processo"><${Input} value=${f.processo} onInput=${s('processo')} inputmode="numeric" /><//>
      <${Field} label="Nome" className="span-2"><${Input} value=${f.nome} onInput=${s('nome')} /><//>
      <${Field} label="Lista"><${Seg} small value=${f.lista} onChange=${s('lista')} options=${['Principal', 'Ambulatório']} /><//>
      <${Field} label="Data de nascimento"><${DateInput} value=${f.dataNasc} onChange=${(v) => setF({ ...f, dataNasc: v, idade: v ? String(ageFromBirth(v)) : f.idade })} /><//>
      <${Field} label="Idade"><${Input} value=${f.idade} onInput=${s('idade')} inputmode="numeric" /><//>
      <${Field} label="Tipo de patologia"><${Select} value=${f.tipoPatologia} onChange=${s('tipoPatologia')} options=${choices('tipoPatologia')} placeholder="—" /><//>
      <${Field} label="Oncológico"><${Seg} small value=${f.oncologico ? 'Sim' : 'Não'} onChange=${(v) => setF({ ...f, oncologico: v === 'Sim' })} options=${['Sim', 'Não']} /><//>
      <${DxPicker} value=${dx} onChange=${onDx} />
      <${CirurgiaPicker} value=${cx} onChange=${onCir} label="Cirurgia proposta" />
      <${Field} label="Tipo de admissão"><${Select} value=${f.tipoAdmissao} onChange=${s('tipoAdmissao')} options=${choices('tipoAdmissao')} /><//>
      <${Field} label="Prioridade"><${Select} value=${f.prioridade} onChange=${s('prioridade')} options=${choices('prioridade')} /><//>
      <${Field} label="Estado"><${Select} value=${f.status} onChange=${s('status')} options=${['Espera', 'Marcado', 'Adiado', 'Neoadjuvância', 'Cancelado']} /><//>
      <${Field} label="Bloco"><div class="static">${sala ? fmt(sala.data, 'wd') + ' · ' + D.salaLabel(sala) : 'Sem bloco'}</div><//>
      <${Field} label="Data da LIC"><${DateInput} value=${f.dataLIC} onChange=${s('dataLIC')} /><//>
      <${Field} label="N.º da LIC"><${Input} value=${f.numLIC} onInput=${s('numLIC')} /><//>
      <${Field} label="Estado da LIC"><${Select} value=${f.estadoLIC} onChange=${s('estadoLIC')} options=${choices('estadoLIC')} /><//>
      <${Field} label="Consentimento assinado"><${DateInput} value=${f.consentimento} onChange=${s('consentimento')} /><//>
      <${Field} label="Análises com coagulação"><${DateInput} value=${f.preopAnalises} onChange=${s('preopAnalises')} /><//>
      <${Field} label="ECG"><${DateInput} value=${f.preopEcg} onChange=${s('preopEcg')} /><//>
      <${Field} label="RX tórax"><${DateInput} value=${f.preopRx} onChange=${s('preopRx')} /><//>
      <${Field} label="Consulta de estomaterapia"><${Seg} small value=${f.estomaterapia ? 'Sim' : 'Não'} onChange=${(v) => setF({ ...f, estomaterapia: v === 'Sim' })} options=${['Sim', 'Não']} /><//>
      <${Field} label="Alerta" className="span-2" hint="Aparece destacado no bloco e no secretariado (ex.: anticoagulado, alergias)."><${Input} value=${f.alerta} onInput=${s('alerta')} /><//>
      <${Field} label="Notas" wide><${TextArea} value=${f.notas} onInput=${s('notas')} /><//>
    </div>
  <//>`;
}

// ── Escolher uma data de reunião de grupo ───────────────────────────────────
export function RgoDateDialog({ close, title = 'Marcar data do grupo', nome, initial }) {
  // Começa na semana da data inicial (pode ser no passado, para registar reuniões que já aconteceram).
  const [offset, setOffset] = useState(() => D.offsetRod(initial));
  const [data, setData] = useState(initial || '');
  const datas = D.rgoOptions(6, offset);
  const lot = (d) => D.lotacaoRod(d);
  const cal = D.calendarioRod();
  const aviso = avisoDiaRod(data);
  return html`<${Modal} title=${title} size="md" onClose=${() => close(null)} footer=${html`
      <${Btn} kind="ghost" onClick=${() => close(null)}>Cancelar<//>
      <${Btn} kind="primary" disabled=${!data} onClick=${() => close(data)}>Marcar ${data ? fmt(data, 'dm') : ''}<//>`}>
    ${nome && html`<p class="dialog-pt">${nome}</p>`}
    <div class="date-picks-nav">
      <${Btn} kind="quiet" small icon="left" title="Reuniões anteriores" disabled=${offset <= -60 || (cal && D.rgoOptions(1, offset - 1).length === 0)} onClick=${() => setOffset(offset - 6)} />
      <div class="date-picks">
        ${datas.map((d) => html`<button type="button" class=${'date-pick' + (d === data ? ' on' : '') + (d < today() ? ' past' : '')} onClick=${() => setData(d)}><strong>${fmt(d, 'dm')}</strong><small>${fmt(d, 'wdname').split('-')[0]}</small><span class=${lot(d).cheia ? 'cheia' : ''}>${lot(d).max ? `${lot(d).n}/${lot(d).max}${lot(d).cheia ? ' · cheia' : ''}` : `${lot(d).n} ${lot(d).n === 1 ? 'doente' : 'doentes'}`}</span></button>`)}
      </div>
      <${Btn} kind="quiet" small icon="right" title="Reuniões seguintes" disabled=${cal && datas.length < 6} onClick=${() => setOffset(offset + 6)} />
    </div>
    ${cal && datas.length === 0 && html`<p class="callout callout-warn small"><${Icon} name="alert" /><span>Não há reuniões marcadas no calendário para estas datas. Marca-as em Reunião de grupo → Calendário.</span></p>`}
    <${Field} label="Outra data" hint=${aviso}><${DateInput} value=${data} onChange=${setData} /><//>
  <//>`;
}

export function pickRgoDate(opts) {
  return openDialog(RgoDateDialog, opts);
}

// ── Decisão do grupo ────────────────────────────────────────────────────────
export function DecisionDialog({ close, id }) {
  const r = get('rgo', id);
  const velha = D.antigo(r.dataGrupo);
  const [f, setF] = useState({ decisao: r.decisao || '', intuito: r.intuito || '', notas: r.notas || '', tarefa: '', tipoNeoadj: '', examesPedidos: [], tarefasSec: !velha });
  const [cx, setCx] = useState({ cirTipo: '', abordagem: '', convertida: false, cirLivre: '' });
  const [cirTexto, setCirTexto] = useState('');
  const s = set(f, setF);
  const acao = f.decisao ? D.acaoDaDecisao(f.decisao, f.intuito) : '';
  const toggleExame = (t) => setF({ ...f, examesPedidos: f.examesPedidos.includes(t) ? f.examesPedidos.filter((x) => x !== t) : [...f.examesPedidos, t] });
  const [outroExame, setOutroExame] = useState('');
  const save = async () => {
    if (!f.decisao) return toast('Escolhe a decisão.', 'warn');
    const pedidos = [...f.examesPedidos, ...(outroExame.trim() ? [outroExame.trim()] : [])];
    if (acao === 'estudo' && !pedidos.length) return toast('Escolhe os exames a pedir.', 'warn');
    const res = D.aplicarDecisao(r, { ...f, semTarefas: !f.tarefasSec, examesPedidos: pedidos, cirurgiaProposta: cirTexto ? { cirurgia: cirTexto, cirTipo: cx.cirTipo, abordagem: cx.abordagem } : null });
    // Decisão alterada depois de enviada: volta a ficar «por enviar».
    if (r.decisaoEnviada && (f.decisao !== r.decisao || f.intuito !== r.intuito)) update('rgo', id, { decisaoEnviada: '' });
    close(true);
    if (res.aviso) toast(res.aviso, 'warn');
    if (res.acao === 'lista' && velha && res.listaId) {
      // Reunião antiga: o doente provavelmente já foi operado; regista-se logo a cirurgia.
      const opcao = await confirmDialog('Inscrito na lista de espera. Esta reunião foi há mais de um mês: o doente já foi operado?', { ok: 'Sim, registar a cirurgia', cancel: 'Ainda não' });
      if (opcao) { const m = await import('./passado.js'); m.abrirCirurgiaPassada({ listaId: res.listaId }); }
      else toast('Fica na lista de espera. Falta marcar o bloco.');
    } else if (res.acao === 'lista') {
      toast('Inscrito na lista de espera como prioritário. Falta marcar o bloco.');
    } else if (res.acao === 'neoadj') {
      toast('Acrescentado ao seguimento de neoadjuvância.');
    } else if (res.acao === 'estudo') {
      toast(r.tipo === 'Pós-neoadjuvância' ? 'Voltou ao Reestadiamento. Regressa ao grupo quando os exames estiverem feitos.' : 'Voltou para a Consulta. Regressa ao grupo quando os exames estiverem feitos.');
    } else if (res.acao === 'oncologia') {
      toast('Passou ao Follow-up com adjuvância proposta. O secretariado tem uma tarefa para marcar a consulta de Oncologia.');
    } else if (res.acao === 'followup') {
      toast('Passou ao Follow-up.');
    } else if (res.acao === 'watchwait') {
      toast('Passou ao Follow-up em watch & wait, com reavaliação proposta a 3 meses.');
    } else if (res.acao === 'remarcar') {
      const d = await pickRgoDate({ title: 'Voltar a discutir em', nome: `${r.processo} ${r.nome}` });
      if (d) { update('rgo', id, { dataGrupo: d, consultaMarcada: false }); toast(`Remarcado para ${fmt(d, 'wd')}.`); }
    } else toast('Decisão registada.');
  };
  const hint = { lista: 'Vai inscrever o doente na lista de espera (prioritário, oncológico), com a LIC e o consentimento registados na Consulta.', neoadj: 'Vai acrescentar o doente ao seguimento de neoadjuvância.', remarcar: 'O doente volta a ficar à espera de grupo; escolhes a nova data a seguir.', estudo: 'O doente volta para a Consulta (ou para o Reestadiamento) com estes exames pedidos. Quando estiverem feitos, regressa sozinho à reunião de grupo.', oncologia: 'O doente passa ao Follow-up com a adjuvância «proposta»; fica uma tarefa para o secretariado marcar a consulta de Oncologia.', followup: 'O doente passa ao Follow-up (vigilância em consulta).', watchwait: 'Resposta clínica completa: o doente passa ao Follow-up em watch & wait, com reavaliação proposta a 3 meses. Se tiver neoadjuvância em curso na app, fica fechada.', concluir: 'A discussão fica fechada.' }[acao];
  return html`<${Modal} title="Decisão do grupo" size="md" onClose=${() => close(false)} footer=${html`
      <${Btn} kind="ghost" onClick=${() => close(false)}>Cancelar<//>
      <${Btn} kind="primary" onClick=${save}>Registar decisão<//>`}>
    <p class="dialog-pt"><strong>${r.processo}</strong> ${r.nome}<br /><span class="muted">${r.diagnostico}</span></p>
    <div class="form-grid">
      <${Field} label="Decisão"><${Select} value=${f.decisao} onChange=${s('decisao')} options=${choices('decisao')} placeholder="—" /><//>
      <${Field} label="Intuito"><${Select} value=${f.intuito} onChange=${s('intuito')} options=${choices('intuito')} placeholder="—" /><//>
      ${acao === 'estudo' && html`<div class="field field-wide"><span class="field-label">Exames a pedir</span>
        <div class="exam-pick">${choices('tipoExame').map((t) => html`<${Check} checked=${f.examesPedidos.includes(t)} onChange=${() => toggleExame(t)} label=${t} />`)}</div>
        <input class="input" placeholder="Outro exame (opcional)" value=${outroExame} onInput=${(e) => setOutroExame(e.target.value)} /></div>`}
      ${acao === 'lista' && html`<div class="form-grid form-grid-4 field-wide"><${CirurgiaPicker} value=${cx} onChange=${(nv, t) => { setCx(nv); setCirTexto(t); }} label="Cirurgia proposta (opcional)" /></div>`}
      ${acao === 'neoadj' && html`<${Field} label="Tipo de neoadjuvância"><${Select} value=${f.tipoNeoadj} onChange=${s('tipoNeoadj')} options=${choices('tipoNeoadj')} placeholder="—" /><//>`}
      <${Field} label="Notas" wide><${TextArea} value=${f.notas} onInput=${s('notas')} rows=${2} /><//>
      <${Field} label="Tarefa para a equipa (opcional)" wide hint="Ex.: pedir revisão de lâminas. Aparece em «Para fazer» no Início."><${Input} value=${f.tarefa} onInput=${s('tarefa')} /><//>
      ${velha && acao === 'oncologia' && html`<div class="field field-wide"><${Check} checked=${f.tarefasSec} onChange=${s('tarefasSec')} label="Criar a tarefa «marcar consulta de Oncologia» para o secretariado" /><span class="field-hint">Reunião de ${fmt(r.dataGrupo, 'dmY')}: a consulta provavelmente já foi marcada.</span></div>`}
    </div>
    ${velha && html`<p class="callout small"><${Icon} name="undo" /><span>Reunião de ${fmt(r.dataGrupo, 'long')} (registo do passado).</span></p>`}
    ${hint && html`<p class="callout small"><${Icon} name="route" />${hint}</p>`}
  <//>`;
}

// ── Escolher uma sala de bloco ──────────────────────────────────────────────
export function PickSalaDialog({ close, listaId }) {
  const e = get('lista', listaId);
  const t = today();
  const salas = list('salas', (s) => s.data >= t).sort((a, b) => a.data.localeCompare(b.data) || String(a.local).localeCompare(b.local));
  return html`<${Modal} title="Escolher sala" size="md" onClose=${() => close(null)} footer=${html`<${Btn} kind="ghost" onClick=${() => close(null)}>Cancelar<//>`}>
    <p class="dialog-pt"><strong>${e.processo}</strong> ${e.nome}<br /><span class="muted">${e.cirurgia || e.diagnostico}</span></p>
    ${salas.length === 0 ? html`<p class="muted">Não há salas futuras marcadas. Cria-as em Bloco operatório → Salas.</p>` : html`<ul class="pick-list">
      ${salas.map((s) => {
        const n = D.doentesDaSala(s.id).length;
        return html`<li><button type="button" disabled=${s.id === e.salaId} onClick=${() => close(s.id)}>
          <strong>${fmt(s.data, 'wd')}</strong><span>${D.salaLabel(s)}</span><span class="muted">${n} ${n === 1 ? 'doente' : 'doentes'}${s.completo ? ' · completo' : ''}</span>
        </button></li>`;
      })}
    </ul>`}
  <//>`;
}

export function pickSala(listaId) {
  return openDialog(PickSalaDialog, { listaId });
}

export function estadoLicChip(e) {
  const v = e.estadoLIC;
  if (v === 'Transferido (vale)') return html`<${Chip} tone="risk">Vale emitido<//>`;
  if (v === 'Readmitido') return html`<${Chip} tone="ok">Readmitido<//>`;
  if (v === 'Sem LIC') return html`<${Chip} tone="warn">Sem LIC<//>`;
  return null;
}

// ── Em que reunião foi discutido? (estudo ou histologia antigos) ───────────
// Aparece quando um acontecimento antigo passa ao grupo: em vez de ir para a próxima reunião,
// escolhe-se a reunião (passada ou futura) e, se já passou, regista-se logo a decisão.
export function DiscussaoPassadaDialog({ close, rgoId, refData, motivo = '' }) {
  const r = get('rgo', rgoId);
  const [data, setData] = useState('');
  const datas = D.reunioesDesde(refData, 8);
  const proxima = D.nextRgo(today(), false);
  if (!r) return null;
  const gravar = () => {
    if (!data) return toast('Escolhe a data da reunião.', 'warn');
    update('rgo', rgoId, { dataGrupo: data, consultaMarcada: data < today() });
    close(true);
    if (data < today()) openDialog(DecisionDialog, { id: rgoId });
    else toast(`Marcado para o grupo de ${fmt(data, 'wd')}.`);
  };
  return html`<${Modal} title="Em que reunião de grupo foi discutido?" size="md" onClose=${() => close(false)} footer=${html`
      <${Btn} kind="ghost" onClick=${() => { close(false); toast('Ficou na reunião de grupo, em «Por marcar».'); }}>Deixar por marcar<//>
      <span class="grow"></span>
      <${Btn} kind="primary" disabled=${!data} onClick=${gravar}>${data && data < today() ? 'Registar a decisão' : 'Marcar'}<//>`}>
    <p class="dialog-pt"><strong>${r.processo}</strong> ${r.nome}<br /><span class="muted">${motivo || r.diagnostico}</span></p>
    <p class="muted small">Como é um registo antigo, não foi marcado automaticamente para a próxima reunião. Escolhe a reunião em que foi discutido; se ainda não foi, escolhe a próxima.</p>
    <div class="date-picks">
      ${datas.map((d) => html`<button type="button" class=${'date-pick' + (d === data ? ' on' : '') + (d < today() ? ' past' : '')} onClick=${() => setData(d)}><strong>${fmt(d, 'dm')}</strong><small>${fmt(d, 'wdname').split('-')[0]}</small></button>`)}
      ${!datas.includes(proxima) && html`<button type="button" class=${'date-pick' + (proxima === data ? ' on' : '')} onClick=${() => setData(proxima)}><strong>${fmt(proxima, 'dm')}</strong><small>próxima</small></button>`}
    </div>
    <${Field} label="Outra data"><${DateInput} value=${data} onChange=${setData} /><//>
  <//>`;
}

export function perguntarDiscussao(rgo, ref, motivo) {
  if (!rgo) return null;
  return openDialog(DiscussaoPassadaDialog, { rgoId: rgo.id || rgo.rgoId, refData: ref, motivo });
}

// Aviso para uma data de grupo que não é dia de reunião ou cuja reunião está cheia.
export function avisoDiaRod(d, jaLa = false) {
  if (!d) return '';
  if (!D.ehDiaRod(d)) return D.calendarioRod() ? 'Não há reunião marcada neste dia no calendário.' : 'Não é o dia habitual da reunião.';
  const l = D.lotacaoRod(d);
  if (l.max && (jaLa ? l.n > l.max : l.n >= l.max)) return `Reunião cheia: ${l.n} de ${l.max} doentes.`;
  return '';
}
