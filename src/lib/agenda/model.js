// Normalização do estado da agenda (v3: Clínicas/Unidades -> Cadeiras -> Dentistas -> Recepção/Equipe).
// Mantém compatibilidade retroativa total com agendamentos legados.
import { CHAIRS } from '../seed';
import { DEFAULT_AGENDA_SETTINGS } from './constants';

export const AGENDA_VERSION = 3;

const CHAIR_COLORS = ['#0ea5e9', '#8b5cf6', '#f59e0b', '#10b981', '#ef4444', '#ec4899', '#14b8a6', '#6366f1'];
const CLINIC_COLORS = ['#0d9488', '#6366f1', '#f59e0b', '#ec4899', '#0284c7'];

export const chairColor = (i) => CHAIR_COLORS[i % CHAIR_COLORS.length];
export const clinicColor = (i) => CLINIC_COLORS[i % CLINIC_COLORS.length];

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
    clinicId: appt.clinicId || chair?.clinicId || 'cl_main',
    chair: chair?.name || appt.chair || '',
    kind: appt.kind || 'consulta',
    status: appt.status || 'agendado',
  };
}

export function isPatientIncomplete(pt) {
  if (!pt) return false;
  if (pt.incompleteRegistration === true) return true;
  if (pt.incompleteRegistration === false) return false;
  const cleanCpf = String(pt.cpf || '').replace(/\D/g, '');
  return !cleanCpf || cleanCpf === '00000000000' || !pt.birth;
}

export function ensureAgendaState(state) {
  if (!state || state.agendaVersion === AGENDA_VERSION) return state;

  const clinics =
    Array.isArray(state.clinics) && state.clinics.length
      ? state.clinics
      : [
          {
            id: 'cl_main',
            name: state.clinicName || 'Clínica Principal',
            address: '',
            phone: '',
            color: clinicColor(0),
            active: true,
          },
        ];

  const mainClinicId = clinics[0].id;

  // Para contas limpas recém-criadas (0 pacientes e sem chairs salvas), inicia com 1 cadeira na clínica principal
  // (podendo adicionar 2, 3 ou quantas cadeiras quiser); na demonstração preserva as 4 cadeiras.
  const isCleanAccount =
    Array.isArray(state.patients) &&
    state.patients.length === 0 &&
    (!Array.isArray(state.chairs) || state.chairs.length === 0) &&
    (state.professionals || []).length <= 1;

  const rawChairs =
    Array.isArray(state.chairs) && state.chairs.length
      ? state.chairs
      : (isCleanAccount ? ['Cadeira 1'] : CHAIRS).map((name, i) => ({
          id: `ch${i + 1}`,
          clinicId: mainClinicId,
          name,
          room: `Consultório ${i + 1}`,
          color: chairColor(i),
          active: true,
        }));

  const chairs = rawChairs.map((c, i) => ({
    ...c,
    clinicId: c.clinicId && clinics.some((cl) => cl.id === c.clinicId) ? c.clinicId : mainClinicId,
    color: c.color || chairColor(i),
    active: c.active ?? true,
  }));

  const professionals = (state.professionals || []).map((p, i) => ({
    ...p,
    clinicIds:
      Array.isArray(p.clinicIds) && p.clinicIds.length
        ? p.clinicIds
        : clinics.map((cl) => cl.id),
    workHours: p.workHours || defaultWorkHours(),
    lunch: p.lunch ?? null,
    defaultChairId: p.defaultChairId || chairs[i % chairs.length]?.id || null,
    active: p.active ?? true,
  }));

  return {
    ...state,
    agendaVersion: AGENDA_VERSION,
    clinics,
    chairs,
    professionals,
    staffMembers: state.staffMembers || [],
    appointments: (state.appointments || []).map((a) => normalizeAppointment(a, chairs)),
    agendaBlocks: state.agendaBlocks || [],
    agendaSettings: mergeSettings(state.agendaSettings),
    waitlist: state.waitlist || [],
    appointmentRequests: state.appointmentRequests || [],
    agendaAudit: state.agendaAudit || [],
  };
}

export function pickAgendaConfig(state) {
  if (!state) return {};
  const out = {};
  [
    'clinics',
    'chairs',
    'staffMembers',
    'agendaBlocks',
    'agendaSettings',
    'waitlist',
    'appointmentRequests',
    'agendaAudit',
  ].forEach((k) => {
    if (state[k] !== undefined) out[k] = state[k];
  });
  if (Array.isArray(state.professionals) && state.professionals.some((p) => p.workHours)) {
    out.professionals = state.professionals;
  }
  return out;
}

export function mergeCloudWithLocalAgenda(cloud, local) {
  if (!cloud) return cloud;
  const localApptById = new Map((local?.appointments || []).map((a) => [a.id, a]));
  const appointments = (cloud.appointments || []).map((a) => {
    const l = localApptById.get(a.id);
    if (!l) return a;
    return {
      ...l,
      ...a,
      start: a.start || l.start,
      procedure: a.procedure || l.procedure,
      chairId: l.chairId,
      clinicId: l.clinicId,
      kind: l.kind,
      isOverbook: l.isOverbook,
      overbookReason: l.overbookReason,
      overbookBy: l.overbookBy,
      statusHistory: l.statusHistory,
      source: l.source,
    };
  });

  // Preserva flags locais de pré-cadastro rápido e campos complementares da Ficha Clínica nos pacientes sincronizados
  const localPtById = new Map((local?.patients || []).map((p) => [p.id, p]));
  const patients = (cloud.patients || []).map((p) => {
    const lp = localPtById.get(p.id);
    if (!lp) return p;
    return {
      ...lp,
      ...p,
      address: (typeof p.address === 'string' && p.address) || lp.address || '',
      incompleteRegistration: lp.incompleteRegistration,
      quickOrigin: lp.quickOrigin,
      adSource: lp.adSource,
      referredBy: lp.referredBy,
      quickNotes: lp.quickNotes,
      rg: lp.rg,
      responsibleProfessionalId: lp.responsibleProfessionalId,
      secondaryPhone: lp.secondaryPhone,
      instagram: lp.instagram,
      facebook: lp.facebook,
      cep: lp.cep,
      neighborhood: lp.neighborhood,
      city: lp.city,
      maritalStatus: lp.maritalStatus,
      occupation: lp.occupation,
      fatherName: lp.fatherName,
      motherName: lp.motherName,
      guardianName: lp.guardianName,
      guardianPhone: lp.guardianPhone,
      insuranceNumber: lp.insuranceNumber,
      spinCommercial: lp.spinCommercial,
      notes: lp.notes || p.notes,
    };
  });

  return {
    ...cloud,
    ...pickAgendaConfig(local),
    patients,
    appointments,
    agendaVersion: undefined,
  };
}
