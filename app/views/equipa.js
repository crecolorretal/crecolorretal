import { html, useState } from '../../vendor/ui.js';
import { list, get, insert, update, remove, choices } from '../store.js';
import { useDB, PageHead, Btn, Empty, Modal, Field, Input, Select, Check, openDialog, toast, confirmDialog, InlineText } from '../ui/kit.js';

function PessoaForm({ close, id }) {
  const cur = id ? get('pessoas', id) : null;
  const [f, setF] = useState(cur ? { ...cur } : { nome: '', abreviatura: '', email: '', tipo: 'Especialista', ativo: true });
  const s = (k) => (v) => setF({ ...f, [k]: v });
  const save = () => {
    if (!f.nome.trim()) return toast('Escreve o nome.', 'warn');
    const rec = { ...f, nome: f.nome.trim(), abreviatura: f.abreviatura || f.nome.replace(/^(Dr\.?ª?|Dra\.?|Sr\.?ª?|Enf\.?ª?)\s+/i, '').split(/\s+/).map((w) => w[0]).join('').slice(0, 3).toUpperCase() };
    if (cur) update('pessoas', id, rec); else insert('pessoas', rec);
    close(true);
  };
  return html`<${Modal} title=${cur ? 'Editar pessoa' : 'Acrescentar à equipa'} size="sm" onClose=${() => close(false)} footer=${html`
      ${cur && html`<${Btn} kind="danger-quiet" icon="trash" onClick=${async () => { if (await confirmDialog(`Apagar ${cur.nome}? Se só saiu da equipa, prefere «Retirar da equipa».`, { danger: true, ok: 'Apagar' })) { remove('pessoas', id); close(true); } }}>Apagar<//>`}<span class="grow"></span>
      <${Btn} kind="ghost" onClick=${() => close(false)}>Cancelar<//><${Btn} kind="primary" onClick=${save}>Guardar<//>`}>
    <div class="form-stack">
      <${Field} label="Nome"><${Input} value=${f.nome} onInput=${s('nome')} placeholder="Dr.ª Ana Ferreira" /><//>
      <${Field} label="Abreviatura" hint="Aparece nas salas de bloco. Se ficar vazia, usa as iniciais."><${Input} value=${f.abreviatura} onInput=${s('abreviatura')} /><//>
      <${Field} label="Email"><${Input} type="email" value=${f.email} onInput=${s('email')} /><//>
      <${Field} label="Função"><${Select} value=${f.tipo} onChange=${s('tipo')} options=${choices('tipoPessoa')} /><//>
      <${Check} checked=${f.ativo !== false} onChange=${(v) => setF({ ...f, ativo: v })} label="Faz parte da equipa atualmente" />
    </div>
  <//>`;
}

export function EquipaView() {
  useDB();
  const [inativos, setInativos] = useState(false);
  const pessoas = list('pessoas', (p) => inativos || p.ativo !== false);
  const tipos = [...new Set([...choices('tipoPessoa'), ...pessoas.map((p) => p.tipo)])];
  return html`<div>
    <${PageHead} title="Equipa" sub="Cirurgiões, internos e secretariado. Os emails servem para enviar listas e planos.">
      <${Check} checked=${inativos} onChange=${setInativos} label="Mostrar quem já saiu" />
      <${Btn} kind="primary" icon="plus" onClick=${() => openDialog(PessoaForm)}>Acrescentar<//>
    <//>
    ${pessoas.length === 0 ? html`<${Empty} icon="people" title="Ainda sem pessoas na equipa" action=${html`<${Btn} kind="primary" icon="plus" onClick=${() => openDialog(PessoaForm)}>Acrescentar<//>`} />` : tipos.map((tipo) => {
      const items = pessoas.filter((p) => p.tipo === tipo).sort((a, b) => a.nome.localeCompare(b.nome));
      if (!items.length) return null;
      return html`<section class="team-group"><h2 class="group-title">${tipo}</h2><ul class="people">${items.map((p) => html`<li class=${'person' + (p.ativo === false ? ' off' : '')} key=${p.id}>
        <span class="avatar">${p.abreviatura || p.nome[0]}</span>
        <div class="person-main"><strong>${p.nome}</strong><${InlineText} value=${p.email} placeholder="email" onCommit=${(v) => update('pessoas', p.id, { email: v.trim() })} /></div>
        <div class="person-actions">
          ${p.ativo !== false ? html`<${Btn} kind="quiet" small title="Retirar da equipa" onClick=${() => update('pessoas', p.id, { ativo: false })}>Retirar<//>` : html`<${Btn} kind="quiet" small onClick=${() => update('pessoas', p.id, { ativo: true })}>Repor<//>`}
          <${Btn} kind="quiet" small icon="edit" title="Editar" onClick=${() => openDialog(PessoaForm, { id: p.id })} />
        </div>
      </li>`)}</ul></section>`;
    })}
  </div>`;
}
