// Constantes da agenda: status, fluxo clínico, tipos de agendamento/bloqueio e configuração padrão.

export const AGENDA_STATUS = {
  agendado: { label: 'Agendado', color: '#60a5fa', cls: 'b-info' },
  confirmado: { label: 'Confirmado', color: '#14b8a6', cls: 'b-brand' },
  recepcao: { label: 'Na recepção', color: '#f59e0b', cls: 'b-warn' },
  atendimento: { label: 'Em atendimento', color: '#8b5cf6', cls: 'b-violet' },
  concluido: { label: 'Finalizado', color: '#22c55e', cls: 'b-ok' },
  faltou: { label: 'Faltou', color: '#f43f5e', cls: 'b-danger' },
  cancelado: { label: 'Cancelado', color: '#94a3b8', cls: '' },
};

// Fluxo principal: Agendado -> Confirmado -> Na recepção -> Em atendimento -> Finalizado
export const STATUS_FLOW = ['agendado', 'confirmado', 'recepcao', 'atendimento', 'concluido'];

export const STATUS_ACTION_LABEL = {
  confirmado: 'Confirmar presença',
  recepcao: 'Registrar chegada',
  atendimento: 'Iniciar atendimento',
  concluido: 'Finalizar atendimento',
};

// Status que liberam o horário (não geram conflito)
export const INACTIVE_STATUSES = new Set(['cancelado', 'faltou']);
export const TERMINAL_STATUSES = new Set(['concluido', 'cancelado', 'faltou']);

export function nextStatus(status) {
  const i = STATUS_FLOW.indexOf(status);
  if (i < 0 || i >= STATUS_FLOW.length - 1) return null;
  return STATUS_FLOW[i + 1];
}

export const APPT_KINDS = {
  consulta: { label: 'Consulta' },
  retorno: { label: 'Retorno' },
  encaixe: { label: 'Encaixe' },
};

export const BLOCK_KINDS = {
  bloqueio: { label: 'Bloqueio', color: '#64748b' },
  folga: { label: 'Folga / Ausência', color: '#a855f7' },
  feriado: { label: 'Feriado', color: '#ef4444' },
  intervalo: { label: 'Intervalo', color: '#f59e0b' },
  manutencao: { label: 'Manutenção de cadeira', color: '#0ea5e9' },
};

export const BLOCK_SCOPES = {
  clinic: 'Clínica toda',
  dentist: 'Agenda de um dentista',
  chair: 'Cadeira / consultório',
};

export const WEEKDAYS_SHORT = ['DOM.', 'SEG.', 'TER.', 'QUA.', 'QUI.', 'SEX.', 'SÁB.'];
export const WEEKDAYS_LETTER = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
export const WEEKDAYS_LONG = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
export const MONTHS = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];

export const VIEW_MODES = {
  day: { label: 'Dia', hint: 'Comparativo por dentista' },
  week: { label: 'Semana', hint: '7 dias' },
  month: { label: 'Mês', hint: 'Visão mensal' },
  chairs: { label: 'Cadeiras', hint: 'Agenda da clínica por cadeira' },
};

export const DEFAULT_AGENDA_SETTINGS = {
  slotMinutes: 15,
  dayStart: '07:00',
  dayEnd: '21:00',
  permissions: {
    dentist: {
      viewClinic: true, // ver agenda da clínica / cadeiras
      viewOthers: true, // ver agendas de outros dentistas
      editOthers: false, // alterar agendas de terceiros
      createOwn: true, // criar agendamentos na própria agenda
      manageOwnBlocks: true, // bloqueios na própria agenda
      overbook: false, // autorizar encaixes
      viewFinancial: false, // ver valores/financeiro
    },
    reception: {
      viewClinic: true,
      allowedDentists: 'all', // 'all' | string[]
      cancel: true,
      overbook: true,
      manageBlocks: true, // bloqueios de dentistas/cadeiras (nunca globais)
      startService: false, // pode marcar "Em atendimento"
    },
    patient: {
      confirm: true,
      requestChange: true,
      onlineBooking: true,
      minNoticeHours: 24,
    },
  },
};
