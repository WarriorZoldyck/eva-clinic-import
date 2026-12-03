import React, { useMemo, useState } from 'react';
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  TouchSensor,
  KeyboardSensor,
  closestCorners,
  useSensor,
  useSensors,
  useDroppable,
} from '@dnd-kit/core';
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
  arrayMove,
  sortableKeyboardCoordinates,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  Plus,
  Phone,
  Search,
  Clock,
  MessageCircle,
  Calendar,
  HeartHandshake,
  AlertCircle,
  ArrowRight,
} from 'lucide-react';
import { BRL, colorFor, initials } from '../../lib/utils';
import { CRM_STAGES, LEAD_SOURCES } from '../../lib/crm/constants';
import {
  conversationForLead,
  daysSince,
  isDigitalSource,
  isOverdue,
  lastMessage,
} from '../../lib/crm/model';

function LeadCard({ lead, conv, appointmentsCount, onOpen, onOpenChat, onQuickSchedule, overlay }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: lead.id,
    data: { type: 'lead', stage: lead.stage },
  });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging && !overlay ? 0.35 : 1,
  };
  const d = daysSince(lead.stageChangedAt);
  const unread = conv?.unread || 0;
  const last = lastMessage(conv);
  const displayValue = Number(lead.closedValue) || Number(lead.proposalValue) || Number(lead.value) || 0;
  const overdue = isOverdue(lead.nextAction);

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className={`crm-card ${overlay ? 'overlay' : ''} ${unread > 0 ? 'unread' : ''}`}
      onClick={() => onOpen?.(lead)}
    >
      <div className="crm-card-top">
        <span className="crm-avatar" style={{ background: colorFor(lead.name) }}>
          {initials(lead.name)}
        </span>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div className="crm-card-name">{lead.name}</div>
          <div className="crm-card-sub">{lead.interest || 'Interesse não informado'}</div>
        </div>
        {unread > 0 && (
          <span className="crm-badge" title={`${unread} mensagens não lidas`}>
            {unread}
          </span>
        )}
      </div>

      {/* Origem & Indica+ */}
      <div className="crm-card-row">
        {lead.source === 'Indicação' ? (
          <span className="crm-pill ref">
            <HeartHandshake size={11} />
            {lead.referral?.referrerName ? `Indica+: ${lead.referral.referrerName.split(' ')[0]}` : 'Indica+'}
          </span>
        ) : lead.source === 'Anúncio (Tráfego Pago)' ? (
          <span className="crm-pill ad">{lead.adSource || 'Anúncio'}</span>
        ) : (
          <span className="crm-pill">
            {lead.source}
            {isDigitalSource(lead.source) ? ' · Digital' : ''}
          </span>
        )}
        {displayValue > 0 && <span className="crm-card-value">{BRL(displayValue)}</span>}
      </div>

      {/* Última mensagem do WhatsApp */}
      {last && (
        <div className="crm-card-msg" title={last.text}>
          <MessageCircle size={12} color="#25d366" style={{ flexShrink: 0 }} />
          <span>{last.text}</span>
        </div>
      )}

      {/* Próxima ação ou telefone */}
      {lead.nextAction?.text ? (
        <div className="crm-card-row">
          <span className={`crm-pill ${overdue ? 'danger' : 'warn'}`} style={{ maxWidth: '100%', overflow: 'hidden' }}>
            <AlertCircle size={11} />
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{lead.nextAction.text}</span>
          </span>
        </div>
      ) : (
        lead.phone && (
          <div className="crm-card-row" style={{ color: 'var(--text-3)' }}>
            <span className="row" style={{ gap: 4 }}>
              <Phone size={11} /> {lead.phone}
            </span>
          </div>
        )
      )}

      {/* Rodapé com tempo na etapa + atalhos de Chat e Agenda */}
      <div className="crm-card-row" style={{ paddingTop: 2, borderTop: '1px solid var(--border)' }}>
        <span className="row" style={{ gap: 6, color: 'var(--text-3)', fontSize: 11 }}>
          <span className="row" style={{ gap: 3 }}>
            <Clock size={11} /> {d === 0 ? 'hoje' : `${d}d`}
          </span>
          {appointmentsCount > 0 && (
            <span className="crm-pill ok" style={{ padding: '1px 6px' }}>
              <Calendar size={10} /> {appointmentsCount}
            </span>
          )}
        </span>

        {!overlay && (
          <div className="crm-card-actions" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="crm-icon-btn"
              title="Abrir chat WhatsApp"
              onClick={() => onOpenChat(lead)}
            >
              <MessageCircle size={13} color="#25d366" />
            </button>
            <button
              type="button"
              className="crm-icon-btn"
              title="Agendar avaliação"
              onClick={() => onQuickSchedule(lead)}
            >
              <Calendar size={13} color="#0d9488" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function KanbanColumn({ stage, leads, state, onOpen, onAdd, onOpenChat, onQuickSchedule }) {
  const { setNodeRef, isOver } = useDroppable({
    id: `col:${stage.id}`,
    data: { type: 'column', stage: stage.id },
  });
  const total = leads.reduce(
    (s, l) => s + (Number(l.closedValue) || Number(l.proposalValue) || Number(l.value) || 0),
    0
  );

  return (
    <div className={`crm-col ${isOver ? 'over' : ''}`}>
      <div className="crm-col-head" style={{ borderTopColor: stage.color }}>
        <div>
          <strong>{stage.label}</strong>
          <span className="crm-col-count">{leads.length}</span>
          <div className="crm-col-sum">{BRL(total)}</div>
        </div>
        <button
          type="button"
          className="crm-icon-btn"
          onClick={() => onAdd(stage.id)}
          title={`Adicionar lead em ${stage.label}`}
        >
          <Plus size={14} />
        </button>
      </div>
      <SortableContext items={leads.map((l) => l.id)} strategy={verticalListSortingStrategy}>
        <div ref={setNodeRef} className="crm-col-list">
          {leads.map((l) => {
            const conv = conversationForLead(state, l);
            const apptCount = (state.appointments || []).filter(
              (a) =>
                (l.appointmentIds || []).includes(a.id) ||
                (l.patientId && a.patientId === l.patientId && a.status !== 'cancelado')
            ).length;
            return (
              <LeadCard
                key={l.id}
                lead={l}
                conv={conv}
                appointmentsCount={apptCount}
                onOpen={onOpen}
                onOpenChat={onOpenChat}
                onQuickSchedule={onQuickSchedule}
              />
            );
          })}
          {leads.length === 0 && <div className="crm-col-empty">Arraste leads para cá</div>}
        </div>
      </SortableContext>
    </div>
  );
}

export default function KanbanBoard({
  state,
  onMoveLeads,
  onOpenLead,
  onAddLead,
  onOpenChat,
  onQuickSchedule,
  onSendToPipeline,
}) {
  const leads = state.leads || [];
  const [query, setQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');
  const [quickFilter, setQuickFilter] = useState('all'); // all | unread | referral | digital | overdue
  const [activeId, setActiveId] = useState(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const inPipelineLeads = useMemo(() => leads.filter((l) => l.inPipeline !== false), [leads]);
  const offPipelineLeads = useMemo(() => leads.filter((l) => l.inPipeline === false), [leads]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return inPipelineLeads.filter((l) => {
      if (sourceFilter && l.source !== sourceFilter) return false;
      if (quickFilter === 'unread' && !(conversationForLead(state, l)?.unread > 0)) return false;
      if (quickFilter === 'referral' && l.source !== 'Indicação') return false;
      if (quickFilter === 'digital' && !isDigitalSource(l.source)) return false;
      if (quickFilter === 'overdue' && !isOverdue(l.nextAction)) return false;
      if (q) {
        const hay = `${l.name} ${l.phone} ${l.interest} ${l.referral?.referrerName || ''} ${(l.tags || []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [inPipelineLeads, query, sourceFilter, quickFilter, state]);

  const activeLead = leads.find((l) => l.id === activeId) || null;

  const handleDragEnd = ({ active: a, over }) => {
    setActiveId(null);
    if (!over) return;
    const moving = leads.find((l) => l.id === a.id);
    if (!moving) return;
    const targetStage =
      over.data.current?.type === 'column'
        ? over.data.current.stage
        : leads.find((l) => l.id === over.id)?.stage;
    if (!targetStage) return;

    let list = [...leads];
    if (over.data.current?.type !== 'column' && over.id !== a.id) {
      const from = list.findIndex((l) => l.id === a.id);
      const to = list.findIndex((l) => l.id === over.id);
      if (from !== -1 && to !== -1) list = arrayMove(list, from, to);
    }
    onMoveLeads(list, moving.id, targetStage);
  };

  return (
    <div className="col" style={{ gap: 12 }}>
      {/* Filtros do Kanban */}
      <div className="crm-filters">
        <div className="crm-search">
          <Search size={15} />
          <input
            className="input"
            placeholder="Buscar por nome, telefone, interesse ou indicador..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        <select
          className="select"
          style={{ width: 210 }}
          value={sourceFilter}
          onChange={(e) => setSourceFilter(e.target.value)}
        >
          <option value="">Todas as origens</option>
          {LEAD_SOURCES.map((s) => (
            <option key={s.id} value={s.id}>
              {s.icon} {s.id}
            </option>
          ))}
        </select>

        {[
          { id: 'all', label: 'Todos' },
          { id: 'unread', label: 'Com msg não lida' },
          { id: 'referral', label: 'Indica+' },
          { id: 'digital', label: 'Canais Digitais' },
          { id: 'overdue', label: 'Ação atrasada' },
        ].map((f) => (
          <button
            key={f.id}
            type="button"
            className={`crm-chip ${quickFilter === f.id ? 'on' : ''}`}
            onClick={() => setQuickFilter(f.id)}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Bandeja de leads salvos fora do Kanban */}
      {offPipelineLeads.length > 0 && (
        <div className="crm-offpipe">
          <b>Contatos fora do Kanban ({offPipelineLeads.length}):</b>
          {offPipelineLeads.map((l) => (
            <span key={l.id} className="crm-pill" style={{ gap: 6 }}>
              <button
                type="button"
                style={{ border: 'none', background: 'none', cursor: 'pointer', color: 'inherit', fontWeight: 700 }}
                onClick={() => onOpenLead(l)}
              >
                {l.name}
              </button>
              <button
                type="button"
                className="btn btn-xs btn-primary"
                style={{ padding: '1px 7px', fontSize: 10.5 }}
                onClick={() => onSendToPipeline(l.id)}
                title="Enviar para a etapa Novo lead no Kanban"
              >
                Pipeline <ArrowRight size={10} />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Quadro Kanban */}
      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={(e) => setActiveId(e.active.id)}
        onDragEnd={handleDragEnd}
        onDragCancel={() => setActiveId(null)}
      >
        <div className="crm-kanban">
          {CRM_STAGES.map((stage) => (
            <KanbanColumn
              key={stage.id}
              stage={stage}
              leads={visible.filter((l) => l.stage === stage.id)}
              state={state}
              onOpen={onOpenLead}
              onAdd={onAddLead}
              onOpenChat={onOpenChat}
              onQuickSchedule={onQuickSchedule}
            />
          ))}
        </div>
        <DragOverlay>
          {activeLead ? (
            <LeadCard
              lead={activeLead}
              conv={conversationForLead(state, activeLead)}
              appointmentsCount={0}
              overlay
            />
          ) : null}
        </DragOverlay>
      </DndContext>
    </div>
  );
}
