// Escolha padronizada do diagnóstico e da cirurgia (com abordagem), usada nos formulários.
import { html } from '../../vendor/ui.js';
import { choices } from '../store.js';
import { Field, Select, Input, Seg, Check } from '../ui/kit.js';
import { TODOS_SEGMENTOS, ABORDAGEM, MINIMAMENTE_INVASIVA, compDiagnostico, compCirurgia, lerDiagnostico, lerCirurgia, normAbordagem } from '../clinico.js';

// Estado inicial a partir de um registo (lê o texto antigo quando ainda não há campos padronizados).
export function dxInicial(rec, campoTexto = 'diagnostico') {
  const texto = rec?.[campoTexto] || '';
  if (rec?.dxTipo) return { dxTipo: rec.dxTipo, dxLocal: rec.dxLocal || '', dxLivre: rec.dxTipo === 'Outro' ? texto : '' };
  const lido = lerDiagnostico(texto, choices('dxTipo'));
  return lido.dxTipo ? { ...lido, dxLivre: '' } : { dxTipo: texto ? 'Outro' : '', dxLocal: '', dxLivre: texto };
}

export function cirInicial(rec, campoTexto = 'cirurgia') {
  const texto = rec?.[campoTexto] || '';
  const ab = normAbordagem(rec?.abordagem, rec?.convertida);
  if (rec?.cirTipo) return { cirTipo: rec.cirTipo, abordagem: ab.base, convertida: ab.convertida, cirLivre: rec.cirTipo === 'Outra' ? texto : '' };
  const lido = lerCirurgia(texto, choices('cirurgiaTipo'));
  return { cirTipo: lido.cirTipo || (texto ? 'Outra' : ''), abordagem: ab.base || lido.abordagem, convertida: ab.convertida || lido.convertida, cirLivre: lido.cirTipo ? '' : texto };
}

// value: { dxTipo, dxLocal, dxLivre } → onChange(novoValor, textoComposto)
export function DxPicker({ value, onChange, semLocal = false, localExterno = '', label = 'Diagnóstico', spanTipo = 'span-2' }) {
  const v = value || {};
  const set = (patch) => {
    const nv = { ...v, ...patch };
    onChange(nv, compDiagnostico(nv.dxTipo, semLocal ? localExterno : nv.dxLocal, nv.dxLivre));
  };
  const outro = v.dxTipo === 'Outro';
  const texto = compDiagnostico(v.dxTipo, semLocal ? localExterno : v.dxLocal, v.dxLivre);
  return html`
    <${Field} label=${label} className=${spanTipo} hint=${texto && !outro ? 'Fica: ' + texto : ''}><${Select} value=${v.dxTipo} onChange=${(x) => set({ dxTipo: x })} options=${choices('dxTipo')} placeholder="Escolhe…" /><//>
    ${!semLocal && !outro && html`<${Field} label="Localização"><${Select} value=${v.dxLocal} onChange=${(x) => set({ dxLocal: x })} options=${TODOS_SEGMENTOS} placeholder="— (sem localização)" /><//>`}
    ${outro && html`<${Field} label="Qual?" className=${semLocal ? 'span-2' : 'span-2'}><${Input} value=${v.dxLivre} onInput=${(x) => set({ dxLivre: x })} placeholder="Escreve o diagnóstico" /><//>`}`;
}

// value: { cirTipo, abordagem, convertida, cirLivre } → onChange(novoValor, textoComposto)
export function CirurgiaPicker({ value, onChange, label = 'Cirurgia', conversao = false, spanCir = 'span-2' }) {
  const v = value || {};
  const set = (patch) => {
    const nv = { ...v, ...patch };
    if (!MINIMAMENTE_INVASIVA.includes(nv.abordagem)) nv.convertida = false;
    onChange(nv, compCirurgia(nv.cirTipo, nv.abordagem, nv.cirLivre, nv.convertida));
  };
  const outra = v.cirTipo === 'Outra';
  const texto = compCirurgia(v.cirTipo, v.abordagem, v.cirLivre, v.convertida);
  return html`
    <${Field} label=${label} className=${spanCir} hint=${texto && !outra ? 'Fica: ' + texto : ''}><${Select} value=${v.cirTipo} onChange=${(x) => set({ cirTipo: x })} options=${choices('cirurgiaTipo')} placeholder="Escolhe…" /><//>
    ${outra && html`<${Field} label="Qual?" className="span-2"><${Input} value=${v.cirLivre} onInput=${(x) => set({ cirLivre: x })} placeholder="Escreve a cirurgia (sem a abordagem)" /><//>`}
    <${Field} label="Abordagem" className="span-2"><${Seg} small value=${v.abordagem} onChange=${(x) => set({ abordagem: x })} options=${ABORDAGEM} /><//>
    ${conversao && MINIMAMENTE_INVASIVA.includes(v.abordagem) && html`<div class="field span-2 checks-inline"><${Check} checked=${!!v.convertida} onChange=${(x) => set({ convertida: x })} label="Convertida para aberta" /></div>`}`;
}
