import React, { useState, useMemo } from 'react';
import { Calendar, CheckCircle2, Clock, Sparkles, Send } from 'lucide-react';
import { addDays, fmtDate, todayISO, uid } from '../../lib/utils';
import { PROCEDURES } from '../../lib/dental';
import { AGENDA_STATUS, INACTIVE_STATUSES } from '../../lib/agenda/constants';
import { findFreeSlots } from '../../lib/agenda/conflicts';
import { hoursUntil, nowMinutes } from '../../lib/agenda/time';

export default function PatientPortal({
  patient,
  appointments,
  requests,
  professionals,
  chairs,
  blocks,
  patientRules,
  onConfirmPresence,
  onSubmitRequest,
  onBookOnline,
}) {
  const today = todayISO();

  // Somente os agendamentos do próprio paciente! Nenhum dado de terceiros ou bloqueio interno é exposto.
  const ownAppointments = useMemo(
    () =>
      appointments
        .filter((a) => a.patientId === patient?.id)
        .sort((a, b) => `${b.date} ${b.start}`.localeCompare(`${a.date} ${a.start}`)),
    [appointments, patient?.id]
  );

  const ownRequests = useMemo(
    () => requests.filter((r) => r.patientId === patient?.id),
    [requests, patient?.id]
  );

  // Formulário de solicitação de alteração/cancelamento
  const [reqTarget, setReqTarget] = useState(null);
  const [reqType, setReqType] = useState('reagendar');
  const [reqDate, setReqDate] = useState(addDays(today, 2));
  const [reqPeriod, setReqPeriod] = useState('Manhã');
  const [reqNote, setReqNote] = useState('');

  // Autoagendamento online em horários livres
  const [bookProfId, setBookProfId] = useState(professionals[0]?.id || '');
  const [bookProc, setBookProc] = useState(PROCEDURES[0].name);
  const [bookDate, setBookDate] = useState(addDays(today, 1));

  const freeSlots = useMemo(() => {
    if (!patientRules.onlineBooking || !bookProfId) return [];
    const procObj = PROCEDURES.find((p) => p.name === bookProc);
    const dur = Math.max(30, Math.round((procObj?.duration || 30) / 15) * 15);
    return findFreeSlots({
      date: bookDate,
      professionalId: bookProfId,
      duration: dur,
      ctx: { appointments, blocks, professionals, chairs, patients: [] },
      limit: 12,
      notBefore: bookDate === today ? nowMinutes() + 60 : null,
    });
  }, [patientRules.onlineBooking, bookProfId, bookProc, bookDate, appointments, blocks, professionals, chairs, today]);

  if (!patient) {
    return (
      <div style={{ padding: 32 }}>
        <p className="empty">Selecione um paciente no topo para visualizar o Portal do Paciente.</p>
      </div>
    );
  }

  return (
    <div style={{ padding: 24, overflowY: 'auto', flex: 1 }}>
      <div className="row between wrap mb" style={{ gap: 12 }}>
        <div>
          <span className="badge b-brand">Área Restrita do Paciente</span>
          <h2 style={{ fontSize: 21, marginTop: 6 }}>Olá, {patient.name.split(' ')[0]}!</h2>
          <p className="small faint">
            Aqui você acompanha exclusivamente as suas consultas odontológicas com total privacidade.
          </p>
        </div>
      </div>

      <div className="grid g-2" style={{ alignItems: 'start' }}>
        {/* Coluna 1: Minhas Consultas */}
        <div className="card" style={{ padding: 18 }}>
          <h3 style={{ fontSize: 15, marginBottom: 12 }}>
            <Calendar size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
            Meus Agendamentos ({ownAppointments.length})
          </h3>

          <div className="col" style={{ gap: 10 }}>
            {ownAppointments.length === 0 ? (
              <p className="empty">Você ainda não possui consultas agendadas.</p>
            ) : (
              ownAppointments.map((ap) => {
                const prof = professionals.find((p) => p.id === ap.professionalId);
                const st = AGENDA_STATUS[ap.status] || AGENDA_STATUS.agendado;
                const hrs = hoursUntil(ap.date, ap.start);
                const isFuture = hrs > 0 && !INACTIVE_STATUSES.has(ap.status) && ap.status !== 'concluido';
                const meetsNotice = hrs >= (patientRules.minNoticeHours || 0);

                return (
                  <div
                    key={ap.id}
                    className="list-item col"
                    style={{ background: 'var(--surface-2)', padding: 14, alignItems: 'stretch', gap: 8 }}
                  >
                    <div className="row between">
                      <b>
                        {fmtDate(ap.date)} às {ap.start}
                      </b>
                      <span className="gcal-status-pill" style={{ '--sc': st.color }}>
                        {st.label}
                      </span>
                    </div>
                    <div className="small">
                      {ap.procedure} · <b>{prof?.name || 'Cirurgião-Dentista'}</b>
                    </div>

                    {isFuture && (
                      <div className="row wrap" style={{ gap: 6, marginTop: 4 }}>
                        {patientRules.confirm && ap.status === 'agendado' && (
                          <button
                            type="button"
                            className="btn btn-primary btn-xs"
                            onClick={() => onConfirmPresence(ap)}
                          >
                            <CheckCircle2 size={13} /> Confirmar minha presença
                          </button>
                        )}

                        {patientRules.requestChange && meetsNotice && (
                          <button
                            type="button"
                            className="btn btn-xs"
                            onClick={() => {
                              setReqTarget(ap);
                              setReqType('reagendar');
                            }}
                          >
                            Solicitar reagendamento / cancelamento
                          </button>
                        )}

                        {patientRules.requestChange && !meetsNotice && (
                          <span className="small faint">
                            Alterações online exigem {patientRules.minNoticeHours}h de antecedência. Fale com a recepção.
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {reqTarget && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onSubmitRequest({
                  id: uid('req'),
                  patientId: patient.id,
                  appointmentId: reqTarget.id,
                  type: reqType,
                  preferredDate: reqType === 'reagendar' ? reqDate : null,
                  preferredPeriod: reqType === 'reagendar' ? reqPeriod : null,
                  note: reqNote.trim(),
                  status: 'pendente',
                  createdAt: new Date().toISOString(),
                });
                setReqTarget(null);
                setReqNote('');
              }}
              style={{ marginTop: 14, padding: 14, borderRadius: 12, border: '1px solid var(--border-strong)' }}
            >
              <b style={{ fontSize: 13, display: 'block', marginBottom: 8 }}>
                Solicitação para a consulta de {fmtDate(reqTarget.date)} às {reqTarget.start}
              </b>
              <div className="grid g-2" style={{ gap: 8 }}>
                <select className="select" value={reqType} onChange={(e) => setReqType(e.target.value)}>
                  <option value="reagendar">Solicitar reagendamento</option>
                  <option value="cancelar">Solicitar cancelamento</option>
                </select>
                {reqType === 'reagendar' && (
                  <input
                    type="date"
                    className="input"
                    min={today}
                    value={reqDate}
                    onChange={(e) => setReqDate(e.target.value)}
                  />
                )}
              </div>
              {reqType === 'reagendar' && (
                <select
                  className="select"
                  style={{ marginTop: 8 }}
                  value={reqPeriod}
                  onChange={(e) => setReqPeriod(e.target.value)}
                >
                  <option>Manhã</option>
                  <option>Tarde</option>
                  <option>Qualquer período</option>
                </select>
              )}
              <input
                type="text"
                className="input"
                style={{ marginTop: 8 }}
                placeholder="Motivo ou observação para a recepção..."
                value={reqNote}
                onChange={(e) => setReqNote(e.target.value)}
              />
              <div className="row" style={{ gap: 8, marginTop: 10, justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-xs" onClick={() => setReqTarget(null)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary btn-xs">
                  <Send size={12} /> Enviar à Recepção
                </button>
              </div>
            </form>
          )}

          {ownRequests.length > 0 && (
            <div style={{ marginTop: 14 }}>
              <b className="small">Minhas solicitações recentes:</b>
              {ownRequests.map((r) => (
                <div key={r.id} className="small faint" style={{ marginTop: 4 }}>
                  • Pedido de {r.type} — Status: <b>{r.status}</b>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Coluna 2: Agendamento Online em Horários Disponíveis */}
        <div className="card" style={{ padding: 18 }}>
          <h3 style={{ fontSize: 15, marginBottom: 12 }}>
            <Sparkles size={16} color="var(--brand)" style={{ verticalAlign: 'middle', marginRight: 6 }} />
            Agendar Nova Consulta Online
          </h3>

          {!patientRules.onlineBooking ? (
            <p className="small faint">
              O autoagendamento online está desativado pela clínica no momento. Entre em contato com nossa recepção.
            </p>
          ) : (
            <div className="col" style={{ gap: 12 }}>
              <div className="field">
                <label>Profissional</label>
                <select
                  className="select"
                  value={bookProfId}
                  onChange={(e) => setBookProfId(e.target.value)}
                >
                  {professionals
                    .filter((p) => p.active !== false)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} — {p.specialty}
                      </option>
                    ))}
                </select>
              </div>

              <div className="grid g-2">
                <div className="field">
                  <label>Motivo / Avaliação</label>
                  <select
                    className="select"
                    value={bookProc}
                    onChange={(e) => setBookProc(e.target.value)}
                  >
                    {PROCEDURES.slice(0, 6).map((pr) => (
                      <option key={pr.id} value={pr.name}>
                        {pr.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label>Data desejada</label>
                  <input
                    type="date"
                    className="input"
                    min={today}
                    value={bookDate}
                    onChange={(e) => setBookDate(e.target.value)}
                  />
                </div>
              </div>

              <div className="field">
                <label>
                  <Clock size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                  Horários livres em {fmtDate(bookDate)}:
                </label>
                {freeSlots.length === 0 ? (
                  <p className="small faint">
                    Não há horários livres nesta data para este profissional. Tente outra data.
                  </p>
                ) : (
                  <div className="gcal-slots">
                    {freeSlots.map((sl) => (
                      <button
                        key={sl.start}
                        type="button"
                        className="gcal-slot-chip"
                        onClick={() => {
                          const procObj = PROCEDURES.find((p) => p.name === bookProc);
                          const dur = Math.max(30, Math.round((procObj?.duration || 30) / 15) * 15);
                          const chairObj = chairs.find((c) => c.id === sl.chairId);
                          onBookOnline({
                            id: uid('ap'),
                            patientId: patient.id,
                            professionalId: bookProfId,
                            chairId: sl.chairId,
                            chair: chairObj?.name || 'Cadeira 1',
                            date: bookDate,
                            start: sl.start,
                            duration: dur,
                            procedure: bookProc,
                            kind: 'consulta',
                            status: 'agendado',
                            source: 'patient_portal',
                            notes: 'Agendado pelo Portal do Paciente',
                          });
                        }}
                      >
                        {sl.start}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
