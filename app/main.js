import { VERSAO_APP } from './defaults.js';
import { html, render, useState, useEffect } from '../vendor/ui.js';
import { store, boot, list, config } from './store.js';
import { useDB, useRoute, Icon, go, setPtHandler, toast } from './ui/kit.js';
import { fmtTime, today } from './dates.js';
import * as D from './domain.js';
import { SetupFlow, WhoAmI } from './views/setup.js';
import { Home } from './views/home.js';
import { RgoView } from './views/rgo.js';
import { EstudoView, ReestadiamentoView } from './views/estudo.js';
import { DoentesView, abrirFicha } from './views/doentes.js';
import { FollowupView } from './views/followup.js';
import { ListaView } from './views/lista.js';
import { BlocoView } from './views/bloco.js';
import { PreOpView } from './views/preop.js';
import { PosOpView } from './views/posop.js';
import { HistologiaView } from './views/histologia.js';
import { NeoadjView } from './views/neoadj.js';
import { SecretariadoView } from './views/secretariado.js';
import { InternamentoView } from './views/internamento.js';
import { TextosView } from './views/textos.js';
import { FerramentasView } from './views/ferramentas.js';
import { EquipaView } from './views/equipa.js';
import { EstatisticaView } from './views/estatistica.js';
import { DefinicoesView } from './views/definicoes.js';
import { DadosView } from './views/dados.js';
import { RetroView } from './views/retro.js';

const PERCURSO = [
  { path: 'estudo', label: 'Consulta', icon: 'search', count: () => D.estudosAtivos().length, view: EstudoView },
  { path: 'rgo', label: 'Reunião de grupo', icon: 'group', count: () => D.rgoPorMarcar().length + D.rgoSemDecisao().length, view: RgoView },
  { path: 'neoadjuvancia', label: 'Neoadjuvância', icon: 'drop', count: () => list('neoadj', D.neoEmCurso).length, view: NeoadjView },
  { path: 'reestadiamento', label: 'Reestadiamento', icon: 'search', count: () => D.reestAtivos().length, view: ReestadiamentoView },
  { path: 'lista', label: 'Lista de espera', icon: 'list', count: () => D.ativosNaLista().filter((e) => !e.salaId).length, view: ListaView },
  { path: 'preop', label: 'Pré-operatório', icon: 'clipboard', count: () => D.preopPendentes().length, view: PreOpView, alert: true },
  { path: 'bloco', label: 'Bloco operatório', icon: 'scalpel', count: () => list('lista', (e) => e.salaId && (D.salaOf(e)?.data || '') > today()).length, view: BlocoView },
  { path: 'posop', label: 'Pós-operatório', icon: 'check', count: () => D.posOpPendentes().length, view: PosOpView, alert: true },
  { path: 'internamento', label: 'Internamento', icon: 'bed', view: InternamentoView, count: () => D.internados().length + D.operadosInternados().length },
  { path: 'histologia', label: 'Histologia', icon: 'flask', count: () => list('operados', (o) => o.histologiaPendente).length, view: HistologiaView },
  { path: 'followup', label: 'Follow-up', icon: 'clock', count: () => list('followup', D.fuEmAtraso).length, view: FollowupView, alert: true }
];

const APOIO = [
  { path: 'doentes', label: 'Doentes', icon: 'note', view: DoentesView },
  { path: 'dados', label: 'Dados em falta', icon: 'filter', view: DadosView },
  { path: 'retro', label: 'Registo retrospetivo', icon: 'undo', view: RetroView },
  { path: 'secretariado', label: 'Secretariado', icon: 'desk', view: SecretariadoView, count: () => list('tarefas', (t) => t.destino === 'secretariado' && !t.feito).length },
  { path: 'textos', label: 'Textos e documentos', icon: 'text', view: TextosView },
  { path: 'ferramentas', label: 'Ferramentas', icon: 'tool', view: FerramentasView },
  { path: 'equipa', label: 'Equipa', icon: 'people', view: EquipaView },
  { path: 'estatistica', label: 'Estatística', icon: 'chart', view: EstatisticaView },
  { path: 'definicoes', label: 'Definições', icon: 'gear', view: DefinicoesView }
];

export const ROUTES = [...PERCURSO, ...APOIO];

function SyncBadge() {
  const s = store.status;
  const tone = { saved: 'ok', saving: 'busy', offline: 'warn', error: 'risk' }[s.state] || 'neutral';
  const icon = store.mode === 'onedrive' ? (s.state === 'offline' ? 'cloudOff' : 'cloud') : 'lock';
  const label = store.mode === 'demo' ? 'Demonstração · dados fictícios' : s.message || '';
  return html`<button type="button" class=${'sync sync-' + tone} onClick=${() => go('definicoes', { tab: 'dados' })} title=${s.lastSync ? 'Última gravação: ' + fmtTime(s.lastSync) : ''}>
    <${Icon} name=${icon} size=${16} /><span>${label}</span>
  </button>`;
}

function Nav({ current, onNavigate }) {
  const station = (r) => {
    const n = r.count ? r.count() : 0;
    return html`<a href=${'#/' + r.path} class=${'nav-item' + (current === r.path ? ' on' : '')} onClick=${onNavigate} aria-current=${current === r.path ? 'page' : undefined}>
      <span class="nav-stop"></span>
      <span class="nav-label">${r.label}</span>
      ${n > 0 && html`<span class=${'nav-n' + (r.alert ? ' alert' : '')}>${n}</span>`}
    </a>`;
  };
  const item = (r) => {
    const n = r.count ? r.count() : 0;
    return html`<a href=${'#/' + r.path} class=${'nav-item nav-plain' + (current === r.path ? ' on' : '')} onClick=${onNavigate} aria-current=${current === r.path ? 'page' : undefined}>
      <${Icon} name=${r.icon} size=${17} /><span class="nav-label">${r.label}</span>${n > 0 && html`<span class="nav-n">${n}</span>`}
    </a>`;
  };
  const c = config();
  return html`<nav class="nav" aria-label="Navegação">
    <a href="#/" class="brand" onClick=${onNavigate}>
      ${c.logo ? html`<img src=${c.logo} alt="" class="brand-logo" />` : html`<img src="assets/icon.svg" alt="" class="brand-logo" />`}
      <span><strong>${c.equipa}</strong><small>${c.hospital}</small></span>
    </a>
    <a href="#/" class=${'nav-item nav-plain nav-home' + (current === '' ? ' on' : '')} onClick=${onNavigate}><${Icon} name="home" size=${17} /><span class="nav-label">Início</span></a>
    <p class="nav-cap">Percurso do doente</p>
    <div class="nav-route">${PERCURSO.map(station)}</div>
    <p class="nav-cap">Apoio</p>
    ${APOIO.map(item)}
  </nav>`;
}

function Shell() {
  useDB();
  const { parts } = useRoute();
  const [open, setOpen] = useState(false);
  const current = parts[0] || '';
  const route = ROUTES.find((r) => r.path === current);
  const View = route ? route.view : Home;
  useEffect(() => { window.scrollTo(0, 0); document.querySelector('.main')?.scrollTo?.(0, 0); }, [current]);
  useEffect(() => { document.title = (route ? route.label + ' · ' : '') + config().equipa; }, [current]);
  useEffect(() => {
    const correr = () => {
      try {
        const f = D.automatizar();
        if (f.length) toast(f.length === 1 ? `Passagem automática — ${f[0]}.` : `${f.length} passagens automáticas: ${f.slice(0, 3).join('; ')}${f.length > 3 ? '…' : ''}.`);
      } catch (e) { console.warn('automatizar', e); }
    };
    const t0 = setTimeout(correr, 1500);
    const t = setInterval(correr, 60000);
    return () => { clearTimeout(t0); clearInterval(t); };
  }, []);
  return html`<div class=${'shell' + (open ? ' nav-open' : '')}>
    <aside class="side">
      <${Nav} current=${current} onNavigate=${() => setOpen(false)} />
      <div class="side-foot">
        <${SyncBadge} />
        <button type="button" class="who" onClick=${() => go('definicoes', { tab: 'eu' })}><${Icon} name="user" size=${16} /><span>${store.user?.nome || 'Identificar-me'}</span></button>
        <span class="versao" title="Data da versão da app instalada neste dispositivo">Versão ${VERSAO_APP}</span>
      </div>
    </aside>
    <div class="scrim" onClick=${() => setOpen(false)}></div>
    <div class="main">
      <div class="topbar">
        <button type="button" class="btn btn-quiet btn-icon" aria-label="Abrir menu" onClick=${() => setOpen(true)}><${Icon} name="menu" /></button>
        <strong>${route ? route.label : 'Início'}</strong>
        <${SyncBadge} />
      </div>
      <main class="content" id="content"><${View} parts=${parts.slice(1)} /></main>
    </div>
  </div>`;
}

function App() {
  useDB();
  const [phase, setPhase] = useState({ step: 'loading' });
  const start = async () => {
    try {
      const r = await boot();
      setPhase(r);
    } catch (e) {
      setPhase({ step: 'setup', error: e.message });
    }
  };
  useEffect(() => { start(); }, []);

  if (phase.step === 'loading') return html`<div class="boot"><p>A abrir…</p></div>`;
  if (phase.step !== 'ready') return html`<${SetupFlow} phase=${phase} onDone=${start} onReady=${() => setPhase({ step: 'ready' })} />`;
  if (!store.user) return html`<${WhoAmI} onDone=${() => setPhase({ step: 'ready' })} first />`;
  return html`<${Shell} />`;
}

setPtHandler(abrirFicha);
render(html`<${App} />`, document.getElementById('app'));
