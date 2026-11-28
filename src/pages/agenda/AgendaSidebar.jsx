import React, { useState, useMemo } from 'react';
import {
  Plus,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  Check,
  CalendarPlus,
  RotateCcw,
  Zap,
  Ban,
  Clock,
  Lock,
  UserPlus,
  Building2,
} from 'lucide-react';
import { todayISO } from '../../lib/utils';
import { WEEKDAYS_LETTER } from '../../lib/agenda/constants';
import { addMonths, monthLabel, monthMatrix, sameMonth } from '../../lib/agenda/time';

export default function AgendaSidebar({
  collapsed,
  currentDate,
  onSelectDate,
  clinics = [],
  professionals,
  chairs,
  visibleDentists,
  onToggleDentist,
  onOnlyDentist,
  visibleChairs,
  onToggleChair,
  onOnlyChair,
  layers,
  onToggleLayer,
  access,
  appointmentDates,
  onCreateAppt,
  onCreateBlock,
  onOpenOps,
  onOpenSettings,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [miniMonth, setMiniMonth] = useState(currentDate);
  const [dentistsOpen, setDentistsOpen] = useState(true);
  const [clinicOpen, setClinicOpen] = useState(true);
  const [profFilter, setProfFilter] = useState('');

  const today = todayISO();
  const displayMonth = sameMonth(miniMonth, currentDate) ? currentDate : miniMonth;
  const days = useMemo(() => monthMatrix(displayMonth), [displayMonth]);

  const allowedDentists = useMemo(
    () =>
      professionals.filter(
        (p) =>
          p.active !== false &&
          access.canViewDentist(p.id) &&
          (!profFilter.trim() ||
            p.name.toLowerCase().includes(profFilter.toLowerCase()) ||
            p.specialty?.toLowerCase().includes(profFilter.toLowerCase()))
      ),
    [professionals, access, profFilter]
  );

  return (
    <aside className={`gcal-sidebar ${collapsed ? 'collapsed' : ''}`}>
      {/* Botão principal + Criar */}
      {(access.canCreate || access.canManageAnyBlock) && (
        <div className="gcal-create-wrap">
          <button
            type="button"
            className="gcal-create-btn"
            onClick={() => setMenuOpen((o) => !o)}
          >
            <Plus size={20} color="var(--brand)" />
            <span>Criar</span>
            <ChevronDown size={15} color="var(--text-3)" />
          </button>

          {menuOpen && (
            <>
              <div
                style={{ position: 'fixed', inset: 0, zIndex: 35 }}
                onClick={() => setMenuOpen(false)}
              />
              <div className="gcal-create-menu">
                {access.canCreate && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onCreateAppt({ kind: 'consulta' });
                      }}
                    >
                      <CalendarPlus size={15} color="var(--brand)" />
                      Nova consulta
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onCreateAppt({ kind: 'retorno' });
                      }}
                    >
                      <RotateCcw size={15} color="#60a5fa" />
                      Agendar retorno
                    </button>
                    {access.canOverbook && (
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          onCreateAppt({ kind: 'encaixe', isOverbook: true });
                        }}
                      >
                        <Zap size={15} color="#f59e0b" />
                        Encaixe autorizado
                      </button>
                    )}
                  </>
                )}
                {access.canManageAnyBlock && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onCreateBlock();
                    }}
                  >
                    <Ban size={15} color="#a855f7" />
                    Bloqueio / Folga / Feriado
                  </button>
                )}
                {access.canManageRequests && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenOps();
                    }}
                  >
                    <Clock size={15} color="#10b981" />
                    Lista de espera / Pedidos
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* Mini Calendário Mensal */}
      <div className="gcal-mini">
        <div className="gcal-mini-head">
          <span>{monthLabel(displayMonth)}</span>
          <div className="row" style={{ gap: 2 }}>
            <button
              type="button"
              className="gcal-icon-btn"
              style={{ width: 26, height: 26 }}
              onClick={() => setMiniMonth(addMonths(displayMonth, -1))}
              title="Mês anterior"
            >
              <ChevronLeft size={15} />
            </button>
            <button
              type="button"
              className="gcal-icon-btn"
              style={{ width: 26, height: 26 }}
              onClick={() => setMiniMonth(addMonths(displayMonth, 1))}
              title="Próximo mês"
            >
              <ChevronRight size={15} />
            </button>
          </div>
        </div>

        <div className="gcal-mini-grid">
          {WEEKDAYS_LETTER.map((l, idx) => (
            <div key={idx} className="gcal-mini-wd">
              {l}
            </div>
          ))}
          {days.map((iso) => {
            const dNum = Number(iso.slice(8, 10));
            const isOut = !sameMonth(iso, displayMonth);
            const isToday = iso === today;
            const isSel = iso === currentDate && !isToday;
            const hasAppts = appointmentDates.has(iso);
            return (
              <button
                key={iso}
                type="button"
                className={`gcal-mini-day ${isOut ? 'outside' : ''} ${isToday ? 'today' : ''} ${isSel ? 'selected' : ''} ${hasAppts ? 'has-appts' : ''}`}
                onClick={() => {
                  setMiniMonth(iso);
                  onSelectDate(iso);
                }}
              >
                {dNum}
              </button>
            );
          })}
        </div>
      </div>

      {/* Agendas dos Dentistas */}
      <div>
        <div className="gcal-sec-head" onClick={() => setDentistsOpen((o) => !o)}>
          <span>Agendas dos Dentistas</span>
          <div className="row" style={{ gap: 4 }}>
            {access.canManageSettings && (
              <button
                type="button"
                className="gcal-icon-btn"
                style={{ width: 22, height: 22 }}
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenSettings?.('hours', true);
                }}
                title="Cadastrar novo dentista"
              >
                <Plus size={14} />
              </button>
            )}
            {dentistsOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          </div>
        </div>

        {dentistsOpen && (
          <div className="gcal-cal-list">
            {professionals.length > 3 && (
              <input
                type="text"
                className="input"
                style={{ padding: '6px 10px', fontSize: 11.5, marginBottom: 4 }}
                placeholder="Filtrar dentista..."
                value={profFilter}
                onChange={(e) => setProfFilter(e.target.value)}
              />
            )}

            {allowedDentists.map((prof) => {
              const checked = visibleDentists.includes(prof.id);
              const editable = access.canEditDentist(prof.id);
              return (
                <div
                  key={prof.id}
                  className="gcal-cal-item"
                  onClick={() => onToggleDentist(prof.id)}
                >
                  <span
                    className={`gcal-check ${checked ? 'on' : ''}`}
                    style={{ '--c': prof.color }}
                  >
                    {checked && <Check size={11} strokeWidth={3} />}
                  </span>
                  <div className="gcal-cal-meta">
                    <b>
                      {prof.short || prof.name}{' '}
                      {!editable && (
                        <Lock
                          size={10}
                          style={{ display: 'inline', verticalAlign: 'middle', opacity: 0.65 }}
                          title="Somente leitura para seu perfil"
                        />
                      )}
                    </b>
                    <small>{prof.specialty}</small>
                  </div>
                  <button
                    type="button"
                    className="gcal-only-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOnlyDentist(prof.id);
                    }}
                    title="Ver somente a agenda deste dentista"
                  >
                    Só
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Clínicas & Cadeiras (Hierarquia Clínica -> Cadeiras) */}
      {access.canViewClinic && (
        <div>
          <div className="gcal-sec-head" onClick={() => setClinicOpen((o) => !o)}>
            <span>Clínicas & Cadeiras</span>
            <div className="row" style={{ gap: 4 }}>
              {access.canManageSettings && (
                <button
                  type="button"
                  className="gcal-icon-btn"
                  style={{ width: 22, height: 22 }}
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenSettings?.('clinics', true);
                  }}
                  title="Cadastrar clínica ou adicionar cadeiras"
                >
                  <Plus size={14} />
                </button>
              )}
              {clinicOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
            </div>
          </div>

          {clinicOpen && (
            <div className="gcal-cal-list">
              {clinics.map((cl) => {
                const clChairs = chairs.filter(
                  (c) => c.active !== false && c.clinicId === cl.id
                );
                return (
                  <div key={cl.id} style={{ marginBottom: 6 }}>
                    <div
                      className="row between"
                      style={{
                        padding: '4px 6px 2px',
                        fontSize: 11,
                        fontWeight: 700,
                        color: 'var(--text-2)',
                      }}
                    >
                      <span className="row" style={{ gap: 5 }}>
                        <Building2 size={12} color={cl.color || 'var(--brand)'} />
                        {cl.name}
                      </span>
                      <span className="faint" style={{ fontSize: 10 }}>
                        {clChairs.length} {clChairs.length === 1 ? 'cadeira' : 'cadeiras'}
                      </span>
                    </div>

                    {clChairs.map((ch) => {
                      const checked = visibleChairs.includes(ch.id);
                      return (
                        <div
                          key={ch.id}
                          className="gcal-cal-item"
                          style={{ paddingLeft: 14 }}
                          onClick={() => onToggleChair(ch.id)}
                        >
                          <span
                            className={`gcal-check ${checked ? 'on' : ''}`}
                            style={{ '--c': ch.color || '#0ea5e9' }}
                          >
                            {checked && <Check size={11} strokeWidth={3} />}
                          </span>
                          <div className="gcal-cal-meta">
                            <b>{ch.name}</b>
                            <small>{ch.room || 'Consultório'}</small>
                          </div>
                          <button
                            type="button"
                            className="gcal-only-btn"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOnlyChair(ch.id);
                            }}
                          >
                            Só
                          </button>
                        </div>
                      );
                    })}
                  </div>
                );
              })}

              {/* Camadas extras */}
              <div
                className="gcal-cal-item"
                onClick={() => onToggleLayer('blocks')}
              >
                <span
                  className={`gcal-check ${layers.blocks ? 'on' : ''}`}
                  style={{ '--c': '#a855f7' }}
                >
                  {layers.blocks && <Check size={11} strokeWidth={3} />}
                </span>
                <div className="gcal-cal-meta">
                  <b>Bloqueios, Folgas & Feriados</b>
                  <small>Ausências e manutenção</small>
                </div>
              </div>

              <div
                className="gcal-cal-item"
                onClick={() => onToggleLayer('cancelled')}
              >
                <span
                  className={`gcal-check ${layers.cancelled ? 'on' : ''}`}
                  style={{ '--c': '#94a3b8' }}
                >
                  {layers.cancelled && <Check size={11} strokeWidth={3} />}
                </span>
                <div className="gcal-cal-meta">
                  <b>Cancelados & Faltas</b>
                  <small>Exibir horários liberados</small>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Atalho direto para cadastrar/convidar Recepção e Equipe */}
      {access.canManageSettings && (
        <div style={{ marginTop: 'auto', paddingTop: 8, borderTop: '1px solid var(--border)' }}>
          <button
            type="button"
            className="btn btn-sm"
            style={{ width: '100%', justifyContent: 'center', gap: 6, fontSize: 12 }}
            onClick={() => onOpenSettings?.('staff', false)}
          >
            <UserPlus size={14} color="var(--brand)" />
            Convidar Recepção / Equipe
          </button>
        </div>
      )}
    </aside>
  );
}
