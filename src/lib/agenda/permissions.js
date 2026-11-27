// RBAC da agenda. Esta camada controla a UI; o banco reaplica as mesmas regras via RLS
// (supabase/migrations/002_agenda_rbac.sql). Nunca confie apenas na UI.
import { TERMINAL_STATUSES } from './constants';

export const AGENDA_ROLES = {
  admin: { label: 'Clínica (Admin / Gestor)', short: 'Clínica' },
  dentist: { label: 'Dentista', short: 'Dentista' },
  reception: { label: 'Recepção', short: 'Recepção' },
  patient: { label: 'Paciente', short: 'Paciente' },
};

const RECEPTION_STATUSES = new Set(['agendado', 'confirmado', 'recepcao', 'faltou', 'cancelado']);

/**
 * @param {{role:'admin'|'dentist'|'reception'|'patient', professionalId?:string, patientId?:string}} actor
 * @param {object} settings agendaSettings normalizado
 * @param {Array} professionals
 */
export function buildAccess(actor, settings, professionals) {
  const role = actor?.role || 'admin';
  const perms = settings.permissions;
  const allIds = professionals.filter((p) => p.active !== false).map((p) => p.id);
  const isAdmin = role === 'admin';
  const isDentist = role === 'dentist';
  const isReception = role === 'reception';
  const isPatient = role === 'patient';
  const ownId = actor?.professionalId || null;

  const receptionAllowed =
    perms.reception.allowedDentists === 'all'
      ? allIds
      : allIds.filter((id) => (perms.reception.allowedDentists || []).includes(id));

  let viewableDentists = [];
  let editableDentists = [];
  if (isAdmin) {
    viewableDentists = allIds;
    editableDentists = allIds;
  } else if (isDentist) {
    viewableDentists = perms.dentist.viewOthers ? allIds : allIds.filter((id) => id === ownId);
    editableDentists = perms.dentist.editOthers ? allIds : allIds.filter((id) => id === ownId);
  } else if (isReception) {
    viewableDentists = receptionAllowed;
    editableDentists = receptionAllowed;
  }

  const canViewDentist = (id) => viewableDentists.includes(id);
  const canEditDentist = (id) => editableDentists.includes(id);

  const canSetStatus = (appt, status) => {
    if (isPatient || !appt) return false;
    if (!canEditDentist(appt.professionalId)) return false;
    if (isReception) return RECEPTION_STATUSES.has(status) || (status === 'atendimento' && perms.reception.startService);
    return true;
  };

  return {
    role,
    actor,
    isAdmin,
    isDentist,
    isReception,
    isPatient,
    viewableDentists,
    editableDentists,
    canViewDentist,
    canEditDentist,
    canViewClinic: isAdmin || (isReception && perms.reception.viewClinic) || (isDentist && perms.dentist.viewClinic),
    canCreate: isAdmin || isReception || (isDentist && perms.dentist.createOwn),
    canMove: (appt) => !isPatient && Boolean(appt) && canEditDentist(appt.professionalId) && !TERMINAL_STATUSES.has(appt.status),
    canEdit: (appt) => !isPatient && Boolean(appt) && canEditDentist(appt.professionalId),
    canCancel: (appt) =>
      Boolean(appt) &&
      canEditDentist(appt.professionalId) &&
      (isAdmin || isDentist || (isReception && perms.reception.cancel)),
    canDelete: isAdmin,
    canSetStatus,
    canOverbook: isAdmin || (isReception && perms.reception.overbook) || (isDentist && perms.dentist.overbook),
    canOverrideBlocks: isAdmin,
    canManageBlocks: (scope, professionalId) => {
      if (isAdmin) return true;
      if (isDentist) return scope === 'dentist' && professionalId === ownId && perms.dentist.manageOwnBlocks;
      if (isReception) {
        if (!perms.reception.manageBlocks || scope === 'clinic') return false;
        return scope === 'chair' || canEditDentist(professionalId);
      }
      return false;
    },
    canManageAnyBlock: isAdmin || (isDentist && perms.dentist.manageOwnBlocks) || (isReception && perms.reception.manageBlocks),
    canManageSettings: isAdmin,
    canManageRequests: isAdmin || isReception,
    canSeeFinancial: isAdmin || (isDentist && perms.dentist.viewFinancial),
    canSeeClinicalNotes: isAdmin || isDentist,
    canOpenRecord: isAdmin || isDentist,
    patientRules: { ...perms.patient },
  };
}

// Matriz descritiva (exibida em Configurações > Permissões)
export const PERMISSION_MATRIX = [
  { action: 'Ver agenda da clínica / cadeiras', admin: 'Sempre', dentist: 'Configurável', reception: 'Configurável', patient: 'Nunca' },
  { action: 'Ver agendas de outros dentistas', admin: 'Sempre', dentist: 'Configurável', reception: 'Dentistas liberados', patient: 'Nunca' },
  { action: 'Agendar / reagendar / mover', admin: 'Todos', dentist: 'Própria (terceiros configurável)', reception: 'Dentistas liberados', patient: 'Online em horário livre' },
  { action: 'Confirmar / registrar chegada', admin: 'Sempre', dentist: 'Própria agenda', reception: 'Sempre', patient: 'Confirmar (configurável)' },
  { action: 'Iniciar / finalizar atendimento', admin: 'Sempre', dentist: 'Própria agenda', reception: 'Iniciar (configurável)', patient: 'Nunca' },
  { action: 'Cancelar / registrar falta', admin: 'Sempre', dentist: 'Própria agenda', reception: 'Configurável', patient: 'Solicitar com antecedência' },
  { action: 'Encaixe com conflito (auditado)', admin: 'Sempre', dentist: 'Configurável', reception: 'Configurável', patient: 'Nunca' },
  { action: 'Ignorar bloqueios / feriados', admin: 'Sempre', dentist: 'Nunca', reception: 'Nunca', patient: 'Nunca' },
  { action: 'Cadeiras, expedientes e permissões', admin: 'Sempre', dentist: 'Nunca', reception: 'Nunca', patient: 'Nunca' },
  { action: 'Observações clínicas / prontuário', admin: 'Sempre', dentist: 'Sempre', reception: 'Nunca', patient: 'Nunca' },
  { action: 'Dados financeiros', admin: 'Sempre', dentist: 'Configurável', reception: 'Nunca', patient: 'Nunca' },
];
