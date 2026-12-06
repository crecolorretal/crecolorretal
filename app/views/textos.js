import { html, useState } from '../../vendor/ui.js';
import { list, get, insert, update, remove, choices, config } from '../store.js';
import { useDB, PageHead, Btn, Empty, Modal, Field, Input, TextArea, Select, RichEditor, RichView, openDialog, toast, confirmDialog, copyRich, copyText, htmlToText, printHtml, printHeader, escapeHtml, Search, useLocal } from '../ui/kit.js';
import { today, fmt } from '../dates.js';
import * as D from '../domain.js';

function TextoEditor({ close, id }) {
  const cur = id ? get('textos', id) : null;
  const [f, setF] = useState(cur ? { ...cur } : { titulo: '', tipo: choices('tipoTexto')[0] || 'Consulta', html: '' });
  const save = () => {
    if (!f.titulo.trim()) return toast('Dá um título ao texto.', 'warn');
    if (cur) update('textos', id, f); else insert('textos', f);
    toast('Texto guardado.');
    close(true);
  };
  return html`<${Modal} title=${cur ? 'Editar texto' : 'Novo texto'} size="xl" onClose=${() => close(false)} footer=${html`
      ${cur && html`<${Btn} kind="danger-quiet" icon="trash" onClick=${async () => { if (await confirmDialog(`Apagar «${cur.titulo}»?`, { danger: true, ok: 'Apagar' })) { remove('textos', id); close(true); } }}>Apagar<//>`}<span class="grow"></span>
      <${Btn} kind="ghost" onClick=${() => close(false)}>Cancelar<//><${Btn} kind="primary" onClick=${save}>Guardar<//>`}>
    <div class="form-grid">
      <${Field} label="Título"><${Input} value=${f.titulo} onInput=${(v) => setF({ ...f, titulo: v })} /><//>
      <${Field} label="Categoria"><${Select} value=${f.tipo} onChange=${(v) => setF({ ...f, tipo: v })} options=${choices('tipoTexto')} /><//>
      <div class="field field-wide"><${RichEditor} value=${f.html} onChange=${(v) => setF({ ...f, html: v })} minHeight=${320} /></div>
    </div>
  <//>`;
}

export function ConsentimentoDialog({ close, riscosHtml = '' }) {
  const [f, setF] = useState({ processo: '', nome: '', procedimento: '', diagnostico: '', beneficios: '', riscos: riscosHtml, alternativas: '', naoTratamento: '' });
  const s = (k) => (v) => setF({ ...f, [k]: v });
  const riscosTextos = list('textos', (t) => t.tipo === 'Consentimento');
  const imprimir = () => {
    const c = config();
    const e = escapeHtml;
    const rows = [];
    const sec = (titulo, conteudo, tall) => { rows.push(`<th>${titulo}</th>`); rows.push(`<td class="${tall ? 'tall' : ''}">${conteudo || '&nbsp;'}</td>`); };
    sec('Descrição do procedimento, sua natureza e objetivos', e(f.procedimento));
    sec('Diagnóstico e/ou descrição da situação clínica', e(f.diagnostico));
    sec('Benefícios', e(f.beneficios));
    sec('Riscos graves e riscos frequentes', f.riscos, true);
    sec('Atos ou intervenções alternativas fiáveis e cientificamente reconhecidas', e(f.alternativas));
    sec('Riscos de não tratamento', e(f.naoTratamento));
    rows.push(`<td class="ci-sign">${e(c.cidade)}, ${e(fmt(today(), 'dmY'))} &nbsp;&nbsp; O(A) médico(a): ______________________________ &nbsp; N.º OM: ________</td>`);
    const body = `${printHeader('Consentimento informado, esclarecido e livre')}
      <div class="ci-id"><div><strong>Identificação do doente</strong><br>${e(f.nome) || '&nbsp;'}<br>Processo: ${e(f.processo) || '&nbsp;'}</div><div class="ci-label">Etiqueta do utente</div></div>
      <table class="ci"><tbody>${rows.map((r, i) => `<tr>${i === 0 ? `<td class="ci-side" rowspan="${rows.length}">A preencher pelo médico</td>` : ''}${r}</tr>`).join('')}</tbody></table>
      <table class="ci"><tbody><tr><td class="ci-side">A preencher pelo doente</td><td>
        <p>Declaro que compreendi as explicações que me foram prestadas pelo(a) médico(a) acima identificado(a), que me foram esclarecidas todas as dúvidas e que <strong>autorizo</strong> a realização dos atos indicados. Compreendi também que posso revogar este consentimento a qualquer momento, sem necessidade de justificação.</p>
        <p class="ci-sign">${e(c.cidade)}, ____/____/________ &nbsp;&nbsp; O(A) doente: ______________________________ &nbsp; ou o(a) representante legal: ______________________________</p>
      </td></tr></tbody></table>
      <p class="small">Documento feito em duplicado: um exemplar para o processo clínico e outro para quem consente.</p>`;
    printHtml(body, { title: `Consentimento ${f.processo}` });
  };
  return html`<${Modal} title="Consentimento informado" size="xl" onClose=${() => close(false)} footer=${html`
      <span class="foot-note">Se o hospital tiver um impresso oficial em vigor, usa-o; este serve de apoio ao preenchimento.</span>
      <${Btn} kind="ghost" onClick=${() => close(false)}>Fechar<//><${Btn} kind="primary" icon="print" onClick=${imprimir}>Pré-visualizar e imprimir<//>`}>
    <div class="form-grid">
      <${Field} label="N.º de processo"><${Input} value=${f.processo} onInput=${s('processo')} /><//>
      <${Field} label="Nome do doente"><${Input} value=${f.nome} onInput=${s('nome')} /><//>
      <${Field} label="Procedimento" wide><${Input} value=${f.procedimento} onInput=${s('procedimento')} /><//>
      <${Field} label="Diagnóstico" wide><${Input} value=${f.diagnostico} onInput=${s('diagnostico')} /><//>
      <${Field} label="Benefícios" wide><${TextArea} value=${f.beneficios} onInput=${s('beneficios')} rows=${2} /><//>
      <div class="field field-wide"><span class="field-label">Riscos graves e frequentes ${riscosTextos.length > 0 && html`<${Select} value="" onChange=${(id) => id && setF({ ...f, riscos: get('textos', id).html })} options=${riscosTextos.map((t) => ({ value: t.id, label: t.titulo }))} placeholder="Carregar de um modelo…" />`}</span>
        <${RichEditor} value=${f.riscos} onChange=${s('riscos')} minHeight=${140} /></div>
      <${Field} label="Alternativas" wide><${TextArea} value=${f.alternativas} onInput=${s('alternativas')} rows=${2} /><//>
      <${Field} label="Riscos de não tratamento" wide><${TextArea} value=${f.naoTratamento} onInput=${s('naoTratamento')} rows=${2} /><//>
    </div>
  <//>`;
}

export function TextosView() {
  useDB();
  const [selId, setSel] = useLocal('texto-sel', '');
  const [busca, setBusca] = useState('');
  const [size, setSize] = useLocal('texto-size', 15);
  const textos = list('textos', (t) => D.matches(busca, t.titulo, htmlToText(t.html)));
  const tipos = [...new Set([...choices('tipoTexto'), ...textos.map((t) => t.tipo)])];
  const sel = get('textos', selId) || textos[0];
  return html`<div>
    <${PageHead} title="Textos e documentos" sub="Modelos para consulta, recomendações, consentimentos e relatos operatórios">
      <${Btn} kind="ghost" icon="note" onClick=${() => openDialog(ConsentimentoDialog, { riscosHtml: sel?.tipo === 'Consentimento' ? sel.html : '' })}>Consentimento informado<//>
      <${Btn} kind="primary" icon="plus" onClick=${() => openDialog(TextoEditor)}>Novo texto<//>
    <//>
    <div class="split split-texts">
      <aside class="panel text-index">
        <${Search} value=${busca} onInput=${setBusca} placeholder="Procurar nos textos" />
        ${tipos.map((tipo) => {
          const items = textos.filter((t) => t.tipo === tipo).sort((a, b) => a.titulo.localeCompare(b.titulo));
          if (!items.length) return null;
          return html`<div class="text-group"><p class="nav-cap">${tipo}</p><ul>${items.map((t) => html`<li><button type="button" class=${sel?.id === t.id ? 'on' : ''} onClick=${() => setSel(t.id)}>${t.titulo}</button></li>`)}</ul></div>`;
        })}
        ${textos.length === 0 && html`<p class="muted small pad">Sem textos.</p>`}
      </aside>
      ${sel ? html`<article class="panel text-view">
        <header class="panel-head">
          <div><h2>${sel.titulo}</h2><p class="muted small">${sel.tipo}${sel.updatedBy ? ' · alterado por ' + sel.updatedBy : ''}</p></div>
          <div class="text-tools">
            <${Btn} kind="quiet" small title="Letra mais pequena" onClick=${() => setSize(Math.max(12, size - 1))}>A−<//>
            <${Btn} kind="quiet" small title="Letra maior" onClick=${() => setSize(Math.min(22, size + 1))}>A+<//>
            <${Btn} kind="ghost" small icon="copy" onClick=${async () => { await copyText(htmlToText(sel.html)); toast('Texto copiado (sem formatação), pronto a colar no SClínico.'); }}>Copiar<//>
            <${Btn} kind="quiet" small icon="print" title="Imprimir" onClick=${() => printHtml(printHeader(sel.titulo) + `<div class="rich">${sel.html}</div>`, { title: sel.titulo })} />
            <${Btn} kind="quiet" small icon="edit" title="Editar" onClick=${() => openDialog(TextoEditor, { id: sel.id })} />
          </div>
        </header>
        <div style=${{ fontSize: size + 'px' }}><${RichView} html=${sel.html} /></div>
      </article>` : html`<${Empty} icon="text" title="Sem textos ainda" action=${html`<${Btn} kind="primary" icon="plus" onClick=${() => openDialog(TextoEditor)}>Novo texto<//>`} />`}
    </div>
  </div>`;
}
