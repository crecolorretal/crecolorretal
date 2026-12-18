import { html, render, useState, useEffect, useRef, useMemo } from '../../vendor/ui.js';
import { subscribe, store, config, list } from '../store.js';
import { Icon } from './icons.js';
import { fmt, today, monthGrid, addMonths, weekdayShort } from '../dates.js';
import { patientUrl } from '../domain.js';
import * as od from '../onedrive.js';

export { Icon };

// ── Reatividade ─────────────────────────────────────────────────────────────
export function useDB() {
  const [, setV] = useState(store.version);
  useEffect(() => subscribe(setV), []);
  return store.version;
}

// ── Router (hash) ───────────────────────────────────────────────────────────
function parseHash() {
  const h = location.hash.replace(/^#\/?/, '');
  const [path, qs] = h.split('?');
  const q = Object.fromEntries(new URLSearchParams(qs || ''));
  return { parts: path.split('/').filter(Boolean), q };
}

export function useRoute() {
  const [r, setR] = useState(parseHash());
  useEffect(() => {
    const f = () => setR(parseHash());
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, []);
  return r;
}

export function go(path, q) {
  const qs = q ? '?' + new URLSearchParams(Object.entries(q).filter(([, v]) => v !== undefined && v !== null && v !== '')).toString() : '';
  location.hash = '#/' + path.replace(/^\//, '') + (qs.length > 1 ? qs : '');
}

export function setQuery(patch) {
  const { parts, q } = parseHash();
  go(parts.join('/'), { ...q, ...patch });
}

// ── Botões e campos ─────────────────────────────────────────────────────────
export function Btn({ kind = 'default', icon, children, small, title, ...rest }) {
  const cls = ['btn', `btn-${kind}`, small && 'btn-sm', !children && 'btn-icon'].filter(Boolean).join(' ');
  return html`<button type="button" class=${cls} title=${title} aria-label=${!children ? title : undefined} ...${rest}>${icon && html`<${Icon} name=${icon} size=${small ? 16 : 18} />`}${children && html`<span>${children}</span>`}</button>`;
}

export function Field({ label, hint, children, wide, className = '' }) {
  return html`<label class=${'field ' + (wide ? 'field-wide ' : '') + className}><span class="field-label">${label}</span>${children}${hint && html`<span class="field-hint">${hint}</span>`}</label>`;
}

export function Input({ value, onInput, type = 'text', ...rest }) {
  return html`<input class="input" type=${type} value=${value ?? ''} onInput=${(e) => onInput && onInput(e.target.value)} ...${rest} />`;
}

export function TextArea({ value, onInput, rows = 3, ...rest }) {
  return html`<textarea class="input" rows=${rows} value=${value ?? ''} onInput=${(e) => onInput && onInput(e.target.value)} ...${rest}></textarea>`;
}

// Datas sempre em dd/mm/aaaa, seja qual for o idioma do Windows/browser.
// Aceita 12/3, 12/03/26, 12032026…; o botão abre o calendário nativo.
export function parseDateText(t) {
  const s = String(t || '').trim();
  if (!s) return '';
  let m = s.match(/^(\d{1,2})[\/\-.\s](\d{1,2})(?:[\/\-.\s](\d{2,4}))?$/);
  if (!m) {
    const d = s.replace(/\D/g, '');
    if (d.length === 8 || d.length === 6) m = [0, d.slice(0, 2), d.slice(2, 4), d.slice(4)];
    else if (d.length === 4) m = [0, d.slice(0, 2), d.slice(2, 4)];
  }
  if (!m) return null;
  const dd = Number(m[1]), mm = Number(m[2]);
  let y = m[3] ? Number(m[3]) : new Date().getFullYear();
  if (y < 100) y += 2000;
  const date = new Date(y, mm - 1, dd);
  if (date.getFullYear() !== y || date.getMonth() !== mm - 1 || date.getDate() !== dd) return null;
  return `${y}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
}

export function DateBox({ value, onChange, inline, placeholder = 'dd/mm/aaaa', title }) {
  const [txt, setTxt] = useState(fmt(value, 'dmY'));
  const [bad, setBad] = useState(false);
  const focused = useRef(false);
  const pick = useRef();
  useEffect(() => { if (!focused.current) { setTxt(fmt(value, 'dmY')); setBad(false); } }, [value]);
  const commit = () => {
    focused.current = false;
    const v = parseDateText(txt);
    if (v === null) { setBad(true); return; }
    setBad(false);
    setTxt(fmt(v, 'dmY'));
    if ((v || '') !== (value || '')) onChange(v);
  };
  const open = () => { try { pick.current.showPicker(); } catch { pick.current.focus(); pick.current.click(); } };
  return html`<span class=${'datebox' + (inline ? ' datebox-inline' : '') + (bad ? ' bad' : '')} title=${bad ? 'Data inválida: usa dd/mm/aaaa' : title}>
    <input type="text" inputmode="numeric" autocomplete="off" value=${txt} placeholder=${placeholder} aria-label=${title || 'Data'}
      onFocus=${() => (focused.current = true)} onInput=${(e) => setTxt(e.target.value)} onBlur=${commit}
      onKeyDown=${(e) => { if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); } if (e.key === 'Escape') { setTxt(fmt(value, 'dmY')); setBad(false); } }} />
    <button type="button" tabindex="-1" title="Abrir calendário" onClick=${open}><${Icon} name="calendar" size=${15} /></button>
    <input type="date" class="datebox-native" ref=${pick} tabindex="-1" aria-hidden="true" value=${value || ''} onChange=${(e) => { setTxt(fmt(e.target.value, 'dmY')); onChange(e.target.value); }} />
  </span>`;
}

export function DateInput({ value, onChange, title }) {
  return html`<${DateBox} value=${value} onChange=${onChange} title=${title} />`;
}

export function Select({ value, options, onChange, placeholder, ...rest }) {
  const opts = options.map((o) => (typeof o === 'object' ? o : { value: o, label: o }));
  const known = opts.some((o) => String(o.value) === String(value ?? ''));
  return html`<select class="input select" value=${value ?? ''} onChange=${(e) => onChange(e.target.value)} ...${rest}>
    ${placeholder !== undefined && html`<option value="">${placeholder}</option>`}
    ${!known && value && html`<option value=${value}>${value}</option>`}
    ${opts.map((o) => html`<option value=${o.value}>${o.label}</option>`)}
  </select>`;
}

export function Check({ checked, onChange, label, title }) {
  return html`<label class="check" title=${title}><input type="checkbox" checked=${!!checked} onChange=${(e) => onChange(e.target.checked)} /><span class="check-box"><${Icon} name="check" size=${14} /></span>${label && html`<span>${label}</span>`}</label>`;
}

export function Seg({ value, options, onChange, small }) {
  return html`<div class=${'seg' + (small ? ' seg-sm' : '')} role="radiogroup">
    ${options.map((o) => {
      const v = typeof o === 'object' ? o.value : o;
      const l = typeof o === 'object' ? o.label : o;
      return html`<button type="button" role="radio" aria-checked=${value === v} class=${value === v ? 'on' : ''} onClick=${() => onChange(v)}>${l}</button>`;
    })}
  </div>`;
}

// Campo editável no próprio sítio: grava ao sair do campo (ou Ctrl+Enter).
export function InlineText({ value, onCommit, placeholder, multiline, className = '' }) {
  const [v, setV] = useState(value || '');
  const focused = useRef(false);
  useEffect(() => { if (!focused.current) setV(value || ''); }, [value]);
  const commit = () => { focused.current = false; if ((v || '') !== (value || '')) onCommit(v); };
  const common = {
    class: 'inline ' + className, value: v, placeholder,
    onFocus: () => (focused.current = true), onBlur: commit,
    onInput: (e) => setV(e.target.value),
    onKeyDown: (e) => { if (e.key === 'Enter' && (!multiline || e.ctrlKey || e.metaKey)) { e.preventDefault(); e.target.blur(); } if (e.key === 'Escape') { setV(value || ''); focused.current = false; e.target.blur(); } }
  };
  if (multiline) return html`<textarea rows="1" ...${common} onInput=${(e) => { setV(e.target.value); autoGrow(e.target); }} ref=${(el) => el && autoGrow(el)}></textarea>`;
  return html`<input type="text" ...${common} />`;
}

function autoGrow(el) {
  el.style.height = 'auto';
  el.style.height = Math.min(el.scrollHeight, 200) + 'px';
}

export function InlineDate({ value, onCommit, placeholder = '—' }) {
  return html`<${DateBox} inline value=${value} onChange=${onCommit} title=${placeholder} placeholder="—" />`;
}

// ── Identificação do doente ─────────────────────────────────────────────────
// Carregar no nome abre a ficha do doente (o diálogo é registado por main.js).
let ptHandler = null;
export function setPtHandler(fn) { ptHandler = fn; }

export function Pt({ processo, nome, sub }) {
  const abrir = (e) => { e.stopPropagation(); ptHandler && ptHandler(processo, nome); };
  const clicavel = !!(ptHandler && processo);
  return html`<div class="pt"><span class="pt-proc">${processo || '—'}</span>${clicavel
    ? html`<button type="button" class="pt-nome pt-link" title="Abrir a ficha do doente" onClick=${abrir}>${nome || 'Sem nome'}</button>`
    : html`<span class="pt-nome">${nome || 'Sem nome'}</span>`}${sub && html`<span class="pt-sub">${sub}</span>`}</div>`;
}

export function Chip({ tone = 'neutral', children, title }) {
  return html`<span class=${'chip chip-' + tone} title=${title}>${children}</span>`;
}

export function Dot({ tone = 'neutral', children }) {
  return html`<span class=${'dot dot-' + tone}><i></i>${children}</span>`;
}

export function Empty({ icon = 'route', title, children, action }) {
  return html`<div class="empty"><${Icon} name=${icon} size=${28} /><p class="empty-title">${title}</p>${children && html`<p class="empty-text">${children}</p>`}${action}</div>`;
}

export function PageHead({ title, sub, children }) {
  return html`<header class="page-head"><div class="page-titles"><h1>${title}</h1>${sub && html`<p class="page-sub">${sub}</p>`}</div><div class="page-actions">${children}</div></header>`;
}

export function Tabs({ tabs, value, onChange }) {
  return html`<nav class="tabs" role="tablist">${tabs.map((t) => html`<button type="button" role="tab" aria-selected=${value === t.value} class=${value === t.value ? 'on' : ''} onClick=${() => onChange(t.value)}>${t.label}${t.n !== undefined && t.n !== null && html`<span class="tab-n">${t.n}</span>`}</button>`)}</nav>`;
}

export function Search({ value, onInput, placeholder = 'Procurar por nome, processo ou diagnóstico' }) {
  return html`<div class="search"><${Icon} name="search" size=${16} /><input type="search" value=${value} placeholder=${placeholder} onInput=${(e) => onInput(e.target.value)} />${value && html`<button type="button" class="search-x" title="Limpar" onClick=${() => onInput('')}><${Icon} name="x" size=${14} /></button>`}</div>`;
}

// Atalhos externos configurados (SClínico, resultados…), com {processo} substituído.
export function PtLinks({ processo }) {
  const links = (config().links || []).filter((l) => l.url);
  if (!links.length) return null;
  return html`<span class="pt-links">${links.map((l) => html`<a class="btn btn-quiet btn-sm" href=${patientUrl(l.url, processo)} target="_blank" rel="noopener noreferrer" title=${'Abrir ' + l.nome}><${Icon} name="link" size=${14} /><span>${l.nome}</span></a>`)}</span>`;
}

// ── Diálogos ────────────────────────────────────────────────────────────────
export function Modal({ title, onClose, children, footer, size = 'md' }) {
  const ref = useRef();
  useEffect(() => {
    const prev = document.activeElement;
    const el = ref.current;
    const first = el && el.querySelector('input,select,textarea,button:not(.modal-x)');
    first && first.focus();
    const key = (e) => { if (e.key === 'Escape') onClose && onClose(); };
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('keydown', key); prev && prev.focus && prev.focus(); };
  }, []);
  return html`<div class="overlay" onMouseDown=${(e) => e.target === e.currentTarget && onClose && onClose()}>
    <div class=${'modal modal-' + size} role="dialog" aria-modal="true" aria-label=${title} ref=${ref}>
      <header class="modal-head"><h2>${title}</h2>${onClose && html`<button type="button" class="modal-x" title="Fechar" onClick=${onClose}><${Icon} name="x" /></button>`}</header>
      <div class="modal-body">${children}</div>
      ${footer && html`<footer class="modal-foot">${footer}</footer>`}
    </div>
  </div>`;
}

let modalHost = null;
function ensureHost() {
  if (!modalHost) {
    modalHost = document.createElement('div');
    modalHost.id = 'modal-host';
    document.body.appendChild(modalHost);
  }
  return modalHost;
}

// Abre um componente num diálogo; o componente recebe `close(result)`.
export function openDialog(Comp, props = {}) {
  return new Promise((resolve) => {
    const host = document.createElement('div');
    ensureHost().appendChild(host);
    const close = (result) => { render(null, host); host.remove(); resolve(result); };
    render(html`<${Comp} ...${props} close=${close} />`, host);
  });
}

export function confirmDialog(message, { title = 'Confirmar', ok = 'Confirmar', cancel = 'Cancelar', danger = false } = {}) {
  return openDialog(({ close }) => html`<${Modal} title=${title} size="sm" onClose=${() => close(false)} footer=${html`
      <${Btn} kind="ghost" onClick=${() => close(false)}>${cancel}<//>
      <${Btn} kind=${danger ? 'danger' : 'primary'} onClick=${() => close(true)}>${ok}<//>`}>
      <p class="confirm-text">${message}</p>
    <//>`);
}

// ── Notificações ────────────────────────────────────────────────────────────
let toastHost = null;
export function toast(message, tone = 'ok') {
  if (!toastHost) {
    toastHost = document.createElement('div');
    toastHost.className = 'toasts';
    toastHost.setAttribute('role', 'status');
    document.body.appendChild(toastHost);
  }
  const el = document.createElement('div');
  el.className = 'toast toast-' + tone;
  el.textContent = message;
  toastHost.appendChild(el);
  setTimeout(() => el.classList.add('out'), 3200);
  setTimeout(() => el.remove(), 3600);
}

// ── Calendário mensal ───────────────────────────────────────────────────────
export function MonthCalendar({ month, onMonth, selected, onSelect, marks = {} }) {
  const grid = monthGrid(month);
  const t = today();
  const wd = [1, 2, 3, 4, 5, 6, 0].map((i) => weekdayShort[i]);
  return html`<div class="cal">
    <div class="cal-head">
      <${Btn} kind="quiet" small icon="left" title="Mês anterior" onClick=${() => onMonth(addMonths(month, -1))} />
      <strong>${fmt(month, 'my')}</strong>
      <${Btn} kind="quiet" small icon="right" title="Mês seguinte" onClick=${() => onMonth(addMonths(month, 1))} />
    </div>
    <div class="cal-grid">
      ${wd.map((d) => html`<span class="cal-wd">${d}</span>`)}
      ${grid.map((c) => html`<button type="button" class=${['cal-day', !c.inMonth && 'out', c.date === t && 'today', c.date === selected && 'sel', marks[c.date] && 'has'].filter(Boolean).join(' ')} onClick=${() => onSelect(c.date)}>
        <span>${c.day}</span>${marks[c.date] ? html`<i class=${'cal-mark ' + (marks[c.date].tone || '')}>${marks[c.date].n > 1 ? marks[c.date].n : ''}</i>` : null}
      </button>`)}
    </div>
  </div>`;
}

// ── Texto rico (relatórios, modelos de texto) ───────────────────────────────
const ALLOWED = new Set(['P', 'BR', 'B', 'STRONG', 'I', 'EM', 'U', 'UL', 'OL', 'LI', 'H2', 'H3', 'H4', 'DIV', 'SPAN', 'TABLE', 'THEAD', 'TBODY', 'TR', 'TD', 'TH', 'BLOCKQUOTE', 'HR']);
export function sanitize(input) {
  const doc = new DOMParser().parseFromString(`<div>${input || ''}</div>`, 'text/html');
  const walk = (node) => {
    for (const ch of [...node.childNodes]) {
      if (ch.nodeType === 1) {
        if (!ALLOWED.has(ch.tagName)) {
          if (['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT'].includes(ch.tagName)) { ch.remove(); continue; }
          walk(ch);
          ch.replaceWith(...ch.childNodes);
          continue;
        }
        for (const a of [...ch.attributes]) if (!['colspan', 'rowspan'].includes(a.name)) ch.removeAttribute(a.name);
        walk(ch);
      } else if (ch.nodeType !== 3) ch.remove();
    }
  };
  const root = doc.body.firstChild;
  walk(root);
  return root.innerHTML;
}

export function htmlToText(h) {
  const d = new DOMParser().parseFromString(`<div>${(h || '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|li|h\d|div|tr)>/gi, '\n')}</div>`, 'text/html');
  return d.body.textContent.replace(/\n{3,}/g, '\n\n').trim();
}

export function RichView({ html: h, className = '' }) {
  return html`<div class=${'rich ' + className} dangerouslySetInnerHTML=${{ __html: sanitize(h) }}></div>`;
}

export function RichEditor({ value, onChange, minHeight = 220, placeholder = 'Escreve aqui…' }) {
  const ref = useRef();
  const lastSet = useRef(null);
  useEffect(() => {
    if (ref.current && value !== lastSet.current && document.activeElement !== ref.current) {
      ref.current.innerHTML = sanitize(value || '');
      lastSet.current = value;
    }
  }, [value]);
  const cmd = (c, arg) => { ref.current.focus(); document.execCommand(c, false, arg); emit(); };
  const emit = () => { const v = sanitize(ref.current.innerHTML); lastSet.current = v; onChange(v); };
  const tools = [['bold', 'N', 'Negrito'], ['italic', 'I', 'Itálico'], ['underline', 'S', 'Sublinhado'], ['insertUnorderedList', '•', 'Lista'], ['insertOrderedList', '1.', 'Lista numerada']];
  return html`<div class="rte">
    <div class="rte-bar">
      ${tools.map(([c, l, t]) => html`<button type="button" title=${t} class=${'rte-b rte-' + c} onMouseDown=${(e) => { e.preventDefault(); cmd(c); }}>${l}</button>`)}
      <button type="button" class="rte-b" title="Título" onMouseDown=${(e) => { e.preventDefault(); cmd('formatBlock', 'H3'); }}>T</button>
      <button type="button" class="rte-b" title="Texto normal" onMouseDown=${(e) => { e.preventDefault(); cmd('formatBlock', 'P'); }}>¶</button>
      <button type="button" class="rte-b" title="Limpar formatação" onMouseDown=${(e) => { e.preventDefault(); cmd('removeFormat'); }}>⌫</button>
    </div>
    <div class="rte-area rich" contenteditable="true" ref=${ref} data-placeholder=${placeholder} style=${{ minHeight: minHeight + 'px' }} onInput=${emit} onBlur=${emit}
      onPaste=${(e) => { e.preventDefault(); const t = e.clipboardData.getData('text/html') || ''; const p = e.clipboardData.getData('text/plain') || ''; document.execCommand('insertHTML', false, t ? sanitize(t) : p.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])).replace(/\n/g, '<br>')); }}></div>
  </div>`;
}

// ── Impressão, cópia, email ─────────────────────────────────────────────────
export function printHtml(bodyHtml, { title = '' } = {}) {
  let root = document.getElementById('print-root');
  if (!root) {
    root = document.createElement('div');
    root.id = 'print-root';
    document.body.appendChild(root);
  }
  const c = config();
  root.innerHTML = `<div class="print-page">${bodyHtml}</div>`;
  const prevTitle = document.title;
  if (title) document.title = title;
  document.body.classList.add('printing');
  setTimeout(() => {
    window.print();
    document.body.classList.remove('printing');
    document.title = prevTitle;
    root.innerHTML = '';
  }, 50);
}

export function printHeader(title, subtitle = '') {
  const c = config();
  const esc = escapeHtml;
  return `<header class="ph">${c.logo ? `<img src="${esc(c.logo)}" alt="" class="ph-logo">` : ''}<div class="ph-org"><strong>${esc(c.hospital)}</strong><span>${esc(c.servico)} · ${esc(c.equipa)}</span></div><div class="ph-title"><h1>${esc(title)}</h1>${subtitle ? `<p>${esc(subtitle)}</p>` : ''}</div></header>`;
}

export function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function htmlTable(headers, rows) {
  const e = escapeHtml;
  return `<table class="pt-table" border="1" cellpadding="4" style="border-collapse:collapse;width:100%"><thead><tr>${headers.map((h) => `<th style="text-align:left;background:#eef2f7">${e(h)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${e(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}

export async function copyRich(htmlStr) {
  const plain = htmlToText(htmlStr);
  try {
    if (window.ClipboardItem) {
      await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([htmlStr], { type: 'text/html' }), 'text/plain': new Blob([plain], { type: 'text/plain' }) })]);
    } else await navigator.clipboard.writeText(plain);
    return true;
  } catch {
    try { await navigator.clipboard.writeText(plain); return true; } catch { return false; }
  }
}

export async function copyText(t) {
  try { await navigator.clipboard.writeText(t); return true; } catch { return false; }
}

export function download(filename, text, type = 'application/octet-stream') {
  const blob = new Blob([text], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}

// Diálogo de email: envia pela conta da equipa (modo OneDrive) ou prepara no programa de email.
export function EmailDialog({ close, subject: s0 = '', html: h0 = '', to: to0 = [] }) {
  const pessoas = list('pessoas', (p) => p.ativo !== false && p.email).sort((a, b) => a.nome.localeCompare(b.nome));
  // Endereços propostos que não são de pessoas da Equipa (conta da equipa, secretariado, definidos em Definições).
  const outros = [...new Set(to0)].filter((e) => !pessoas.some((p) => p.email.toLowerCase() === String(e).toLowerCase()));
  const [to, setTo] = useState(new Set(to0));
  const [extra, setExtra] = useState('');
  const [subject, setSubject] = useState(s0);
  const [body, setBody] = useState(h0);
  const [busy, setBusy] = useState(false);
  const canGraph = store.mode === 'onedrive';
  const recipients = () => [...to, ...extra.split(/[;,\s]+/).filter((x) => x.includes('@'))];
  const toggle = (email) => { const n = new Set(to); n.has(email) ? n.delete(email) : n.add(email); setTo(n); };
  const send = async () => {
    const r = recipients();
    if (!r.length) return toast('Escolhe pelo menos um destinatário.', 'warn');
    if (canGraph) {
      setBusy(true);
      try { await od.sendMail({ to: r, subject, html: body }); toast('Email enviado.'); close(true); }
      catch (e) { toast('Não foi possível enviar: ' + e.message, 'risk'); setBusy(false); }
    } else {
      await copyRich(body);
      const url = `mailto:${r.join(';')}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent('(Cola aqui o conteúdo: já está copiado com Ctrl+V)')}`;
      location.href = url;
      toast('Conteúdo copiado. Cola-o no email com Ctrl+V.');
      close(true);
    }
  };
  return html`<${Modal} title="Enviar email" size="lg" onClose=${() => close(false)} footer=${html`
      <span class="foot-note">${canGraph ? 'Enviado a partir da conta da equipa.' : 'Sem conta da equipa ligada: o conteúdo é copiado e abre-se o teu programa de email.'}</span>
      <${Btn} kind="ghost" onClick=${() => close(false)}>Cancelar<//>
      <${Btn} kind="primary" icon="mail" disabled=${busy} onClick=${send}>${busy ? 'A enviar…' : 'Enviar'}<//>`}>
    <div class="form-grid">
      <div class="field field-wide"><span class="field-label">Para</span>
        ${outros.length > 0 && html`<div class="recips">${outros.map((e) => html`<${Check} checked=${to.has(e)} onChange=${() => toggle(e)} label=${e} />`)}</div>`}
        <div class="recips">${pessoas.length ? pessoas.map((p) => html`<${Check} checked=${to.has(p.email)} onChange=${() => toggle(p.email)} label=${p.nome} />`) : outros.length ? '' : html`<span class="muted">Ainda não há emails na Equipa.</span>`}</div>
        <input class="input" placeholder="Outros endereços, separados por ;" value=${extra} onInput=${(e) => setExtra(e.target.value)} />
      </div>
      <${Field} label="Assunto" wide><${Input} value=${subject} onInput=${setSubject} /><//>
      <div class="field field-wide"><span class="field-label">Mensagem</span><${RichEditor} value=${body} onChange=${setBody} minHeight=${200} /></div>
    </div>
  <//>`;
}

export function sendEmail(opts) {
  return openDialog(EmailDialog, opts);
}

export function lerLocal(key, initial) {
  try { const s = sessionStorage.getItem('ui-' + key); return s !== null ? JSON.parse(s) : initial; } catch { return initial; }
}

export function useLocal(key, initial) {
  const [v, setV] = useState(() => {
    try { const s = sessionStorage.getItem('ui-' + key); return s !== null ? JSON.parse(s) : initial; } catch { return initial; }
  });
  const set = (x) => { setV(x); try { sessionStorage.setItem('ui-' + key, JSON.stringify(x)); } catch {} };
  return [v, set];
}

export function useDebounced(value, ms = 200) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value]);
  return v;
}

export { useMemo };
