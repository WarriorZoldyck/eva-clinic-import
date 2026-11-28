import React, { useState, useMemo } from 'react';
import { X, AlertTriangle, CheckCircle2, Sparkles, UserPlus, Info } from 'lucide-react';
import { PROCEDURES } from '../../lib/dental';
import { BRL, colorFor, todayISO, uid } from '../../lib/utils';
import { APPT_KINDS } from '../../lib/agenda/constants';
import { evaluateIssues, findFreeSlots, validateAppointment } from '../../lib/agenda/conflicts';
import { isPatientIncomplete } from '../../lib/agenda/model';

export default function AppointmentEditor({
  initial,
  clinics = [],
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
  const [quickMode, setQuickMode] = useState(patients.length === 0);
  const [quickName, setQuickName] = useState('');
  const [quickPhone, setQuickPhone] = useState('');
  const [quickOrigin, setQuickOrigin] = useState('WhatsApp');
  const [quickNotes, setQuickNotes] = useState('');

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

  const selectedPatient = patients.find((p) => p.id === patientId);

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

  const formatPhone = (val) => {
    const digits = String(val || '').replace(/\D/g, '').slice(0, 11);
    if (!digits) return '';
    if (digits.length <= 2) return `(${digits}`;
    if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
    if (digits.length <= 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7, 11)}`;
  };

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
        birth: '',
        email: '',
        gender: 'F',
        insurance: 'Particular',
        address: '',
        createdAt: todayISO(),
        color: colorFor(quickName.trim()),
        tags: ['Pré-cadastro'],
        incompleteRegistration: true,
        quickOrigin,
        quickNotes: quickNotes.trim(),
        anamnesis: {
          allergies: 'Nenhuma',
          conditions: 'Nenhuma',
          medications: 'Nenhum',
          complaint: quickNotes.trim() || procedure,
          updatedAt: todayISO(),
        },
      };
      onCreateQuickPatient(newPt);
      finalPatientId = newPt.id;
    }

    if (!finalPatientId || verdict.blocking.length > 0) return;
    if (verdict.needsOverride && (!authorizeOverbook || !overbookReason.trim())) return;

    const chairObj = chairs.find((c) => c.id === chairId);
    const isOverbook = Boolean(verdict.needsOverride || kind === 'encaixe');
    const combinedNotes =
      quickMode && quickNotes.trim() && !notes.trim() ? quickNotes.trim() : notes;

    onSave({
      ...(initial?.id ? initial : { id: uid('ap'), status: 'agendado', source: access.role }),
      patientId: finalPatientId,
      professionalId,
      chairId,
      clinicId: chairObj?.clinicId || clinics[0]?.id || 'cl_main',
      chair: chairObj?.name || 'Cadeira 1',
      date,
      start,
      duration: Number(duration),
      procedure,
      kind: verdict.needsOverride ? 'encaixe' : kind,
      notes: access.canSeeClinicalNotes ? combinedNotes : initial?.notes || combinedNotes,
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
      <div
        className="modal"
        style={{ maxWidth: 610, maxHeight: '90vh', overflowY: 'auto' }}
        onClick={(e) => e.stopPropagation()}
      >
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

            {/* Paciente (seleção ou pré-cadastro rápido de Lead/Paciente pela Agenda) */}
            <div className="field">
              <div className="row between wrap" style={{ gap: 6 }}>
                <label>Paciente / Lead</label>
                <button
                  type="button"
                  className={`btn btn-xs ${quickMode ? 'btn-ghost' : 'btn-primary'}`}
                  onClick={() => setQuickMode((m) => !m)}
                >
                  <UserPlus size={12} />
                  {quickMode
                    ? 'Selecionar paciente já cadastrado'
                    : '+ Pré-cadastro rápido (Novo Paciente / Lead)'}
                </button>
              </div>

              {quickMode ? (
                <div
                  className="col"
                  style={{
                    gap: 10,
                    padding: 12,
                    borderRadius: 11,
                    background: 'var(--surface-2)',
                    border: '1px solid var(--border-strong)',
                  }}
                >
                  <div className="grid g-2" style={{ gap: 8 }}>
                    <div className="field">
                      <label>Nome completo do paciente/lead *</label>
                      <input
                        type="text"
                        className="input"
                        placeholder="Ex.: Mariana Alves"
                        value={quickName}
                        onChange={(e) => setQuickName(e.target.value)}
                        required
                      />
                    </div>
                    <div className="field">
                      <label>WhatsApp / Telefone *</label>
                      <input
                        type="text"
                        className="input"
                        placeholder="(11) 99999-9999"
                        value={quickPhone}
                        onChange={(e) => setQuickPhone(formatPhone(e.target.value))}
                        required
                      />
                    </div>
                  </div>

                  <div className="grid g-2" style={{ gap: 8 }}>
                    <div className="field">
                      <label>Origem do contato</label>
                      <select
                        className="select"
                        value={quickOrigin}
                        onChange={(e) => setQuickOrigin(e.target.value)}
                      >
                        <option>WhatsApp</option>
                        <option>Indicação</option>
                        <option>Instagram / Google</option>
                        <option>Telefone</option>
                        <option>Recepção / Presencial</option>
                      </select>
                    </div>
                    <div className="field">
                      <label>Informação adicional / queixa inicial</label>
                      <input
                        type="text"
                        className="input"
                        placeholder="Ex.: Convênio Bradesco, sensibilidade..."
                        value={quickNotes}
                        onChange={(e) => setQuickNotes(e.target.value)}
                      />
                    </div>
                  </div>

                  {/* Alerta explícito para quem agenda e para a recepção */}
                  <div
                    className="row"
                    style={{
                      gap: 10,
                      alignItems: 'flex-start',
                      padding: '10px 12px',
                      borderRadius: 9,
                      background: 'rgba(245, 158, 11, 0.12)',
                      border: '1px solid rgba(245, 158, 11, 0.4)',
                      color: 'var(--text)',
                      fontSize: 12,
                      lineHeight: 1.45,
                    }}
                  >
                    <Info size={16} color="#f59e0b" style={{ flexShrink: 0, marginTop: 2 }} />
                    <div>
                      <b style={{ color: '#f59e0b' }}>
                        Pré-cadastro rápido pela Agenda:
                      </b>{' '}
                      este registro reserva o horário imediatamente com os dados básicos.{' '}
                      <b>Quando o paciente chegar na recepção</b>, um alerta ficará visível na consulta lembrando a
                      recepcionista de concluir os dados cadastrais completos (CPF, nascimento, endereço e anamnese) em{' '}
                      <b>Pacientes & Prontuários</b>.
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  <select
                    className="select"
                    value={patientId}
                    onChange={(e) => setPatientId(e.target.value)}
                    required
                  >
                    <option value="">Selecione o paciente...</option>
                    {patients.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} {p.phone ? `· ${p.phone}` : ''}{' '}
                        {isPatientIncomplete(p) ? '⚠ (Cadastro pendente)' : ''}
                      </option>
                    ))}
                  </select>
                  {selectedPatient && isPatientIncomplete(selectedPatient) && (
                    <div className="small" style={{ color: '#f59e0b', marginTop: 4 }}>
                      ⚠ Este paciente foi pré-cadastrado rapidamente. A recepção deverá concluir a ficha dele em{' '}
                      <b>Pacientes & Prontuários</b> na chegada.
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Dentista + Clínica/Cadeira */}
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
                <label>Clínica & Cadeira</label>
                <select
                  className="select"
                  value={chairId}
                  onChange={(e) => setChairId(e.target.value)}
                >
                  {clinics.length > 1
                    ? clinics.map((cl) => (
                        <optgroup key={cl.id} label={cl.name}>
                          {activeChairs
                            .filter((c) => c.clinicId === cl.id)
                            .map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name} {c.room ? `(${c.room})` : ''}
                              </option>
                            ))}
                        </optgroup>
                      ))
                    : activeChairs.map((c) => (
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

            {/* Observação da consulta */}
            <div className="field">
              <label>Observações da consulta / lembrete para a recepção</label>
              <input
                type="text"
                className="input"
                placeholder="Ex.: Confirmar 2h antes, trazer exame panorâmico..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            {/* Validação em tempo real de Conflito Duplo */}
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
