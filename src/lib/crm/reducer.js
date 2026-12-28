// Reducer do CRM. Retorna `undefined` para ações que não pertencem ao CRM.
import { STAGE_BY_ID } from './constants.js';
import {
  crmId,
  normalizeConversation,
  normalizeLead,
  nowISO,
  samePhone,
  timelineEntry,
} from './model.js';

function normalizeCrmAppt(appt, chairs = []) {
  const chair = chairs.find((c) => c.id === appt.chairId) || chairs[0];
  return {
    ...appt,
    start: appt.start || appt.time || '08:00',
    duration: Number(appt.duration) || 30,
    chairId: chair?.id || appt.chairId || null,
    clinicId: appt.clinicId || chair?.clinicId || 'cl_main',
    chair: chair?.name || appt.chair || '',
    kind: appt.kind || 'consulta',
    status: appt.status || 'agendado',
  };
}

const today = () => new Date().toISOString().slice(0, 10);

/** Aplica efeitos colaterais de mudança de etapa (data, histórico, bônus de indicação). */
function applyStageChange(lead, toStage, by, extra = {}) {
  if (!toStage || lead.stage === toStage) return { ...lead, ...extra };
  const next = {
    ...lead,
    ...extra,
    stage: toStage,
    stageChangedAt: today(),
    timeline: [
      ...(lead.timeline || []),
      timelineEntry('stage', `Etapa: ${STAGE_BY_ID[lead.stage]?.label || lead.stage} → ${STAGE_BY_ID[toStage]?.label || toStage}`, by),
    ],
  };
  if (next.referral) {
    if (toStage === 'ganho' && next.referral.bonusStatus === 'pendente') {
      next.referral = { ...next.referral, bonusStatus: 'elegivel' };
      next.timeline.push(timelineEntry('referral', `Bônus de indicação liberado para ${next.referral.referrerName || 'o indicador'} (Indica+)`, 'Sistema'));
    }
    if (toStage === 'perdido' && next.referral.bonusStatus === 'pendente') {
      next.referral = { ...next.referral, bonusStatus: 'cancelado' };
    }
  }
  return next;
}

const mapLead = (state, id, fn) => ({
  ...state,
  leads: (state.leads || []).map((l) => (l.id === id ? fn(l) : l)),
});

const mapConv = (state, id, fn) => ({
  ...state,
  crmConversations: (state.crmConversations || []).map((c) => (c.id === id ? fn(c) : c)),
});

export function crmReducer(state, a) {
  switch (a.type) {
    case 'CRM_ADD_LEAD': {
      const lead = normalizeLead({
        ...a.lead,
        timeline: [
          timelineEntry(
            'created',
            a.lead.inPipeline === false
              ? 'Lead cadastrado fora do pipeline'
              : `Lead criado na etapa "${STAGE_BY_ID[a.lead.stage]?.label || 'Novo lead'}"`,
            a.by
          ),
          ...(a.lead.source === 'Indicação' && a.lead.referral?.referrerName
            ? [timelineEntry('referral', `Indicado por ${a.lead.referral.referrerName}`, a.by)]
            : []),
        ],
      });
      let next = { ...state, leads: [lead, ...(state.leads || [])] };
      // Vincula conversa existente com o mesmo telefone
      const conv = (state.crmConversations || []).find((c) => c.id === lead.conversationId || (!c.leadId && samePhone(c.phone, lead.phone)));
      if (conv) {
        next = mapConv(next, conv.id, (c) => ({ ...c, leadId: lead.id, name: c.name || lead.name }));
        next = mapLead(next, lead.id, (l) => ({ ...l, conversationId: conv.id }));
      }
      return next;
    }

    case 'CRM_UPDATE_LEAD':
      return mapLead(state, a.id, (l) => {
        const { stage, ...rest } = a.patch;
        let next = applyStageChange(l, stage, a.by, rest);
        if (a.log) next = { ...next, timeline: [...(next.timeline || []), timelineEntry(a.logType || 'edit', a.log, a.by)] };
        return normalizeLead(next);
      });

    case 'CRM_MOVE_LEADS': {
      // a.leads: lista completa já reordenada; a.movedId / a.toStage: card movido de etapa
      const leads = a.leads.map((l) => {
        if (l.id !== a.movedId || !a.toStage) return l;
        const prev = (state.leads || []).find((x) => x.id === l.id);
        return prev && prev.stage !== a.toStage ? applyStageChange(prev, a.toStage, a.by) : l;
      });
      return { ...state, leads };
    }

    case 'CRM_DELETE_LEAD':
      return {
        ...state,
        leads: (state.leads || []).filter((l) => l.id !== a.id),
        crmConversations: (state.crmConversations || []).map((c) => (c.leadId === a.id ? { ...c, leadId: null } : c)),
      };

    case 'CRM_ADD_NOTE':
      return mapLead(state, a.id, (l) => ({ ...l, timeline: [...(l.timeline || []), timelineEntry('note', a.text, a.by)] }));

    case 'CRM_LINK_PATIENT': {
      const patients = a.patient ? [a.patient, ...state.patients] : state.patients;
      const patientId = a.patient?.id || a.patientId;
      const next = mapLead({ ...state, patients }, a.id, (l) => ({
        ...l,
        patientId,
        timeline: [...(l.timeline || []), timelineEntry('patient', a.patient ? 'Cadastrado como paciente (pré-cadastro para a recepção concluir)' : 'Vinculado a paciente existente', a.by)],
      }));
      return {
        ...next,
        crmConversations: (next.crmConversations || []).map((c) => (c.leadId === a.id ? { ...c, patientId } : c)),
      };
    }

    case 'CRM_SCHEDULE': {
      // a.patient (opcional, novo pré-cadastro), a.appt (consulta), a.leadId
      let next = a.patient ? { ...state, patients: [a.patient, ...state.patients] } : state;
      const appt = normalizeCrmAppt(a.appt, next.chairs || []);
      next = {
        ...next,
        appointments: [...(next.appointments || []), appt],
        agendaAudit: [
          { id: crmId('au'), at: nowISO(), actor: a.by || 'CRM', role: 'CRM', summary: `Agendou ${a.appt.procedure || 'avaliação'} pelo CRM em ${appt.date} às ${appt.start}` },
          ...(next.agendaAudit || []),
        ].slice(0, 300),
      };
      return mapLead(next, a.leadId, (l) => {
        let lead = {
          ...l,
          patientId: appt.patientId,
          appointmentIds: [...(l.appointmentIds || []), appt.id],
          timeline: [...(l.timeline || []), timelineEntry('appointment', `Consulta agendada: ${appt.procedure || 'Avaliação'} em ${appt.date.split('-').reverse().join('/')} às ${appt.start}`, a.by)],
        };
        if (a.advance && ['novo', 'contato'].includes(l.stage)) lead = applyStageChange(lead, 'avaliacao', 'Automação');
        return lead;
      });
    }

    case 'CRM_OPEN_CONVERSATION': {
      const exists = (state.crmConversations || []).find((c) => c.id === a.conversation.id);
      const next = exists
        ? state
        : { ...state, crmConversations: [normalizeConversation(a.conversation), ...(state.crmConversations || [])] };
      return a.conversation.leadId
        ? mapLead(next, a.conversation.leadId, (l) => ({ ...l, conversationId: a.conversation.id }))
        : next;
    }

    case 'CRM_SEND_MESSAGE': {
      const msg = { id: crmId('msg'), at: nowISO(), status: 'sent', ...a.message };
      let next = mapConv(state, a.conversationId, (c) => ({
        ...c,
        messages: [...(c.messages || []), msg],
        lastAt: msg.at,
        unread: 0,
        archived: false,
      }));
      const conv = next.crmConversations.find((c) => c.id === a.conversationId);
      if (msg.dir === 'out' && conv?.leadId && next.crmSettings?.autoAdvanceOnReply) {
        next = mapLead(next, conv.leadId, (l) => (l.stage === 'novo' ? applyStageChange(l, 'contato', 'Automação') : l));
      }
      return next;
    }

    case 'CRM_MESSAGE_STATUS': {
      const matchMsg = (m) =>
        (a.messageId && (m.id === a.messageId || m.waMessageId === a.messageId)) ||
        (a.waMessageId && m.waMessageId === a.waMessageId);
      if (a.conversationId) {
        return mapConv(state, a.conversationId, (c) => ({
          ...c,
          messages: (c.messages || []).map((m) => (matchMsg(m) ? { ...m, status: a.status } : m)),
        }));
      }
      return {
        ...state,
        crmConversations: (state.crmConversations || []).map((c) => ({
          ...c,
          messages: (c.messages || []).map((m) => (matchMsg(m) ? { ...m, status: a.status } : m)),
        })),
      };
    }

    case 'CRM_RECEIVE_MESSAGE': {
      // Entrada única para mensagens recebidas (simulação hoje; webhook da API oficial em produção)
      const incomingId = a.messageId || a.waMessageId || null;
      if (incomingId) {
        const alreadyExists = (state.crmConversations || []).some((c) =>
          (c.messages || []).some((m) => m.id === incomingId || (a.waMessageId && m.waMessageId === a.waMessageId))
        );
        if (alreadyExists) return state;
      }
      const at = a.at || nowISO();
      const msg = {
        id: a.messageId || crmId('msg'),
        waMessageId: a.waMessageId || null,
        dir: 'in',
        text: a.text,
        at,
        status: 'delivered',
      };
      let next = state;
      let conv = (state.crmConversations || []).find((c) => c.id === a.conversationId || samePhone(c.phone, a.phone));
      let lead = conv?.leadId ? (state.leads || []).find((l) => l.id === conv.leadId) : (state.leads || []).find((l) => samePhone(l.phone, a.phone));

      if (!lead && state.crmSettings?.autoCreateLeadFromChat) {
        lead = normalizeLead({
          id: crmId('ld'),
          name: a.name || a.phone || 'Novo contato',
          phone: a.phone,
          source: 'WhatsApp',
          interest: '',
          stage: 'novo',
          createdAt: today(),
          timeline: [timelineEntry('created', 'Lead criado automaticamente a partir de mensagem no WhatsApp', 'Automação')],
        });
        next = { ...next, leads: [lead, ...(next.leads || [])] };
      }

      if (!conv) {
        conv = normalizeConversation({
          id: crmId('cv'),
          leadId: lead?.id || null,
          name: lead?.name || a.name || a.phone,
          phone: a.phone,
          messages: [],
        });
        next = { ...next, crmConversations: [conv, ...(next.crmConversations || [])] };
      }
      if (lead && !lead.conversationId) next = mapLead(next, lead.id, (l) => ({ ...l, conversationId: conv.id }));
      if (lead && !conv.leadId) next = mapConv(next, conv.id, (c) => ({ ...c, leadId: lead.id }));

      next = mapConv(next, conv.id, (c) => ({
        ...c,
        messages: [...(c.messages || []), msg],
        lastAt: at,
        unread: (c.unread || 0) + 1,
        archived: false,
      }));

      const notification = {
        id: crmId('nt'),
        type: 'message',
        at,
        read: false,
        conversationId: conv.id,
        leadId: lead?.id || null,
        title: `Nova mensagem de ${lead?.name || conv.name || a.phone}`,
        text: a.text,
      };
      return { ...next, crmNotifications: [notification, ...(next.crmNotifications || [])].slice(0, 100) };
    }

    case 'CRM_MARK_READ':
      return {
        ...mapConv(state, a.conversationId, (c) => ({
          ...c,
          unread: 0,
          messages: (c.messages || []).map((m) => (m.dir === 'in' && m.status !== 'read' ? { ...m, status: 'read' } : m)),
        })),
        crmNotifications: (state.crmNotifications || []).map((n) => (n.conversationId === a.conversationId ? { ...n, read: true } : n)),
      };

    case 'CRM_PATCH_CONVERSATION':
      return mapConv(state, a.conversationId, (c) => ({ ...c, ...a.patch }));

    case 'CRM_NOTIFICATIONS_READ':
      return {
        ...state,
        crmNotifications: (state.crmNotifications || []).map((n) => (!a.id || n.id === a.id ? { ...n, read: true } : n)),
      };

    case 'CRM_SET_SETTINGS':
      return { ...state, crmSettings: { ...(state.crmSettings || {}), ...a.patch } };

    default:
      return undefined;
  }
}
