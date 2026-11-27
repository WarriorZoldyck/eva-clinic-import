// Normalização do estado da agenda.
// Migra dados legados (agenda só por cadeira) para o modelo dentista x cadeira sem quebrar outros módulos:
// - appointment.chair (nome) continua existindo; chairId é adicionado.
// - appointment.time (sync em nuvem) vira appointment.start.
import { CHAIRS } from '../seed';
import { DEFAULT_AGENDA_SETTINGS } from './constants';

export const AGENDA_VERSION = 2;

const CHAIR_COLORS = ['#0ea5e9', '#8b5cf6', '#f59e0b', '#10b981', '#ef4444', '#ec4899', '#14b8a6', '#6366f1'];

export const chairColor = (i) => CHAIR_COLORS[i % CHAIR_COLORS.length];

export function defaultWorkHours() {
  const weekdayHours = { start: '08:00', end: '19:00' };
  return {
    0: null,
    1: { ...weekdayHours },
    2: { ...weekdayHours },
    3: { ...weekdayHours },
    4: { ...weekdayHours },
    5: { ...weekdayHours },
    6: { start: '08:00', end: '13:00' },
  };
}

function isPlainObject(v) {
  return v && typeof v === 'object' && !Array.isArray(v);
}

export function deepMerge(base, patch) {
  if (!isPlainObject(patch)) return base;
  const out = { ...base };
  Object.entries(patch).forEach(([k, v]) => {
    out[k] = isPlainObject(v) && isPlainObject(base?.[k]) ? deepMerge(base[k], v) : v;
  });
  return out;
}

export const mergeSettings = (saved) => deepMerge(DEFAULT_AGENDA_SETTINGS, saved || {});

// Resolve a cadeira de um agendamento, inclusive registros antigos criados fora da agenda
export function resolveChairId(appt, chairs) {
  if (appt.chairId && chairs.some((c) => c.id === appt.chairId)) return appt.chairId;
  const byName = chairs.find((c) => c.name.toLowerCase() === String(appt.chair || '').toLowerCase());
  return byName?.id || chairs[0]?.id || null;
}

export function normalizeAppointment(appt, chairs) {
  const chairId = resolveChairId(appt, chairs);
  const chair = chairs.find((c) => c.id === chairId);
  return {
    ...appt,
    start: appt.start || appt.time || '08:00',
    duration: Number(appt.duration) || 30,
    chairId,
    chair: chair?.name || appt.chair || '',
    kind: appt.kind || 'consulta',
    status: appt.status || 'agendado',
  };
}

export function ensureAgendaState(state) {
  if (!state || state.agendaVersion === AGENDA_VERSION) return state;

  const chairs =
    Array.isArray(state.chairs) && state.chairs.length
      ? state.chairs
      : CHAIRS.map((name, i) => ({
          id: `ch${i + 1}`,
          name,
          room: `Consultório ${i + 1}`,
          color: chairColor(i),
          active: true,
        }));

  const professionals = (state.professionals || []).map((p, i) => ({
    ...p,
    workHours: p.workHours || defaultWorkHours(),
    lunch: p.lunch ?? null,
    defaultChairId: p.defaultChairId || chairs[i % chairs.length]?.id || null,
    active: p.active ?? true,
  }));

  return {
    ...state,
    agendaVersion: AGENDA_VERSION,
    chairs,
    professionals,
    appointments: (state.appointments || []).map((a) => normalizeAppointment(a, chairs)),
    agendaBlocks: state.agendaBlocks || [],
    agendaSettings: mergeSettings(state.agendaSettings),
    waitlist: state.waitlist || [],
    appointmentRequests: state.appointmentRequests || [],
    agendaAudit: state.agendaAudit || [],
  };
}

// Configuração da agenda que só existe localmente (preservada quando a nuvem sobrescreve o estado)
export function pickAgendaConfig(state) {
  if (!state) return {};
  const out = {};
  ['chairs', 'agendaBlocks', 'agendaSettings', 'waitlist', 'appointmentRequests', 'agendaAudit'].forEach((k) => {
    if (state[k] !== undefined) out[k] = state[k];
  });
  if (Array.isArray(state.professionals) && state.professionals.some((p) => p.workHours)) {
    out.professionals = state.professionals;
  }
  return out;
}

// Mescla campos da agenda (chairId, kind, encaixe...) que a tabela em nuvem ainda não guarda
export function mergeCloudWithLocalAgenda(cloud, local) {
  if (!cloud) return cloud;
  const localById = new Map((local?.appointments || []).map((a) => [a.id, a]));
  const appointments = (cloud.appointments || []).map((a) => {
    const l = localById.get(a.id);
    if (!l) return a;
    return {
      ...l,
      ...a,
      start: a.start || l.start,
      procedure: a.procedure || l.procedure,
      chairId: l.chairId,
      kind: l.kind,
      isOverbook: l.isOverbook,
      overbookReason: l.overbookReason,
      overbookBy: l.overbookBy,
      statusHistory: l.statusHistory,
      source: l.source,
    };
  });
  return { ...cloud, ...pickAgendaConfig(local), appointments, agendaVersion: undefined };
}
