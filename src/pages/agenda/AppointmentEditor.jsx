import React, { useState, useMemo } from 'react';
import { X, AlertTriangle, CheckCircle2, Sparkles, UserPlus } from 'lucide-react';
import { PROCEDURES } from '../../lib/dental';
import { BRL, colorFor, todayISO, uid } from '../../lib/utils';
import { APPT_KINDS } from '../../lib/agenda/constants';
import { evaluateIssues, findFreeSlots, validateAppointment } from '../../lib/agenda/conflicts';

export default function AppointmentEditor({
  initial, // agendamento existente ou rascunho { id?, patientId, professionalId, chairId, date, start, duration, procedure, kind, notes, isOverbook, overbookReason }
  patients,
  professionals,
  chairs,
  appointments,
  blocks,
  access,
  actorName,
  onCreateQuickPatient,
  onSave,
  onClose,
}) {
  const isEditing = Boolean(initial?.id);
  const editableProfs = professionals.filter(
    (p) => p.active !== false && access.canEditDentist(p.id)
  );
  const defaultProf =
    editableProfs.find((p) => p.id === initial?.professionalId) || editableProfs[0];
  const activeChairs = chairs.filter((c) => c.active !== false);

  const [patientId, setPatientId] = useState(initial?.patientId || patients[0]?.id || '');
  const [quickMode, setQuickMode] = useState(false);
  const [quickName, setQuickName] = useState('');
  const [quickPhone, setQuickPhone] = useState('');

  const [professionalId, setProfessionalId] = useState(defaultProf?.id || '');
  const [chairId, setChairId] = useState(
    initial?.chairId || defaultProf?.defaultChairId || activeChairs[0]?.id || ''
  );
  const [kind, setKind] = useState(initial?.kind || 'consulta');
  const [procedure, setProcedure] = useState(initial?.procedure || PROCEDURES[0].name);
  const [date, setDate] = useState(initial?.date || todayISO());
  const [start, setStart] = useState(initial?.start || '09:00');
  const [duration, setDuration] = useState(Number(initial?.duration) || 30);
  const [notes, setNotes] = useState(initial?.notes || '');
  const [authorizeOverbook, setAuthorizeOverbook] = useState(Boolean(initial?.isOverbook));
  const [overbookReason, setOverbookReason] = useState(initial?.overbookReason || '');

  const ctx = useMemo(
    () => ({ appointments, blocks, professionals, chairs, patients }),
    [appointments, blocks, professionals, chairs, patients]
  );

  const candidate = useMemo(
    () => ({
      id: initial?.id || '__new__',
      patientId,
      professionalId,
      chairId,
      date,
      start,
      duration: Number(duration),
    }),
    [initial?.id, patientId, professionalId, chairId, date, start, duration]
  );

  const issues = useMemo(() => validateAppointment(candidate, ctx), [candidate, ctx]);
  const verdict = useMemo(() => evaluateIssues(issues, access), [issues, access]);

  const suggestions = useMemo(() => {
    if (verdict.clean && kind !== 'encaixe') return [];
    return findFreeSlots({
      date,
      professionalId,
      duration: Number(duration),
      preferredChairId: chairId,
      ctx,
      limit: 8,
    });
  }, [verdict.clean, kind, date, professionalId, duration, chairId, ctx]);

  const handleSubmit = (e) => {
    e.preventDefault();

    let finalPatientId = patientId;
    if (quickMode) {
      if (!quickName.trim()) return;
      const newPt = {
        id: uid('pt'),
        name: quickName.trim(),
        phone: quickPhone.trim() || '(11) 90000-0000',
        cpf: '',
        email: '',
        gender: '',
        insurance: 'Particular',
        createdAt: todayISO(),
        color: colorFor(quickName.trim()),
        tags: [],
        anamnesis: { allergies: 'Nenhuma', conditions: 'Nenhuma', medications: 'Nenhum' },
      };
      onCreateQuickPatient(newPt);
      finalPatientId = newPt.id;
    }

    if (!finalPatientId || verdict.blocking.length > 0) return;
    if (verdict.needsOverride && (!authorizeOverbook || !overbookReason.trim())) return;

    const chairObj = chairs.find((c) => c.id === chairId);
    const isOverbook = Boolean(verdict.needsOverride || kind === 'encaixe');

    onSave({
      ...(initial?.id ? initial : { id: uid('ap'), status: 'agendado', source: access.role }),
      patientId: finalPatientId,
      professionalId,
      chairId,
      chair: chairObj?.name || 'Cadeira 1',
      date,
      start,
      duration: Number(duration),
      procedure,
      kind: verdict.needsOverride ? 'encaixe' : kind,
      notes: access.canSeeClinicalNotes ? notes : initial?.notes || notes,
      isOverbook,
      overbookReason: isOverbook ? overbookReason.trim() || 'Encaixe operacional' : '',
      overbookBy: isOverbook ? actorName : null,
    });
  };

  const canSubmit =
    (quickMode ? Boolean(quickName.trim()) : Boolean(patientId)) &&
    verdict.blocking.length === 0 &&
    (!verdict.needsOverride || (authorizeOverbook && Boolean(overbookReason.trim())));

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 580 }} onClick={(e) => e.stopPropagation()}>
        <form onSubmit={handleSubmit}>
          <div className="modal-head">
            <h3>{isEditing ? 'Editar / Reagendar Consulta' : 'Novo Agendamento'}</h3>
            <button type="button" className="btn btn-ghost btn-xs" onClick={onClose}>
              <X size={16} />
            </button>
          </div>

          <div className="modal-body">
            {/* Tipo de atendimento */}
            <div className="seg" style={{ alignSelf: 'flex-start' }}>
              {Object.entries(APPT_KINDS)
                .filter(([k]) => k !== 'encaixe' || access.canOverbook)
                .map(([k, cfg]) => (
                  <button
                    key={k}
                    type="button"
                    className={kind === k ? 'on' : ''}
                    onClick={() => {
                      setKind(k);
                      if (k === 'encaixe') setAuthorizeOverbook(true);
                    }}
                  >
                    {cfg.label}
                  </button>
                ))}
            </div>

            {/* Paciente (seleção ou cadastro rápido pela recepção) */}
            <div className="field">
              <div className="row between">
                <label>Paciente</label>
                <button
                  type="button"
                  className="btn btn-ghost btn-xs"
                  onClick={() => setQuickMode((m) => !m)}
                >
                  <UserPlus size={12} />
                  {quickMode ? 'Selecionar existente' : 'Cadastro rápido'}
                </button>
              </div>

              {quickMode ? (
                <div className="grid g-2">
                  <input
                    type="text"
                    className="input"
                    placeholder="Nome completo do paciente *"
                    value={quickName}
                    onChange={(e) => setQuickName(e.target.value)}
                    required
                  />
                  <input
                    type="text"
                    className="input"
                    placeholder="WhatsApp / Telefone"
                    value={quickPhone}
                    onChange={(e) => setQuickPhone(e.target.value)}
                  />
                </div>
              ) : (
                <select
                  className="select"
                  value={patientId}
                  onChange={(e) => setPatientId(e.target.value)}
                  required
                >
                  <option value="">Selecione o paciente...</option>
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} {p.phone ? `· ${p.phone}` : ''}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* Dentista + Cadeira */}
            <div className="grid g-2">
              <div className="field">
                <label>Agenda do Dentista</label>
                <select
                  className="select"
                  value={professionalId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setProfessionalId(nextId);
                    const nextProf = professionals.find((p) => p.id === nextId);
                    if (!isEditing && nextProf?.defaultChairId) {
                      setChairId(nextProf.defaultChairId);
                    }
                  }}
                >
                  {editableProfs.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.specialty.split('·')[0].trim()})
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label>Cadeira / Consultório</label>
                <select
                  className="select"
                  value={chairId}
                  onChange={(e) => setChairId(e.target.value)}
                >
                  {activeChairs.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} {c.room ? `(${c.room})` : ''}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Procedimento */}
            <div className="field">
              <label>Procedimento</label>
              <select
                className="select"
                value={procedure}
                onChange={(e) => {
                  const name = e.target.value;
                  setProcedure(name);
                  const found = PROCEDURES.find((p) => p.name === name);
                  if (!isEditing && found?.duration) {
                    setDuration(Math.max(15, Math.round(found.duration / 15) * 15));
                  }
                }}
              >
                {PROCEDURES.map((p) => (
                  <option key={p.id} value={p.name}>
                    {p.name} ({p.duration} min{access.canSeeFinancial ? ` · ${BRL(p.price)}` : ''})
                  </option>
                ))}
              </select>
            </div>

            {/* Data, Hora e Duração */}
            <div className="grid" style={{ gridTemplateColumns: '1.2fr 1fr 1fr', gap: 10 }}>
              <div className="field">
                <label>Data</label>
                <input
                  type="date"
                  className="input"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                />
              </div>

              <div className="field">
                <label>Início</label>
                <input
                  type="time"
                  className="input"
                  step={900}
                  value={start}
                  onChange={(e) => setStart(e.target.value)}
                  required
                />
              </div>

              <div className="field">
                <label>Duração</label>
                <select
                  className="select"
                  value={duration}
                  onChange={(e) => setDuration(Number(e.target.value))}
                >
                  {[15, 20, 30, 45, 60, 90, 120].map((m) => (
                    <option key={m} value={m}>
                      {m} min
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Observação */}
            <div className="field">
              <label>Observações de recepção / atendimento</label>
              <input
                type="text"
                className="input"
                placeholder="Ex.: Paciente pediu lembrete 2h antes, trazer radiografia..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            {/* Validação em tempo real de Conflito Duplo (Dentista x Cadeira x Expediente x Bloqueios) */}
            {verdict.clean ? (
              <div
                className="row"
                style={{
                  gap: 8,
                  padding: '9px 12px',
                  borderRadius: 10,
                  background: 'var(--ok-soft)',
                  color: 'var(--ok)',
                  fontSize: 12,
                  fontWeight: 600,
                }}
              >
                <CheckCircle2 size={15} />
                Horário livre na agenda do dentista e na cadeira selecionada.
              </div>
            ) : (
              <div className={`gcal-conflict-box ${verdict.blocking.length ? 'blocking' : ''}`}>
                <div className="row" style={{ gap: 7, fontWeight: 800 }}>
                  <AlertTriangle size={15} />
                  <span>
                    {verdict.blocking.length
                      ? 'Conflito impeditivo detectado'
                      : 'Atenção: conflito de agenda detectado'}
                  </span>
                </div>

                {issues.map((iss, idx) => (
                  <div key={idx} className="small">
                    • {iss.message}
                  </div>
                ))}

                {verdict.needsOverride && (
                  <div style={{ marginTop: 6, display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <label className="row" style={{ gap: 8, cursor: 'pointer', fontWeight: 700 }}>
                      <input
                        type="checkbox"
                        checked={authorizeOverbook}
                        onChange={(e) => setAuthorizeOverbook(e.target.checked)}
                      />
                      <span>Autorizar como ENCAIXE sobreposto (registro auditável)</span>
                    </label>
                    {authorizeOverbook && (
                      <input
                        type="text"
                        className="input"
                        placeholder="Justificativa obrigatória do encaixe (ex.: urgência com dor aguda) *"
                        value={overbookReason}
                        onChange={(e) => setOverbookReason(e.target.value)}
                        required
                      />
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Sugestões automáticas de horários livres */}
            {suggestions.length > 0 && (
              <div className="field">
                <label className="row" style={{ gap: 6 }}>
                  <Sparkles size={13} color="var(--brand)" />
                  Horários livres neste dia para este dentista:
                </label>
                <div className="gcal-slots">
                  {suggestions.map((sl) => {
                    const ch = chairs.find((c) => c.id === sl.chairId);
                    return (
                      <button
                        key={`${sl.start}_${sl.chairId}`}
                        type="button"
                        className="gcal-slot-chip"
                        onClick={() => {
                          setStart(sl.start);
                          setChairId(sl.chairId);
                          setAuthorizeOverbook(false);
                        }}
                      >
                        {sl.start} · {ch?.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="modal-foot">
            <button type="button" className="btn" onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" className="btn btn-primary" disabled={!canSubmit}>
              {isEditing ? 'Salvar Alterações' : verdict.needsOverride ? 'Confirmar Encaixe' : 'Agendar Consulta'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
