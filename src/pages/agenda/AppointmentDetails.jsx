import React, { useState } from 'react';
import {
  X,
  Edit3,
  RotateCcw,
  MessageCircle,
  ArrowRight,
  Ban,
  UserX,
  Trash2,
  History,
} from 'lucide-react';
import { addDays, fmtDate } from '../../lib/utils';
import {
  AGENDA_STATUS,
  APPT_KINDS,
  nextStatus,
  STATUS_ACTION_LABEL,
  STATUS_FLOW,
} from '../../lib/agenda/constants';
import { apptRange, minToTime } from '../../lib/agenda/time';
import { resolveChairId } from '../../lib/agenda/model';

export default function AppointmentDetails({
  appt,
  patient,
  professional,
  chairs,
  access,
  onSetStatus,
  onEdit,
  onScheduleReturn,
  onOpenRecord,
  onWhatsApp,
  onDelete,
  onClose,
}) {
  const [showHistory, setShowHistory] = useState(false);

  const [, endMin] = apptRange(appt);
  const chairObj = chairs.find((c) => c.id === resolveChairId(appt, chairs));
  const next = nextStatus(appt.status);
  const canAdvance = next && access.canSetStatus(appt, next);
  const flowIdx = STATUS_FLOW.indexOf(appt.status);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 560 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div className="row" style={{ gap: 8 }}>
            <h3>Detalhes do Atendimento</h3>
            <span
              className="gcal-status-pill"
              style={{
                '--sc': AGENDA_STATUS[appt.status]?.color || '#60a5fa',
                fontSize: 11,
                padding: '3px 9px',
              }}
            >
              {AGENDA_STATUS[appt.status]?.label || appt.status}
            </span>
            {(appt.kind === 'encaixe' || appt.isOverbook) && (
              <span className="gcal-overbook-pill" style={{ fontSize: 10 }}>
                ENCAIXE
              </span>
            )}
          </div>
          <button type="button" className="btn btn-ghost btn-xs" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          {/* Card do paciente */}
          <div className="list-item" style={{ background: 'var(--surface-2)', padding: 12 }}>
            <div className="avatar" style={{ background: patient?.color || 'var(--brand)' }}>
              {(patient?.name || 'PA').slice(0, 2).toUpperCase()}
            </div>
            <div className="grow">
              <h4 style={{ fontSize: 15 }}>{patient?.name || 'Paciente'}</h4>
              <span className="small faint">
                Tel: {patient?.phone || '—'} · Convênio: {patient?.insurance || 'Particular'}
              </span>
            </div>
            {access.canOpenRecord && patient && (
              <button type="button" className="btn btn-sm btn-primary" onClick={() => onOpenRecord(patient.id)}>
                Prontuário →
              </button>
            )}
          </div>

          {/* Resumo cruzado: Dentista x Cadeira x Horário x Procedimento */}
          <div className="grid g-2">
            <div className="field">
              <label>Dentista Responsável</label>
              <div className="row" style={{ gap: 6 }}>
                <span
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: '50%',
                    background: professional?.color || 'var(--brand)',
                  }}
                />
                <b>{professional?.name || '—'}</b>
              </div>
            </div>
            <div className="field">
              <label>Cadeira / Consultório</label>
              <b>
                {chairObj?.name || appt.chair} {chairObj?.room ? `· ${chairObj.room}` : ''}
              </b>
            </div>
            <div className="field">
              <label>Data & Horário</label>
              <b>
                {fmtDate(appt.date)} · {appt.start} às {minToTime(endMin)} ({appt.duration} min)
              </b>
            </div>
            <div className="field">
              <label>Procedimento ({APPT_KINDS[appt.kind]?.label || 'Consulta'})</label>
              <b>{appt.procedure}</b>
            </div>
          </div>

          {appt.notes && (
            <div className="field">
              <label>Observações</label>
              <div className="small" style={{ padding: '8px 10px', borderRadius: 8, background: 'var(--surface-2)' }}>
                {appt.notes}
              </div>
            </div>
          )}

          {appt.isOverbook && (
            <div className="gcal-conflict-box">
              <div className="small">
                <b>Encaixe auditado:</b> {appt.overbookReason || 'Sem justificativa informada'}
                {appt.overbookBy ? ` · Autorizado por ${appt.overbookBy}` : ''}
              </div>
            </div>
          )}

          {/* Fluxo Clínico de Status */}
          <div className="field">
            <label>Fluxo Clínico de Atendimento</label>
            <div className="gcal-stepper">
              {STATUS_FLOW.map((st, idx) => {
                const isCurrent = appt.status === st;
                const isDone = flowIdx > idx;
                const allowed = access.canSetStatus(appt, st);
                return (
                  <button
                    key={st}
                    type="button"
                    disabled={!allowed}
                    className={`gcal-step ${isCurrent ? 'active' : ''} ${isDone ? 'done' : ''}`}
                    onClick={() => onSetStatus(appt, st)}
                  >
                    {AGENDA_STATUS[st].label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Botão principal de próxima etapa + ações secundárias */}
          <div className="row wrap" style={{ gap: 8 }}>
            {canAdvance && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => onSetStatus(appt, next)}
              >
                {STATUS_ACTION_LABEL[next]} <ArrowRight size={14} />
              </button>
            )}

            {access.canEdit(appt) && (
              <button type="button" className="btn btn-sm" onClick={() => onEdit(appt)}>
                <Edit3 size={14} /> Reagendar / Editar
              </button>
            )}

            {access.canCreate && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() =>
                  onScheduleReturn({
                    patientId: appt.patientId,
                    professionalId: appt.professionalId,
                    chairId: chairObj?.id,
                    date: addDays(appt.date, 30),
                    start: appt.start,
                    duration: 30,
                    procedure: 'Avaliação e diagnóstico',
                    kind: 'retorno',
                  })
                }
              >
                <RotateCcw size={14} /> Agendar retorno
              </button>
            )}

            <button type="button" className="btn btn-sm" onClick={() => onWhatsApp(patient)}>
              <MessageCircle size={14} color="var(--brand)" /> WhatsApp
            </button>
          </div>

          {/* Exceções: Falta / Cancelamento / Exclusão */}
          <div className="row between wrap" style={{ borderTop: '1px solid var(--border)', paddingTop: 12 }}>
            <div className="row" style={{ gap: 6 }}>
              {access.canCancel(appt) && appt.status !== 'faltou' && (
                <button
                  type="button"
                  className="btn btn-xs"
                  onClick={() => onSetStatus(appt, 'faltou')}
                >
                  <UserX size={13} /> Marcar falta
                </button>
              )}
              {access.canCancel(appt) && appt.status !== 'cancelado' && (
                <button
                  type="button"
                  className="btn btn-danger btn-xs"
                  onClick={() => onSetStatus(appt, 'cancelado')}
                >
                  <Ban size={13} /> Cancelar consulta
                </button>
              )}
              {access.canDelete && (
                <button
                  type="button"
                  className="btn btn-ghost btn-xs"
                  style={{ color: 'var(--danger)' }}
                  onClick={() => onDelete(appt.id)}
                  title="Excluir registro permanentemente (somente Admin)"
                >
                  <Trash2 size={13} />
                </button>
              )}
            </div>

            {appt.statusHistory?.length > 0 && (
              <button
                type="button"
                className="btn btn-ghost btn-xs"
                onClick={() => setShowHistory((s) => !s)}
              >
                <History size={13} /> Histórico ({appt.statusHistory.length})
              </button>
            )}
          </div>

          {showHistory && appt.statusHistory?.length > 0 && (
            <div className="col" style={{ gap: 4, fontSize: 11.5, color: 'var(--text-2)' }}>
              {appt.statusHistory.map((h, i) => (
                <div key={i}>
                  • {AGENDA_STATUS[h.from]?.label || h.from} → <b>{AGENDA_STATUS[h.to]?.label || h.to}</b> por{' '}
                  {h.by} ({new Date(h.at).toLocaleString('pt-BR')})
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
