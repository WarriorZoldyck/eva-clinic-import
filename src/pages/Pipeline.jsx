import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Plus,
  Kanban as KanbanIcon,
  MessageCircle,
  HeartHandshake,
  Bell,
} from 'lucide-react';
import { useApp } from '../store/AppContext';
import { useAuth } from '../store/AuthContext';
import { BRL, colorFor, todayISO, uid } from '../lib/utils';
import { CRM_STAGES, LEAD_SOURCES } from '../lib/crm/constants';
import {
  conversationForLead,
  crmId,
  crmMetrics,
} from '../lib/crm/model';
import {
  playIncomingSound,
  requestDesktopPermission,
  showDesktopNotification,
} from '../lib/crm/notify';
import { sampleIncoming, sendWhatsAppMessage } from '../services/whatsapp';
import KanbanBoard from './crm/KanbanBoard';
import WhatsAppChat from './crm/WhatsAppChat';
import LeadEditorModal from './crm/LeadEditorModal';
import LeadDrawer from './crm/LeadDrawer';
import ReferralsTab from './crm/ReferralsTab';
import './crm/crm.css';

export const STAGES = CRM_STAGES;
export const SOURCES = LEAD_SOURCES.map((s) => s.id);

export default function Pipeline() {
  const { state, dispatch, toast } = useApp();
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const actorName = currentUser?.name || 'Recepção';
  const metrics = useMemo(() => crmMetrics(state), [state]);

  const urlTab = searchParams.get('tab');
  const urlConv = searchParams.get('conv');
  const tab = urlTab === 'chat' || urlTab === 'indica' ? urlTab : 'kanban';
  const [selectedConvId, setSelectedConvId] = useState(
    () => state.crmConversations?.[0]?.id || null
  );
  const activeConvId = urlConv || selectedConvId;
  const [drawerState, setDrawerState] = useState(null); // { leadId, initialTab }
  const [editorInitial, setEditorInitial] = useState(null);

  // Marca como lida a conversa aberta por deep-link da Central de Notificações
  useEffect(() => {
    if (urlConv) {
      dispatch({ type: 'CRM_MARK_READ', conversationId: urlConv });
    }
  }, [urlConv, dispatch]);

  const activeDrawerLead = useMemo(
    () => (drawerState ? (state.leads || []).find((l) => l.id === drawerState.leadId) || null : null),
    [drawerState, state.leads]
  );

  const switchTab = (nextTab, convId = null) => {
    const next = new URLSearchParams(searchParams);
    next.set('tab', nextTab);
    if (nextTab === 'chat' && convId) {
      next.set('conv', convId);
    } else if (nextTab !== 'chat') {
      next.delete('conv');
    }
    setSearchParams(next, { replace: true });
  };

  const handleSelectConv = (convId) => {
    setSelectedConvId(convId);
    const next = new URLSearchParams(searchParams);
    next.set('tab', 'chat');
    if (convId) next.set('conv', convId);
    else next.delete('conv');
    setSearchParams(next, { replace: true });
    if (convId) dispatch({ type: 'CRM_MARK_READ', conversationId: convId });
  };

  const handleOpenChatForLead = (lead) => {
    let conv = conversationForLead(state, lead);
    if (!conv) {
      conv = {
        id: crmId('cv'),
        leadId: lead.id,
        name: lead.name,
        phone: lead.phone || '',
        messages: [],
      };
      dispatch({ type: 'CRM_OPEN_CONVERSATION', conversation: conv });
    }
    setDrawerState(null);
    setSelectedConvId(conv.id);
    dispatch({ type: 'CRM_MARK_READ', conversationId: conv.id });
    switchTab('chat', conv.id);
  };

  const handleSendMessage = async (conversationId, message) => {
    const conv = (state.crmConversations || []).find((c) => c.id === conversationId);
    const clinicUserId =
      currentUser && !currentUser.isDemo && currentUser.id !== 'usr_admin'
        ? currentUser.clinicOwnerId || currentUser.id
        : null;
    const res =
      message.dir === 'note'
        ? { ok: true, status: 'sent' }
        : await sendWhatsAppMessage(
            {
              to: conv?.phone,
              text: message.text,
              template: message.template || null,
              clinicUserId,
              contactName: conv?.name || '',
              author: actorName,
            },
            state.crmSettings
          );
    if (!res.ok) {
      toast(res.error || 'Não foi possível enviar a mensagem.');
      return;
    }
    dispatch({
      type: 'CRM_SEND_MESSAGE',
      conversationId,
      message: {
        ...message,
        author: actorName,
        status: res.status || 'sent',
        ...(res.waMessageId ? { waMessageId: res.waMessageId } : {}),
      },
    });
  };

  const handleSimulateIncoming = async (existingConv) => {
    if (state.crmSettings?.desktopNotifications) {
      await requestDesktopPermission();
    }
    const payload = sampleIncoming(existingConv);
    dispatch({ type: 'CRM_RECEIVE_MESSAGE', ...payload });

    if (state.crmSettings?.soundEnabled !== false) {
      playIncomingSound();
    }
    toast(`💬 Nova mensagem de ${payload.name}: "${payload.text.slice(0, 52)}"`);
    if (state.crmSettings?.desktopNotifications) {
      showDesktopNotification(`WhatsApp — ${payload.name}`, payload.text, () => {
        switchTab('chat');
      });
    }
  };

  const handleSaveLead = (data) => {
    if (data.id) {
      dispatch({ type: 'CRM_UPDATE_LEAD', id: data.id, patch: data, by: actorName });
      toast(`Lead ${data.name} atualizado.`);
    } else {
      const newLead = { id: crmId('ld'), ...data, createdAt: todayISO(), stageChangedAt: todayISO() };
      dispatch({ type: 'CRM_ADD_LEAD', lead: newLead, by: actorName });
      toast(
        newLead.inPipeline
          ? `Lead ${newLead.name} adicionado ao Kanban!`
          : `Lead ${newLead.name} salvo fora do Kanban.`
      );
    }
    setEditorInitial(null);
  };

  const handleDeleteLead = (id) => {
    dispatch({ type: 'CRM_DELETE_LEAD', id });
    setDrawerState(null);
    setEditorInitial(null);
    toast('Lead removido.');
  };

  const handleConvertLead = (lead) => {
    if (lead.patientId) {
      navigate(`/pacientes/${lead.patientId}`);
      return;
    }
    const newPt = {
      id: uid('pt'),
      name: lead.name,
      gender: 'F',
      birth: '',
      cpf: '',
      phone: lead.phone || '',
      email: lead.email || '',
      insurance: 'Particular',
      address: '',
      createdAt: todayISO(),
      color: colorFor(lead.name),
      tags: ['Pré-cadastro', lead.source === 'Indicação' ? 'Indica+' : lead.source],
      incompleteRegistration: true,
      quickOrigin: lead.source,
      adSource: lead.adSource || '',
      referredBy: lead.referral?.referrerName || '',
      notes: lead.notes || lead.interest || '',
      ...(lead.spinCommercial ? { spinCommercial: lead.spinCommercial } : {}),
      anamnesis: {
        allergies: 'Nenhuma',
        conditions: 'Nenhuma',
        medications: 'Nenhum',
        smoker: false,
        pregnant: false,
        bleeding: false,
        complaint: lead.interest || 'Avaliação odontológica inicial',
        updatedAt: todayISO(),
      },
    };
    dispatch({ type: 'CRM_LINK_PATIENT', id: lead.id, patient: newPt, by: actorName });
    toast(`${lead.name} convertido em paciente! Conclua a Ficha Clínica na chegada.`);
    navigate(`/pacientes/${newPt.id}`);
  };

  const handleScheduleFromLead = (lead, slot) => {
    let patientObj = null;
    let patientId = lead.patientId;
    if (!patientId) {
      patientObj = {
        id: uid('pt'),
        name: lead.name,
        gender: 'F',
        birth: '',
        cpf: '',
        phone: lead.phone || '',
        email: lead.email || '',
        insurance: 'Particular',
        address: '',
        createdAt: todayISO(),
        color: colorFor(lead.name),
        tags: ['Pré-cadastro'],
        incompleteRegistration: true,
        quickOrigin: lead.source,
        referredBy: lead.referral?.referrerName || '',
        anamnesis: {
          allergies: 'Nenhuma',
          conditions: 'Nenhuma',
          medications: 'Nenhum',
          complaint: slot.procedure || lead.interest || 'Avaliação',
          updatedAt: todayISO(),
        },
      };
      patientId = patientObj.id;
    }

    dispatch({
      type: 'CRM_SCHEDULE',
      leadId: lead.id,
      patient: patientObj,
      advance: state.crmSettings?.autoAdvanceOnSchedule !== false,
      by: actorName,
      appt: {
        id: uid('ap'),
        patientId,
        professionalId: slot.professionalId,
        chairId: slot.chairId,
        chair: slot.chair,
        date: slot.date,
        start: slot.start,
        duration: slot.duration,
        procedure: slot.procedure,
        status: 'agendado',
        kind: 'consulta',
        source: 'crm',
      },
    });
    toast(`Consulta agendada para ${lead.name} em ${slot.date.split('-').reverse().join('/')} às ${slot.start}!`);
  };

  return (
    <div className="page crm-page">
      {/* Cabeçalho */}
      <div className="crm-head">
        <div>
          <h1>CRM — Pipeline de Leads & Chat WhatsApp</h1>
          <p>
            Funil Kanban odontológico integrado ao Chat estilo WhatsApp Web, Agenda, Receita Digital e Indica+.
          </p>
        </div>
        <div className="crm-head-actions">
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => handleSimulateIncoming(null)}
            title="Testa o alerta sonoro, notificação e entrada automática de lead"
          >
            <Bell size={14} /> Simular mensagem
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setEditorInitial({ stage: 'novo', inPipeline: true })}
            id="btn-new-crm-lead"
          >
            <Plus size={16} /> Novo Lead
          </button>
        </div>
      </div>

      {/* KPIs de Gestão & Receita Digital */}
      <div className="crm-kpis">
        <div className="crm-kpi">
          <span>Leads em aberto</span>
          <strong>{metrics.openCount}</strong>
          <small>{BRL(metrics.pipelineValue)} no funil</small>
        </div>
        <div className="crm-kpi">
          <span>Receita Fechada</span>
          <strong style={{ color: '#22c55e' }}>{BRL(metrics.wonValue)}</strong>
          <small>Taxa de conversão: {metrics.conversion}%</small>
        </div>
        <div className="crm-kpi">
          <span>Receita Digital</span>
          <strong style={{ color: '#0ea5e9' }}>{BRL(metrics.digitalRevenue)}</strong>
          <small>WhatsApp, Anúncios, IG/FB e Google</small>
        </div>
        <div className="crm-kpi">
          <span>Indica+ no Funil</span>
          <strong style={{ color: '#65a30d' }}>{metrics.referralCount}</strong>
          <small>
            {metrics.referralEligible > 0
              ? `${metrics.referralEligible} bônus liberado(s)`
              : 'Rastreamento de indicações'}
          </small>
        </div>
      </div>

      {/* Abas Principais */}
      <div className="crm-tabs">
        <button
          type="button"
          className={`crm-tab ${tab === 'kanban' ? 'active' : ''}`}
          onClick={() => switchTab('kanban')}
        >
          <KanbanIcon size={15} /> Kanban (Pipeline)
        </button>
        <button
          type="button"
          className={`crm-tab ${tab === 'chat' ? 'active' : ''}`}
          onClick={() => switchTab('chat')}
        >
          <MessageCircle size={15} /> Chat WhatsApp
          {metrics.unread > 0 && <span className="crm-badge">{metrics.unread}</span>}
        </button>
        <button
          type="button"
          className={`crm-tab ${tab === 'indica' ? 'active' : ''}`}
          onClick={() => switchTab('indica')}
        >
          <HeartHandshake size={15} /> Indica+ ({metrics.referralCount})
        </button>
      </div>

      {/* Conteúdo da Aba Ativa */}
      {tab === 'kanban' && (
        <KanbanBoard
          state={state}
          onMoveLeads={(leads, movedId, toStage) =>
            dispatch({ type: 'CRM_MOVE_LEADS', leads, movedId, toStage, by: actorName })
          }
          onOpenLead={(lead) => setDrawerState({ leadId: lead.id, initialTab: 'resumo' })}
          onAddLead={(stageId) => setEditorInitial({ stage: stageId, inPipeline: true })}
          onOpenChat={handleOpenChatForLead}
          onQuickSchedule={(lead) => setDrawerState({ leadId: lead.id, initialTab: 'agenda' })}
          onSendToPipeline={(id) => {
            dispatch({
              type: 'CRM_UPDATE_LEAD',
              id,
              patch: { inPipeline: true, stage: 'novo' },
              by: actorName,
              log: 'Enviado para o Pipeline (Kanban)',
            });
            toast('Lead adicionado ao Kanban em "Novo lead".');
          }}
        />
      )}

      {tab === 'chat' && (
        <WhatsAppChat
          state={state}
          activeConvId={activeConvId}
          onSelectConv={handleSelectConv}
          onSendMessage={handleSendMessage}
          onSimulateIncoming={handleSimulateIncoming}
          onUpdateLeadStage={(id, stage) =>
            dispatch({ type: 'CRM_UPDATE_LEAD', id, patch: { stage }, by: actorName })
          }
          onUpdateLeadSpin={(lead, spinCommercial) => {
            dispatch({ type: 'CRM_UPDATE_LEAD', id: lead.id, patch: { spinCommercial }, by: actorName });
            if (lead.patientId) {
              dispatch({ type: 'UPDATE_PATIENT', id: lead.patientId, patch: { spinCommercial } });
            }
          }}
          onOpenLeadDrawer={(lead) => setDrawerState({ leadId: lead.id, initialTab: 'resumo' })}
          onCreateLeadFromConv={(conv) =>
            setEditorInitial({
              name: conv.name || '',
              phone: conv.phone || '',
              source: 'WhatsApp',
              stage: 'novo',
              inPipeline: true,
              conversationId: conv.id,
            })
          }
          onQuickSchedule={(lead) => setDrawerState({ leadId: lead.id, initialTab: 'agenda' })}
          onToggleArchive={(conv) =>
            dispatch({
              type: 'CRM_PATCH_CONVERSATION',
              conversationId: conv.id,
              patch: { archived: !conv.archived },
            })
          }
          onToggleSound={() =>
            dispatch({
              type: 'CRM_SET_SETTINGS',
              patch: { soundEnabled: state.crmSettings?.soundEnabled === false },
            })
          }
          onNewChat={() => setEditorInitial({ source: 'WhatsApp', stage: 'novo', inPipeline: true })}
          onOpenSettings={(tabName) =>
            navigate(`/configuracoes?tab=${typeof tabName === 'string' ? tabName : 'whatsapp'}`)
          }
        />
      )}

      {tab === 'indica' && (
        <ReferralsTab
          leads={state.leads || []}
          onOpenLead={(lead) => setDrawerState({ leadId: lead.id, initialTab: 'indica' })}
          onMarkBonusPaid={(lead) => {
            dispatch({
              type: 'CRM_UPDATE_LEAD',
              id: lead.id,
              patch: { referral: { ...(lead.referral || {}), bonusStatus: 'pago' } },
              by: actorName,
              log: `Bônus Indica+ marcado como pago para ${lead.referral?.referrerName || 'o indicador'}`,
              logType: 'referral',
            });
            toast('Bônus de indicação marcado como pago!');
          }}
          onAddReferralLead={() =>
            setEditorInitial({ source: 'Indicação', stage: 'novo', inPipeline: true })
          }
          onOpenIndicaMais={() => navigate('/indica-mais')}
        />
      )}

      {/* Drawer Estruturado do Card */}
      {activeDrawerLead && (
        <LeadDrawer
          key={`${activeDrawerLead.id}_${drawerState.initialTab}`}
          lead={activeDrawerLead}
          initialTab={drawerState.initialTab}
          state={state}
          onClose={() => setDrawerState(null)}
          onEdit={(lead) => {
            setDrawerState(null);
            setEditorInitial(lead);
          }}
          onDelete={handleDeleteLead}
          onChangeStage={(id, stage) => {
            dispatch({ type: 'CRM_UPDATE_LEAD', id, patch: { stage }, by: actorName });
            toast('Etapa atualizada.');
          }}
          onUpdateLead={(id, patch, log, logType) => {
            dispatch({ type: 'CRM_UPDATE_LEAD', id, patch, by: actorName, log, logType });
            toast('Informações salvas.');
          }}
          onAddNote={(id, text) => dispatch({ type: 'CRM_ADD_NOTE', id, text, by: actorName })}
          onConvert={handleConvertLead}
          onSchedule={handleScheduleFromLead}
          onOpenFullChat={handleOpenChatForLead}
          onSendMessage={handleSendMessage}
          onNavigate={(path) => {
            setDrawerState(null);
            navigate(path);
          }}
        />
      )}

      {/* Modal de Cadastro / Edição de Lead */}
      {editorInitial && (
        <LeadEditorModal
          key={editorInitial.id || 'new'}
          initial={editorInitial}
          patients={state.patients || []}
          professionals={state.professionals || []}
          onClose={() => setEditorInitial(null)}
          onSave={handleSaveLead}
          onDelete={handleDeleteLead}
          onConvert={handleConvertLead}
        />
      )}
    </div>
  );
}
