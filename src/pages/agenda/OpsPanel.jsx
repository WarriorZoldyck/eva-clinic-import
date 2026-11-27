import React, { useState } from 'react';
import { X, Check, CalendarPlus, Trash2, Plus } from 'lucide-react';
import { fmtDate, todayISO, uid } from '../../lib/utils';
import { PROCEDURES } from '../../lib/dental';

export default function OpsPanel({
  requests,
  waitlist,
  patients,
  professionals,
  appointments,
  onResolveRequest,
  onRescheduleFromRequest,
  onAddWaitlist,
  onRemoveWaitlist,
  onScheduleFromWaitlist,
  onClose,
}) {
  const [tab, setTab] = useState('requests');
  const [wlPatientId, setWlPatientId] = useState(patients[0]?.id || '');
  const [wlProfId, setWlProfId] = useState(professionals[0]?.id || '');
  const [wlProc, setWlProc] = useState(PROCEDURES[0].name);
  const [wlPeriod, setWlPeriod] = useState('Qualquer horário');
  const [wlNotes, setWlNotes] = useState('');

  const pendingRequests = requests.filter((r) => r.status === 'pendente');

  const handleAddWl = (e) => {
    e.preventDefault();
    if (!wlPatientId) return;
    onAddWaitlist({
      id: uid('wl'),
      patientId: wlPatientId,
      professionalId: wlProfId,
      procedure: wlProc,
      preferredPeriod: wlPeriod,
      notes: wlNotes.trim(),
      createdAt: todayISO(),
    });
    setWlNotes('');
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3>Central Operacional da Recepção</h3>
          <button type="button" className="btn btn-ghost btn-xs" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          <div className="seg" style={{ alignSelf: 'flex-start' }}>
            <button
              type="button"
              className={tab === 'requests' ? 'on' : ''}
              onClick={() => setTab('requests')}
            >
              Solicitações de Pacientes ({pendingRequests.length})
            </button>
            <button
              type="button"
              className={tab === 'waitlist' ? 'on' : ''}
              onClick={() => setTab('waitlist')}
            >
              Lista de Espera / Encaixes ({waitlist.length})
            </button>
          </div>

          {tab === 'requests' ? (
            <div className="col" style={{ gap: 10 }}>
              {requests.length === 0 ? (
                <p className="empty">Nenhuma solicitação enviada pelos pacientes.</p>
              ) : (
                requests.map((req) => {
                  const pt = patients.find((p) => p.id === req.patientId);
                  const ap = appointments.find((a) => a.id === req.appointmentId);
                  const isPending = req.status === 'pendente';
                  return (
                    <div
                      key={req.id}
                      className="list-item row between wrap"
                      style={{ background: 'var(--surface-2)', padding: 14, gap: 12 }}
                    >
                      <div>
                        <div className="row" style={{ gap: 8 }}>
                          <b>{pt?.name || 'Paciente'}</b>
                          <span className={`badge ${req.type === 'cancelar' ? 'b-danger' : 'b-warn'}`}>
                            Pedido de {req.type === 'cancelar' ? 'cancelamento' : 'reagendamento'}
                          </span>
                          {!isPending && <span className="badge">{req.status}</span>}
                        </div>
                        <div className="small faint" style={{ marginTop: 4 }}>
                          {ap ? `Consulta atual: ${fmtDate(ap.date)} às ${ap.start} (${ap.procedure})` : 'Consulta vinculada'}
                          {req.preferredDate ? ` · Sugere: ${fmtDate(req.preferredDate)} (${req.preferredPeriod || 'qualquer período'})` : ''}
                        </div>
                        {req.note && <div className="small" style={{ marginTop: 4 }}>“{req.note}”</div>}
                      </div>

                      {isPending && (
                        <div className="row" style={{ gap: 6 }}>
                          {req.type === 'reagendar' && ap && (
                            <button
                              type="button"
                              className="btn btn-primary btn-xs"
                              onClick={() => onRescheduleFromRequest(req, ap)}
                            >
                              <CalendarPlus size={13} /> Reagendar na grade
                            </button>
                          )}
                          {req.type === 'cancelar' && (
                            <button
                              type="button"
                              className="btn btn-danger btn-xs"
                              onClick={() => onResolveRequest(req, 'atendida', true)}
                            >
                              <Check size={13} /> Confirmar cancelamento
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn btn-xs"
                            onClick={() => onResolveRequest(req, 'recusada', false)}
                          >
                            Recusar
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          ) : (
            <div className="col" style={{ gap: 14 }}>
              <form
                onSubmit={handleAddWl}
                className="card"
                style={{ padding: 14, background: 'var(--surface-2)' }}
              >
                <b style={{ fontSize: 13, display: 'block', marginBottom: 10 }}>
                  Adicionar paciente à fila de espera / encaixe
                </b>
                <div className="grid g-2" style={{ gap: 8 }}>
                  <select
                    className="select"
                    value={wlPatientId}
                    onChange={(e) => setWlPatientId(e.target.value)}
                    required
                  >
                    {patients.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                  <select
                    className="select"
                    value={wlProfId}
                    onChange={(e) => setWlProfId(e.target.value)}
                  >
                    {professionals.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                  <select
                    className="select"
                    value={wlProc}
                    onChange={(e) => setWlProc(e.target.value)}
                  >
                    {PROCEDURES.map((pr) => (
                      <option key={pr.id} value={pr.name}>
                        {pr.name}
                      </option>
                    ))}
                  </select>
                  <select
                    className="select"
                    value={wlPeriod}
                    onChange={(e) => setWlPeriod(e.target.value)}
                  >
                    <option>Qualquer horário</option>
                    <option>Manhã</option>
                    <option>Tarde</option>
                    <option>Urgência (assim que vagar)</option>
                  </select>
                </div>
                <div className="row" style={{ gap: 8, marginTop: 8 }}>
                  <input
                    type="text"
                    className="input"
                    placeholder="Observação rápida (ex.: dor aguda, pode vir em 20 min)..."
                    value={wlNotes}
                    onChange={(e) => setWlNotes(e.target.value)}
                  />
                  <button type="submit" className="btn btn-primary btn-sm">
                    <Plus size={14} /> Incluir
                  </button>
                </div>
              </form>

              <div className="col" style={{ gap: 8 }}>
                {waitlist.length === 0 ? (
                  <p className="empty">Fila de espera vazia no momento.</p>
                ) : (
                  waitlist.map((w) => {
                    const pt = patients.find((p) => p.id === w.patientId);
                    const prof = professionals.find((p) => p.id === w.professionalId);
                    return (
                      <div
                        key={w.id}
                        className="list-item row between wrap"
                        style={{ background: 'var(--surface-2)', padding: 12 }}
                      >
                        <div>
                          <b>{pt?.name || 'Paciente'}</b>{' '}
                          <span className="badge b-brand">{w.preferredPeriod}</span>
                          <div className="small faint">
                            Dentista: {prof?.short || 'Qualquer'} · {w.procedure}
                          </div>
                          {w.notes && <div className="small">{w.notes}</div>}
                        </div>
                        <div className="row" style={{ gap: 6 }}>
                          <button
                            type="button"
                            className="btn btn-primary btn-xs"
                            onClick={() => onScheduleFromWaitlist(w)}
                          >
                            <CalendarPlus size={13} /> Agendar / Encaixar
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-xs"
                            onClick={() => onRemoveWaitlist(w.id)}
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
