import { html, useState } from '../../vendor/ui.js';
import { useDB, PageHead, Tabs, Btn, Field, Input, TextArea, Check, toast, copyText, useLocal, Chip } from '../ui/kit.js';

const num = (v) => Number(String(v).replace(',', '.'));

function IMC() {
  const [alt, setAlt] = useState('');
  const [peso, setPeso] = useState('');
  const a = num(alt) / 100, p = num(peso);
  const imc = a > 0 && p > 0 ? p / (a * a) : null;
  const cls = imc === null ? '' : imc < 18.5 ? 'Baixo peso' : imc < 25 ? 'Peso normal' : imc < 30 ? 'Excesso de peso' : imc < 35 ? 'Obesidade grau I' : imc < 40 ? 'Obesidade grau II' : 'Obesidade grau III';
  return html`<div class="tool">
    <div class="form-row"><${Field} label="Altura (cm)"><${Input} value=${alt} onInput=${setAlt} inputmode="decimal" /><//><${Field} label="Peso (kg)"><${Input} value=${peso} onInput=${setPeso} inputmode="decimal" /><//></div>
    <div class="result">${imc === null ? html`<span class="muted">Preenche altura e peso.</span>` : html`<strong>${imc.toFixed(1).replace('.', ',')}</strong><span>kg/m² · ${cls}</span>`}</div>
  </div>`;
}

function MUST() {
  const [alt, setAlt] = useState('');
  const [peso, setPeso] = useState('');
  const [pesoAnt, setPesoAnt] = useState('');
  const [agudo, setAgudo] = useState(false);
  const a = num(alt) / 100, p = num(peso), pa = num(pesoAnt);
  const imc = a > 0 && p > 0 ? p / (a * a) : null;
  const s1 = imc === null ? null : imc > 20 ? 0 : imc >= 18.5 ? 1 : 2;
  const perda = pa > 0 && p > 0 ? ((pa - p) / pa) * 100 : null;
  const s2 = perda === null ? 0 : perda < 5 ? 0 : perda <= 10 ? 1 : 2;
  const s3 = agudo ? 2 : 0;
  const total = s1 === null ? null : s1 + s2 + s3;
  const risco = total === null ? '' : total === 0 ? 'Risco baixo' : total === 1 ? 'Risco médio' : 'Risco alto';
  return html`<div class="tool">
    <div class="form-row">
      <${Field} label="Altura (cm)"><${Input} value=${alt} onInput=${setAlt} inputmode="decimal" /><//>
      <${Field} label="Peso atual (kg)"><${Input} value=${peso} onInput=${setPeso} inputmode="decimal" /><//>
      <${Field} label="Peso há 3–6 meses (kg)"><${Input} value=${pesoAnt} onInput=${setPesoAnt} inputmode="decimal" /><//>
    </div>
    <${Check} checked=${agudo} onChange=${setAgudo} label="Doença aguda com ingestão nula ou prevista nula há mais de 5 dias" />
    <table class="table score"><tbody>
      <tr><td>IMC ${imc ? imc.toFixed(1).replace('.', ',') : '—'}</td><td>&gt;20 → 0 · 18,5–20 → 1 · &lt;18,5 → 2</td><td><strong>${s1 ?? '—'}</strong></td></tr>
      <tr><td>Perda de peso ${perda !== null ? perda.toFixed(1).replace('.', ',') + '%' : '—'}</td><td>&lt;5% → 0 · 5–10% → 1 · &gt;10% → 2</td><td><strong>${s2}</strong></td></tr>
      <tr><td>Doença aguda</td><td>presente → 2</td><td><strong>${s3}</strong></td></tr>
    </tbody></table>
    <div class="result">${total === null ? html`<span class="muted">Preenche altura e peso.</span>` : html`<strong>${total}</strong><span>${risco}</span>`}</div>
  </div>`;
}

function RefTable({ rows, head }) {
  return html`<table class="table ref"><thead><tr>${head.map((h) => html`<th>${h}</th>`)}</tr></thead><tbody>${rows.map((r) => html`<tr><td class="ref-k">${r[0]}</td><td>${r[1]}</td></tr>`)}</tbody></table>`;
}

const ECOG = [
  ['0', 'Totalmente ativo; mantém toda a atividade anterior à doença sem restrições.'],
  ['1', 'Limitado em atividade física intensa, mas deambula e consegue fazer trabalho leve ou sedentário.'],
  ['2', 'Deambula e é autónomo nos cuidados pessoais, mas não consegue trabalhar; levantado mais de 50% do tempo de vigília.'],
  ['3', 'Autonomia limitada nos cuidados pessoais; na cama ou cadeira mais de 50% do tempo de vigília.'],
  ['4', 'Totalmente dependente; confinado à cama ou à cadeira.'],
  ['5', 'Morte.']
];

const ASA = [
  ['I', 'Doente saudável.'],
  ['II', 'Doença sistémica ligeira, sem limitação funcional.'],
  ['III', 'Doença sistémica grave, com limitação funcional.'],
  ['IV', 'Doença sistémica grave que é uma ameaça constante à vida.'],
  ['V', 'Doente moribundo, sem expectativa de sobreviver sem a cirurgia.'],
  ['VI', 'Morte cerebral; colheita de órgãos para dádiva.'],
  ['E', 'Sufixo para cirurgia de emergência (ex.: III E).']
];

const CLAVIEN = [
  ['I', 'Qualquer desvio do pós-operatório normal sem necessidade de fármacos além de antieméticos, antipiréticos, analgésicos, diuréticos, eletrólitos e fisioterapia, nem de intervenção. Inclui infeção da ferida aberta à cabeceira.'],
  ['II', 'Necessidade de outros fármacos, incluindo transfusão e nutrição parentérica.'],
  ['IIIa', 'Intervenção cirúrgica, endoscópica ou radiológica sem anestesia geral.'],
  ['IIIb', 'Intervenção sob anestesia geral.'],
  ['IVa', 'Complicação com risco de vida que exige cuidados intermédios ou intensivos: disfunção de um órgão (inclui diálise).'],
  ['IVb', 'Disfunção multiorgânica.'],
  ['V', 'Morte do doente.'],
  ['sufixo d', 'Complicação que persiste à data da alta (incapacidade); implica seguimento.']
];

function Formatter() {
  const [t, setT] = useState('');
  const out = t.replace(/\r?\n/g, ' ').replace(/\s{2,}/g, ' ').trim();
  return html`<div class="tool">
    <p class="muted">Cola texto copiado de um PDF (relatórios de imagem, histologia). As quebras de linha são removidas para colar no SClínico de seguida.</p>
    <${TextArea} value=${t} onInput=${setT} rows=${8} placeholder="Texto a limpar" />
    <div class="tool-actions"><${Btn} kind="primary" icon="copy" disabled=${!out} onClick=${async () => { await copyText(out); toast('Texto limpo copiado.'); }}>Copiar texto limpo<//><${Btn} kind="ghost" onClick=${() => setT('')}>Limpar<//></div>
    ${out && html`<p class="preview">${out}</p>`}
  </div>`;
}

export function FerramentasView() {
  useDB();
  const [tab, setTab] = useLocal('ferr-tab', 'imc');
  return html`<div>
    <${PageHead} title="Ferramentas" sub="Calculadoras e tabelas de referência" />
    <${Tabs} value=${tab} onChange=${setTab} tabs=${[{ value: 'imc', label: 'IMC' }, { value: 'must', label: 'MUST' }, { value: 'ecog', label: 'ECOG' }, { value: 'asa', label: 'ASA' }, { value: 'clavien', label: 'Clavien-Dindo' }, { value: 'texto', label: 'Limpar texto' }]} />
    <section class="panel narrow-panel">
      ${tab === 'imc' && html`<${IMC} />`}
      ${tab === 'must' && html`<${MUST} />`}
      ${tab === 'ecog' && html`<${RefTable} head=${['Grau', 'Estado funcional (ECOG)']} rows=${ECOG} />`}
      ${tab === 'asa' && html`<${RefTable} head=${['Classe', 'Classificação ASA']} rows=${ASA} />`}
      ${tab === 'clavien' && html`<${RefTable} head=${['Grau', 'Classificação de Clavien-Dindo']} rows=${CLAVIEN} />`}
      ${tab === 'texto' && html`<${Formatter} />`}
    </section>
  </div>`;
}
