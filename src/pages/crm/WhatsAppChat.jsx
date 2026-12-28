import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  Send,
  Smile,
  Zap,
  StickyNote,
  Check,
  CheckCheck,
  Bell,
  BellOff,
  Calendar,
  PanelRight,
  Archive,
  Plus,
  MessageSquarePlus,
  ExternalLink,
  HeartHandshake,
  ChevronLeft,
  Info,
  Sparkles,
  Copy,
  CheckCircle2,
  Clock,
  FileText,
  Radio,
  Smartphone,
} from 'lucide-react';
import { BRL, colorFor, initials } from '../../lib/utils';
import { CRM_STAGES, EMOJIS, QUICK_REPLIES, STAGE_BY_ID } from '../../lib/crm/constants';
import { fillTemplate, lastMessage } from '../../lib/crm/model';
import {
  SPIN_STAGES,
  normalizeSpinState,
  buildChatSpinSuggestions,
  buildDeadlineWhatsAppMessage,
} from '../../lib/spinSelling';
import {
  connectionStatus,
  getActiveChannelInfo,
  getTemplateParts,
  renderTemplateText,
  serviceWindow,
} from '../../services/whatsapp';

function fmtTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function fmtDayLabel(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  const today = new Date();
  const diff = Math.floor(
    (new Date(today.getFullYear(), today.getMonth(), today.getDate()) -
      new Date(d.getFullYear(), d.getMonth(), d.getDate())) /
      86400000
  );
  if (diff === 0) return 'Hoje';
  if (diff === 1) return 'Ontem';
  return d.toLocaleDateString('pt-BR');
}

function fmtListTime(iso) {
  if (!iso) return '';
  const label = fmtDayLabel(iso);
  return label === 'Hoje' ? fmtTime(iso) : label;
}

/**
 * Thread de mensagens reutilizável (usado no WhatsAppChat principal e também dentro do LeadDrawer).
 */
export function ChatThread({
  conversation,
  lead,
  clinicName,
  crmSettings,
  compact = false,
  draftInjection = null,
  onBack,
  onSend,
  onOpenLead,
  onQuickSchedule,
  onTogglePanel,
  onToggleArchive,
  onSimulateReply,
  onOpenSettings,
}) {
  const [text, setText] = useState('');
  const [noteMode, setNoteMode] = useState(false);
  const [showEmoji, setShowEmoji] = useState(false);
  const [showQuick, setShowQuick] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);
  const [selectedTpl, setSelectedTpl] = useState(null);
  const [tplParams, setTplParams] = useState([]);
  const [channelOverride, setChannelOverride] = useState(null);
  const listRef = useRef(null);
  const lastDraftIdRef = useRef(null);

  if (draftInjection && draftInjection.id !== lastDraftIdRef.current) {
    lastDraftIdRef.current = draftInjection.id;
    setText(draftInjection.text);
    setNoteMode(false);
  }

  const messages = conversation?.messages || [];
  const win = serviceWindow(conversation);
  const waStatus = connectionStatus(crmSettings);
  const channelInfo = getActiveChannelInfo(crmSettings, channelOverride);
  const activeChannel = channelInfo.active;
  const metaTemplates = useMemo(
    () => (Array.isArray(crmSettings?.metaTemplates) ? crmSettings.metaTemplates : []),
    [crmSettings?.metaTemplates]
  );
  const approvedTemplates = useMemo(
    () => metaTemplates.filter((t) => String(t.status || '').toUpperCase() === 'APPROVED'),
    [metaTemplates]
  );
  const quickReplies = useMemo(
    () => (Array.isArray(crmSettings?.quickReplies) ? crmSettings.quickReplies : QUICK_REPLIES),
    [crmSettings?.quickReplies]
  );

  const selectMetaTemplate = (tpl) => {
    const parts = getTemplateParts(tpl);
    const firstName = String(lead?.name || conversation?.name || '').trim().split(/\s+/)[0] || '';
    const defaults = parts.varIndices.map((n) => (n === 1 ? firstName : ''));
    setSelectedTpl(tpl);
    setTplParams(defaults);
  };

  const handleSendMetaTemplate = () => {
    if (!selectedTpl || !conversation) return;
    const rendered = renderTemplateText(selectedTpl, tplParams);
    onSend(conversation.id, {
      dir: 'out',
      text: rendered || `[Template: ${selectedTpl.name}]`,
      template: {
        name: selectedTpl.name,
        languageCode: selectedTpl.language || 'pt_BR',
        bodyParams: tplParams,
      },
      channel: activeChannel.id,
    });
    setSelectedTpl(null);
    setTplParams([]);
    setShowTemplates(false);
  };

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [conversation?.id, messages.length]);

  const quickFiltered = useMemo(() => {
    if (!text.startsWith('/')) return quickReplies;
    const q = text.toLowerCase();
    return quickReplies.filter(
      (r) => r.shortcut.toLowerCase().includes(q) || r.title.toLowerCase().includes(q)
    );
  }, [text, quickReplies]);

  const applyTemplate = (tpl) => {
    const filled = fillTemplate(tpl.text, { lead, conversation, clinicName });
    setText(filled);
    setShowQuick(false);
  };

  const handleSubmit = (e) => {
    e?.preventDefault();
    const clean = text.trim();
    if (!clean || !conversation) return;
    onSend(conversation.id, { dir: noteMode ? 'note' : 'out', text: clean });
    setText('');
    setShowEmoji(false);
    setShowQuick(false);
  };

  if (!conversation) {
    return (
      <div className="wa-main">
        <div className="wa-welcome">
          <div
            style={{
              width: 64,
              height: 64,
              borderRadius: '50%',
              background: 'rgba(37, 211, 102, 0.14)',
              display: 'grid',
              placeItems: 'center',
              color: '#25d366',
            }}
          >
            <MessageSquarePlus size={30} />
          </div>
          <h2>Chat WhatsApp do CRM</h2>
          <p>
            Selecione uma conversa à esquerda para responder no estilo WhatsApp Web, acompanhar a etapa do lead no Kanban ou agendar uma avaliação em 1 clique.
          </p>
          <p style={{ fontSize: 12 }}>
            A conexão do número via <b>API oficial do WhatsApp (Meta)</b> será configurada nas Configurações da conta.
          </p>
        </div>
      </div>
    );
  }

  const stageObj = lead ? STAGE_BY_ID[lead.stage] : null;
  let lastDay = '';

  return (
    <div className="wa-main">
      {!compact && (
        <div className="wa-main-head">
          {onBack && (
            <button type="button" className="wa-icon" onClick={onBack} title="Voltar para conversas">
              <ChevronLeft size={20} />
            </button>
          )}
          <span className="crm-avatar" style={{ background: colorFor(lead?.name || conversation.name) }}>
            {initials(lead?.name || conversation.name)}
          </span>
          <div className="wa-main-head-info" onClick={() => lead && onOpenLead?.(lead)}>
            <b>{lead?.name || conversation.name}</b>
            <small>
              {conversation.phone || lead?.phone || 'Sem telefone'}
              {stageObj ? ` · ${stageObj.label}` : ' · Sem card no Kanban'}
            </small>
          </div>

          <div className="wa-head-icons">
            {onSimulateReply && (
              <button
                type="button"
                className="wa-icon"
                title="Simular mensagem recebida deste contato (testa notificação)"
                onClick={() => onSimulateReply(conversation)}
              >
                <Bell size={17} />
              </button>
            )}
            {lead && onQuickSchedule && (
              <button
                type="button"
                className="wa-icon"
                title="Agendar avaliação para este lead"
                onClick={() => onQuickSchedule(lead)}
              >
                <Calendar size={17} />
              </button>
            )}
            {onToggleArchive && (
              <button
                type="button"
                className="wa-icon"
                title={conversation.archived ? 'Desarquivar conversa' : 'Arquivar conversa'}
                onClick={() => onToggleArchive(conversation)}
              >
                <Archive size={17} />
              </button>
            )}
            {onTogglePanel && (
              <button
                type="button"
                className="wa-icon"
                title="Mostrar/ocultar ficha do lead"
                onClick={onTogglePanel}
              >
                <PanelRight size={18} />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Faixa da Conexão / Número Ativo da Clínica */}
      {!compact && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            flexWrap: 'wrap',
            padding: '6px 14px',
            fontSize: 12,
            borderBottom: '1px solid var(--border)',
            background: activeChannel.isOfficial
              ? 'rgba(37, 211, 102, 0.08)'
              : 'rgba(139, 92, 246, 0.08)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                fontWeight: 600,
                color: activeChannel.isOfficial ? '#16a34a' : '#7c3aed',
              }}
            >
              <Radio size={13} />
              Falando via {activeChannel.label}
            </span>
            <span style={{ opacity: 0.4 }}>·</span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <Smartphone size={13} />
              <b>
                {activeChannel.displayPhone
                  ? activeChannel.displayPhone
                  : activeChannel.connected
                  ? 'Número conectado'
                  : 'Número não configurado'}
              </b>
              {activeChannel.verifiedName ? ` (${activeChannel.verifiedName})` : ''}
            </span>
            <span
              className={`badge ${activeChannel.connected ? 'b-ok' : 'b-warn'}`}
              style={{ fontSize: 10.5, padding: '1px 7px' }}
            >
              {activeChannel.connected ? 'Conectado' : 'Modo preparação'}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <select
              className="select"
              style={{ fontSize: 11.5, padding: '2px 8px', height: 26, minWidth: 165 }}
              value={activeChannel.id}
              onChange={(e) => setChannelOverride(e.target.value)}
              title="Escolher conexão de envio para esta conversa"
            >
              <option value="meta_cloud_api">
                API Oficial Meta {channelInfo.meta.displayPhone ? `(${channelInfo.meta.displayPhone})` : ''}
              </option>
              <option value="evolution_api">
                Evolution API {channelInfo.evolution.displayPhone ? `(${channelInfo.evolution.displayPhone})` : '(Em breve)'}
              </option>
            </select>
            {onOpenSettings && (
              <button
                type="button"
                className="btn btn-xs btn-ghost"
                onClick={() => onOpenSettings('whatsapp')}
                title="Gerenciar conexões WhatsApp"
              >
                Conexões
              </button>
            )}
          </div>
        </div>
      )}

      {/* Área de mensagens */}
      <div className="wa-messages" ref={listRef}>
        {!waStatus.connected && (
          <div className="wa-system">
            Chat em modo preparação — mensagens ficam registradas no histórico do lead. A conexão do número pela <b>API oficial da Meta</b> será ativada nas Configurações da conta.
          </div>
        )}

        {messages.map((m, idx) => {
          const day = fmtDayLabel(m.at);
          const showDay = day !== lastDay;
          lastDay = day;
          const prev = messages[idx - 1];
          const isFirst = showDay || !prev || prev.dir !== m.dir;

          return (
            <React.Fragment key={m.id}>
              {showDay && <div className="wa-day">{day}</div>}
              <div className={`wa-msg ${m.dir} ${isFirst ? 'first' : ''}`}>
                {m.dir === 'note' && (
                  <div className="wa-msg-author" style={{ color: '#b45309' }}>
                    Nota interna ({m.author || 'Equipe'})
                  </div>
                )}
                {m.dir === 'out' && m.author && isFirst && (
                  <div className="wa-msg-author">{m.author}</div>
                )}
                <span>{m.text}</span>
                <span className="wa-meta">
                  <span>{fmtTime(m.at)}</span>
                  {m.dir === 'out' &&
                    (m.status === 'read' ? (
                      <CheckCheck size={14} className="wa-tick read" />
                    ) : m.status === 'delivered' ? (
                      <CheckCheck size={14} className="wa-tick" />
                    ) : (
                      <Check size={14} className="wa-tick" />
                    ))}
                </span>
              </div>
            </React.Fragment>
          );
        })}
      </div>

      {/* Indicador de janela de 24h da API Oficial */}
      <div className="wa-window-note" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
        {noteMode ? (
          <span>
            <b>Modo Nota Interna:</b> visível apenas para a equipe da clínica (não é enviada ao WhatsApp do paciente).
          </span>
        ) : !activeChannel.requiresTemplateAfter24h ? (
          <span>Canal <b>Evolution API</b> selecionado — sem restrição de janela de 24h.</span>
        ) : win.open ? (
          <span>Janela de atendimento 24h (API oficial): aberta — restam ~{win.hoursLeft}h para resposta livre.</span>
        ) : (
          <span>
            Janela de 24h encerrada na API oficial — envie um <b>Template Meta aprovado</b> para retomar a conversa.
          </span>
        )}
        {activeChannel.isOfficial && !noteMode && (
          <button
            type="button"
            className="btn btn-xs"
            style={{
              background: !win.open ? '#25d366' : 'var(--surface-2)',
              color: !win.open ? '#fff' : 'var(--text)',
              borderColor: !win.open ? '#25d366' : 'var(--border)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
            }}
            onClick={() => {
              setShowTemplates((v) => !v);
              setShowEmoji(false);
              setShowQuick(false);
            }}
          >
            <FileText size={12} /> Templates Meta ({approvedTemplates.length})
          </button>
        )}
      </div>

      {/* Composer estilo WhatsApp Web */}
      <form className={`wa-composer ${noteMode ? 'note-mode' : ''}`} onSubmit={handleSubmit}>
        {showTemplates && (
          <div
            className="wa-popover"
            style={{
              left: 12,
              right: 12,
              maxHeight: 360,
              overflowY: 'auto',
              padding: 12,
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <b style={{ fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <FileText size={14} color="#25d366" />
                Templates Oficiais da Meta ({metaTemplates.length})
              </b>
              <div style={{ display: 'flex', gap: 6 }}>
                {onOpenSettings && (
                  <button
                    type="button"
                    className="btn btn-xs"
                    onClick={() => {
                      setShowTemplates(false);
                      onOpenSettings('templates');
                    }}
                  >
                    + Criar / Sincronizar
                  </button>
                )}
                <button type="button" className="btn btn-xs btn-ghost" onClick={() => setShowTemplates(false)}>
                  Fechar
                </button>
              </div>
            </div>

            {selectedTpl ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <code>{selectedTpl.name}</code>
                  <button type="button" className="btn btn-xs btn-ghost" onClick={() => setSelectedTpl(null)}>
                    ← Voltar à lista
                  </button>
                </div>
                {getTemplateParts(selectedTpl).varIndices.map((n, idx) => (
                  <div className="field" key={n} style={{ margin: 0 }}>
                    <label style={{ fontSize: 11.5 }}>{`Variável {{${n}}}`}</label>
                    <input
                      className="input"
                      value={tplParams[idx] || ''}
                      placeholder={`Valor para {{${n}}}`}
                      onChange={(e) => {
                        const next = [...tplParams];
                        next[idx] = e.target.value;
                        setTplParams(next);
                      }}
                    />
                  </div>
                ))}
                <div
                  style={{
                    background: 'var(--surface-2)',
                    border: '1px solid var(--border)',
                    borderRadius: 8,
                    padding: 10,
                    fontSize: 12.5,
                    whiteSpace: 'pre-wrap',
                  }}
                >
                  {renderTemplateText(selectedTpl, tplParams)}
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                  <button type="button" className="btn btn-xs" onClick={() => setSelectedTpl(null)}>
                    Cancelar
                  </button>
                  <button
                    type="button"
                    className="btn btn-xs btn-primary"
                    onClick={handleSendMetaTemplate}
                  >
                    <Send size={12} /> Enviar Template Oficial
                  </button>
                </div>
              </div>
            ) : metaTemplates.length === 0 ? (
              <div className="small faint" style={{ padding: '8px 0' }}>
                Nenhum template sincronizado ainda. Clique em <b>+ Criar / Sincronizar</b> para puxar os modelos da sua conta Meta ou criar um novo para aprovação.
              </div>
            ) : (
              <div style={{ display: 'grid', gap: 6 }}>
                {metaTemplates.map((tpl) => {
                  const isApproved = String(tpl.status || '').toUpperCase() === 'APPROVED';
                  const parts = getTemplateParts(tpl);
                  return (
                    <button
                      key={tpl.id || tpl.name}
                      type="button"
                      disabled={!isApproved}
                      onClick={() => isApproved && selectMetaTemplate(tpl)}
                      style={{
                        textAlign: 'left',
                        padding: '8px 10px',
                        borderRadius: 8,
                        border: '1px solid var(--border)',
                        background: isApproved ? 'var(--surface-2)' : 'transparent',
                        opacity: isApproved ? 1 : 0.6,
                        cursor: isApproved ? 'pointer' : 'not-allowed',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, marginBottom: 3 }}>
                        <code style={{ fontSize: 12 }}>{tpl.name}</code>
                        <span className={`badge ${isApproved ? 'b-ok' : tpl.status === 'REJECTED' ? 'b-danger' : 'b-warn'}`} style={{ fontSize: 10 }}>
                          {isApproved ? 'Aprovado' : tpl.status === 'REJECTED' ? 'Rejeitado' : 'Em análise'}
                        </span>
                      </div>
                      <div className="small faint" style={{ whiteSpace: 'pre-wrap' }}>
                        {parts.body.slice(0, 140)}
                        {parts.body.length > 140 ? '...' : ''}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
        {showEmoji && (
          <div className="wa-popover wa-emoji-grid">
            {EMOJIS.map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => {
                  setText((t) => t + em);
                  setShowEmoji(false);
                }}
              >
                {em}
              </button>
            ))}
          </div>
        )}

        {(showQuick || text.startsWith('/')) && quickFiltered.length > 0 && (
          <div className="wa-popover wa-quick">
            {quickFiltered.map((tpl) => (
              <button key={tpl.shortcut} type="button" onClick={() => applyTemplate(tpl)}>
                <div>
                  <code>{tpl.shortcut}</code>
                  <b>{tpl.title}</b>
                </div>
                <small>{tpl.text}</small>
              </button>
            ))}
          </div>
        )}

        <button
          type="button"
          className={`wa-icon ${showEmoji ? 'on' : ''}`}
          title="Emojis"
          onClick={() => {
            setShowEmoji((v) => !v);
            setShowQuick(false);
          }}
        >
          <Smile size={20} />
        </button>

        <button
          type="button"
          className={`wa-icon ${showQuick ? 'on' : ''}`}
          title="Respostas rápidas (ou digite /)"
          onClick={() => {
            setShowQuick((v) => !v);
            setShowEmoji(false);
          }}
        >
          <Zap size={19} />
        </button>

        <button
          type="button"
          className={`wa-icon ${showTemplates ? 'on' : ''}`}
          title="Templates Oficiais da Meta (HSM)"
          onClick={() => {
            setShowTemplates((v) => !v);
            setShowQuick(false);
            setShowEmoji(false);
          }}
        >
          <FileText size={19} />
        </button>

        <button
          type="button"
          className={`wa-icon ${noteMode ? 'on' : ''}`}
          title={noteMode ? 'Voltar para mensagem WhatsApp' : 'Escrever nota interna da equipe'}
          onClick={() => setNoteMode((v) => !v)}
        >
          <StickyNote size={19} />
        </button>

        <div className="wa-input">
          <textarea
            rows={1}
            placeholder={
              noteMode
                ? 'Escreva uma nota interna para a equipe...'
                : 'Digite uma mensagem (ou / para respostas rápidas)...'
            }
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSubmit();
              }
            }}
          />
        </div>

        <button type="submit" className="wa-send" disabled={!text.trim()} title="Enviar">
          <Send size={18} />
        </button>
      </form>
    </div>
  );
}

export default function WhatsAppChat({
  state,
  activeConvId,
  onSelectConv,
  onSendMessage,
  onSimulateIncoming,
  onUpdateLeadStage,
  onUpdateLeadSpin,
  onOpenLeadDrawer,
  onCreateLeadFromConv,
  onQuickSchedule,
  onToggleArchive,
  onToggleSound,
  onNewChat,
  onOpenSettings,
}) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all'); // all | unread | referral | ad | archived
  const [showPanel, setShowPanel] = useState(true);
  const [panelTab, setPanelTab] = useState('spin'); // 'spin' | 'lead'
  const [spinStage, setSpinStage] = useState('S');
  const [copiedId, setCopiedId] = useState('');
  const [draftInjection, setDraftInjection] = useState(null);
  const [quickDeadlineTerm, setQuickDeadlineTerm] = useState('15 dias úteis');
  const [quickDeadlineValid, setQuickDeadlineValid] = useState('');

  const conversations = state.crmConversations || [];
  const leads = state.leads || [];
  const leadsById = useMemo(() => Object.fromEntries(leads.map((l) => [l.id, l])), [leads]);

  const activeConv = conversations.find((c) => c.id === activeConvId) || null;
  const activeLead = activeConv?.leadId ? leadsById[activeConv.leadId] || null : null;
  const waStatus = connectionStatus(state.crmSettings);
  const soundOn = state.crmSettings?.soundEnabled !== false;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...conversations]
      .filter((c) => {
        if (filter === 'archived') return Boolean(c.archived);
        if (c.archived) return false;
        const l = c.leadId ? leadsById[c.leadId] : null;
        if (filter === 'unread' && !(c.unread > 0)) return false;
        if (filter === 'referral' && l?.source !== 'Indicação') return false;
        if (filter === 'ad' && l?.source !== 'Anúncio (Tráfego Pago)') return false;
        if (q) {
          const last = lastMessage(c)?.text || '';
          const hay = `${l?.name || c.name} ${c.phone} ${l?.interest || ''} ${last}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => new Date(b.lastAt || 0) - new Date(a.lastAt || 0));
  }, [conversations, filter, search, leadsById]);

  return (
    <div
      className={`wa-shell ${showPanel && activeConv ? 'with-panel' : ''} ${
        activeConv ? 'has-active' : ''
      }`}
    >
      {/* Coluna 1: Lista de Conversas (estilo WhatsApp Web) */}
      <aside className="wa-side">
        <div className="wa-side-head">
          <b>Conversas WhatsApp</b>
          <div className="wa-head-icons">
            <button
              type="button"
              className="wa-icon"
              title="Simular nova mensagem recebida (testa notificação e criação automática de lead)"
              onClick={() => onSimulateIncoming(null)}
            >
              <Bell size={17} />
            </button>
            <button
              type="button"
              className={`wa-icon ${soundOn ? 'on' : ''}`}
              title={soundOn ? 'Som de notificação ligado' : 'Som de notificação silenciado'}
              onClick={onToggleSound}
            >
              {soundOn ? <Bell size={16} /> : <BellOff size={16} />}
            </button>
            <button
              type="button"
              className="wa-icon"
              title="Iniciar nova conversa / novo lead"
              onClick={onNewChat}
            >
              <Plus size={18} />
            </button>
          </div>
        </div>

        {!waStatus.connected && (
          <div className="wa-connect">
            <Info size={15} style={{ flexShrink: 0, marginTop: 1 }} />
            <div>
              <span>
                <b>API Oficial (Meta):</b>{' '}
                {waStatus.configured
                  ? 'Credenciais salvas — aguardando ativação do webhook.'
                  : 'Configure WABA ID, Phone Number ID e tokens.'}
              </span>
              {onOpenSettings && (
                <button
                  type="button"
                  style={{
                    display: 'block',
                    marginTop: 4,
                    border: 'none',
                    background: 'none',
                    padding: 0,
                    color: 'inherit',
                    fontWeight: 800,
                    textDecoration: 'underline',
                    cursor: 'pointer',
                    fontSize: 11.5,
                  }}
                  onClick={onOpenSettings}
                >
                  Configurar WhatsApp Oficial →
                </button>
              )}
            </div>
          </div>
        )}

        <div className="wa-search">
          <div className="wa-search-box">
            <Search size={15} />
            <input
              placeholder="Pesquisar ou começar nova conversa"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="wa-filters">
          {[
            { id: 'all', label: 'Todas' },
            { id: 'unread', label: 'Não lidas' },
            { id: 'referral', label: 'Indica+' },
            { id: 'ad', label: 'Anúncios' },
            { id: 'archived', label: 'Arquivadas' },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              className={`wa-filter ${filter === f.id ? 'on' : ''}`}
              onClick={() => setFilter(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="wa-list">
          {filtered.length === 0 ? (
            <div className="wa-empty-list">
              Nenhuma conversa neste filtro.
              <div style={{ marginTop: 10 }}>
                <button
                  type="button"
                  className="btn btn-xs btn-primary"
                  onClick={() => onSimulateIncoming(null)}
                >
                  Simular mensagem recebida
                </button>
              </div>
            </div>
          ) : (
            filtered.map((c) => {
              const l = c.leadId ? leadsById[c.leadId] : null;
              const st = l ? STAGE_BY_ID[l.stage] : null;
              const last = lastMessage(c);
              const displayName = l?.name || c.name || c.phone;
              const isSelected = c.id === activeConv?.id;

              return (
                <div
                  key={c.id}
                  className={`wa-item ${isSelected ? 'active' : ''}`}
                  onClick={() => onSelectConv(c.id)}
                >
                  <span className="crm-avatar" style={{ background: colorFor(displayName) }}>
                    {initials(displayName)}
                  </span>
                  <div className="wa-item-body">
                    <div className="wa-item-top">
                      <span className="wa-item-name">{displayName}</span>
                      <span className={`wa-item-time ${c.unread > 0 ? 'unread' : ''}`}>
                        {fmtListTime(c.lastAt)}
                      </span>
                    </div>
                    <div className="wa-item-bottom" style={{ marginTop: 2 }}>
                      <div className="wa-item-preview">
                        {last?.dir === 'out' && (
                          <CheckCheck
                            size={14}
                            className={`wa-tick ${last.status === 'read' ? 'read' : ''}`}
                            style={{ flexShrink: 0 }}
                          />
                        )}
                        <span>{last?.text || 'Sem mensagens ainda'}</span>
                      </div>
                      <div className="row" style={{ gap: 4, flexShrink: 0 }}>
                        {st && (
                          <span className="wa-stage-dot" style={{ background: st.color }}>
                            {st.label.split(' ')[0]}
                          </span>
                        )}
                        {c.unread > 0 && <span className="wa-unread">{c.unread}</span>}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </aside>

      {/* Coluna 2: Conversa Ativa */}
      <ChatThread
        conversation={activeConv}
        lead={activeLead}
        clinicName={state.clinicName}
        crmSettings={state.crmSettings}
        draftInjection={draftInjection}
        onBack={() => onSelectConv(null)}
        onSend={onSendMessage}
        onOpenLead={onOpenLeadDrawer}
        onQuickSchedule={onQuickSchedule}
        onTogglePanel={() => setShowPanel((v) => !v)}
        onToggleArchive={onToggleArchive}
        onSimulateReply={onSimulateIncoming}
        onOpenSettings={onOpenSettings}
      />

      {/* Coluna 3: Painel Direito — IA SPIN (3 mensagens prontas + anotações) & Contexto do Lead */}
      {showPanel && activeConv && (() => {
        const spinSuggestions = buildChatSpinSuggestions({
          conversation: activeConv,
          lead: activeLead,
          clinicName: state.clinicName,
        });
        const spinData = normalizeSpinState(activeLead?.spinCommercial);
        const currentStageMeta = SPIN_STAGES.find((s) => s.key === spinStage) || SPIN_STAGES[0];

        const injectIntoChat = (msgText) => {
          setDraftInjection({ id: `${Date.now()}_${Math.random()}`, text: msgText });
        };

        const copySuggestion = async (id, msgText) => {
          try {
            await navigator.clipboard.writeText(msgText);
            setCopiedId(id);
            setTimeout(() => setCopiedId(''), 1600);
          } catch {
            /* ignore */
          }
        };

        const handleSaveSpinNote = (val) => {
          if (!activeLead || !onUpdateLeadSpin) return;
          onUpdateLeadSpin(activeLead, {
            ...spinData,
            notes: { ...spinData.notes, [spinStage]: val },
            updatedAt: new Date().toISOString(),
          });
        };

        const handlePrepareDeadlineMsg = () => {
          const msg = buildDeadlineWhatsAppMessage({
            patient: { name: activeLead?.name || activeConv.name },
            clinicName: state.clinicName,
            spinState: {
              ...spinData,
              deadline: {
                ...spinData.deadline,
                treatmentSummary: activeLead?.interest || '',
                estimatedTerm: quickDeadlineTerm,
                validUntil: quickDeadlineValid,
              },
            },
          });
          injectIntoChat(msg);
        };

        return (
        <aside className="wa-panel" style={{ width: 340 }}>
          <div className="wa-panel-head" style={{ gap: 6 }}>
            <div className="row" style={{ gap: 4 }}>
              <button
                type="button"
                className={`btn btn-xs ${panelTab === 'spin' ? 'btn-primary' : 'btn-ghost'}`}
                onClick={() => setPanelTab('spin')}
                id="btn-chat-panel-spin"
              >
                <Sparkles size={12} /> IA SPIN
              </button>
              <button
                type="button"
                className={`btn btn-xs ${panelTab === 'lead' ? 'btn-primary' : 'btn-ghost'}`}
                onClick={() => setPanelTab('lead')}
                id="btn-chat-panel-lead"
              >
                Lead
              </button>
            </div>
            {activeLead && (
              <button
                type="button"
                className="btn btn-xs btn-ghost"
                onClick={() => onOpenLeadDrawer(activeLead)}
              >
                Ficha <ExternalLink size={12} />
              </button>
            )}
          </div>

          {panelTab === 'spin' ? (
            <>
              {/* 3 MENSAGENS PRONTAS DA IA (COPIAR OU USAR NO CHAT) */}
              <div className="wa-panel-section" style={{ gap: 10 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 5, color: '#0d9488' }}>
                  <Sparkles size={12} /> 3 Respostas Prontas IA (SPIN)
                </label>
                {spinSuggestions.map((sg) => (
                  <div
                    key={sg.id}
                    style={{
                      padding: '9px 10px',
                      borderRadius: 10,
                      background: 'var(--wa-panel-2)',
                      border: '1px solid var(--wa-border)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 7,
                    }}
                  >
                    <span
                      style={{
                        fontSize: 10.5,
                        fontWeight: 800,
                        color: sg.color,
                        letterSpacing: '0.02em',
                      }}
                    >
                      {sg.badge}
                    </span>
                    <div style={{ fontSize: 12.2, lineHeight: 1.45, color: 'var(--wa-text)' }}>
                      {sg.text}
                    </div>
                    <div className="row" style={{ gap: 6 }}>
                      <button
                        type="button"
                        className="btn btn-xs btn-primary grow"
                        style={{ justifyContent: 'center' }}
                        onClick={() => injectIntoChat(sg.text)}
                      >
                        <Send size={11} /> Usar no chat
                      </button>
                      <button
                        type="button"
                        className="btn btn-xs"
                        onClick={() => copySuggestion(sg.id, sg.text)}
                        title="Copiar mensagem"
                      >
                        {copiedId === sg.id ? <Check size={12} /> : <Copy size={12} />}
                        {copiedId === sg.id ? 'Copiado' : 'Copiar'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* ANOTAÇÕES SPIN DO ATENDENTE (SEM EMBARALHAR A CONVERSA) */}
              <div className="wa-panel-section" style={{ gap: 8 }}>
                <label>Anotações do Atendente (SPIN)</label>
                <div className="row" style={{ gap: 4 }}>
                  {SPIN_STAGES.map((st) => {
                    const hasContent =
                      Boolean(spinData.notes[st.key]?.trim()) ||
                      (spinData.qa[st.key] || []).length > 0;
                    const active = spinStage === st.key;
                    return (
                      <button
                        key={st.key}
                        type="button"
                        onClick={() => setSpinStage(st.key)}
                        style={{
                          flex: 1,
                          padding: '5px 4px',
                          borderRadius: 8,
                          border: `1.5px solid ${active ? st.color : 'var(--wa-border)'}`,
                          background: active ? st.bg : 'var(--wa-panel-2)',
                          color: active ? st.color : 'var(--wa-text-2)',
                          fontWeight: 800,
                          fontSize: 11.5,
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 3,
                        }}
                        title={st.label}
                      >
                        {st.key}
                        {hasContent && <CheckCircle2 size={10} />}
                      </button>
                    );
                  })}
                </div>
                <div style={{ fontSize: 11, color: 'var(--wa-text-2)' }}>
                  <b>{currentStageMeta.label}:</b> {currentStageMeta.goal}
                </div>
                {activeLead ? (
                  <textarea
                    className="input"
                    rows={3}
                    style={{
                      width: '100%',
                      padding: 8,
                      fontSize: 12.5,
                      resize: 'vertical',
                      minHeight: 72,
                    }}
                    placeholder={currentStageMeta.placeholder}
                    value={spinData.notes[spinStage] || ''}
                    onChange={(e) => handleSaveSpinNote(e.target.value)}
                  />
                ) : (
                  <div style={{ fontSize: 11.5, color: 'var(--wa-text-2)' }}>
                    Crie o card do lead abaixo para salvar anotações SPIN permanentes na ficha.
                  </div>
                )}
              </div>

              {/* ENVIAR PRAZO RÁPIDO NO WHATSAPP */}
              <div className="wa-panel-section" style={{ gap: 8 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                  <Clock size={12} /> Enviar Prazo pelo WhatsApp
                </label>
                <div className="grid g-2" style={{ gap: 6 }}>
                  <input
                    className="input"
                    style={{ padding: '6px 8px', fontSize: 12 }}
                    placeholder="Ex.: 15 dias úteis"
                    value={quickDeadlineTerm}
                    onChange={(e) => setQuickDeadlineTerm(e.target.value)}
                    title="Prazo estimado"
                  />
                  <input
                    type="date"
                    className="input"
                    style={{ padding: '6px 8px', fontSize: 12 }}
                    value={quickDeadlineValid}
                    onChange={(e) => setQuickDeadlineValid(e.target.value)}
                    title="Validade da condição"
                  />
                </div>
                <button
                  type="button"
                  className="btn btn-xs btn-primary"
                  style={{ width: '100%', justifyContent: 'center' }}
                  onClick={handlePrepareDeadlineMsg}
                >
                  <Send size={12} /> Gerar mensagem de prazo no chat
                </button>
              </div>
            </>
          ) : activeLead ? (
            <>
              <div className="wa-panel-section" style={{ alignItems: 'center', textAlign: 'center' }}>
                <span className="crm-avatar lg" style={{ background: colorFor(activeLead.name) }}>
                  {initials(activeLead.name)}
                </span>
                <div>
                  <b style={{ fontSize: 15 }}>{activeLead.name}</b>
                  <div style={{ fontSize: 12, opacity: 0.7 }}>{activeLead.phone}</div>
                </div>
                <div className="row wrap" style={{ justifyContent: 'center', gap: 6 }}>
                  <button
                    type="button"
                    className="btn btn-xs btn-primary"
                    onClick={() => onQuickSchedule(activeLead)}
                  >
                    <Calendar size={12} /> Agendar
                  </button>
                  <button
                    type="button"
                    className="btn btn-xs"
                    onClick={() => onOpenLeadDrawer(activeLead)}
                  >
                    Abrir Card Completo
                  </button>
                </div>
              </div>

              <div className="wa-panel-section">
                <label>Etapa no Kanban</label>
                <select
                  className="select"
                  value={activeLead.stage}
                  onChange={(e) => onUpdateLeadStage(activeLead.id, e.target.value)}
                >
                  {CRM_STAGES.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="wa-panel-section">
                <label>Interesse & Receita</label>
                <div>
                  <b>{activeLead.interest || 'Não informado'}</b>
                </div>
                <div className="row between" style={{ fontSize: 12.5 }}>
                  <span>Estimado:</span>
                  <b>{BRL(activeLead.value || 0)}</b>
                </div>
                {activeLead.proposalValue > 0 && (
                  <div className="row between" style={{ fontSize: 12.5 }}>
                    <span>Orçamento:</span>
                    <b>{BRL(activeLead.proposalValue)}</b>
                  </div>
                )}
                {activeLead.closedValue > 0 && (
                  <div className="row between" style={{ fontSize: 12.5, color: '#22c55e' }}>
                    <span>Fechado:</span>
                    <b>{BRL(activeLead.closedValue)}</b>
                  </div>
                )}
              </div>

              <div className="wa-panel-section">
                <label>Origem</label>
                <div>
                  <b>{activeLead.source}</b>
                  {activeLead.adSource ? ` · ${activeLead.adSource}` : ''}
                </div>
                {activeLead.source === 'Indicação' && (
                  <div className="crm-callout" style={{ padding: '7px 9px' }}>
                    <HeartHandshake size={14} color="#4d7c0f" style={{ flexShrink: 0 }} />
                    <span style={{ fontSize: 11.5 }}>
                      Indicado por <b>{activeLead.referral?.referrerName || 'não informado'}</b> (Indica+)
                    </span>
                  </div>
                )}
              </div>

              {activeLead.nextAction?.text && (
                <div className="wa-panel-section">
                  <label>Próximo Passo</label>
                  <div>{activeLead.nextAction.text}</div>
                  {activeLead.nextAction.due && (
                    <small style={{ opacity: 0.7 }}>Prazo: {activeLead.nextAction.due.split('-').reverse().join('/')}</small>
                  )}
                </div>
              )}
            </>
          ) : (
            <div className="wa-panel-section">
              <p style={{ fontSize: 12.5, opacity: 0.8 }}>
                Esta conversa ainda não está vinculada a um card no Kanban.
              </p>
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={() => onCreateLeadFromConv(activeConv)}
              >
                <Plus size={14} /> Criar Lead no Pipeline
              </button>
            </div>
          )}
        </aside>
        );
      })()}
    </div>
  );
}
