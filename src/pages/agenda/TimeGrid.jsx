import React, { useState, useEffect, useRef, useMemo } from 'react';
import { todayISO } from '../../lib/utils';
import {
  AGENDA_STATUS,
  BLOCK_KINDS,
  INACTIVE_STATUSES,
  WEEKDAYS_SHORT,
} from '../../lib/agenda/constants';
import {
  blockRange,
  blocksOnDate,
} from '../../lib/agenda/conflicts';
import {
  apptRange,
  minToTime,
  nowMinutes,
  snap,
  timeToMin,
  weekday,
} from '../../lib/agenda/time';
import { isPatientIncomplete, resolveChairId } from '../../lib/agenda/model';

const PX_PER_MIN = 0.95; // ~57px por hora (compacto, legível estilo Google Calendar)

// Calcula layout lado a lado quando duas consultas se sobrepõem na mesma coluna (ex.: encaixe)
function layoutOverlaps(items) {
  const sorted = [...items].sort(
    (a, b) => timeToMin(a.start) - timeToMin(b.start) || b.duration - a.duration
  );
  const clusters = [];
  let current = [];
  let clusterEnd = -1;

  sorted.forEach((ap) => {
    const [s, e] = apptRange(ap);
    if (current.length === 0 || s < clusterEnd) {
      current.push(ap);
      clusterEnd = Math.max(clusterEnd, e);
    } else {
      clusters.push(current);
      current = [ap];
      clusterEnd = e;
    }
  });
  if (current.length) clusters.push(current);

  const placement = new Map();
  clusters.forEach((group) => {
    const cols = [];
    group.forEach((ap) => {
      const [s, e] = apptRange(ap);
      let colIdx = cols.findIndex((endMin) => endMin <= s);
      if (colIdx === -1) {
        colIdx = cols.length;
        cols.push(e);
      } else {
        cols[colIdx] = e;
      }
      placement.set(ap.id, { colIdx, group });
    });
    const total = cols.length;
    group.forEach((ap) => {
      const p = placement.get(ap.id);
      placement.set(ap.id, { colIdx: p.colIdx, total });
    });
  });

  return placement;
}

export default function TimeGrid({
  columns, // [{ key, date, kind:'date'|'dentist'|'chair', prof?, chair?, title?, sub?, color? }]
  appointments,
  blocks,
  showBlocks,
  professionals,
  chairs,
  patients,
  settings,
  access,
  onSlotClick,
  onSelectAppt,
  onSelectBlock,
  onMoveOrResize,
  onJumpToDay,
  onResetFilters,
}) {
  const startMin = timeToMin(settings.dayStart || '07:00');
  const endMin = timeToMin(settings.dayEnd || '21:00');
  const step = settings.slotMinutes || 15;
  const totalHeight = (endMin - startMin) * PX_PER_MIN;
  const today = todayISO();

  const [nowMin, setNowMin] = useState(nowMinutes);
  useEffect(() => {
    const t = setInterval(() => setNowMin(nowMinutes()), 60000);
    return () => clearInterval(t);
  }, []);

  // Estado de drag / resize via Pointer Events
  const [drag, setDrag] = useState(null);
  const colRefs = useRef({});

  const hours = useMemo(() => {
    const list = [];
    for (let m = startMin; m <= endMin; m += 60) list.push(m);
    return list;
  }, [startMin, endMin]);

  useEffect(() => {
    if (!drag) return undefined;

    const onMove = (ev) => {
      // Descobre sobre qual coluna o ponteiro está
      let hoveredKey = drag.targetColKey;
      Object.entries(colRefs.current).forEach(([key, el]) => {
        if (!el) return;
        const r = el.getBoundingClientRect();
        if (ev.clientX >= r.left && ev.clientX <= r.right) hoveredKey = key;
      });

      const refEl = colRefs.current[hoveredKey] || colRefs.current[drag.originColKey];
      if (!refEl) return;
      const rect = refEl.getBoundingClientRect();
      const relMin = (ev.clientY - rect.top) / PX_PER_MIN + startMin;

      if (drag.mode === 'move') {
        const nextStart = Math.max(
          startMin,
          Math.min(endMin - drag.appt.duration, snap(relMin - drag.offsetMin, step))
        );
        setDrag((d) =>
          d
            ? {
                ...d,
                moved: d.moved || Math.abs(ev.clientY - d.startY) > 4 || Math.abs(ev.clientX - d.startX) > 4,
                targetColKey: hoveredKey,
                nextStart,
              }
            : null
        );
      } else {
        const nextDur = Math.max(
          15,
          Math.min(endMin - timeToMin(drag.appt.start), snap(relMin - timeToMin(drag.appt.start), step))
        );
        setDrag((d) => (d ? { ...d, moved: true, nextDuration: nextDur } : null));
      }
    };

    const onUp = () => {
      setDrag((current) => {
        if (!current) return null;
        if (current.moved) {
          const targetCol = columns.find((c) => c.key === current.targetColKey);
          const patch = {};
          if (current.mode === 'move') {
            patch.start = minToTime(current.nextStart);
            if (targetCol) {
              patch.date = targetCol.date;
              if (targetCol.kind === 'dentist' && targetCol.prof) {
                patch.professionalId = targetCol.prof.id;
              } else if (targetCol.kind === 'chair' && targetCol.chair) {
                patch.chairId = targetCol.chair.id;
              }
            }
          } else {
            patch.duration = current.nextDuration;
          }
          setTimeout(() => onMoveOrResize(current.appt, patch), 0);
        } else {
          setTimeout(() => onSelectAppt(current.appt), 0);
        }
        return null;
      });
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [drag, columns, startMin, endMin, step, onMoveOrResize, onSelectAppt]);

  const gridCols = `60px repeat(${Math.max(columns.length, 1)}, minmax(155px, 1fr))`;

  // Verifica se há bloqueios de dia inteiro para exibir a faixa superior
  const allDayByCol = useMemo(() => {
    const map = new Map();
    if (!showBlocks) return map;
    columns.forEach((col) => {
      const list = blocksOnDate(blocks, col.date).filter((b) => {
        if (!b.allDay) return false;
        if (b.scope === 'clinic') return true;
        if (col.kind === 'dentist') return b.scope === 'dentist' && b.professionalId === col.prof?.id;
        if (col.kind === 'chair') return b.scope === 'chair' && b.chairId === col.chair?.id;
        return true;
      });
      if (list.length) map.set(col.key, list);
    });
    return map;
  }, [columns, blocks, showBlocks]);

  if (columns.length === 0) {
    return (
      <div style={{ padding: 48, textAlign: 'center', margin: 'auto' }}>
        <p className="muted" style={{ marginBottom: 12 }}>
          Nenhuma agenda selecionada nos filtros laterais.
        </p>
        {onResetFilters && (
          <button type="button" className="btn btn-primary btn-sm" onClick={onResetFilters}>
            Reexibir agendas
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="gcal-grid-scroll">
      {/* Cabeçalho fixo das colunas */}
      <div className="gcal-grid-header" style={{ gridTemplateColumns: gridCols }}>
        <div className="gcal-tz-cell">BRT</div>
        {columns.map((col) => {
          const isToday = col.date === today;
          const wd = weekday(col.date);
          const dNum = Number(col.date.slice(8, 10));

          if (col.kind === 'date') {
            return (
              <div key={col.key} className="gcal-col-head">
                <span className={`gcal-wd-label ${isToday ? 'today' : ''}`}>
                  {WEEKDAYS_SHORT[wd]}
                </span>
                <button
                  type="button"
                  className={`gcal-day-num ${isToday ? 'today' : ''}`}
                  onClick={() => onJumpToDay?.(col.date)}
                  title="Abrir visão diária"
                >
                  {dNum}
                </button>
              </div>
            );
          }

          return (
            <div key={col.key} className="gcal-col-head">
              <span className={`gcal-wd-label ${isToday ? 'today' : ''}`}>
                {WEEKDAYS_SHORT[wd]} {dNum}
              </span>
              <div className="gcal-res-head">
                <span className="gcal-res-dot" style={{ background: col.color }} />
                <span className="gcal-res-title">{col.title}</span>
              </div>
              <span className="gcal-res-sub">{col.sub}</span>
            </div>
          );
        })}
      </div>

      {/* Faixa de dia inteiro (feriados / folgas integrais) */}
      {allDayByCol.size > 0 && (
        <div className="gcal-allday-row" style={{ gridTemplateColumns: gridCols }}>
          <div className="gcal-tz-cell" style={{ fontSize: 9 }}>
            DIA TODO
          </div>
          {columns.map((col) => (
            <div key={col.key} className="gcal-allday-cell">
              {(allDayByCol.get(col.key) || []).map((b) => (
                <div
                  key={b.id}
                  className="gcal-allday-pill"
                  style={{ background: BLOCK_KINDS[b.kind]?.color || '#64748b' }}
                  onClick={() => onSelectBlock?.(b)}
                  title={b.reason}
                >
                  {BLOCK_KINDS[b.kind]?.label}: {b.reason}
                </div>
              ))}
            </div>
          ))}
        </div>
      )}

      {/* Corpo com horas e colunas */}
      <div className="gcal-grid-body" style={{ gridTemplateColumns: gridCols, height: totalHeight }}>
        <div className="gcal-time-gutter">
          {hours.map((m) =>
            m === startMin ? null : (
              <div
                key={m}
                className="gcal-time-label"
                style={{ top: (m - startMin) * PX_PER_MIN }}
              >
                {minToTime(m)}
              </div>
            )
          )}
        </div>

        {columns.map((col) => {
          const colAppts = appointments.filter((a) => {
            if (a.date !== col.date) return false;
            if (col.kind === 'dentist') return a.professionalId === col.prof?.id;
            if (col.kind === 'chair') return resolveChairId(a, chairs) === col.chair?.id;
            return true;
          });

          const placement = layoutOverlaps(colAppts);

          const colBlocks = showBlocks
            ? blocksOnDate(blocks, col.date).filter((b) => {
                if (b.allDay) return false;
                if (b.scope === 'clinic') return true;
                if (col.kind === 'dentist') return b.scope === 'dentist' && b.professionalId === col.prof?.id;
                if (col.kind === 'chair') return b.scope === 'chair' && b.chairId === col.chair?.id;
                return true;
              })
            : [];

          // Faixas fora do expediente quando a coluna é de um dentista específico
          const wh = col.kind === 'dentist' ? col.prof?.workHours?.[weekday(col.date)] : undefined;

          return (
            <div
              key={col.key}
              ref={(el) => {
                colRefs.current[col.key] = el;
              }}
              className="gcal-col"
              style={{ height: totalHeight }}
              onClick={(ev) => {
                if (!access.canCreate) return;
                if (col.kind === 'dentist' && !access.canEditDentist(col.prof.id)) return;
                const rect = ev.currentTarget.getBoundingClientRect();
                const clickedMin = snap((ev.clientY - rect.top) / PX_PER_MIN + startMin, step);
                const start = minToTime(Math.max(startMin, Math.min(endMin - 30, clickedMin)));
                onSlotClick({
                  date: col.date,
                  start,
                  professionalId: col.kind === 'dentist' ? col.prof.id : undefined,
                  chairId: col.kind === 'chair' ? col.chair.id : undefined,
                });
              }}
            >
              {/* Linhas de hora e meia-hora */}
              {hours.slice(0, -1).map((m) => (
                <React.Fragment key={m}>
                  <div className="gcal-hour-line" style={{ top: (m - startMin) * PX_PER_MIN }} />
                  <div className="gcal-half-line" style={{ top: (m + 30 - startMin) * PX_PER_MIN }} />
                </React.Fragment>
              ))}

              {/* Sombreamento fora do expediente do dentista */}
              {col.kind === 'dentist' && !wh && (
                <div className="gcal-offhours" style={{ top: 0, height: totalHeight }} />
              )}
              {col.kind === 'dentist' && wh && timeToMin(wh.start) > startMin && (
                <div
                  className="gcal-offhours"
                  style={{ top: 0, height: (timeToMin(wh.start) - startMin) * PX_PER_MIN }}
                />
              )}
              {col.kind === 'dentist' && wh && timeToMin(wh.end) < endMin && (
                <div
                  className="gcal-offhours"
                  style={{
                    top: (timeToMin(wh.end) - startMin) * PX_PER_MIN,
                    height: (endMin - timeToMin(wh.end)) * PX_PER_MIN,
                  }}
                />
              )}
              {col.kind === 'dentist' && wh && col.prof?.lunch && (
                <div
                  className="gcal-offhours"
                  style={{
                    top: Math.max(0, (timeToMin(col.prof.lunch.start) - startMin) * PX_PER_MIN),
                    height: Math.max(
                      0,
                      (timeToMin(col.prof.lunch.end) - timeToMin(col.prof.lunch.start)) * PX_PER_MIN
                    ),
                  }}
                />
              )}

              {/* Bloqueios de horário */}
              {colBlocks.map((b) => {
                const [bs, be] = blockRange(b);
                const top = Math.max(0, (bs - startMin) * PX_PER_MIN);
                const height = Math.max(18, (Math.min(endMin, be) - Math.max(startMin, bs)) * PX_PER_MIN);
                return (
                  <div
                    key={b.id}
                    className="gcal-block"
                    style={{ top, height }}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectBlock?.(b);
                    }}
                  >
                    {BLOCK_KINDS[b.kind]?.label || 'Bloqueio'}: {b.reason} ({b.start}–{b.end})
                  </div>
                );
              })}

              {/* Linha vermelha da hora atual */}
              {col.date === today && nowMin >= startMin && nowMin <= endMin && (
                <div className="gcal-now-line" style={{ top: (nowMin - startMin) * PX_PER_MIN }} />
              )}

              {/* Cards de consultas */}
              {colAppts.map((ap) => {
                const isDragged = drag?.appt.id === ap.id;
                const displayStart =
                  isDragged && drag.mode === 'move' ? drag.nextStart : timeToMin(ap.start);
                const displayDur =
                  isDragged && drag.mode === 'resize' ? drag.nextDuration : ap.duration;

                // Se estiver arrastando para outra coluna, esconde na origem e renderiza fantasma no destino
                if (isDragged && drag.mode === 'move' && drag.targetColKey !== col.key) {
                  return null;
                }

                const top = (displayStart - startMin) * PX_PER_MIN;
                const height = Math.max(22, displayDur * PX_PER_MIN - 2);
                const slot = placement.get(ap.id) || { colIdx: 0, total: 1 };
                const widthPct = 100 / slot.total;
                const leftPct = slot.colIdx * widthPct;

                const pt = patients.find((p) => p.id === ap.patientId);
                const prof = professionals.find((p) => p.id === ap.professionalId);
                const chairObj = chairs.find((c) => c.id === resolveChairId(ap, chairs));
                const st = AGENDA_STATUS[ap.status] || AGENDA_STATUS.agendado;
                const movable = access.canMove(ap);

                return (
                  <div
                    key={ap.id}
                    className={`gcal-appt ${!movable ? 'readonly' : ''} ${INACTIVE_STATUSES.has(ap.status) ? 'inactive' : ''} ${isDragged ? 'dragging' : ''}`}
                    style={{
                      top,
                      height,
                      left: `calc(${leftPct}% + 2px)`,
                      width: `calc(${widthPct}% - 5px)`,
                      '--c': prof?.color || '#2ee6c5',
                    }}
                    onClick={(e) => e.stopPropagation()}
                    onPointerDown={(ev) => {
                      if (ev.button !== 0) return;
                      ev.stopPropagation();
                      if (!movable) {
                        onSelectAppt(ap);
                        return;
                      }
                      const rect = colRefs.current[col.key]?.getBoundingClientRect();
                      const clickMin = rect
                        ? (ev.clientY - rect.top) / PX_PER_MIN + startMin
                        : timeToMin(ap.start);
                      setDrag({
                        mode: 'move',
                        appt: ap,
                        originColKey: col.key,
                        targetColKey: col.key,
                        offsetMin: clickMin - timeToMin(ap.start),
                        nextStart: timeToMin(ap.start),
                        nextDuration: ap.duration,
                        startX: ev.clientX,
                        startY: ev.clientY,
                        moved: false,
                      });
                    }}
                  >
                    <div className="gcal-appt-top">
                      <span className="gcal-appt-name">{pt?.name || 'Paciente'}</span>
                      <span className="gcal-appt-time">{minToTime(displayStart)}</span>
                    </div>
                    {height >= 38 && (
                      <div className="gcal-appt-sub">
                        {ap.procedure} · {col.kind === 'dentist' ? chairObj?.name || ap.chair : prof?.short}
                        {col.kind === 'date' && chairObj ? ` · ${chairObj.name}` : ''}
                      </div>
                    )}
                    {height >= 54 && (
                      <div className="gcal-appt-badges">
                        <span className="gcal-status-pill" style={{ '--sc': st.color }}>
                          {st.label}
                        </span>
                        {(ap.kind === 'encaixe' || ap.isOverbook) && (
                          <span className="gcal-overbook-pill">ENCAIXE</span>
                        )}
                        {ap.kind === 'retorno' && (
                          <span className="gcal-status-pill" style={{ '--sc': '#38bdf8' }}>
                            Retorno
                          </span>
                        )}
                        {isPatientIncomplete(pt) && (
                          <span className="gcal-overbook-pill" title="Pré-cadastro rápido: concluir dados na recepção">
                            Cadastro pendente
                          </span>
                        )}
                      </div>
                    )}

                    {movable && (
                      <div
                        className="gcal-resize-handle"
                        onPointerDown={(ev) => {
                          ev.stopPropagation();
                          setDrag({
                            mode: 'resize',
                            appt: ap,
                            originColKey: col.key,
                            targetColKey: col.key,
                            offsetMin: 0,
                            nextStart: timeToMin(ap.start),
                            nextDuration: ap.duration,
                            startX: ev.clientX,
                            startY: ev.clientY,
                            moved: false,
                          });
                        }}
                      />
                    )}
                  </div>
                );
              })}

              {/* Fantasma quando está arrastando de outra coluna para esta */}
              {drag && drag.mode === 'move' && drag.targetColKey === col.key && drag.originColKey !== col.key && (
                <div
                  className="gcal-appt dragging"
                  style={{
                    top: (drag.nextStart - startMin) * PX_PER_MIN,
                    height: Math.max(22, drag.appt.duration * PX_PER_MIN - 2),
                    left: 3,
                    right: 3,
                    '--c': professionals.find((p) => p.id === drag.appt.professionalId)?.color || '#2ee6c5',
                  }}
                >
                  <div className="gcal-appt-top">
                    <span className="gcal-appt-name">
                      {patients.find((p) => p.id === drag.appt.patientId)?.name || 'Paciente'}
                    </span>
                    <span className="gcal-appt-time">{minToTime(drag.nextStart)}</span>
                  </div>
                  <div className="gcal-appt-sub">{drag.appt.procedure}</div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
