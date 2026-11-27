import React, { useState } from 'react';
import { X, Trash2 } from 'lucide-react';
import { todayISO, uid } from '../../lib/utils';
import { BLOCK_KINDS, BLOCK_SCOPES } from '../../lib/agenda/constants';

export default function BlockEditor({
  initial,
  professionals,
  chairs,
  access,
  defaultDate,
  onSave,
  onDelete,
  onClose,
}) {
  const allowedScopes = Object.entries(BLOCK_SCOPES).filter(([sc]) => {
    if (sc === 'clinic') return access.isAdmin;
    if (sc === 'chair') return access.isAdmin || access.isReception;
    return true;
  });

  const editableProfs = professionals.filter((p) =>
    access.canManageBlocks('dentist', p.id)
  );

  const [scope, setScope] = useState(
    initial?.scope || (access.isDentist ? 'dentist' : allowedScopes[0]?.[0] || 'dentist')
  );
  const [kind, setKind] = useState(initial?.kind || 'bloqueio');
  const [professionalId, setProfessionalId] = useState(
    initial?.professionalId || editableProfs[0]?.id || professionals[0]?.id || ''
  );
  const [chairId, setChairId] = useState(initial?.chairId || chairs[0]?.id || '');
  const [date, setDate] = useState(initial?.date || defaultDate || todayISO());
  const [allDay, setAllDay] = useState(Boolean(initial?.allDay));
  const [start, setStart] = useState(initial?.start || '12:00');
  const [end, setEnd] = useState(initial?.end || '13:30');
  const [recurring, setRecurring] = useState(initial?.recurring || 'none');
  const [reason, setReason] = useState(initial?.reason || '');

  const canSave = access.canManageBlocks(scope, professionalId) && Boolean(reason.trim());

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!canSave) return;
    onSave({
      id: initial?.id || uid('blk'),
      scope,
      kind,
      professionalId: scope === 'dentist' ? professionalId : null,
      chairId: scope === 'chair' ? chairId : null,
      date,
      allDay,
      start,
      end,
      recurring,
      reason: reason.trim(),
    });
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 500 }} onClick={(e) => e.stopPropagation()}>
        <form onSubmit={handleSubmit}>
          <div className="modal-head">
            <h3>{initial?.id ? 'Editar Bloqueio' : 'Novo Bloqueio / Folga / Feriado'}</h3>
            <button type="button" className="btn btn-ghost btn-xs" onClick={onClose}>
              <X size={16} />
            </button>
          </div>

          <div className="modal-body">
            <div className="grid g-2">
              <div className="field">
                <label>Escopo do Bloqueio</label>
                <select
                  className="select"
                  value={scope}
                  onChange={(e) => setScope(e.target.value)}
                >
                  {allowedScopes.map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label>Tipo</label>
                <select
                  className="select"
                  value={kind}
                  onChange={(e) => {
                    const k = e.target.value;
                    setKind(k);
                    if (k === 'feriado') {
                      setAllDay(true);
                      if (access.isAdmin) setScope('clinic');
                    }
                  }}
                >
                  {Object.entries(BLOCK_KINDS).map(([k, cfg]) => (
                    <option key={k} value={k}>
                      {cfg.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {scope === 'dentist' && (
              <div className="field">
                <label>Dentista</label>
                <select
                  className="select"
                  value={professionalId}
                  onChange={(e) => setProfessionalId(e.target.value)}
                >
                  {editableProfs.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {scope === 'chair' && (
              <div className="field">
                <label>Cadeira / Consultório</label>
                <select
                  className="select"
                  value={chairId}
                  onChange={(e) => setChairId(e.target.value)}
                >
                  {chairs.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.room})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="field">
              <label>Motivo / Descrição *</label>
              <input
                type="text"
                className="input"
                placeholder="Ex.: Feriado Nacional, Congresso, Horário de almoço..."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                required
              />
            </div>

            <div className="grid g-2">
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
                <label>Repetição</label>
                <select
                  className="select"
                  value={recurring}
                  onChange={(e) => setRecurring(e.target.value)}
                >
                  <option value="none">Apenas nesta data</option>
                  <option value="weekly">Toda semana neste dia</option>
                </select>
              </div>
            </div>

            <label className="row" style={{ gap: 8, cursor: 'pointer', fontSize: 13 }}>
              <input
                type="checkbox"
                checked={allDay}
                onChange={(e) => setAllDay(e.target.checked)}
              />
              <span>Dia inteiro</span>
            </label>

            {!allDay && (
              <div className="grid g-2">
                <div className="field">
                  <label>Início</label>
                  <input
                    type="time"
                    className="input"
                    value={start}
                    onChange={(e) => setStart(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>Fim</label>
                  <input
                    type="time"
                    className="input"
                    value={end}
                    onChange={(e) => setEnd(e.target.value)}
                  />
                </div>
              </div>
            )}
          </div>

          <div className="modal-foot">
            {initial?.id && canSave && (
              <button
                type="button"
                className="btn btn-danger"
                style={{ marginRight: 'auto' }}
                onClick={() => onDelete(initial.id)}
              >
                <Trash2 size={14} /> Remover
              </button>
            )}
            <button type="button" className="btn" onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" className="btn btn-primary" disabled={!canSave}>
              Salvar Bloqueio
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
