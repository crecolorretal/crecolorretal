import { html } from '../../vendor/ui.js';

// Ícones desenhados para esta app (traço 1.75, grelha 24).
const P = {
  home: 'M4 11.5 12 5l8 6.5M6.5 10v9h11v-9',
  route: 'M5 18c0-4 3-5 6-5h2c3 0 6-1 6-5M5 18h.01M19 8h.01',
  group: 'M8.5 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.5 0a2.5 2.5 0 1 0 0-5M3.5 19c.6-3 2.6-4.5 5-4.5s4.4 1.5 5 4.5m2-4.3c2 .2 3.5 1.6 4 4.3',
  list: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01',
  calendar: 'M5 6.5h14v13H5zM5 10.5h14M9 4v4M15 4v4',
  scalpel: 'M4 20 14.5 9.5M14.5 9.5 19 5c1 1 1 3-1 5l-3.5 3.5-2.5-2.5',
  clipboard: 'M9 5h6v3H9zM7 6.5H5.5v14h13v-14H17M8.5 13l2.2 2.2 4.8-4.7',
  flask: 'M10 4v5.5L5 18.5c-.5 1 .2 1.5 1 1.5h12c.8 0 1.5-.5 1-1.5l-5-9V4M9 4h6M7.5 15h9',
  drop: 'M12 4c3 4 5.5 7 5.5 10a5.5 5.5 0 0 1-11 0C6.5 11 9 8 12 4Z',
  bed: 'M3.5 18V7M3.5 14h17v4M20.5 14v-2.5a2.5 2.5 0 0 0-2.5-2.5h-7v5M7.5 11.5a1.5 1.5 0 1 0 0-.01',
  desk: 'M4 9h16M6 9v10M18 9v10M9 5h6l1 4H8z',
  text: 'M6 5h12M12 5v14M9 19h6',
  tool: 'M14.5 5.5a4 4 0 0 0-5 5L4 16l4 4 5.5-5.5a4 4 0 0 0 5-5L16 12l-4-4 2.5-2.5Z',
  people: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM3.5 19c.7-3.2 2.8-5 5.5-5s4.8 1.8 5.5 5M17 8v6M14 11h6',
  chart: 'M5 19V9M10 19V5M15 19v-7M20 19H4',
  gear: 'M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4ZM12 3.5v2.2M12 18.3v2.2M20.5 12h-2.2M5.7 12H3.5M18 6l-1.6 1.6M7.6 16.4 6 18M18 18l-1.6-1.6M7.6 7.6 6 6',
  plus: 'M12 5v14M5 12h14',
  search: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13ZM15.5 15.5 20 20',
  edit: 'M5 19h3.5L19 8.5 15.5 5 5 15.5V19ZM13.5 7l3.5 3.5',
  trash: 'M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12',
  mail: 'M4 6.5h16v11H4zM4.5 7l7.5 6 7.5-6',
  print: 'M7 9V4h10v5M7 17H5v-7h14v7h-2M7 14h10v6H7z',
  link: 'M14 5h5v5M19 5l-8 8M17 14v5H5V7h5',
  check: 'M5 12.5 10 17.5 19 7',
  x: 'M6 6l12 12M18 6 6 18',
  left: 'M14.5 6 8.5 12l6 6',
  right: 'M9.5 6l6 6-6 6',
  down: 'M6 9.5l6 6 6-6',
  alert: 'M12 4 3 19.5h18L12 4ZM12 10v4.5M12 17h.01',
  clock: 'M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16ZM12 8v4.5l3 2',
  filter: 'M4 6h16M7 12h10M10 18h4',
  copy: 'M9 9h10v10H9zM5 15V5h10',
  user: 'M12 12a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5',
  cloud: 'M7 18h10.5a4 4 0 0 0 .5-8 6 6 0 0 0-11.5 1.5A3.3 3.3 0 0 0 7 18Z',
  cloudOff: 'M4 4l16 16M9 6.4A6 6 0 0 1 18 10a4 4 0 0 1 2 6.5M16 18H7a3.3 3.3 0 0 1-.5-6.5',
  lock: 'M6.5 11h11v8.5h-11zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  download: 'M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14',
  upload: 'M12 15V4M7.5 8.5 12 4l4.5 4.5M5 19.5h14',
  note: 'M6 4.5h9l3 3v12H6zM9 10h6M9 13.5h6M9 17h3',
  menu: 'M4 7h16M4 12h16M4 17h16',
  swap: 'M7 7h11l-3-3M17 17H6l3 3',
  undo: 'M9 7 5 11l4 4M5 11h9a5 5 0 0 1 0 10h-3',
  eye: 'M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6ZM12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z',
  refresh: 'M19 8a7.5 7.5 0 1 0 .5 6M19 4v4h-4',
  dot: 'M12 12h.01'
};

export function Icon({ name, size = 18, className = '' }) {
  return html`<svg class=${'ico ' + className} width=${size} height=${size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d=${P[name] || P.dot} /></svg>`;
}
