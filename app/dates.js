// Datas guardadas sempre como texto 'AAAA-MM-DD' (hora local). Comparáveis como texto.

const pad = (n) => String(n).padStart(2, '0');

export function iso(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function today() {
  return iso(new Date());
}

export function parse(d) {
  if (!d) return null;
  if (d instanceof Date) return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const [y, m, day] = String(d).slice(0, 10).split('-').map(Number);
  if (!y || !m || !day) return null;
  return new Date(y, m - 1, day);
}

export function addDays(d, n) {
  const x = parse(d);
  if (!x) return null;
  x.setDate(x.getDate() + n);
  return iso(x);
}

export function addMonths(d, n) {
  const x = parse(d);
  x.setDate(1);
  x.setMonth(x.getMonth() + n);
  return iso(x);
}

// b − a, em dias
export function diffDays(a, b) {
  const x = parse(a), y = parse(b);
  if (!x || !y) return null;
  return Math.round((y - x) / 86400000);
}

export function weekday(d) {
  const x = parse(d);
  return x ? x.getDay() : null; // 0 = domingo
}

// Próximo dia da semana `dow` (0=dom … 6=sáb) a partir de `from`; inclui o próprio dia se inclusive.
export function nextWeekday(dow, from = today(), inclusive = true) {
  const wd = weekday(from);
  let delta = (dow - wd + 7) % 7;
  if (delta === 0 && !inclusive) delta = 7;
  return addDays(from, delta);
}

// Dia `dow` da semana (domingo a sábado) que fica `weeks` semanas depois de `d`.
export function weekdayOfWeekAfter(d, weeks, dow) {
  return addDays(d, weeks * 7 + dow - weekday(d));
}

const WD_LONG = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
const WD_SHORT = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

export const weekdayNames = WD_LONG;
export const weekdayShort = WD_SHORT;
export const monthNames = MONTHS;

// Formatos: 'dm' 12/03 · 'dmy' 12/03/26 · 'dmY' 12/03/2026 · 'long' quarta-feira, 12 de março · 'wd' qua 12/03 · 'my' março 2026
export function fmt(d, style = 'dmY') {
  const x = parse(d);
  if (!x) return '';
  const dd = pad(x.getDate()), mm = pad(x.getMonth() + 1), yyyy = x.getFullYear();
  switch (style) {
    case 'dm': return `${dd}/${mm}`;
    case 'dmy': return `${dd}/${mm}/${String(yyyy).slice(2)}`;
    case 'long': return `${WD_LONG[x.getDay()]}, ${x.getDate()} de ${MONTHS[x.getMonth()]}`;
    case 'longY': return `${x.getDate()} de ${MONTHS[x.getMonth()]} de ${yyyy}`;
    case 'wd': return `${WD_SHORT[x.getDay()]} ${dd}/${mm}`;
    case 'wdname': return WD_LONG[x.getDay()];
    case 'my': return `${MONTHS[x.getMonth()]} ${yyyy}`;
    default: return `${dd}/${mm}/${yyyy}`;
  }
}

export function relative(d) {
  const n = diffDays(today(), d);
  if (n === null) return '';
  if (n === 0) return 'hoje';
  if (n === 1) return 'amanhã';
  if (n === -1) return 'ontem';
  if (n > 1) return `daqui a ${n} dias`;
  return `há ${-n} dias`;
}

export function ageFromBirth(dataNasc, ref = today()) {
  const b = parse(dataNasc), r = parse(ref);
  if (!b || !r) return '';
  let age = r.getFullYear() - b.getFullYear();
  if (r.getMonth() < b.getMonth() || (r.getMonth() === b.getMonth() && r.getDate() < b.getDate())) age--;
  return age;
}

// Grelha de 6 semanas (começa à segunda-feira) para o calendário mensal.
export function monthGrid(anyDayOfMonth) {
  const x = parse(anyDayOfMonth);
  const first = new Date(x.getFullYear(), x.getMonth(), 1);
  const offset = (first.getDay() + 6) % 7; // segunda = 0
  const start = new Date(first);
  start.setDate(first.getDate() - offset);
  const days = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    days.push({ date: iso(d), inMonth: d.getMonth() === x.getMonth(), day: d.getDate() });
  }
  // remove a última semana se estiver toda fora do mês
  while (days.length > 35 && days.slice(-7).every((c) => !c.inMonth)) days.splice(-7);
  return days;
}

export function nowStamp() {
  return Date.now();
}

export function fmtTime(ms) {
  if (!ms) return '';
  const d = new Date(ms);
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
