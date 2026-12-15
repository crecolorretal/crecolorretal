// Internamento: os operados entram sozinhos no dia da cirurgia (depois de confirmada) e saem com a alta.
// Aqui registam-se as complicações (com Clavien-Dindo automático), as reintervenções e os reinternamentos.
import { html, useState } from '../../vendor/ui.js';
import { list, get, insert, update, remove, choices } from '../store.js';
import { useDB, PageHead, Btn, Pt, Chip, Check, Empty, Modal, Field, Input, TextArea, DateInput, Select, Seg, openDialog, toast, confirmDialog, PtLinks, InlineText, printHtml, printHeader, htmlTable, Search, Icon } from '../ui/kit.js';
import { today, fmt, diffDays } from '../dates.js';
import * as D from '../domain.js';
import { cdEvento, curtoEvento, CLAVIEN_LABEL, abordagemTexto } from '../clinico.js';
import { C, folha, descarregar, ExcelBtn, colsDoente } from '../listas-excel.js';
import { abrirComplicacoes, CdChip } from './complicacoes.js';
import { abrirRegisto } from './cirurgia.js';
import { Outcome } from './posop.js';

function InternForm({ close, id }) {
  const cur = id ? get('internamento', id) : null;
  const [f, setF] = useState(cur ? { ...cur } : { processo: '', nome: '', idade: '', sexo: '', dataInt: today(), enfermaria: choices('enfermaria')[0] || '', cama: '', tipoAdmissao: 'Programada', motivo: '', cirurgia: '', atb: '', antecedentes: '', plano: '', notas: '', alta: false, dataAlta: '', estadoAlta: '', reinternamento: false });
  const s = (k) => (v) => setF({ ...f, [k]: v });
  const save = () => {
    if (!f.processo.trim() || !f.nome.trim()) return toast('Preenche o processo e o nome.', 'warn');
    const rec = { ...f, nome: D.cleanNome(f.nome), alta: !!f.dataAlta || f.alta };
    if (cur) update('internamento', id, rec); else insert('internamento', rec);
    close(true);
  };
  return html`<${Modal} title=${cur ? 'Doente internado' : 'Novo internamento'} size="xl" onClose=${() => close(false)} footer=${html`
      ${cur && html`<${Btn} kind="danger-quiet" icon="trash" onClick=${async () => { if (await confirmDialog('Apagar este internamento?', { danger: true, ok: 'Apagar' })) { remove('internamento', id); close(true); } }}>Apagar<//>`}<span class="grow"></span>
      <${Btn} kind="ghost" onClick=${() => close(false)}>Cancelar<//><${Btn} kind="primary" onClick=${save}>Guardar<//>`}>
    <div class="form-grid form-grid-4">
      <${Field} label="N.º de processo"><${Input} value=${f.processo} onInput=${s('processo')} /><//>
      <${Field} label="Nome" className="span-2"><${Input} value=${f.nome} onInput=${s('nome')} /><//>
      <${Field} label="Idade"><${Input} value=${f.idade} onInput=${s('idade')} /><//>
      <${Field} label="Sexo"><${Seg} small value=${f.sexo} onChange=${s('sexo')} options=${['F', 'M']} /><//>
      <${Field} label="Data de internamento"><${DateInput} value=${f.dataInt} onChange=${s('dataInt')} /><//>
      <${Field} label="Enfermaria"><${Select} value=${f.enfermaria} onChange=${s('enfermaria')} options=${choices('enfermaria')} placeholder="—" /><//>
      <${Field} label="Cama"><${Input} value=${f.cama} onInput=${s('cama')} /><//>
      <${Field} label="Admissão"><${Seg} small value=${f.tipoAdmissao} onChange=${s('tipoAdmissao')} options=${['Programada', 'Urgente']} /><//>
      <${Field} label="Reinternamento"><${Seg} small value=${f.reinternamento ? 'Sim' : 'Não'} onChange=${(v) => setF({ ...f, reinternamento: v === 'Sim' })} options=${['Sim', 'Não']} /><//>
      <${Field} label="Motivo" className="span-2"><${Input} value=${f.motivo} onInput=${s('motivo')} /><//>
      <${Field} label="Cirurgia" className="span-2"><${Input} value=${f.cirurgia} onInput=${s('cirurgia')} /><//>
      <${Field} label="Antibioterapia" className="span-2"><${Input} value=${f.atb} onInput=${s('atb')} /><//>
      <${Field} label="Antecedentes" wide><${TextArea} value=${f.antecedentes} onInput=${s('antecedentes')} rows=${2} /><//>
      <${Field} label="Plano" wide><${TextArea} value=${f.plano} onInput=${s('plano')} rows=${3} /><//>
      <${Field} label="Data de alta"><${DateInput} value=${f.dataAlta} onChange=${s('dataAlta')} /><//>
      <${Field} label="Destino da alta" className="span-3"><${Select} value=${f.estadoAlta} onChange=${s('estadoAlta')} options=${['Domicílio', 'Transferência', 'Cuidados continuados', 'Falecido']} placeholder="—" /><//>
    </div>
  <//>`;
}

// ── Alta e reinternamento ───────────────────────────────────────────────────
function AltaDialog({ close, id }) {
  const o = get('operados', id);
  const reint = D.estaReinternado(o);
  const semRegisto = !D.eventosDe(o).length && !o.clavien;
  const [data, setData] = useState(today());
  const [sem, setSem] = useState(false);
  const ok = () => {
    const ini = reint ? o.reinternamentoData : o.dataCir;
    if (data < ini) return toast('A data da alta é anterior à ' + (reint ? 'do reinternamento.' : 'da cirurgia.'), 'warn');
    D.darAltaOperado(id, data, sem);
    toast(reint ? 'Alta do reinternamento registada.' : `Alta registada (${diffDays(o.dataCir, data)} dias de internamento).`);
    close(true);
  };
  return html`<${Modal} title=${reint ? 'Alta do reinternamento' : 'Dar alta'} size="sm" onClose=${() => close(false)} footer=${html`
      <${Btn} kind="ghost" onClick=${() => close(false)}>Cancelar<//><${Btn} kind="primary" onClick=${ok}>Dar alta<//>`}>
    <p class="dialog-pt"><strong>${o.processo}</strong> ${o.nome}<br /><span class="muted">${o.cirurgia}</span></p>
    <${Field} label="Data da alta"><${DateInput} value=${data} onChange=${setData} /><//>
    ${semRegisto ? html`<div class="pad-v"><${Check} checked=${sem} onChange=${setSem} label="Sem complicações durante o internamento" />
      <p class="muted small">Se houve complicações, cancela e regista-as primeiro em «Complicações»: o Clavien-Dindo é calculado a partir delas.</p></div>`
      : html`<p class="muted small">${D.complicacoesResumo(o) || 'Complicações registadas.'}</p>`}
  <//>`;
}

function ReinternarDialog({ close }) {
  const cands = D.candidatosReinternamento();
  const [id, setId] = useState(cands[0]?.id || '');
  const [data, setData] = useState(today());
  const [motivo, setMotivo] = useState('');
  const ok = () => {
    const o = get('operados', id);
    if (!o) return toast('Escolhe o doente.', 'warn');
    if (data < o.dataAlta) return toast('A data do reinternamento é anterior à alta.', 'warn');
    D.reinternarOperado(id, data, motivo);
    toast('Reinternamento registado. Regista a complicação que o motivou.');
    close(true);
    abrirComplicacoes(id);
  };
  return html`<${Modal} title="Reinternamento de um operado" onClose=${() => close(false)} footer=${html`
      <${Btn} kind="ghost" onClick=${() => close(false)}>Cancelar<//><${Btn} kind="primary" onClick=${ok} disabled=${!cands.length}>Reinternar<//>`}>
    ${!cands.length ? html`<p class="muted">Não há operados com alta nos últimos 30 dias. Para outros doentes usa «Novo internamento».</p>` : html`
    <div class="form-grid form-grid-4">
      <${Field} label="Doente (alta nos últimos 30 dias)" wide><${Select} value=${id} onChange=${setId} options=${cands.map((o) => ({ value: o.id, label: `${o.processo} ${o.nome} — ${o.cirTipo || o.cirurgia} (alta ${fmt(o.dataAlta, 'dm')})` }))} /><//>
      <${Field} label="Data do reinternamento"><${DateInput} value=${data} onChange=${setData} /><//>
      <${Field} label="Motivo" className="span-3"><${Input} value=${motivo} onInput=${setMotivo} placeholder="ex.: coleção pélvica, desidratação por ileostomia" /><//>
    </div>
    <p class="muted small">Conta como reinternamento a 30 dias. Depois de gravar, abre-se o registo de complicações deste doente.</p>`}
  <//>`;
}

// ── Cartão de um operado internado ─────────────────────────────────────────
function OperadoCard({ o, altas }) {
  const ev = D.eventosDe(o);
  const reint = D.estaReinternado(o);
  const dia = diffDays(o.dataCir, altas ? o.reinternamentoAlta || o.dataAlta : today());
  const cci = D.cciDoOperado(o);
  const est = o.estoma && o.estoma !== 'Nenhum' ? o.estoma.toLowerCase() : '';
  return html`<li class=${'bed bed-op' + (o.clavien && !['0', 'I', 'II'].includes(o.clavien) ? ' bed-grave' : '')} key=${o.id}>
    <div class="bed-top">
      <span class="bed-n">${altas ? '' : html`<${InlineText} value=${o.enfermaria || ''} placeholder="Enf." onCommit=${(v) => update('operados', o.id, { enfermaria: v })} className="bed-enf" /> <strong><${InlineText} value=${o.cama || ''} placeholder="cama" onCommit=${(v) => update('operados', o.id, { cama: v })} className="bed-cama" /></strong>`}</span>
      <span class="bed-dia">${altas ? `alta ${fmt(o.reinternamentoAlta || o.dataAlta, 'dm')}` : reint ? html`<strong>reinternado</strong> · D${dia}` : html`<strong>D${dia}</strong> pós-op`}</span>
    </div>
    <${Pt} processo=${o.processo} nome=${o.nome} sub=${D.subDoente(o.processo, o.idade)} />
    <p class="row-dx">${o.cirurgia || o.cirTipo}<span class="muted"> · ${fmt(o.dataCir, 'dm')}${abordagemTexto(o) && !/laparosc|robótic|abert/i.test(o.cirurgia || '') ? ' · ' + abordagemTexto(o).toLowerCase() : ''}</span></p>
    <div class="row-meta">
      ${o.urgente && html`<${Chip} tone="warn">urgente<//>`}
      ${est && html`<${Chip}>${est}<//>`}
      ${reint && html`<${Chip} tone="risk">reinternamento ${fmt(o.reinternamentoData, 'dm')}${o.reinternamentoMotivo ? ': ' + o.reinternamentoMotivo.toLowerCase() : ''}<//>`}
      ${((o.clavien && o.clavien !== '0') || ev.length > 0) && html`<${CdChip} cd=${o.clavien} prefixo="Clavien-Dindo" />`}
      ${cci !== null && cci > 0 && html`<${Chip}>CCI ${String(cci).replace('.', ',')}<//>`}
      ${(o.reops || []).length > 0 && html`<${Chip} tone="risk">${(o.reops || []).length} ${(o.reops || []).length === 1 ? 'reintervenção' : 'reintervenções'}<//>`}
    </div>
    ${ev.length ? html`<ul class="ev-list">${ev.map((e) => { const cd = cdEvento(e); return html`<li key=${e.id}>
        <span class="ev-dia">${e.data && o.dataCir ? 'D' + diffDays(o.dataCir, e.data) : '—'}</span>
        <span class="ev-nome">${curtoEvento(e)}${e.tratamento ? html`<span class="muted"> — ${e.tratamento.toLowerCase()}</span>` : html`<span class="warn-text"> — tratamento por indicar</span>`}</span>
        <span class=${'ev-cd' + (cd && !['I', 'II'].includes(cd) ? ' grave' : '')}>${cd ? CLAVIEN_LABEL[cd] || cd : '?'}</span></li>`; })}</ul>`
      : html`<p class="muted small ev-vazio">${o.clavien === '0' ? 'Sem complicações.' : 'Sem complicações registadas.'}</p>`}
    ${!altas && html`<${InlineText} value=${o.plano} placeholder="Plano" multiline onCommit=${(v) => update('operados', o.id, { plano: v })} />`}
    <div class="bed-actions">
      <${Btn} kind=${altas ? 'ghost' : 'primary'} small icon="plus" onClick=${() => abrirComplicacoes(o.id)}>Complicações<//>
      <${Btn} kind="quiet" small icon="edit" title="Registo operatório completo" onClick=${() => abrirRegisto(o.id)} />
      ${!altas && html`<${Btn} kind="ghost" small onClick=${() => openDialog(AltaDialog, { id: o.id })}>Dar alta<//>`}
      <${PtLinks} processo=${o.processo} />
    </div>
  </li>`;
}

function exportarTudo(ops, outros, altas) {
  const opsCols = [
    ...colsDoente(), C('Enfermaria', 'text', (o) => o.enfermaria, 10), C('Cama', 'text', (o) => o.cama, 6), C('Data da cirurgia', 'date', (o) => o.dataCir),
    C('Dia pós-operatório', 'num', (o) => diffDays(o.dataCir, o.dataAlta || today()), 8), C('Cirurgia', 'text', (o) => o.cirurgia, 32), C('Tipo de cirurgia', 'text', (o) => o.cirTipo, 26),
    C('Abordagem', 'text', (o) => abordagemTexto(o), 14), C('Urgente', 'text', (o) => (o.urgente ? 'Sim' : 'Não'), 7), C('Estoma', 'text', (o) => o.estoma, 18),
    C('Complicações', 'text', (o) => D.eventosDe(o).map((e) => `${curtoEvento(e)}${e.tratamento ? ' (' + e.tratamento + ')' : ''}${e.data ? ' D' + diffDays(o.dataCir, e.data) : ''}`).join('; '), 50),
    C('Clavien-Dindo', 'text', (o) => o.clavien, 8), C('CCI', 'num', (o) => D.cciDoOperado(o) ?? '', 6), C('Reintervenções', 'num', (o) => (o.reops || []).length, 8),
    C('Reinternamento', 'text', (o) => (o.reinternamento30 === 'Sim' ? 'Sim' : ''), 8), C('Data da alta', 'date', (o) => o.reinternamentoAlta || o.dataAlta), C('Plano', 'text', (o) => o.plano, 30)
  ];
  const outrosCols = [
    ...colsDoente(), C('Enfermaria', 'text', (r) => r.enfermaria, 14), C('Cama', 'text', (r) => r.cama, 7), C('Data de internamento', 'date', (r) => r.dataInt),
    C('Dias internado', 'num', (r) => (r.dataInt ? diffDays(r.dataInt, r.dataAlta || today()) : ''), 8), C('Tipo de admissão', 'text', (r) => r.tipoAdmissao, 14), C('Motivo', 'text', (r) => r.motivo, 26),
    C('Cirurgia', 'text', (r) => r.cirurgia, 28), C('Antibiótico', 'text', (r) => r.atb, 18), C('Plano', 'text', (r) => r.plano, 30), C('Data da alta', 'date', (r) => r.dataAlta), C('Estado à alta', 'text', (r) => r.estadoAlta, 14)
  ];
  descarregar(altas ? 'Internamento - altas' : 'Internamento', [folha('Operados', opsCols, ops), folha('Outros internamentos', outrosCols, outros)]);
  toast(`Excel descarregado: ${ops.length} operados e ${outros.length} outros internamentos.`);
}

export function InternamentoView() {
  useDB();
  const [altas, setAltas] = useState(false);
  const [busca, setBusca] = useState('');
  const m = (...x) => D.matches(busca, ...x);
  const pendentes = altas ? [] : D.posOpPendentes().filter((e) => e.tipoAdmissao !== 'Ambulatório' && m(e.processo, e.nome, e.cirurgia));
  const ops = (altas ? D.operadosComAltaRecente() : D.operadosInternados()).filter((o) => m(o.processo, o.nome, o.cirurgia, o.cama));
  const outros = list('internamento', (i) => (altas ? i.alta : !i.alta) && m(i.processo, i.nome, i.motivo, i.cirurgia))
    .sort((a, b) => altas ? (b.dataAlta || '').localeCompare(a.dataAlta || '') : String(a.enfermaria).localeCompare(String(b.enfermaria)) || (Number(a.cama) || 0) - (Number(b.cama) || 0));
  const comComp = ops.filter((o) => o.clavien && o.clavien !== '0').length;
  const imprimir = () => printHtml(printHeader('Doentes internados', fmt(today(), 'longY'))
    + htmlTable(['Cama', 'Processo', 'Nome', 'Dia', 'Cirurgia', 'Complicações', 'Plano'], ops.map((o) => [`${o.enfermaria || ''} ${o.cama || ''}`, o.processo, o.nome, `D${diffDays(o.dataCir, today())}`, o.cirurgia, D.complicacoesResumo(o), o.plano || '']))
    + (outros.length ? htmlTable(['Cama', 'Processo', 'Nome', 'Dia', 'Motivo / cirurgia', 'ATB', 'Plano'], outros.map((i) => [`${i.enfermaria} ${i.cama}`, i.processo, i.nome, `D${diffDays(i.dataInt, today())}`, [i.motivo, i.cirurgia].filter(Boolean).join(' / '), i.atb, i.plano])) : ''), { title: 'Internados' });
  return html`<div>
    <${PageHead} title="Internamento" sub=${altas ? 'Altas dos últimos 60 dias' : `${ops.length} ${ops.length === 1 ? 'operado internado' : 'operados internados'}${comComp ? ` (${comComp} com complicações)` : ''} · ${outros.length} ${outros.length === 1 ? 'outro internamento' : 'outros internamentos'}`}>
      <${Btn} kind="ghost" icon="print" onClick=${imprimir} disabled=${!ops.length && !outros.length}>Imprimir lista<//>
      <${Btn} kind="ghost" icon="bed" onClick=${() => openDialog(ReinternarDialog)}>Reinternamento<//>
      <${Btn} kind="primary" icon="plus" onClick=${() => openDialog(InternForm)}>Novo internamento<//>
    <//>
    <div class="toolbar"><${Search} value=${busca} onInput=${setBusca} /><${Check} checked=${altas} onChange=${setAltas} label="Ver altas" /><span class="grow"></span><${ExcelBtn} small disabled=${!ops.length && !outros.length} onClick=${() => exportarTudo(ops, outros, altas)} /></div>
    ${pendentes.length > 0 && html`<section class="panel pend-cir">
      <header class="panel-head"><h2>Cirurgias por confirmar</h2><span class="muted small">confirma se foram operados: passam logo para os internados</span></header>
      <ul class="rows">${pendentes.map((e) => html`<${Outcome} e=${e} key=${e.id} />`)}</ul>
    </section>`}
    <h2 class="sec-title">${altas ? 'Operados com alta' : 'Operados internados'}</h2>
    ${ops.length === 0 ? html`<${Empty} icon="bed" title=${altas ? 'Sem altas de operados nos últimos 60 dias' : 'Sem operados internados'}>${altas ? '' : 'Os doentes entram aqui no dia da cirurgia, depois de confirmada em «Cirurgias por confirmar» ou no Pós-operatório.'}<//>`
      : html`<ul class="beds">${ops.map((o) => html`<${OperadoCard} o=${o} altas=${altas} key=${o.id} />`)}</ul>`}
    <h2 class="sec-title">${altas ? 'Outros internamentos com alta' : 'Outros internamentos'}</h2>
    ${outros.length === 0 ? html`<p class="muted small">${altas ? 'Sem altas registadas.' : 'Sem outros doentes internados. Usa «Novo internamento» para doentes não operados (estudo, tratamento conservador, transferências).'}</p>` : html`<ul class="beds">${outros.map((i) => {
      const dia = diffDays(i.dataInt, today());
      return html`<li class="bed" key=${i.id}>
        <div class="bed-top"><span class="bed-n">${i.enfermaria} <strong>${i.cama || '—'}</strong></span><span class="muted">${altas ? 'alta ' + fmt(i.dataAlta, 'dm') : 'D' + dia}</span></div>
        <${Pt} processo=${i.processo} nome=${i.nome} sub=${[i.idade && i.idade + ' anos', i.sexo].filter(Boolean).join(' · ')} />
        <p class="row-dx">${i.motivo}${i.cirurgia && html`<span class="muted"> — ${i.cirurgia}</span>`}</p>
        <div class="row-meta">${i.tipoAdmissao === 'Urgente' && html`<${Chip} tone="warn">urgente<//>`}${i.reinternamento && html`<${Chip} tone="risk">reinternamento<//>`}${i.atb && html`<${Chip} tone="info">${i.atb}<//>`}</div>
        <${InlineText} value=${i.plano} placeholder="Plano" multiline onCommit=${(v) => update('internamento', i.id, { plano: v })} />
        <div class="bed-actions">
          <${Btn} kind="quiet" small icon="edit" title="Editar" onClick=${() => openDialog(InternForm, { id: i.id })} />
          ${!altas && html`<${Btn} kind="ghost" small onClick=${() => { update('internamento', i.id, { alta: true, dataAlta: today(), estadoAlta: i.estadoAlta || 'Domicílio' }); toast('Alta registada.'); }}>Dar alta hoje<//>`}
          <${PtLinks} processo=${i.processo} />
        </div>
      </li>`;
    })}</ul>`}
  </div>`;
}
