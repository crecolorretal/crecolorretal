// Registo do passado: cirurgia já feita, registada diretamente (sala de bloco que já passou,
// dia do calendário de operados, ou doente da lista de espera discutido numa reunião antiga).
import { html, useState } from '../../vendor/ui.js';
import { list, get, remove, choices } from '../store.js';
import { Modal, Btn, Field, Input, TextArea, DateInput, Select, Seg, Icon, toast, openDialog } from '../ui/kit.js';
import { today, fmt, ageFromBirth } from '../dates.js';
import * as D from '../domain.js';
import { TIPO_SALA_LABEL } from '../defaults.js';
import { DX_ONCOLOGICOS, grupoDoSegmento } from '../clinico.js';
import { DxPicker, CirurgiaPicker, dxInicial, cirInicial } from './padroes.js';
import { abrirRegisto } from './cirurgia.js';

export function CirurgiaPassadaDialog({ close, salaId, data, listaId }) {
  const sala = salaId ? get('salas', salaId) : null;
  const le = listaId ? get('lista', listaId) : null;
  const [f, setF] = useState(() => ({
    processo: le?.processo || '', nome: le?.nome || '', dataNasc: le?.dataNasc || '', idade: le?.idade || '',
    tipoPatologia: le?.tipoPatologia || '', oncologico: le ? !!le.oncologico : false, diagnostico: le?.diagnostico || '', dxTipo: le?.dxTipo || '', dxLocal: le?.dxLocal || '',
    cirurgia: le?.cirurgia || '', cirTipo: le?.cirTipo || '', abordagem: le?.abordagem || '', convertida: false,
    tipoAdmissao: le?.tipoAdmissao || 'Convencional', urgente: false, dataLIC: le?.dataLIC || '', notas: le?.notas || '',
    dataCir: sala?.data || data || '', salaId: sala?.id || '', histologia: le ? (le.oncologico ? 'Sim' : 'Não') : 'Sim'
  }));
  const [dx, setDx] = useState(() => dxInicial(f));
  const [cx, setCx] = useState(() => cirInicial(f));
  const s = (k) => (v) => setF({ ...f, [k]: v });
  const setProcesso = (v) => {
    const d = D.doenteDe(v.trim());
    setF({ ...f, processo: v, ...(d ? { nome: f.nome || d.nome, dataNasc: f.dataNasc || d.dataNasc || '', tipoPatologia: f.tipoPatologia || d.localizacao || '' } : {}) });
  };
  const onDx = (nv, texto) => {
    setDx(nv);
    const grupo = grupoDoSegmento(nv.dxLocal);
    const onc = DX_ONCOLOGICOS.includes(nv.dxTipo);
    setF({ ...f, diagnostico: texto, dxTipo: nv.dxTipo, dxLocal: nv.dxLocal, ...(onc ? { oncologico: true, histologia: 'Sim' } : {}), ...(grupo ? { tipoPatologia: grupo } : {}) });
  };
  const onCir = (nv, texto) => { setCx(nv); setF({ ...f, cirurgia: texto, cirTipo: nv.cirTipo, abordagem: nv.abordagem, convertida: !!nv.convertida }); };
  const salasDoDia = !sala && f.dataCir ? list('salas', (x) => x.data === f.dataCir) : [];
  const outrasOps = f.processo.trim() ? list('operados', (o) => o.processo === f.processo.trim()).sort((a, b) => a.dataCir.localeCompare(b.dataCir)) : [];
  const save = () => {
    const processo = f.processo.trim();
    if (!processo || !f.nome.trim()) return toast('Preenche o processo e o nome.', 'warn');
    if (!f.dataCir) return toast('Indica a data da cirurgia.', 'warn');
    if (f.dataCir > today()) return toast('A data da cirurgia é no futuro. Para cirurgias por fazer usa a lista de espera e o bloco.', 'warn');
    if (!f.cirurgia) return toast('Escolhe a cirurgia.', 'warn');
    if (outrasOps.some((o) => o.dataCir === f.dataCir)) return toast(`Já há uma cirurgia registada a ${fmt(f.dataCir, 'dmY')} para este doente.`, 'warn');
    const salaEscolhida = sala || (f.salaId ? get('salas', f.salaId) : null);
    const o = D.criarOperado({
      ...f, processo, nome: f.nome, idade: f.idade || (f.dataNasc ? String(ageFromBirth(f.dataNasc, f.dataCir)) : ''),
      histologia: f.histologia === 'Sim', principal: f.oncologico, rgoId: le?.rgoId || '', listaOrigem: le?.lista || '', retro: true,
      ordem: salaEscolhida ? String(list('operados', (x) => x.salaId === salaEscolhida.id).length + D.doentesDaSala(salaEscolhida.id).length + 1) : ''
    }, salaEscolhida);
    if (le) remove('lista', le.id);
    if (salaEscolhida) D.renumerarSala(salaEscolhida.id);
    close(o.id);
    toast(`Cirurgia de ${fmt(o.dataCir, 'dmY')} registada. Completa agora o registo operatório.`);
    abrirRegisto(o.id);
  };
  return html`<${Modal} title="Registar cirurgia já feita" size="xl" onClose=${() => close(null)} footer=${html`
      <span class="foot-note">${sala ? `${fmt(sala.data, 'long')} · ${D.salaLabel(sala)}` : ''}</span>
      <${Btn} kind="ghost" onClick=${() => close(null)}>Cancelar<//><${Btn} kind="primary" onClick=${save}>Registar e abrir o registo operatório<//>`}>
    <p class="callout small"><${Icon} name="undo" /><span>Para cirurgias que já aconteceram: o doente entra diretamente nos operados, sem passar pela lista de espera. Depois completas o registo operatório, o internamento (complicações e alta) e a histologia.</span></p>
    <div class="form-grid form-grid-4">
      <${Field} label="N.º de processo"><${Input} value=${f.processo} onInput=${setProcesso} inputmode="numeric" disabled=${!!le} /><//>
      <${Field} label="Nome" className="span-2"><${Input} value=${f.nome} onInput=${s('nome')} disabled=${!!le} /><//>
      <${Field} label="Data de nascimento"><${DateInput} value=${f.dataNasc} onChange=${s('dataNasc')} /><//>
      ${sala ? html`<${Field} label="Data da cirurgia"><span class="input input-static">${fmt(sala.data, 'dmY')}</span><//>`
        : html`<${Field} label="Data da cirurgia"><${DateInput} value=${f.dataCir} onChange=${(v) => setF({ ...f, dataCir: v, salaId: '' })} /><//>`}
      ${!sala && html`<${Field} label="Sala de bloco" className="span-3" hint=${f.dataCir && !salasDoDia.length ? 'Sem salas criadas neste dia (não é obrigatório).' : ''}>
        <${Select} value=${f.salaId} onChange=${s('salaId')} options=${salasDoDia.map((x) => ({ value: x.id, label: D.salaLabel(x) }))} placeholder=${salasDoDia.length ? 'Sem sala' : '—'} disabled=${!salasDoDia.length} /><//>`}
      ${sala && html`<span class="span-3"></span>`}
      <${Field} label="Tipo de patologia"><${Select} value=${f.tipoPatologia} onChange=${s('tipoPatologia')} options=${choices('tipoPatologia')} placeholder="—" /><//>
      <${Field} label="Oncológico"><${Seg} small value=${f.oncologico ? 'Sim' : 'Não'} onChange=${(v) => setF({ ...f, oncologico: v === 'Sim', histologia: v === 'Sim' ? 'Sim' : f.histologia })} options=${['Sim', 'Não']} /><//>
      <${Field} label="Urgente"><${Seg} small value=${f.urgente ? 'Sim' : 'Não'} onChange=${(v) => setF({ ...f, urgente: v === 'Sim' })} options=${['Sim', 'Não']} /><//>
      <${Field} label="Tipo de admissão"><${Select} value=${f.tipoAdmissao} onChange=${s('tipoAdmissao')} options=${choices('tipoAdmissao')} /><//>
      <${DxPicker} value=${dx} onChange=${onDx} />
      <${CirurgiaPicker} value=${cx} onChange=${onCir} conversao />
      <${Field} label="Data da LIC" hint="Opcional: entra no tempo de espera."><${DateInput} value=${f.dataLIC} onChange=${s('dataLIC')} /><//>
      <${Field} label="Histologia pedida"><${Seg} small value=${f.histologia} onChange=${s('histologia')} options=${['Sim', 'Não']} /><//>
      <${Field} label="Notas" className="span-2"><${Input} value=${f.notas} onInput=${s('notas')} /><//>
    </div>
    ${outrasOps.length > 0 && html`<p class="muted small">Cirurgias já registadas deste doente: ${outrasOps.map((o) => `${fmt(o.dataCir, 'dmY')} (${o.cirurgia || o.diagnostico})`).join('; ')}.</p>`}
  <//>`;
}

export const abrirCirurgiaPassada = (opts = {}) => openDialog(CirurgiaPassadaDialog, opts);

export const periodoSala = (s) => [fmt(s.data, 'wd'), TIPO_SALA_LABEL[s.tipoSala] || s.tipoSala].filter(Boolean).join(' · ');
