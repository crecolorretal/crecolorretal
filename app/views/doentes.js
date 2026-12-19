// Ficha do doente (dados demográficos e do diagnóstico) e lista de todos os doentes, com a cronologia do percurso.
import { html, useState } from '../../vendor/ui.js';
import { list, get } from '../store.js';
import { useDB, PageHead, Btn, Search, Seg, Select, Field, Input, TextArea, DateInput, Modal, Chip, Empty, Icon, Pt, toast, openDialog, useLocal, Check, PtLinks } from '../ui/kit.js';
import { today, fmt, ageFromBirth, diffDays } from '../dates.js';
import * as D from '../domain.js';
import * as A from '../analise.js';
import { SEGMENTOS, cidDoSegmento, CT_OPC, CN_OPC, CM_OPC, MRF, SIM_NAO, pcsTexto, clavienGrave, abordagemDe, ECOG, ANTICOAG, TABAGISMO, APRESENTACAO, RAS, BRAF, GL_LATERAIS, CHARLSON, charlsonScore, imc, classeImc, larsCategoria } from '../clinico.js';
import { ExcelBtn, exportarDoentes } from '../listas-excel.js';

export const LOCS = ['Cólon', 'Recto', 'Canal anal', 'Outra'];

// Campos da ficha usados também no formulário da Consulta.
export function CamposFicha({ p, set, compacto = false }) {
  const s = (k) => (v) => set({ ...p, [k]: v });
  const idade = p.dataNasc ? ageFromBirth(p.dataNasc) : '';
  const segs = SEGMENTOS[p.localizacao] || [];
  const setSeg = (v) => set({ ...p, segmento: v, cid10: cidDoSegmento(p.localizacao, v) || p.cid10 });
  const recto = p.localizacao === 'Recto' || p.localizacao === 'Canal anal';
  return html`<div class="form-grid form-grid-4">
    <${Field} label="Género"><${Seg} small value=${p.genero} onChange=${s('genero')} options=${[{ value: 'M', label: 'Masculino' }, { value: 'F', label: 'Feminino' }]} /><//>
    <${Field} label="Data de nascimento"><${DateInput} value=${p.dataNasc} onChange=${s('dataNasc')} /><//>
    <${Field} label="Idade" hint=${p.dataNasc ? 'Calculada pela data de nascimento.' : 'Sem data de nascimento, escreve a idade.'}>
      ${p.dataNasc ? html`<span class="input input-static">${idade} anos</span>` : html`<${Input} value=${p.idadeManual} onInput=${s('idadeManual')} inputmode="numeric" />`}<//>
    <${Field} label="Data do diagnóstico" hint="Data da biópsia / histologia."><${DateInput} value=${p.dataDiagnostico} onChange=${s('dataDiagnostico')} /><//>
    ${!compacto && html`<${Field} label="Localização" className="span-2"><${Seg} small value=${p.localizacao} onChange=${(v) => set({ ...p, localizacao: v, segmento: '', cid10: '' })} options=${LOCS} /><//>`}
    <${Field} label="Segmento" className=${compacto ? 'span-2' : ''}><${Select} value=${p.segmento} onChange=${setSeg} options=${segs.map(([x]) => x)} placeholder=${segs.length ? '—' : 'Escolhe a localização'} /><//>
    <${Field} label="CID-10"><${Input} value=${p.cid10} onInput=${s('cid10')} placeholder="ex.: C18.7" /><//>
    ${recto && html`<${Field} label="Distância à margem anal (cm)"><${Input} value=${p.distanciaMA} onInput=${s('distanciaMA')} inputmode="decimal" placeholder="ex.: 6" /><//>`}
    <${Field} label="Estadiamento clínico" className=${recto ? 'span-3' : 'span-4'}>
      <span class="tnm-row"><${Select} value=${p.cT} onChange=${s('cT')} options=${CT_OPC} placeholder="cT" /><${Select} value=${p.cN} onChange=${s('cN')} options=${CN_OPC} placeholder="cN" /><${Select} value=${p.cM} onChange=${s('cM')} options=${CM_OPC} placeholder="cM" />
      ${recto && html`<${Select} value=${p.mrf} onChange=${s('mrf')} options=${MRF} placeholder="MRF (RM)" /><${Select} value=${p.mrEmvi} onChange=${s('mrEmvi')} options=${SIM_NAO.map((x) => ({ value: x, label: 'EMVI na RM: ' + x }))} placeholder="EMVI (RM)" />
        <${Select} value=${p.glLaterais} onChange=${s('glLaterais')} options=${GL_LATERAIS.map((x) => ({ value: x, label: 'Gânglios laterais: ' + x.toLowerCase() }))} placeholder="Gânglios laterais (RM)" />`}</span><//>
  </div>`;
}

// Condição do doente, apresentação e biologia do tumor (ficha e Consulta).
export function CamposCondicao({ p, set }) {
  const s = (k) => (v) => set({ ...p, [k]: v });
  const v = imc(p.peso, p.altura);
  const idade = p.dataNasc ? ageFromBirth(p.dataNasc, p.dataDiagnostico || undefined) : p.idadeManual;
  const cc = charlsonScore(p.charlson || [], idade);
  const togg = (k) => { const a = p.charlson || []; set({ ...p, charlson: a.includes(k) ? a.filter((x) => x !== k) : [...a, k], charlsonNenhuma: false }); };
  return html`<div class="form-grid form-grid-4">
    <${Field} label="Peso (kg)"><${Input} value=${p.peso} onInput=${s('peso')} inputmode="decimal" /><//>
    <${Field} label="Altura (cm)"><${Input} value=${p.altura} onInput=${s('altura')} inputmode="decimal" /><//>
    <${Field} label="IMC"><span class="input input-static">${v !== null ? `${String(v).replace('.', ',')} kg/m² · ${classeImc(v)}` : '—'}</span><//>
    <${Field} label="ECOG"><${Select} value=${p.ecog} onChange=${s('ecog')} options=${ECOG} placeholder="—" /><//>
    <${Field} label="Antiagregação / anticoagulação" className="span-2"><${Select} value=${p.anticoag} onChange=${s('anticoag')} options=${ANTICOAG} placeholder="—" /><//>
    <${Field} label="Tabagismo"><${Select} value=${p.tabagismo} onChange=${s('tabagismo')} options=${TABAGISMO} placeholder="—" /><//>
    <${Field} label="Apresentação"><${Select} value=${p.apresentacao} onChange=${s('apresentacao')} options=${APRESENTACAO} placeholder="—" /><//>
    <${Field} label="CEA ao diagnóstico (ng/mL)"><${Input} value=${p.ceaDx} onInput=${s('ceaDx')} inputmode="decimal" /><//>
    <${Field} label="Data do CEA"><${DateInput} value=${p.ceaDxData} onChange=${s('ceaDxData')} /><//>
    <${Field} label="RAS"><${Select} value=${p.ras} onChange=${s('ras')} options=${RAS} placeholder="—" /><//>
    <${Field} label="BRAF"><${Select} value=${p.braf} onChange=${s('braf')} options=${BRAF} placeholder="—" /><//>
  </div>
  <div class="charlson">
    <div class="charlson-head"><span class="field-label">Comorbilidades (índice de Charlson)</span>
      <span class="charlson-score">${(p.charlson || []).length || p.charlsonNenhuma ? html`<strong>${cc.ajustado}</strong> pontos com a idade (${cc.comorbilidades} das comorbilidades)` : html`<span class="muted">por preencher</span>`}</span></div>
    <div class="charlson-grid">
      <${Check} checked=${!!p.charlsonNenhuma} onChange=${(x) => set({ ...p, charlsonNenhuma: x, charlson: x ? [] : p.charlson })} label="Sem comorbilidades" />
      ${CHARLSON.map((c) => html`<${Check} checked=${(p.charlson || []).includes(c.key)} onChange=${() => togg(c.key)} label=${`${c.label} (${c.p})`} />`)}
    </div>
    <p class="muted small">Não contar o cancro colorretal atual. A idade soma 1 ponto por década a partir dos 50 anos.</p>
  </div>`;
}

// ── Cronologia do doente ────────────────────────────────────────────────────
export function eventosDoente(processo) {
  const ev = [];
  const add = (data, titulo, detalhe = '', tone = '') => data && ev.push({ data, titulo, detalhe, tone });
  for (const e of list('estudo', (x) => x.processo === processo)) {
    const reest = e.fase === 'reestadiamento';
    if (!reest) {
      const t = D.temposAcesso(e);
      add(e.dataPedidoConsulta, 'Pedido de consulta', e.origem || '');
      add(e.dataTriagem, 'Triagem', t.pedidoTriagem !== null ? `${t.pedidoTriagem} dias após o pedido` : '');
    }
    add(e.dataConsulta, reest ? 'Início do reestadiamento' : '1.ª consulta', reest ? '' : [e.motivo, e.origem, D.temposAcesso(e).triagemConsulta !== null ? `${D.temposAcesso(e).triagemConsulta} dias após a triagem` : ''].filter(Boolean).join(' · '));
    for (const x of D.examesDe(e.id).filter((y) => y.estado === 'realizado')) add(x.dataRealizado, x.tipo, x.resultado, 'muted');
  }
  for (const d of D.discussoesDe(processo)) add(d.data, `Reunião de grupo — ${d.tipo || 'discussão'}`, [d.decisao, d.intuito].filter(Boolean).join(' · '), 'info');
  for (const n of list('neoadj', (x) => x.processo === processo)) {
    const dn = D.datasNeoadj(n);
    add(n.dataInicio || dn.dataInicio, 'Início da neoadjuvância', D.neoadjResumo(n) || n.tipo);
    add(n.dataFim || dn.dataFim, 'Fim da neoadjuvância', '');
  }
  for (const e of list('lista', (x) => x.processo === processo)) add(e.dataLIC, 'Inscrição na lista de espera (LIC)', e.cirurgia);
  for (const o of list('operados', (x) => x.processo === processo)) {
    add(o.dataCir, 'Cirurgia', [o.cirurgia, abordagemDe(o).convertida ? 'convertida para aberta' : '', pcsTexto(o.pcs)].filter(Boolean).join(' · '), 'ok');
    if (o.clavien) add(o.dataAlta || o.dataCir, 'Pós-operatório', D.complicacoesResumo(o), clavienGrave(o.clavien) ? 'risk' : '');
    for (const r of o.reops || []) add(r.data, 'Reintervenção', [r.motivo, r.cirurgia, pcsTexto(r.pcs)].filter(Boolean).join(' · '), 'risk');
    if (o.compDeiscencia && o.deiscenciaData) add(o.deiscenciaData, 'Deiscência anastomótica', o.deiscenciaGrau ? 'ISREC ' + o.deiscenciaGrau : '', 'risk');
    if (o.reinternamento30 === 'Sim') add(o.reinternamentoData, 'Reinternamento', o.reinternamentoMotivo, 'risk');
    if (o.estomaEncerramento) add(o.estomaEncerramento, 'Encerramento do estoma', o.estoma, 'ok');
    if (D.temHistologia(o)) add(o.hData || o.dataCir, 'Histologia', D.histologiaResumo(o));
  }
  const fu = D.followupDe(processo);
  if (fu) {
    add(fu.dataConsultaOncologia, '1.ª consulta de Oncologia', '');
    add(fu.adjInicio, 'Início da adjuvância', fu.adjEsquema);
    add(fu.adjFim, 'Fim da adjuvância', '');
    add(fu.dataUltimaConsulta, 'Última consulta de follow-up', fu.status);
    if (fu.recidivaLocal) add(fu.dataRecidivaLocal, 'Recidiva local', '', 'risk');
    if (fu.metastases) add(fu.dataMetastases, 'Metástases', (fu.localMetastases || []).join(', '), 'risk');
    if (fu.recidivaLocal || fu.metastases) add(fu.recidivaTratamento ? (fu.dataMetastases || fu.dataRecidivaLocal) : '', 'Tratamento da recidiva', fu.recidivaTratamento, 'muted');
    if (fu.ww) add(fu.wwInicio, 'Início do watch & wait', 'resposta clínica completa', 'info');
    if (fu.wwRecrescimento) add(fu.wwRecrescimentoData, 'Recrescimento tumoral', fu.wwResgate, 'risk');
    if (fu.segundoPrimario) add(fu.segundoPrimarioData, 'Segundo tumor primário', fu.segundoPrimarioLocal, 'risk');
    if (fu.larsScore !== '' && fu.larsScore !== undefined) add(fu.larsData, 'LARS score', `${fu.larsScore} · ${larsCategoria(fu.larsScore)}`, 'muted');
    add(fu.dataObito, 'Óbito', fu.causaObito, 'risk');
  }
  return ev.sort((a, b) => a.data.localeCompare(b.data));
}

export function FichaDialog({ close, processo, nome }) {
  useDB();
  const cur = D.doenteDe(processo);
  const [p, setP] = useState(() => D.novaFicha({ processo: processo || '', nome: D.cleanNome(nome || ''), ...(cur || {}) }));
  const novo = !processo;
  const ev = p.processo ? eventosDoente(p.processo) : [];
  const pc = p.processo ? A.percurso(p.processo) : null;
  const save = () => {
    if (!p.processo.trim() || !p.nome.trim()) return toast('Preenche o processo e o nome.', 'warn');
    const { id, createdAt, updatedAt, createdBy, updatedBy, _t, ...dados } = p;
    D.guardarDoente(p.processo.trim(), { ...dados, processo: p.processo.trim(), nome: D.cleanNome(p.nome) });
    toast('Ficha guardada.');
    close(true);
  };
  return html`<${Modal} title=${novo ? 'Novo doente' : 'Ficha do doente'} size="xl" onClose=${() => close(false)} footer=${html`
      <span class="foot-note">${p.processo && html`<${PtLinks} processo=${p.processo} />`}</span>
      <${Btn} kind="ghost" onClick=${() => close(false)}>Fechar<//><${Btn} kind="primary" onClick=${save}>Guardar<//>`}>
    <div class="form-grid form-grid-4">
      <${Field} label="N.º de processo"><${Input} value=${p.processo} onInput=${(v) => setP({ ...p, processo: v })} disabled=${!novo} inputmode="numeric" /><//>
      <${Field} label="Nome" className="span-3"><${Input} value=${p.nome} onInput=${(v) => setP({ ...p, nome: v })} /><//>
    </div>
    <${CamposFicha} p=${p} set=${setP} />
    <h3 class="form-sec">Condição do doente, apresentação e biologia</h3>
    <${CamposCondicao} p=${p} set=${setP} />
    <${Field} label="Notas" wide><${TextArea} value=${p.notas} onInput=${(v) => setP({ ...p, notas: v })} rows=${2} /><//>
    ${pc && (pc.cirurgia || pc.fu) && html`<div class="ficha-facts">
      ${pc.estadio && html`<${Chip} tone="info">estádio ${pc.estadio}<//>`}
      ${pc.fu && html`<${Chip} tone=${pc.fu.status === 'Vivo sem doença' ? 'ok' : pc.fu.status === 'Falecido' ? 'risk' : 'warn'}>${pc.fu.status}<//>`}
      ${pc.cirurgia && html`<span class="muted small">operado a ${fmt(pc.cirurgia, 'dmY')} · há ${Math.floor(diffDays(pc.cirurgia, pc.obito || today()) / 30.44)} meses</span>`}
    </div>`}
    <section class="cronologia">
      <h3>Percurso</h3>
      ${ev.length === 0 ? html`<p class="muted small">Ainda sem registos para este doente.</p>` : html`<ol class="crono">${ev.map((x) => html`<li class=${x.tone}>
        <span class="crono-data">${fmt(x.data, 'dmY')}</span><span class="crono-dot"></span><span><strong>${x.titulo}</strong>${x.detalhe && html`<span class="muted"> — ${x.detalhe}</span>`}</span>
      </li>`)}</ol>`}
    </section>
  <//>`;
}

export const abrirFicha = (processo, nome) => openDialog(FichaDialog, { processo, nome });

// Etapa atual do doente no percurso.
export function etapaDe(processo) {
  if (list('estudo', (e) => e.processo === processo && e.estado === 'Em estudo' && e.fase !== 'reestadiamento').length) return ['Consulta', 'neutral'];
  if (list('estudo', (e) => e.processo === processo && e.estado === 'Em estudo' && e.fase === 'reestadiamento').length) return ['Reestadiamento', 'neutral'];
  if (list('rgo', (r) => r.processo === processo && r.status === 'Espera').length) return ['Reunião de grupo', 'info'];
  if (list('neoadj', (n) => n.processo === processo && D.neoEmCurso(n)).length) return ['Neoadjuvância', 'info'];
  const le = list('lista', (e) => e.processo === processo && e.status !== 'Cancelado')[0];
  if (le) return [le.salaId ? 'Bloco marcado' : 'Lista de espera', 'info'];
  if (list('operados', (o) => o.processo === processo && o.histologiaPendente).length) return ['Histologia', 'warn'];
  const fu = D.followupDe(processo);
  if (fu) return [fu.status === 'Vivo sem doença' ? 'Follow-up' : fu.status, fu.status === 'Falecido' ? 'risk' : fu.status === 'Vivo sem doença' ? 'ok' : 'warn'];
  if (list('operados', (o) => o.processo === processo).length) return ['Operado', 'ok'];
  return ['—', 'neutral'];
}

export function DoentesView() {
  useDB();
  const [busca, setBusca] = useState('');
  const [incompletas, setIncompletas] = useLocal('doentes-incompletas', false);
  const procs = D.todosProcessos();
  const rows = [...procs.entries()].map(([processo, nome]) => {
    const f = D.doenteDe(processo);
    return { processo, nome: f?.nome || nome, f, falta: !f || !f.genero || !(f.dataNasc || f.idadeManual) || !f.dataDiagnostico || !f.localizacao };
  }).filter((r) => D.matches(busca, r.processo, r.nome, r.f?.localizacao, r.f?.segmento) && (!incompletas || r.falta))
    .sort((a, b) => String(a.nome).localeCompare(String(b.nome)));
  return html`<div>
    <${PageHead} title="Doentes" sub="Todos os doentes registados, com a ficha e o percurso de cada um">
      <${Btn} kind="ghost" icon="download" title="Um ficheiro com todos os dados: uma linha por doente e uma folha por módulo" onClick=${async () => { const m = await import('./estatistica.js'); openDialog(m.ExportDialog); }}>Excel com todos os dados<//>
      <${Btn} kind="primary" icon="plus" onClick=${() => openDialog(FichaDialog, {})}>Novo doente<//>
    <//>
    <div class="toolbar">
      <${Search} value=${busca} onInput=${setBusca} placeholder="Procurar por nome, processo ou localização" />
      <${Check} checked=${incompletas} onChange=${setIncompletas} label="Só fichas incompletas" />
      <span class="grow"></span><span class="count">${rows.length} ${rows.length === 1 ? 'doente' : 'doentes'}</span>
      <${ExcelBtn} small disabled=${!rows.length} onClick=${() => exportarDoentes('Doentes', rows, etapaDe)} />
    </div>
    ${rows.length === 0 ? html`<${Empty} icon="people" title=${busca || incompletas ? 'Nenhum doente com este filtro' : 'Ainda sem doentes'}>Os doentes aparecem aqui quando entram em qualquer módulo (Consulta, grupo, lista de espera…).<//>` : html`
    <div class="table-wrap panel"><table class="table table-doentes">
      <thead><tr><th>Doente</th><th>Localização</th><th>Diagnóstico</th><th>Etapa</th><th></th></tr></thead>
      <tbody>${rows.map((r) => {
        const [etapa, tone] = etapaDe(r.processo);
        return html`<tr key=${r.processo}>
          <td><${Pt} processo=${r.processo} nome=${r.nome} sub=${D.subDoente(r.processo)} /></td>
          <td>${r.f?.localizacao || '—'}${r.f?.segmento && html`<span class="muted small"> · ${r.f.segmento}</span>`}${r.f?.distanciaMA && html`<span class="muted small"> · ${r.f.distanciaMA} cm da MA</span>`}</td>
          <td class="nowrap">${r.f?.dataDiagnostico ? fmt(r.f.dataDiagnostico, 'dmY') : '—'}</td>
          <td><${Chip} tone=${tone}>${etapa}<//>${r.falta && html` <${Chip} tone="warn">ficha incompleta<//>`}</td>
          <td class="num"><${Btn} kind="quiet" small icon="edit" title="Abrir a ficha" onClick=${() => openDialog(FichaDialog, { processo: r.processo, nome: r.nome })} /></td>
        </tr>`;
      })}</tbody>
    </table></div>`}
  </div>`;
}
