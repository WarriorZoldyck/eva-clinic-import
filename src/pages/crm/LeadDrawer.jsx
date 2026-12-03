import React, { useMemo, useState } from 'react';
import {
  X,
  MessageCircle,
  Calendar,
  DollarSign,
  HeartHandshake,
  Edit3,
  UserPlus,
  Trash2,
  Send,
  Clock,
  CheckCircle2,
  ExternalLink,
  Plus,
} from 'lucide-react';
import { BRL, colorFor, fmtDate, initials, todayISO } from '../../lib/utils';
import {
  CRM_STAGES,
  DEFAULT_CRM_SETTINGS,
  REFERRAL_BONUS_STATUS,
  STAGE_BY_ID,
} from '../../lib/crm/constants';
import {
  conversationForLead,
  daysSince,
  formatPhoneBR,
  isDigitalSource,
} from '../../lib/crm/model';
import { findFreeSlots } from '../../lib/agenda/conflicts';
import { AGENDA_STATUS } from '../../lib/agenda/constants';
import { ChatThread } from './WhatsAppChat';

function fmtDateTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return `${d.toLocaleDateString('pt-BR')} ${String(d.getHours()).padStart(2, '0')}:${String(
    d.getMinutes()
  ).padStart(2, '0')}`;
}

const TL_ICON = {
  created: '✨',
  stage: '➡️',
  appointment: '📅',
  referral: '💚',
  patient: '🪪',
  note: '📝',
  edit: '✏️',
};

export default function LeadDrawer({
  lead,
  initialTab = 'resumo',
  state,
  onClose,
  onEdit,
  onDelete,
  onChangeStage,
  onUpdateLead,
  onAddNote,
  onConvert,
  onSchedule,
  onOpenFullChat,
  onSendMessage,
  onNavigate,
}) {
  const [tab, setTab] = useState(initialTab);
  const [noteText, setNoteText] = useState('');

  // Agendamento rápido integrado à Agenda real
  const professionals = useMemo(() => state.professionals || [], [state.professionals]);
  const chairs = useMemo(() => state.chairs || [], [state.chairs]);
  const [schedProfId, setSchedProfId] = useState(lead.ownerId || professionals[0]?.id || '');
  const [schedDate, setSchedDate] = useState(todayISO());
  const [schedDuration, setSchedDuration] = useState(30);
  const [schedProc, setSchedProc] = useState(lead.interest || 'Avaliação Odontológica');
  const [selectedSlot, setSelectedSlot] = useState(null);

  // Receita rápida
  const [estVal, setEstVal] = useState(lead.value || '');
  const [propVal, setPropVal] = useState(lead.proposalValue || '');
  const [closedVal, setClosedVal] = useState(lead.closedValue || '');

  // Indica+ rápido
  const [refName, setRefName] = useState(lead.referral?.referrerName || '');
  const [refPhone, setRefPhone] = useState(lead.referral?.referrerPhone || '');
  const [refBonus, setRefBonus] = useState(
    lead.referral?.bonusValue ?? DEFAULT_CRM_SETTINGS.defaultReferralBonus
  );

  const conv = conversationForLead(state, lead);
  const isDigital = isDigitalSource(lead.source);
  const stageIdx = CRM_STAGES.findIndex((s) => s.id === lead.stage);

  const linkedAppointments = useMemo(
    () =>
      (state.appointments || [])
        .filter(
          (a) =>
            (lead.appointmentIds || []).includes(a.id) ||
            (lead.patientId && a.patientId === lead.patientId)
        )
        .sort((a, b) => `${b.date} ${b.start}`.localeCompare(`${a.date} ${a.start}`)),
    [state.appointments, lead.appointmentIds, lead.patientId]
  );

  const freeSlots = useMemo(() => {
    if (!schedProfId || !schedDate) return [];
    return findFreeSlots({
      date: schedDate,
      professionalId: schedProfId,
      duration: Number(schedDuration) || 30,
      ctx: {
        appointments: state.appointments || [],
        blocks: state.agendaBlocks || [],
        professionals,
        chairs,
        patients: state.patients || [],
      },
      limit: 16,
    });
  }, [schedProfId, schedDate, schedDuration, state.appointments, state.agendaBlocks, professionals, chairs, state.patients]);

  const handleNoteSubmit = (e) => {
    e.preventDefault();
    if (!noteText.trim()) return;
    onAddNote(lead.id, noteText.trim());
    setNoteText('');
  };

  const handleConfirmSchedule = (e) => {
    e.preventDefault();
    if (!selectedSlot || !schedProfId) return;
    const chair = chairs.find((c) => c.id === selectedSlot.chairId) || chairs[0];
    onSchedule(lead, {
      date: schedDate,
      start: selectedSlot.start,
      duration: Number(schedDuration) || 30,
      professionalId: schedProfId,
      chairId: chair?.id || null,
      chair: chair?.name || '',
      procedure: schedProc.trim() || 'Avaliação',
    });
    setSelectedSlot(null);
  };

  const handleSaveRevenue = (markWon = false) => {
    const parseMoney = (v) => Number(String(v || '').replace(',', '.')) || 0;
    const patch = {
      value: parseMoney(estVal),
      proposalValue: parseMoney(propVal),
      closedValue: parseMoney(closedVal),
      ...(markWon ? { stage: 'ganho' } : {}),
    };
    onUpdateLead(
      lead.id,
      patch,
      markWon ? `Venda fechada no valor de ${BRL(patch.closedValue || patch.proposalValue || patch.value)}` : 'Valores de receita atualizados'
    );
  };

  const handleSaveReferral = (bonusStatusOverride) => {
    const bonusValue = Number(String(refBonus || '').replace(',', '.')) || 0;
    const currentStatus = bonusStatusOverride || lead.referral?.bonusStatus || (lead.stage === 'ganho' ? 'elegivel' : 'pendente');
    onUpdateLead(
      lead.id,
      {
        source: 'Indicação',
        referral: {
          ...(lead.referral || {}),
          referrerName: refName.trim(),
          referrerPhone: refPhone.trim(),
          bonusValue,
          bonusStatus: currentStatus,
        },
      },
      bonusStatusOverride === 'pago'
        ? `Bônus Indica+ de ${BRL(bonusValue)} marcado como pago para ${refName || 'o indicador'}`
        : `Dados de indicação (Indica+) atualizados`,
      'referral'
    );
  };

  const bonusStatus = lead.referral?.bonusStatus || 'pendente';

  return (
    <div className="crm-drawer-backdrop" onClick={onClose}>
      <div className="crm-drawer" onClick={(e) => e.stopPropagation()}>
        {/* Cabeçalho do Card */}
        <div className="crm-drawer-head">
          <div className="row between" style={{ alignItems: 'flex-start', gap: 10 }}>
            <div className="crm-drawer-title">
              <span className="crm-avatar lg" style={{ background: colorFor(lead.name) }}>
                {initials(lead.name)}
              </span>
              <div>
                <h3>{lead.name}</h3>
                <div className="small faint">
                  {lead.phone || 'Sem telefone'} · {lead.interest || 'Interesse não informado'} ·{' '}
                  {daysSince(lead.stageChangedAt) === 0 ? 'hoje na etapa' : `${daysSince(lead.stageChangedAt)}d na etapa`}
                </div>
              </div>
            </div>
            <button type="button" className="btn btn-ghost btn-xs" onClick={onClose} aria-label="Fechar">
              <X size={18} />
            </button>
          </div>

          {/* Ações rápidas */}
          <div className="crm-drawer-actions">
            <button type="button" className="btn btn-xs btn-primary" onClick={() => onOpenFullChat(lead)}>
              <MessageCircle size={13} /> Abrir no Chat
            </button>
            <button type="button" className="btn btn-xs" onClick={() => setTab('agenda')}>
              <Calendar size={13} /> Agendar
            </button>
            <button type="button" className="btn btn-xs" onClick={() => onEdit(lead)}>
              <Edit3 size={13} /> Editar
            </button>
            <button type="button" className="btn btn-xs" onClick={() => onConvert(lead)}>
              <UserPlus size={13} /> {lead.patientId ? 'Ver Prontuário' : 'Converter em Paciente'}
            </button>
            <button
              type="button"
              className="btn btn-xs btn-ghost"
              style={{ marginLeft: 'auto', color: 'var(--danger)' }}
              onClick={() => onDelete(lead.id)}
              title="Excluir lead"
            >
              <Trash2 size={13} />
            </button>
          </div>

          {/* Barra de etapas clicável */}
          <div className="crm-stage-track" title="Clique em uma etapa para mover o lead">
            {CRM_STAGES.filter((s) => s.id !== 'perdido').map((st, idx) => {
              const done = lead.stage !== 'perdido' && idx <= stageIdx;
              return (
                <button
                  key={st.id}
                  type="button"
                  className={`crm-stage-step ${done ? 'done' : ''}`}
                  style={{ background: done ? st.color : undefined }}
                  onClick={() => onChangeStage(lead.id, st.id)}
                  title={`Mover para: ${st.label}`}
                >
                  {st.label.split(' ')[0]}
                </button>
              );
            })}
          </div>
        </div>

        {/* Abas internas estruturadas do card */}
        <div className="crm-drawer-tabs">
          {[
            { id: 'resumo', label: 'Resumo' },
            { id: 'chat', label: 'Chat', badge: conv?.unread || 0 },
            { id: 'agenda', label: `Agendamentos (${linkedAppointments.length})` },
            { id: 'receita', label: 'Receita Digital' },
            { id: 'indica', label: 'Indica+' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              className={`crm-tab ${tab === t.id ? 'active' : ''}`}
              onClick={() => setTab(t.id)}
            >
              {t.label}
              {t.badge > 0 && <span className="crm-badge">{t.badge}</span>}
            </button>
          ))}
        </div>

        {/* Conteúdo da Aba */}
        {tab === 'chat' ? (
          <div className="crm-drawer-body flush">
            {conv ? (
              <div className="wa-shell">
                <ChatThread
                  conversation={conv}
                  lead={lead}
                  clinicName={state.clinicName}
                  crmSettings={state.crmSettings}
                  compact
                  onSend={onSendMessage}
                />
              </div>
            ) : (
              <div style={{ padding: 24, textAlign: 'center' }} className="col">
                <p className="small faint">Nenhuma conversa iniciada com este lead ainda.</p>
                <div style={{ marginTop: 10 }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => onOpenFullChat(lead)}
                  >
                    <MessageCircle size={14} /> Iniciar conversa no WhatsApp
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="crm-drawer-body">
            {/* ABA 1: RESUMO & TIMELINE */}
            {tab === 'resumo' && (
              <>
                <div className="crm-form-section">
                  <h4>Ficha Estruturada do Lead</h4>
                  <div className="crm-field-list">
                    <div>
                      <span>Etapa atual</span>
                      <b style={{ color: STAGE_BY_ID[lead.stage]?.color }}>
                        {STAGE_BY_ID[lead.stage]?.label || lead.stage}
                      </b>
                    </div>
                    <div>
                      <span>Origem</span>
                      <b>
                        {lead.source}
                        {lead.adSource ? ` · ${lead.adSource}` : ''}
                      </b>
                    </div>
                    <div>
                      <span>Interesse</span>
                      <b>{lead.interest || '—'}</b>
                    </div>
                    <div>
                      <span>Receita {isDigital ? '(Digital)' : '(Presencial/Org.)'}</span>
                      <b>
                        {BRL(Number(lead.closedValue) || Number(lead.proposalValue) || Number(lead.value) || 0)}
                      </b>
                    </div>
                    <div>
                      <span>WhatsApp</span>
                      <b>{lead.phone || '—'}</b>
                    </div>
                    <div>
                      <span>E-mail</span>
                      <b>{lead.email || '—'}</b>
                    </div>
                  </div>
                  {lead.notes && (
                    <div className="small" style={{ paddingTop: 6, borderTop: '1px solid var(--border)' }}>
                      <b>Observações:</b> {lead.notes}
                    </div>
                  )}
                  {lead.tags?.length > 0 && (
                    <div className="row wrap" style={{ gap: 6 }}>
                      {lead.tags.map((tg) => (
                        <span key={tg} className="crm-pill">
                          {tg}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Adicionar Nota Rápida */}
                <form className="row" style={{ gap: 8 }} onSubmit={handleNoteSubmit}>
                  <input
                    className="input grow"
                    placeholder="Registrar anotação interna na linha do tempo..."
                    value={noteText}
                    onChange={(e) => setNoteText(e.target.value)}
                  />
                  <button type="submit" className="btn btn-primary btn-sm" disabled={!noteText.trim()}>
                    <Send size={14} /> Anotar
                  </button>
                </form>

                {/* Linha do Tempo */}
                <div className="crm-form-section">
                  <h4>Linha do Tempo ({(lead.timeline || []).length})</h4>
                  <div className="crm-timeline">
                    {[...(lead.timeline || [])].reverse().map((item) => (
                      <div key={item.id} className="crm-tl-item">
                        <span className="crm-tl-dot">{TL_ICON[item.type] || '•'}</span>
                        <div style={{ flex: 1 }}>
                          <div>{item.text}</div>
                          <div className="small faint">
                            {item.by || 'Equipe'} · {fmtDateTime(item.at)}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}

            {/* ABA 3: AGENDAMENTOS */}
            {tab === 'agenda' && (
              <>
                <form className="crm-form-section" onSubmit={handleConfirmSchedule}>
                  <h4>Agendar Avaliação / Consulta pela Agenda da Clínica</h4>
                  {!lead.patientId && (
                    <div className="crm-callout warn">
                      <span>
                        Ao agendar, o lead será criado automaticamente como <b>pré-cadastro rápido</b> na Agenda (com alerta para a recepção concluir a Ficha Clínica na chegada).
                      </span>
                    </div>
                  )}
                  <div className="crm-grid-2">
                    <div className="field">
                      <label>Dentista</label>
                      <select
                        className="select"
                        value={schedProfId}
                        onChange={(e) => {
                          setSchedProfId(e.target.value);
                          setSelectedSlot(null);
                        }}
                      >
                        {professionals.map((pr) => (
                          <option key={pr.id} value={pr.id}>
                            {pr.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="field">
                      <label>Data</label>
                      <input
                        type="date"
                        className="input"
                        value={schedDate}
                        onChange={(e) => {
                          setSchedDate(e.target.value);
                          setSelectedSlot(null);
                        }}
                      />
                    </div>
                    <div className="field">
                      <label>Procedimento</label>
                      <input
                        className="input"
                        value={schedProc}
                        onChange={(e) => setSchedProc(e.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label>Duração</label>
                      <select
                        className="select"
                        value={schedDuration}
                        onChange={(e) => {
                          setSchedDuration(Number(e.target.value));
                          setSelectedSlot(null);
                        }}
                      >
                        <option value={30}>30 min</option>
                        <option value={45}>45 min</option>
                        <option value={60}>60 min</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="small faint" style={{ display: 'block', marginBottom: 6 }}>
                      Horários livres (validados contra dentista, cadeiras e bloqueios):
                    </label>
                    {freeSlots.length === 0 ? (
                      <div className="small faint">
                        Nenhum horário livre encontrado nesta data para este dentista. Escolha outra data.
                      </div>
                    ) : (
                      <div className="crm-slot-grid">
                        {freeSlots.map((sl) => {
                          const on = selectedSlot?.start === sl.start;
                          return (
                            <button
                              key={sl.start}
                              type="button"
                              className={`crm-slot ${on ? 'on' : ''}`}
                              onClick={() => setSelectedSlot(sl)}
                            >
                              {sl.start}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="row between" style={{ marginTop: 4 }}>
                    <button
                      type="button"
                      className="btn btn-xs btn-ghost"
                      onClick={() => onNavigate('/agenda')}
                    >
                      Abrir Agenda Completa <ExternalLink size={12} />
                    </button>
                    <button
                      type="submit"
                      className="btn btn-sm btn-primary"
                      disabled={!selectedSlot}
                    >
                      <Plus size={14} /> Confirmar Agendamento
                    </button>
                  </div>
                </form>

                <div className="crm-form-section">
                  <h4>Agendamentos deste Lead ({linkedAppointments.length})</h4>
                  {linkedAppointments.length === 0 ? (
                    <div className="small faint">Nenhuma consulta agendada ainda.</div>
                  ) : (
                    <div className="col" style={{ gap: 8 }}>
                      {linkedAppointments.map((ap) => {
                        const prof = professionals.find((p) => p.id === ap.professionalId);
                        const stInfo = AGENDA_STATUS[ap.status] || { label: ap.status };
                        return (
                          <div
                            key={ap.id}
                            className="row between"
                            style={{
                              padding: '8px 10px',
                              border: '1px solid var(--border)',
                              borderRadius: 10,
                            }}
                          >
                            <div>
                              <b style={{ fontSize: 13 }}>{ap.procedure || 'Consulta'}</b>
                              <div className="small faint">
                                <Clock size={11} style={{ verticalAlign: 'middle' }} />{' '}
                                {fmtDate(ap.date)} às {ap.start} ({ap.duration} min) · {prof?.short || prof?.name || 'Dentista'}
                              </div>
                            </div>
                            <span className="crm-pill">{stInfo.label}</span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </>
            )}

            {/* ABA 4: RECEITA DIGITAL & ORÇAMENTO */}
            {tab === 'receita' && (
              <div className="crm-form-section">
                <h4>Receita Digital & Acompanhamento Financeiro do Lead</h4>
                <div className={`crm-callout ${isDigital ? '' : 'info'}`}>
                  <DollarSign size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                  <span>
                    {isDigital ? (
                      <>
                        <b>Canal Digital ({lead.source}{lead.adSource ? ` · ${lead.adSource}` : ''}):</b>{' '}
                        o valor fechado deste lead entra diretamente no indicador de <b>Receita Digital</b> da clínica.
                      </>
                    ) : (
                      <>
                        Origem atual: <b>{lead.source}</b>. Valores fechados entram no faturamento geral do CRM.
                      </>
                    )}
                  </span>
                </div>

                <div className="grid g-3">
                  <div className="field">
                    <label>Estimativa inicial (R$)</label>
                    <input
                      className="input"
                      inputMode="decimal"
                      value={estVal}
                      onChange={(e) => setEstVal(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label>Orçamento apresentado (R$)</label>
                    <input
                      className="input"
                      inputMode="decimal"
                      value={propVal}
                      onChange={(e) => setPropVal(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label>Valor fechado (R$)</label>
                    <input
                      className="input"
                      inputMode="decimal"
                      value={closedVal}
                      onChange={(e) => setClosedVal(e.target.value)}
                    />
                  </div>
                </div>

                <div className="row between wrap" style={{ gap: 8 }}>
                  <button type="button" className="btn btn-sm" onClick={() => handleSaveRevenue(false)}>
                    Salvar Valores
                  </button>
                  {lead.stage !== 'ganho' && (
                    <button
                      type="button"
                      className="btn btn-sm btn-primary"
                      onClick={() => handleSaveRevenue(true)}
                    >
                      <CheckCircle2 size={14} /> Marcar como Fechado (Ganho)
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* ABA 5: INDICA+ */}
            {tab === 'indica' && (
              <div className="crm-form-section">
                <h4>Origem & Bonificação de Indicação (Indica+)</h4>
                <div className="crm-callout">
                  <HeartHandshake size={16} color="#4d7c0f" style={{ flexShrink: 0, marginTop: 2 }} />
                  <span>
                    Rastreie quem indicou este lead. Quando o lead avançar para <b>Fechado (ganho)</b>, o bônus passa automaticamente para <b>Bônus liberado</b> para crédito/bonificação no Indica+.
                  </span>
                </div>

                <div className="crm-bonus-steps">
                  {[
                    { id: 'pendente', label: '1. Aguardando fechamento' },
                    { id: 'elegivel', label: '2. Bônus liberado' },
                    { id: 'pago', label: '3. Bônus pago' },
                  ].map((s, idx) => {
                    const order = { pendente: 0, elegivel: 1, pago: 2, cancelado: -1 };
                    const active = order[bonusStatus] >= idx;
                    return (
                      <div key={s.id} className={`crm-bonus-step ${active ? 'on' : ''}`}>
                        {s.label}
                      </div>
                    );
                  })}
                </div>

                <div className="crm-grid-2">
                  <div className="field">
                    <label>Quem indicou (Paciente / Indicador)</label>
                    <input
                      className="input"
                      placeholder="Nome completo de quem indicou"
                      value={refName}
                      onChange={(e) => setRefName(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label>Telefone do indicador</label>
                    <input
                      className="input"
                      placeholder="(11) 99999-9999"
                      value={refPhone}
                      onChange={(e) => setRefPhone(formatPhoneBR(e.target.value))}
                      maxLength={15}
                    />
                  </div>
                  <div className="field">
                    <label>Valor do bônus / crédito (R$)</label>
                    <input
                      className="input"
                      inputMode="decimal"
                      value={refBonus}
                      onChange={(e) => setRefBonus(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label>Status atual</label>
                    <div style={{ paddingTop: 8 }}>
                      <span className={`badge ${REFERRAL_BONUS_STATUS[bonusStatus]?.tone || 'b-warn'}`}>
                        {REFERRAL_BONUS_STATUS[bonusStatus]?.label || bonusStatus}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="row between wrap" style={{ gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-xs btn-ghost"
                    onClick={() => onNavigate('/indica-mais')}
                  >
                    Abrir módulo Indica+ <ExternalLink size={12} />
                  </button>
                  <div className="row" style={{ gap: 8 }}>
                    <button type="button" className="btn btn-sm" onClick={() => handleSaveReferral()}>
                      Salvar Indicação
                    </button>
                    {bonusStatus !== 'pago' && (
                      <button
                        type="button"
                        className="btn btn-sm btn-primary"
                        onClick={() => handleSaveReferral('pago')}
                      >
                        <CheckCircle2 size={14} /> Marcar Bônus como Pago
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
