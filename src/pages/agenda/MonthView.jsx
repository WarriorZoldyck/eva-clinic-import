import React, { useMemo } from 'react';
import { todayISO } from '../../lib/utils';
import { BLOCK_KINDS, WEEKDAYS_SHORT } from '../../lib/agenda/constants';
import { blocksOnDate } from '../../lib/agenda/conflicts';
import { monthMatrix, sameMonth } from '../../lib/agenda/time';

export default function MonthView({
  currentDate,
  appointments,
  blocks,
  showBlocks,
  professionals,
  patients,
  onSelectDay,
  onSelectAppt,
  onCreateOnDay,
}) {
  const today = todayISO();
  const days = useMemo(() => monthMatrix(currentDate), [currentDate]);

  return (
    <div className="gcal-month">
      <div className="gcal-month-head">
        {WEEKDAYS_SHORT.map((w) => (
          <div key={w}>{w}</div>
        ))}
      </div>

      <div className="gcal-month-grid">
        {days.map((iso) => {
          const isOut = !sameMonth(iso, currentDate);
          const isToday = iso === today;
          const dNum = Number(iso.slice(8, 10));
          const dayAppts = appointments
            .filter((a) => a.date === iso)
            .sort((a, b) => a.start.localeCompare(b.start));
          const dayBlocks = showBlocks ? blocksOnDate(blocks, iso) : [];

          return (
            <div
              key={iso}
              className={`gcal-month-cell ${isOut ? 'outside' : ''}`}
              onClick={() => onCreateOnDay(iso)}
            >
              <button
                type="button"
                className={`gcal-month-num ${isToday ? 'today' : ''}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectDay(iso);
                }}
                title="Abrir dia"
              >
                {dNum}
              </button>

              {dayBlocks.slice(0, 1).map((b) => (
                <div
                  key={b.id}
                  className="gcal-month-chip"
                  style={{ '--c': BLOCK_KINDS[b.kind]?.color || '#a855f7' }}
                >
                  <i />
                  <span>{b.reason}</span>
                </div>
              ))}

              {dayAppts.slice(0, 3).map((ap) => {
                const pt = patients.find((p) => p.id === ap.patientId);
                const prof = professionals.find((p) => p.id === ap.professionalId);
                return (
                  <div
                    key={ap.id}
                    className="gcal-month-chip"
                    style={{ '--c': prof?.color || '#2ee6c5' }}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectAppt(ap);
                    }}
                  >
                    <i />
                    <span>
                      {ap.start} {pt?.name?.split(' ')[0] || 'Paciente'}
                    </span>
                  </div>
                );
              })}

              {dayAppts.length > 3 && (
                <button
                  type="button"
                  className="small faint"
                  style={{ background: 'none', border: 'none', textAlign: 'left', fontWeight: 700 }}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectDay(iso);
                  }}
                >
                  + {dayAppts.length - 3} mais
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
