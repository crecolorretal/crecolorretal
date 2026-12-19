// Registo retrospetivo: doentes e acontecimentos que já passaram (base de dados do ano inteiro).
import { html, useState } from '../../vendor/ui.js';
import { list, get, choices } from '../store.js';
import { useDB, useRoute, go, PageHead, Btn, Search, Seg, Select, Check, Field, Input, DateInput, Empty, Icon, Pt, Chip, toast, openDialog, useLocal } from '../ui/kit.js';
import { today, fmt } from '../dates.js';
import * as D from '../domain.js';
import * as R from '../retro.js';
import { DX_ONCOLOGICOS, STATUS_FU, ADJUVANCIA, CAUSA_OBITO, compDiagnostico } from '../clinico.js';
import { CamposFicha, abrirFicha } from './doentes.js';
import { DxPicker, CirurgiaPicker } from './padroes.js';
import { abrirRegisto, abrirHistologia } from './cirurgia.js';
import { abrirComplicacoes } from './complicacoes.js';
import { NeoadjDialog } from './neoadj.js';
import { FollowupDialog } from './followup.js';
import { abrirCirurgiaPassada } from './passado.js';

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

const SECOES = [
  { key: 'consulta', label: 'Consulta' },
  { key: 'reunioes', label: 'Reunião de grupo' },
  { key: 'neoadj', label: 'Neoadjuvância' },
  { key: 'cirurgia', label: 'Cirurgia' },
  { key: 'seguimento', label: 'Follow-up e estado atual' }
];

const reuniaoVazia = (tipo = '1.ª discussão') => ({ data: '', tipo, decisao: '', intuito: '', notas: '', tipoTocado: false });

function estadoInicial() {
  return {
    processo: '', nome: '', oncologico: true,
    secoes: { consulta: true, reunioes: true, neoadj: false, cirurgia: true, seguimento: false },
    consulta: { origem: '', motivo: '', medicoId: '', dataPedidoConsulta: '', dataTriagem: '', dataConsulta: '', exames: { colono: '', tc: '', rm: '' } },
    reunioes: [reuniaoVazia()],
    neoadj: { tipo: '', dataInicio: '', dataFim: '', notas: '' },
    cirurgia: { dataCir: '', salaId: '', cirurgia: '', cirTipo: '', abordagem: '', convertida: false, urgente: false, tipoAdmissao: 'Convencional', dataLIC: '', dataAlta: '', semComplicacoes: false, cirurgiaoId: '', notas: '' },
    seguimento: { status: 'Vivo sem doença', adjuvancia: '', dataUltimaConsulta: '', proximaConsulta: '', dataObito: '', causaObito: '', notas: '' }
  };
}

// ── Formulário ──────────────────────────────────────────────────────────────
function Reunioes({ rows, onChange, dataCir, neoFim }) {
  const set = (i, patch) => onChange(rows.map((r, j) => {
    if (j !== i) return r;
    const nv = { ...r, ...patch };
    if (patch.data !== undefined && !r.tipoTocado) nv.tipo = R.tipoReuniaoProvavel(patch.data, { dataCir, neoFim, primeira: i === 0 });
    return nv;
  }));
  return html`<div class="retro-reunioes">
    ${rows.map((r, i) => html`<div class="retro-reuniao" key=${i}>
      <${Field} label="Data da reunião"><${DateInput} value=${r.data} onChange=${(v) => set(i, { data: v })} /><//>
      <${Field} label="Tipo"><${Select} value=${r.tipo} onChange=${(v) => set(i, { tipo: v, tipoTocado: true })} options=${choices('tipoRgo')} /><//>
      <${Field} label="Decisão"><${Select} value=${r.decisao} onChange=${(v) => set(i, { decisao: v })} options=${choices('decisao')} placeholder="—" /><//>
      <${Field} label="Intuito"><${Select} value=${r.intuito} onChange=${(v) => set(i, { intuito: v })} options=${choices('intuito')} placeholder="—" /><//>
      <${Field} label="Notas"><${Input} value=${r.notas} onInput=${(v) => set(i, { notas: v })} /><//>
      <${Btn} kind="quiet" small icon="trash" title="Retirar esta reunião" disabled=${rows.length === 1} onClick=${() => onChange(rows.filter((_, j) => j !== i))} />
    </div>`)}
    <${Btn} kind="ghost" small icon="plus" onClick=${() => onChange([...rows, reuniaoVazia(R.tipoReuniaoProvavel('', {}))])}>Acrescentar outra reunião<//>
  </div>`;
}

function JaRegistado({ processo }) {
  const p = processo.trim();
  if (!p) return null;
  const ops = list('operados', (o) => o.processo === p);
  const disc = D.discussoesDe(p);
  const est = list('estudo', (e) => e.processo === p && e.estado !== 'Cancelado');
  const fu = D.followupDe(p);
  const ativos = [
    est.length && `${est.length === 1 ? '1 consulta' : est.length + ' consultas'}`,
    disc.length && `${disc.length === 1 ? '1 reunião de grupo' : disc.length + ' reuniões de grupo'} (${disc.map((d) => fmt(d.data, 'dmy')).join(', ')})`,
    ops.length && `cirurgia ${ops.map((o) => fmt(o.dataCir, 'dmy')).join(', ')}`,
    fu && 'follow-up'
  ].filter(Boolean);
  if (!ativos.length) return null;
  return html`<p class="callout callout-warn small"><${Icon} name="alert" /><span>Este doente já tem registos: ${ativos.join(' · ')}. Regista aqui só o que ainda falta; o que já existe não é alterado.</span></p>`;
}

function RetroForm() {
  const [f, setF] = useState(estadoInicial);
  const [ficha, setFicha] = useState(() => D.novaFicha());
  const [dx, setDx] = useState({ dxTipo: '', dxLocal: '', dxLivre: '' });
  const [cx, setCx] = useState({ cirTipo: '', abordagem: '', convertida: false, cirLivre: '' });
  const [feito, setFeito] = useState(null);
  const sec = f.secoes;
  const set = (k) => (v) => setF({ ...f, [k]: v });
  const setIn = (grupo, k) => (v) => setF({ ...f, [grupo]: { ...f[grupo], [k]: v } });
  const setProcesso = (v) => {
    const d = D.doenteDe(v.trim());
    setF({ ...f, processo: v, ...(d && !f.nome ? { nome: d.nome } : {}) });
    if (d) setFicha(D.novaFicha({ ...d }));
  };
  const onDx = (nv) => { setDx(nv); if (nv.dxTipo) setF({ ...f, oncologico: DX_ONCOLOGICOS.includes(nv.dxTipo) }); };
  const c = f.cirurgia;
  const salasDoDia = c.dataCir ? list('salas', (s) => s.data === c.dataCir) : [];
  const recto = ficha.localizacao === 'Recto' || ficha.localizacao === 'Canal anal';

  const dados = () => ({
    processo: f.processo, nome: f.nome, ficha, oncologico: f.oncologico,
    dx: { dxTipo: dx.dxTipo, texto: compDiagnostico(dx.dxTipo, ficha.segmento, dx.dxLivre) },
    consulta: sec.consulta ? f.consulta : null,
    reunioes: sec.reunioes ? f.reunioes : [],
    neoadj: sec.neoadj ? f.neoadj : null,
    cirurgia: sec.cirurgia ? f.cirurgia : null,
    seguimento: sec.seguimento ? f.seguimento : null
  });
  const guardar = () => {
    const d = dados();
    const erro = R.validarRetro(d);
    if (erro) return toast(erro, 'warn');
    if (!Object.values(sec).some(Boolean)) return toast('Escolhe pelo menos uma etapa do percurso.', 'warn');
    const res = R.registarRetro(d);
    setFeito({ ...res, nome: D.cleanNome(f.nome) });
    window.scrollTo(0, 0);
    toast('Doente registado.');
  };
  const outro = () => { setF(estadoInicial()); setFicha(D.novaFicha()); setDx({ dxTipo: '', dxLocal: '', dxLivre: '' }); setCx({ cirTipo: '', abordagem: '', convertida: false, cirLivre: '' }); setFeito(null); window.scrollTo(0, 0); };

  if (feito) return html`<${Feito} r=${feito} outro=${outro} />`;

  return html`<div class="retro-form">
    <${PageHead} title="Registar doente (registo retrospetivo)" sub="Um doente cujo percurso já aconteceu, com as datas verdadeiras de cada etapa">
      <${Btn} kind="ghost" icon="left" onClick=${() => go('retro')}>Voltar<//>
    <//>
    <section class="panel pad">
      <h2 class="retro-h">Doente</h2>
      <div class="form-grid form-grid-4">
        <${Field} label="N.º de processo"><${Input} value=${f.processo} onInput=${setProcesso} inputmode="numeric" /><//>
        <${Field} label="Nome" className="span-2" hint="Podes colar do SClínico; o que estiver entre parênteses é removido."><${Input} value=${f.nome} onInput=${set('nome')} /><//>
        <${Field} label="Oncológico"><${Seg} small value=${f.oncologico ? 'Sim' : 'Não'} onChange=${(v) => setF({ ...f, oncologico: v === 'Sim' })} options=${['Sim', 'Não']} /><//>
      </div>
      <${JaRegistado} processo=${f.processo} />
      <${CamposFicha} p=${ficha} set=${setFicha} />
      <div class="form-grid form-grid-4"><${DxPicker} value=${dx} onChange=${onDx} semLocal localExterno=${ficha.segmento} label="Diagnóstico" /></div>
    </section>

    <section class="panel pad">
      <h2 class="retro-h">O que já aconteceu a este doente?</h2>
      <div class="retro-secs">${SECOES.map((x) => html`<${Check} checked=${sec[x.key]} onChange=${(v) => setF({ ...f, secoes: { ...sec, [x.key]: v } })} label=${x.label} />`)}</div>
      <p class="muted small">Escolhe só as etapas que aconteceram. O que ficar por preencher completa-se depois (registo operatório, complicações, histologia…).</p>
    </section>

    ${sec.consulta && html`<section class="panel pad">
      <h2 class="retro-h">Consulta</h2>
      <div class="form-grid form-grid-4">
        <${Field} label="Origem"><${Select} value=${f.consulta.origem} onChange=${setIn('consulta', 'origem')} options=${choices('origemEstudo')} placeholder="—" /><//>
        <${Field} label="Motivo"><${Select} value=${f.consulta.motivo} onChange=${setIn('consulta', 'motivo')} options=${choices('motivoConsulta')} placeholder="—" /><//>
        <${Field} label="Médico responsável" className="span-2"><${Select} value=${f.consulta.medicoId} onChange=${setIn('consulta', 'medicoId')} options=${D.medicosEquipa().map((p) => ({ value: p.id, label: p.nome }))} placeholder="—" /><//>
        <${Field} label="Pedido de consulta"><${DateInput} value=${f.consulta.dataPedidoConsulta} onChange=${setIn('consulta', 'dataPedidoConsulta')} /><//>
        <${Field} label="Triagem"><${DateInput} value=${f.consulta.dataTriagem} onChange=${setIn('consulta', 'dataTriagem')} /><//>
        <${Field} label="1.ª consulta"><${DateInput} value=${f.consulta.dataConsulta} onChange=${setIn('consulta', 'dataConsulta')} /><//>
        <span></span>
      </div>
      <h3 class="form-sec">Exames de estadiamento (data em que foram feitos)</h3>
      <div class="form-grid form-grid-4">
        ${R.EXAMES_RETRO.filter((x) => x.key !== 'rm' || recto || f.consulta.exames.rm).map((x) => html`<${Field} label=${x.label}><${DateInput} value=${f.consulta.exames[x.key]} onChange=${(v) => setF({ ...f, consulta: { ...f.consulta, exames: { ...f.consulta.exames, [x.key]: v } } })} /><//>`)}
      </div>
    </section>`}

    ${sec.reunioes && html`<section class="panel pad">
      <h2 class="retro-h">Reunião de grupo</h2>
      <p class="muted small">Uma linha por reunião em que o doente foi discutido. O tipo é sugerido pela data (pós-neoadjuvância, pós-operatório).</p>
      <${Reunioes} rows=${f.reunioes} onChange=${set('reunioes')} dataCir=${sec.cirurgia ? c.dataCir : ''} neoFim=${sec.neoadj ? f.neoadj.dataFim : ''} />
    </section>`}

    ${sec.neoadj && html`<section class="panel pad">
      <h2 class="retro-h">Neoadjuvância</h2>
      <div class="form-grid form-grid-4">
        <${Field} label="Tipo"><${Select} value=${f.neoadj.tipo} onChange=${setIn('neoadj', 'tipo')} options=${choices('tipoNeoadj')} placeholder="—" /><//>
        <${Field} label="Início"><${DateInput} value=${f.neoadj.dataInicio} onChange=${setIn('neoadj', 'dataInicio')} /><//>
        <${Field} label="Fim"><${DateInput} value=${f.neoadj.dataFim} onChange=${setIn('neoadj', 'dataFim')} /><//>
        <${Field} label="Notas"><${Input} value=${f.neoadj.notas} onInput=${setIn('neoadj', 'notas')} /><//>
      </div>
      <p class="muted small">Os esquemas (RT, QT, doses) completam-se depois em Neoadjuvância.</p>
    </section>`}

    ${sec.cirurgia && html`<section class="panel pad">
      <h2 class="retro-h">Cirurgia</h2>
      <div class="form-grid form-grid-4">
        <${Field} label="Data da cirurgia"><${DateInput} value=${c.dataCir} onChange=${(v) => setF({ ...f, cirurgia: { ...c, dataCir: v, salaId: '' } })} /><//>
        <${Field} label="Sala de bloco" hint=${c.dataCir && !salasDoDia.length ? 'Sem salas criadas neste dia (não é obrigatório).' : ''}>
          <${Select} value=${c.salaId} onChange=${setIn('cirurgia', 'salaId')} options=${salasDoDia.map((x) => ({ value: x.id, label: D.salaLabel(x) }))} placeholder=${salasDoDia.length ? 'Sem sala' : '—'} disabled=${!salasDoDia.length} /><//>
        <${Field} label="Urgente"><${Seg} small value=${c.urgente ? 'Sim' : 'Não'} onChange=${(v) => setIn('cirurgia', 'urgente')(v === 'Sim')} options=${['Sim', 'Não']} /><//>
        <${Field} label="Tipo de admissão"><${Select} value=${c.tipoAdmissao} onChange=${setIn('cirurgia', 'tipoAdmissao')} options=${choices('tipoAdmissao')} /><//>
        <${CirurgiaPicker} value=${cx} onChange=${(nv, texto) => { setCx(nv); setF({ ...f, cirurgia: { ...c, cirurgia: texto, cirTipo: nv.cirTipo, abordagem: nv.abordagem, convertida: !!nv.convertida } }); }} conversao />
        <${Field} label="Data da LIC" hint="Opcional: entra no tempo de espera."><${DateInput} value=${c.dataLIC} onChange=${setIn('cirurgia', 'dataLIC')} /><//>
        <${Field} label="Data da alta"><${DateInput} value=${c.dataAlta} onChange=${setIn('cirurgia', 'dataAlta')} /><//>
        <div class="field span-2 checks-inline"><${Check} checked=${c.semComplicacoes} onChange=${setIn('cirurgia', 'semComplicacoes')} label="Sem complicações até aos 30 dias" /></div>
        <${Field} label="Cirurgião principal" className="span-2"><${Select} value=${c.cirurgiaoId} onChange=${setIn('cirurgia', 'cirurgiaoId')} options=${D.medicosEquipa().map((p) => ({ value: p.id, label: p.nome }))} placeholder="—" /><//>
        <${Field} label="Notas" className="span-2"><${Input} value=${c.notas} onInput=${setIn('cirurgia', 'notas')} /><//>
      </div>
      <p class="muted small">Se houve complicações, regista-as a seguir (cada uma com o tratamento, para o Clavien-Dindo automático). ASA, ICD-10, anastomose e estoma completam-se no registo operatório.</p>
    </section>`}

    ${sec.seguimento && html`<section class="panel pad">
      <h2 class="retro-h">Follow-up e estado atual</h2>
      <div class="form-grid form-grid-4">
        <${Field} label="Estado"><${Select} value=${f.seguimento.status} onChange=${setIn('seguimento', 'status')} options=${STATUS_FU} /><//>
        <${Field} label="Adjuvância"><${Select} value=${f.seguimento.adjuvancia} onChange=${setIn('seguimento', 'adjuvancia')} options=${ADJUVANCIA} placeholder="—" /><//>
        <${Field} label="Última consulta"><${DateInput} value=${f.seguimento.dataUltimaConsulta} onChange=${setIn('seguimento', 'dataUltimaConsulta')} /><//>
        <${Field} label="Próxima consulta"><${DateInput} value=${f.seguimento.proximaConsulta} onChange=${setIn('seguimento', 'proximaConsulta')} /><//>
        ${f.seguimento.status === 'Falecido' && html`<${Field} label="Data do óbito"><${DateInput} value=${f.seguimento.dataObito} onChange=${setIn('seguimento', 'dataObito')} /><//>
          <${Field} label="Causa"><${Select} value=${f.seguimento.causaObito} onChange=${setIn('seguimento', 'causaObito')} options=${CAUSA_OBITO} placeholder="—" /><//>`}
      </div>
      <p class="muted small">Recidiva, metástases e função intestinal completam-se depois no Follow-up.</p>
    </section>`}

    <div class="retro-foot">
      <span class="muted small">${[sec.consulta && 'consulta', sec.reunioes && `${f.reunioes.filter((r) => r.data).length || ''} reunião(ões)`.trim(), sec.neoadj && 'neoadjuvância', sec.cirurgia && 'cirurgia', sec.seguimento && 'follow-up'].filter(Boolean).join(' · ')}</span>
      <span class="grow"></span>
      <${Btn} kind="ghost" onClick=${() => go('retro')}>Cancelar<//>
      <${Btn} kind="primary" icon="check" onClick=${guardar}>Registar doente<//>
    </div>
  </div>`;
}

// ── Depois de registar: completar o resto ──────────────────────────────────
function Feito({ r, outro }) {
  useDB();
  const op = r.operadoId ? get('operados', r.operadoId) : null;
  const falta = op ? R.faltaCompletar(op) : [];
  const passo = (label, feitoJa, onClick, icon, nota) => html`<li class=${'retro-passo' + (feitoJa ? ' ok' : '')}>
    <span class="retro-passo-ico"><${Icon} name=${feitoJa ? 'check' : icon} size=${16} /></span>
    <span class="retro-passo-txt"><strong>${label}</strong>${nota && html`<small>${nota}</small>`}</span>
    <${Btn} kind=${feitoJa ? 'ghost' : 'primary'} small onClick=${onClick}>${feitoJa ? 'Ver / corrigir' : 'Completar'}<//>
  </li>`;
  return html`<div>
    <${PageHead} title="Doente registado" sub=${`${r.processo} · ${r.nome}`}>
      <${Btn} kind="ghost" icon="left" onClick=${() => go('retro')}>Registo retrospetivo<//>
      <${Btn} kind="primary" icon="plus" onClick=${outro}>Registar outro doente<//>
    <//>
    <section class="panel pad">
      <p>Ficou registado ${[r.estudoId && 'a consulta', r.rgoIds.length && (r.rgoIds.length === 1 ? '1 reunião de grupo' : r.rgoIds.length + ' reuniões de grupo'), r.neoadjId && 'a neoadjuvância', op && `a cirurgia de ${fmt(op.dataCir, 'dmY')}`, r.followupId && 'o follow-up'].filter(Boolean).join(', ').replace(/, ([^,]*)$/, ' e $1')}. Podes completar já o que falta, ou mais tarde em Dados em falta.</p>
      <ul class="retro-passos">
        ${passo('Ficha do doente', false, () => abrirFicha(r.processo, r.nome), 'note', 'condição, comorbilidades, estadiamento clínico')}
        ${r.neoadjId && passo('Neoadjuvância', false, () => openDialog(NeoadjDialog, { id: r.neoadjId }), 'drop', 'esquemas, doses, cumprimento, toxicidade')}
        ${op && passo('Registo operatório', !D.registoEmFalta(op).length, () => abrirRegisto(op.id), 'scalpel', 'ASA, ICD-10, anastomose, estoma')}
        ${op && passo('Complicações e alta', !D.internamentoEmFalta(op).length, () => abrirComplicacoes(op.id), 'bed', 'cada complicação com o tratamento, alta, transfusão, reinternamento')}
        ${op && op.oncologico && passo('Histologia', D.temHistologia(op), () => abrirHistologia(op.id), 'flask', 'pTNM, gânglios, margens, qualidade da peça')}
        ${r.followupId && passo('Follow-up', false, () => openDialog(FollowupDialog, { id: r.followupId }), 'clock', 'recidiva, metástases, adjuvância, LARS')}
      </ul>
      ${op && !falta.length && html`<p class="callout small"><${Icon} name="check" /><span>Cirurgia completa.</span></p>`}
    </section>
  </div>`;
}

// ── Página principal ────────────────────────────────────────────────────────
function Cobertura() {
  const anos = R.anosComDados();
  const [ano, setAno] = useLocal('retro-ano', anos[0]);
  const meses = R.coberturaAno(ano);
  const ateMes = ano === today().slice(0, 4) ? Number(today().slice(5, 7)) : 12;
  const tot = (k) => meses.reduce((n, m) => n + m[k], 0);
  const cel = (m, k) => (m.mes >= ateMes ? html`<td class="num muted">·</td>` : html`<td class=${'num' + (m[k] === 0 ? ' retro-zero' : '')}>${m[k] || '0'}</td>`);
  return html`<section class="panel">
    <header class="panel-head"><h2>Registos de ${ano}, mês a mês</h2><div class="head-tools"><${Select} value=${ano} onChange=${setAno} options=${anos} /></div></header>
    <p class="pad small muted">Para ver que meses ainda estão por registar. Um zero num mês em que houve atividade quer dizer que falta lançar esses doentes.</p>
    <div class="table-wrap"><table class="table retro-cob">
      <thead><tr><th>Mês</th><th class="num">1.ªs consultas</th><th class="num">Discussões no grupo</th><th class="num">Cirurgias</th><th class="num">das quais oncológicas</th><th class="num">registadas aqui</th></tr></thead>
      <tbody>${meses.map((m) => html`<tr key=${m.mes}><td>${MESES[m.mes]}</td>${cel(m, 'consultas')}${cel(m, 'discussoes')}${cel(m, 'cirurgias')}${cel(m, 'oncologicas')}${m.mes >= ateMes ? html`<td class="num muted">·</td>` : html`<td class="num muted">${m.retro || ''}</td>`}</tr>`)}</tbody>
      <tfoot><tr><th>Total</th><th class="num">${tot('consultas')}</th><th class="num">${tot('discussoes')}</th><th class="num">${tot('cirurgias')}</th><th class="num">${tot('oncologicas')}</th><th class="num">${tot('retro')}</th></tr></tfoot>
    </table></div>
  </section>`;
}

function Registados() {
  const [busca, setBusca] = useState('');
  const rows = R.doentesRetro().filter((r) => D.matches(busca, r.processo, r.nome));
  return html`<section class="panel">
    <header class="panel-head"><h2>Doentes registados retrospetivamente <small class="muted">(${rows.length})</small></h2><div class="head-tools"><${Search} value=${busca} onInput=${setBusca} placeholder="Procurar por nome ou processo" /></div></header>
    ${rows.length === 0 ? html`<${Empty} icon="undo" title=${busca ? 'Nenhum doente com esta pesquisa' : 'Ainda sem registos retrospetivos'}>${busca ? '' : 'Os doentes registados aqui aparecem nesta lista, com o que falta completar.'}<//>` : html`
    <ul class="rows">${rows.map((r) => {
      const falta = r.ops.flatMap(R.faltaCompletar);
      return html`<li class=${'row' + (falta.length ? ' row-warn' : '')} key=${r.processo}>
        <div class="row-main">
          <${Pt} processo=${r.processo} nome=${r.nome} sub=${D.subDoente(r.processo)} />
          <div class="row-meta">
            ${r.consulta && html`<${Chip}>consulta<//>`}
            ${r.reunioes > 0 && html`<${Chip}>${r.reunioes === 1 ? '1 reunião' : r.reunioes + ' reuniões'}<//>`}
            ${r.neoadj && html`<${Chip}>neoadjuvância<//>`}
            ${r.ops.map((o) => html`<${Chip} tone="info">${o.cirTipo || o.cirurgia || 'cirurgia'} · ${fmt(o.dataCir, 'dmy')}<//>`)}
            ${r.followup && html`<${Chip} tone=${r.followup.status === 'Falecido' ? 'risk' : 'neutral'}>${r.followup.status.toLowerCase()}<//>`}
            ${falta.length > 0 && html`<${Chip} tone="warn">falta: ${[...new Set(falta)].join(', ')}<//>`}
          </div>
        </div>
        <div class="row-actions">
          ${r.ops.map((o) => html`
            <${Btn} kind="quiet" small icon="scalpel" title="Registo operatório" onClick=${() => abrirRegisto(o.id)} />
            <${Btn} kind="quiet" small icon="bed" title="Complicações e alta" onClick=${() => abrirComplicacoes(o.id)} />
            ${o.oncologico && html`<${Btn} kind="quiet" small icon="flask" title="Histologia" onClick=${() => abrirHistologia(o.id)} />`}`)}
          <${Btn} kind="quiet" small icon="note" title="Ficha do doente" onClick=${() => abrirFicha(r.processo, r.nome)} />
        </div>
      </li>`;
    })}</ul>`}
  </section>`;
}

export function RetroView({ parts = [] }) {
  useDB();
  useRoute();
  if (parts[0] === 'novo') return html`<${RetroForm} />`;
  return html`<div>
    <${PageHead} title="Registo retrospetivo" sub="Doentes e acontecimentos que já passaram, para completar a base de dados do ano">
      <${Btn} kind="primary" icon="plus" onClick=${() => go('retro/novo')}>Registar doente<//>
    <//>
    <div class="retro-vias">
      <button type="button" class="retro-via" onClick=${() => go('retro/novo')}>
        <strong>Um doente do princípio ao fim</strong>
        <span>Consulta, reuniões de grupo com as decisões, neoadjuvância, cirurgia e estado atual, num só formulário.</span>
      </button>
      <button type="button" class="retro-via" onClick=${() => go('rgo', { tab: 'reuniao' })}>
        <strong>Uma reunião de grupo que já passou</strong>
        <span>Em Reunião de grupo, recua até à data e usa «Acrescentar doente discutido»: guarda e regista logo a decisão.</span>
      </button>
      <button type="button" class="retro-via" onClick=${() => go('bloco', { periodo: 'anteriores' })}>
        <strong>Uma sala de bloco que já passou</strong>
        <span>Em Bloco, «Anteriores»: escolhe a sala (ou cria-a com a data) e usa «Registar doente operado nesta sala».</span>
      </button>
      <button type="button" class="retro-via" onClick=${() => abrirCirurgiaPassada({})}>
        <strong>Só uma cirurgia</strong>
        <span>Regista uma cirurgia já feita, com ou sem sala de bloco, e segue para o registo operatório.</span>
      </button>
    </div>
    <${Cobertura} />
    <${Registados} />
  </div>`;
}

