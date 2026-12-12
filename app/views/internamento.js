import { html, useState } from '../../vendor/ui.js';
import { list, get, insert, update, remove, choices } from '../store.js';
import { useDB, PageHead, Btn, Pt, Chip, Check, Empty, Modal, Field, Input, TextArea, DateInput, Select, Seg, openDialog, toast, confirmDialog, PtLinks, InlineText, printHtml, printHeader, htmlTable, Search } from '../ui/kit.js';
import { today, fmt, diffDays } from '../dates.js';
import * as D from '../domain.js';
import { ExcelBtn, exportarInternamento } from '../listas-excel.js';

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

export function InternamentoView() {
  useDB();
  const [altas, setAltas] = useState(false);
  const [busca, setBusca] = useState('');
  const rows = list('internamento', (i) => (altas ? i.alta : !i.alta) && D.matches(busca, i.processo, i.nome, i.motivo, i.cirurgia))
    .sort((a, b) => altas ? (b.dataAlta || '').localeCompare(a.dataAlta || '') : String(a.enfermaria).localeCompare(String(b.enfermaria)) || (Number(a.cama) || 0) - (Number(b.cama) || 0));
  const imprimir = () => printHtml(printHeader('Doentes internados', fmt(today(), 'longY')) + htmlTable(['Cama', 'Processo', 'Nome', 'Idade', 'Dia', 'Motivo / cirurgia', 'ATB', 'Plano'], rows.map((i) => [`${i.enfermaria} ${i.cama}`, i.processo, i.nome, i.idade, `D${diffDays(i.dataInt, today())}`, [i.motivo, i.cirurgia].filter(Boolean).join(' / '), i.atb, i.plano])), { title: 'Internados' });
  return html`<div>
    <${PageHead} title="Internamento" sub=${altas ? 'Altas' : `${rows.length} doentes internados`}>
      <${Btn} kind="ghost" icon="print" onClick=${imprimir} disabled=${!rows.length}>Imprimir lista<//>
      <${Btn} kind="primary" icon="plus" onClick=${() => openDialog(InternForm)}>Novo internamento<//>
    <//>
    <div class="toolbar"><${Search} value=${busca} onInput=${setBusca} /><${Check} checked=${altas} onChange=${setAltas} label="Ver altas" /><span class="grow"></span><${ExcelBtn} small disabled=${!rows.length} onClick=${() => exportarInternamento(altas ? 'Internamento - altas' : 'Internamento', rows)} /></div>
    ${rows.length === 0 ? html`<${Empty} icon="bed" title=${altas ? 'Sem altas registadas' : 'Sem doentes internados'} />` : html`<ul class="beds">${rows.map((i) => {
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
