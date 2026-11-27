// Ações da agenda (todas auditáveis). Integrado ao reducer global em AppContext.
// Na etapa com Supabase, cada case corresponde a uma RPC/insert/update equivalente.
import { uid } from '../utils';
import { deepMerge, normalizeAppointment } from './model';

const MAX_AUDIT = 600;

function withAudit(state, entry) {
  if (!entry) return state.agendaAudit || [];
  return [{ id: uid('au'), at: new Date().toISOString(), ...entry }, ...(state.agendaAudit || [])].slice(0, MAX_AUDIT);
}

export function agendaReducer(state, a) {
  switch (a.type) {
    case 'AGENDA_SAVE_APPT': {
      const appt = normalizeAppointment(a.appt, state.chairs || []);
      const exists = state.appointments.some((x) => x.id === appt.id);
      return {
        ...state,
        appointments: exists ? state.appointments.map((x) => (x.id === appt.id ? appt : x)) : [...state.appointments, appt],
        agendaAudit: withAudit(state, a.audit),
      };
    }

    case 'AGENDA_PATCH_APPT':
      return {
        ...state,
        appointments: state.appointments.map((x) => {
          if (x.id !== a.id) return x;
          const next = { ...x, ...a.patch };
          if (a.patch.chairId) next.chair = (state.chairs || []).find((c) => c.id === a.patch.chairId)?.name || x.chair;
          if (a.patch.status && a.patch.status !== x.status) {
            next.statusHistory = [
              ...(x.statusHistory || []),
              { from: x.status, to: a.patch.status, at: new Date().toISOString(), by: a.audit?.actor || 'Sistema' },
            ];
            if (a.patch.status === 'confirmado') next.confirmed = true;
          }
          return next;
        }),
        agendaAudit: withAudit(state, a.audit),
      };

    case 'AGENDA_DELETE_APPT':
      return {
        ...state,
        appointments: state.appointments.filter((x) => x.id !== a.id),
        agendaAudit: withAudit(state, a.audit),
      };

    case 'AGENDA_SAVE_BLOCK': {
      const list = state.agendaBlocks || [];
      const exists = list.some((b) => b.id === a.block.id);
      return {
        ...state,
        agendaBlocks: exists ? list.map((b) => (b.id === a.block.id ? a.block : b)) : [...list, a.block],
        agendaAudit: withAudit(state, a.audit),
      };
    }
    case 'AGENDA_DELETE_BLOCK':
      return {
        ...state,
        agendaBlocks: (state.agendaBlocks || []).filter((b) => b.id !== a.id),
        agendaAudit: withAudit(state, a.audit),
      };

    case 'AGENDA_SAVE_CHAIR': {
      const list = state.chairs || [];
      const exists = list.some((c) => c.id === a.chair.id);
      const chairs = exists ? list.map((c) => (c.id === a.chair.id ? a.chair : c)) : [...list, a.chair];
      return {
        ...state,
        chairs,
        // mantém o nome legado sincronizado nos agendamentos
        appointments: state.appointments.map((x) => (x.chairId === a.chair.id ? { ...x, chair: a.chair.name } : x)),
        agendaAudit: withAudit(state, a.audit),
      };
    }
    case 'AGENDA_DELETE_CHAIR':
      return {
        ...state,
        chairs: (state.chairs || []).filter((c) => c.id !== a.id),
        agendaAudit: withAudit(state, a.audit),
      };

    case 'AGENDA_SAVE_PROFESSIONAL': {
      const list = state.professionals || [];
      const exists = list.some((p) => p.id === a.professional.id);
      return {
        ...state,
        professionals: exists
          ? list.map((p) => (p.id === a.professional.id ? { ...p, ...a.professional } : p))
          : [...list, a.professional],
        agendaAudit: withAudit(state, a.audit),
      };
    }

    case 'AGENDA_DELETE_PROFESSIONAL':
      return {
        ...state,
        professionals: (state.professionals || []).filter((p) => p.id !== a.id),
        agendaAudit: withAudit(state, a.audit),
      };

    case 'AGENDA_UPDATE_PROFESSIONAL':
      return {
        ...state,
        professionals: state.professionals.map((p) => (p.id === a.id ? { ...p, ...a.patch } : p)),
        agendaAudit: withAudit(state, a.audit),
      };

    case 'AGENDA_SET_SETTINGS':
      return {
        ...state,
        agendaSettings: deepMerge(state.agendaSettings, a.patch),
        agendaAudit: withAudit(state, a.audit),
      };

    case 'AGENDA_ADD_WAITLIST':
      return { ...state, waitlist: [a.entry, ...(state.waitlist || [])], agendaAudit: withAudit(state, a.audit) };
    case 'AGENDA_REMOVE_WAITLIST':
      return { ...state, waitlist: (state.waitlist || []).filter((w) => w.id !== a.id), agendaAudit: withAudit(state, a.audit) };

    case 'AGENDA_ADD_REQUEST':
      return {
        ...state,
        appointmentRequests: [a.request, ...(state.appointmentRequests || [])],
        agendaAudit: withAudit(state, a.audit),
      };
    case 'AGENDA_RESOLVE_REQUEST':
      return {
        ...state,
        appointmentRequests: (state.appointmentRequests || []).map((r) =>
          r.id === a.id ? { ...r, status: a.status, resolvedAt: new Date().toISOString(), resolvedBy: a.audit?.actor } : r
        ),
        agendaAudit: withAudit(state, a.audit),
      };

    default:
      return undefined;
  }
}
