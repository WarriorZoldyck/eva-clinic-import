// Utilitários de data/hora da agenda (datas sempre em ISO local "YYYY-MM-DD", horários "HH:MM").
import { addDays, isoDate, timeToMin, minToTime } from '../utils';
import { MONTHS } from './constants';

export { addDays, timeToMin, minToTime };

export const parseISO = (iso) => new Date(`${iso}T12:00:00`);
export const weekday = (iso) => parseISO(iso).getDay();
export const startOfWeek = (iso) => addDays(iso, -weekday(iso));
export const weekDays = (iso) => Array.from({ length: 7 }, (_, i) => addDays(startOfWeek(iso), i));
export const sameMonth = (a, b) => a.slice(0, 7) === b.slice(0, 7);

export function addMonths(iso, n) {
  const d = parseISO(iso);
  const target = new Date(d.getFullYear(), d.getMonth() + n, 1, 12);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(d.getDate(), lastDay));
  return isoDate(target);
}

// Matriz 6x7 do mês (começando no domingo)
export function monthMatrix(iso) {
  const d = parseISO(iso);
  const first = isoDate(new Date(d.getFullYear(), d.getMonth(), 1, 12));
  const start = startOfWeek(first);
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
}

export function monthLabel(iso) {
  const d = parseISO(iso);
  return `${MONTHS[d.getMonth()]} de ${d.getFullYear()}`;
}

export function dayLabel(iso) {
  const d = parseISO(iso);
  return `${d.getDate()} de ${MONTHS[d.getMonth()].toLowerCase()} de ${d.getFullYear()}`;
}

export function weekLabel(iso) {
  const days = weekDays(iso);
  const a = parseISO(days[0]);
  const b = parseISO(days[6]);
  if (a.getMonth() === b.getMonth()) return monthLabel(days[0]);
  const short = (dt) => MONTHS[dt.getMonth()].slice(0, 3);
  return a.getFullYear() === b.getFullYear()
    ? `${short(a)} – ${short(b)} de ${b.getFullYear()}`
    : `${short(a)} de ${a.getFullYear()} – ${short(b)} de ${b.getFullYear()}`;
}

export function apptRange(appt) {
  const s = timeToMin(appt.start || '08:00');
  return [s, s + (Number(appt.duration) || 30)];
}

export const nowMinutes = () => {
  const n = new Date();
  return n.getHours() * 60 + n.getMinutes();
};

// Converte data+hora local em Date (para regras de antecedência)
export const toDateTime = (iso, time) => new Date(`${iso}T${time || '00:00'}:00`);

export const hoursUntil = (iso, time) => (toDateTime(iso, time).getTime() - Date.now()) / 3600000;

export const snap = (minutes, step) => Math.round(minutes / step) * step;
