// Ações da agenda (todas auditáveis): Clínicas -> Cadeiras -> Dentistas -> Equipe/Recepção -> Agendamentos.
import { uid } from '../utils';
import { chairColor, deepMerge, normalizeAppointment } from './model';

const MAX_AUDIT = 600;

function withAudit(state, entry) {
  if (!entry) return state.agendaAudit || [];
  return [{ id: uid('au'), at: new Date().toISOString(), ...entry }, ...(state.agendaAudit || [])].slice(0, MAX_AUDIT);
}

export function agendaReducer(state, a) {
  switch (a.type) {
    case 'AGENDA_SAVE_CLINIC': {
      const clinicsList = state.clinics || [];
      const exists = clinicsList.some((c) => c.id === a.clinic.id);
      const clinics = exists
        ? clinicsList.map((c) => (c.id === a.clinic.id ? { ...c, ...a.clinic } : c))
        : [...clinicsList, a.clinic];

      // Quando cria uma nova clínica informando initialChairsCount (ex.: 2 cadeiras), já cria as cadeiras automaticamente!
      let chairs = state.chairs || [];
      const count = Number(a.initialChairsCount) || 0;
      if (!exists && count > 0) {
        const createdChairs = Array.from({ length: count }, (_, idx) => ({
          id: uid('ch'),
          clinicId: a.clinic.id,
          name: count === 1 ? 'Cadeira 1' : `Cadeira ${idx + 1}`,
          room: `Consultório ${idx + 1}`,
          color: chairColor(chairs.length + idx),
          active: true,
        }));
        chairs = [...chairs, ...createdChairs];
      }

      // Se a clínica principal teve o nome editado, sincroniza clinicName
      const clinicName = a.clinic.id === clinics[0]?.id ? a.clinic.name : state.clinicName;

      return {
        ...state,
        clinicName,
        clinics,
        chairs,
        agendaAudit: withAudit(state, a.audit),
      };
    }

    case 'AGENDA_DELETE_CLINIC': {
      const remainingClinics = (state.clinics || []).filter((c) => c.id !== a.id);
      if (remainingClinics.length === 0) return state;
      const fallbackClinicId = remainingClinics[0].id;
      const remainingChairs = (state.chairs || []).filter((c) => c.clinicId !== a.id);
      return {
        ...state,
        clinics: remainingClinics,
        chairs:
          remainingChairs.length > 0
            ? remainingChairs
            : [
                {
                  id: uid('ch'),
                  clinicId: fallbackClinicId,
                  name: 'Cadeira 1',
                  room: 'Consultório 1',
                  color: chairColor(0),
                  active: true,
                },
              ],
        agendaAudit: withAudit(state, a.audit),
      };
    }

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
          if (a.patch.chairId) {
            const ch = (state.chairs || []).find((c) => c.id === a.patch.chairId);
            if (ch) {
              next.chair = ch.name;
              next.clinicId = ch.clinicId || next.clinicId;
            }
          }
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
        appointments: state.appointments.map((x) =>
          x.chairId === a.chair.id ? { ...x, chair: a.chair.name, clinicId: a.chair.clinicId || x.clinicId } : x
        ),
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

    case 'AGENDA_SAVE_STAFF': {
      const list = state.staffMembers || [];
      const exists = list.some((m) => m.id === a.member.id);
      return {
        ...state,
        staffMembers: exists
          ? list.map((m) => (m.id === a.member.id ? { ...m, ...a.member } : m))
          : [a.member, ...list],
        agendaAudit: withAudit(state, a.audit),
      };
    }

    case 'AGENDA_DELETE_STAFF':
      return {
        ...state,
        staffMembers: (state.staffMembers || []).filter((m) => m.id !== a.id),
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
