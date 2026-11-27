import React, { useState } from 'react';
import { X, Plus, Trash2, UserPlus } from 'lucide-react';
import { uid } from '../../lib/utils';
import { WEEKDAYS_LONG } from '../../lib/agenda/constants';
import { chairColor, defaultWorkHours } from '../../lib/agenda/model';
import { PERMISSION_MATRIX } from '../../lib/agenda/permissions';

export default function AgendaSettings({
  chairs,
  professionals,
  settings,
  audit,
  onSaveChair,
  onDeleteChair,
  onSaveProfessional,
  onDeleteProfessional,
  onUpdateProfessional,
  onUpdateSettings,
  onClose,
}) {
  const [tab, setTab] = useState('chairs');
  const [newChairName, setNewChairName] = useState('');
  const [newChairRoom, setNewChairRoom] = useState('');
  const [selectedProfId, setSelectedProfId] = useState(professionals[0]?.id || '');

  // Novo dentista
  const [showNewProf, setShowNewProf] = useState(false);
  const [profName, setProfName] = useState('');
  const [profSpec, setProfSpec] = useState('Clínica Geral');
  const [profCro, setProfCro] = useState('');
  const [profColor, setProfColor] = useState('#2ee6c5');

  const selectedProf = professionals.find((p) => p.id === selectedProfId) || professionals[0];
  const perms = settings.permissions;

  const handleAddChair = (e) => {
    e.preventDefault();
    if (!newChairName.trim()) return;
    onSaveChair({
      id: uid('ch'),
      name: newChairName.trim(),
      room: newChairRoom.trim() || 'Consultório',
      color: chairColor(chairs.length),
      active: true,
    });
    setNewChairName('');
    setNewChairRoom('');
  };

  const handleAddProf = (e) => {
    e.preventDefault();
    if (!profName.trim()) return;
    const clean = profName.trim();
    const parts = clean.split(/\s+/);
    const short = parts[0].endsWith('.') && parts[1] ? `${parts[0]} ${parts[1]}` : parts[0];
    const newProf = {
      id: uid('pr'),
      name: clean,
      short,
      specialty: profSpec.trim() || 'Clínica Geral',
      cro: profCro.trim() || 'CRO',
      color: profColor,
      commission: 0.4,
      defaultChairId: chairs[0]?.id || null,
      workHours: defaultWorkHours(),
      lunch: { start: '12:00', end: '13:00' },
      active: true,
    };
    onSaveProfessional(newProf);
    setSelectedProfId(newProf.id);
    setProfName('');
    setProfCro('');
    setShowNewProf(false);
  };

  const toggleReceptionDentist = (profId) => {
    const current = perms.reception.allowedDentists;
    const allIds = professionals.map((p) => p.id);
    const list = current === 'all' ? allIds : [...current];
    const next = list.includes(profId) ? list.filter((id) => id !== profId) : [...list, profId];
    onUpdateSettings({
      permissions: {
        reception: {
          allowedDentists: next.length === allIds.length ? 'all' : next,
        },
      },
    });
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal wide" style={{ maxHeight: '88vh', overflowY: 'auto' }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3>Configurações da Agenda & Permissões (Clínica / Admin)</h3>
          <button type="button" className="btn btn-ghost btn-xs" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          <div className="seg" style={{ alignSelf: 'flex-start', flexWrap: 'wrap' }}>
            <button type="button" className={tab === 'chairs' ? 'on' : ''} onClick={() => setTab('chairs')}>
              Cadeiras & Salas ({chairs.length})
            </button>
            <button type="button" className={tab === 'hours' ? 'on' : ''} onClick={() => setTab('hours')}>
              Dentistas & Expedientes ({professionals.length})
            </button>
            <button type="button" className={tab === 'rbac' ? 'on' : ''} onClick={() => setTab('rbac')}>
              Matriz de Permissões (RBAC)
            </button>
            <button type="button" className={tab === 'audit' ? 'on' : ''} onClick={() => setTab('audit')}>
              Auditoria ({audit.length})
            </button>
          </div>

          {tab === 'chairs' && (
            <div className="col" style={{ gap: 12 }}>
              <form onSubmit={handleAddChair} className="row wrap" style={{ gap: 8 }}>
                <input
                  type="text"
                  className="input"
                  style={{ flex: 1, minWidth: 160 }}
                  placeholder="Nome da cadeira (ex.: Cadeira 5)"
                  value={newChairName}
                  onChange={(e) => setNewChairName(e.target.value)}
                  required
                />
                <input
                  type="text"
                  className="input"
                  style={{ flex: 1, minWidth: 160 }}
                  placeholder="Sala / Consultório (ex.: Sala Cirúrgica)"
                  value={newChairRoom}
                  onChange={(e) => setNewChairRoom(e.target.value)}
                />
                <button type="submit" className="btn btn-primary btn-sm">
                  <Plus size={14} /> Adicionar Cadeira
                </button>
              </form>

              {chairs.map((ch) => (
                <div
                  key={ch.id}
                  className="list-item row between wrap"
                  style={{ background: 'var(--surface-2)', padding: 12 }}
                >
                  <div className="row" style={{ gap: 10 }}>
                    <input
                      type="color"
                      value={ch.color || '#0ea5e9'}
                      onChange={(e) => onSaveChair({ ...ch, color: e.target.value })}
                      style={{ width: 28, height: 28, border: 'none', background: 'none' }}
                    />
                    <div>
                      <b>{ch.name}</b>
                      <div className="small faint">{ch.room}</div>
                    </div>
                  </div>
                  <div className="row" style={{ gap: 8 }}>
                    <label className="row small" style={{ gap: 6, cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={ch.active !== false}
                        onChange={(e) => onSaveChair({ ...ch, active: e.target.checked })}
                      />
                      Ativa para agendamento
                    </label>
                    {chairs.length > 1 && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-xs"
                        onClick={() => onDeleteChair(ch.id)}
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'hours' && (
            <div className="col" style={{ gap: 14 }}>
              <div className="row between wrap" style={{ gap: 8 }}>
                <span className="small faint">
                  Cada dentista possui sua própria agenda, cor, cadeira padrão e horários de atendimento.
                </span>
                <button
                  type="button"
                  className="btn btn-primary btn-xs"
                  onClick={() => setShowNewProf((s) => !s)}
                >
                  <UserPlus size={13} /> {showNewProf ? 'Cancelar' : 'Cadastrar Dentista'}
                </button>
              </div>

              {showNewProf && (
                <form
                  onSubmit={handleAddProf}
                  className="card col"
                  style={{ padding: 14, background: 'var(--surface-2)', gap: 10 }}
                >
                  <b style={{ fontSize: 13 }}>Novo Profissional na Clínica</b>
                  <div className="grid g-2" style={{ gap: 8 }}>
                    <input
                      type="text"
                      className="input"
                      placeholder="Nome (ex.: Dra. Juliana Rocha) *"
                      value={profName}
                      onChange={(e) => setProfName(e.target.value)}
                      required
                    />
                    <input
                      type="text"
                      className="input"
                      placeholder="Especialidade (ex.: Ortodontia)"
                      value={profSpec}
                      onChange={(e) => setProfSpec(e.target.value)}
                    />
                    <input
                      type="text"
                      className="input"
                      placeholder="CRO (ex.: CRO-SP 112.340)"
                      value={profCro}
                      onChange={(e) => setProfCro(e.target.value)}
                    />
                    <label className="row small" style={{ gap: 8 }}>
                      <span>Cor da agenda:</span>
                      <input
                        type="color"
                        value={profColor}
                        onChange={(e) => setProfColor(e.target.value)}
                        style={{ width: 34, height: 30, border: 'none', background: 'none' }}
                      />
                    </label>
                  </div>
                  <div className="row" style={{ justifyContent: 'flex-end' }}>
                    <button type="submit" className="btn btn-primary btn-sm">
                      Salvar Dentista
                    </button>
                  </div>
                </form>
              )}

              {selectedProf && (
                <>
                  <div className="grid g-2">
                    <div className="field">
                      <label>Dentista Selecionado</label>
                      <div className="row" style={{ gap: 8 }}>
                        <input
                          type="color"
                          value={selectedProf.color || '#2ee6c5'}
                          onChange={(e) =>
                            onUpdateProfessional(selectedProf.id, { color: e.target.value })
                          }
                          style={{ width: 32, height: 34, border: 'none', background: 'none' }}
                          title="Cor da agenda do dentista"
                        />
                        <select
                          className="select"
                          value={selectedProf.id}
                          onChange={(e) => setSelectedProfId(e.target.value)}
                        >
                          {professionals.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name} ({p.cro})
                            </option>
                          ))}
                        </select>
                        {professionals.length > 1 && (
                          <button
                            type="button"
                            className="btn btn-ghost btn-xs"
                            style={{ color: 'var(--danger)' }}
                            onClick={() => {
                              const next = professionals.find((p) => p.id !== selectedProf.id);
                              onDeleteProfessional(selectedProf.id);
                              if (next) setSelectedProfId(next.id);
                            }}
                            title="Remover dentista"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="field">
                      <label>Cadeira Padrão do Dentista</label>
                      <select
                        className="select"
                        value={selectedProf.defaultChairId || ''}
                        onChange={(e) =>
                          onUpdateProfessional(selectedProf.id, { defaultChairId: e.target.value })
                        }
                      >
                        {chairs.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name} ({c.room})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Intervalo fixo de almoço */}
                  <div
                    className="row between wrap"
                    style={{
                      padding: '8px 12px',
                      borderRadius: 9,
                      background: 'var(--surface-2)',
                      gap: 10,
                    }}
                  >
                    <label className="row" style={{ gap: 8, cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={Boolean(selectedProf.lunch)}
                        onChange={(e) =>
                          onUpdateProfessional(selectedProf.id, {
                            lunch: e.target.checked ? { start: '12:00', end: '13:30' } : null,
                          })
                        }
                      />
                      <b>Intervalo diário de almoço / pausa</b>
                    </label>
                    {selectedProf.lunch && (
                      <div className="row" style={{ gap: 8 }}>
                        <input
                          type="time"
                          className="input"
                          style={{ width: 115, padding: '5px 8px' }}
                          value={selectedProf.lunch.start}
                          onChange={(e) =>
                            onUpdateProfessional(selectedProf.id, {
                              lunch: { ...selectedProf.lunch, start: e.target.value },
                            })
                          }
                        />
                        <span className="small faint">até</span>
                        <input
                          type="time"
                          className="input"
                          style={{ width: 115, padding: '5px 8px' }}
                          value={selectedProf.lunch.end}
                          onChange={(e) =>
                            onUpdateProfessional(selectedProf.id, {
                              lunch: { ...selectedProf.lunch, end: e.target.value },
                            })
                          }
                        />
                      </div>
                    )}
                  </div>

                  <div className="col" style={{ gap: 6 }}>
                    {WEEKDAYS_LONG.map((dayName, wd) => {
                      const wh = selectedProf.workHours?.[wd] || null;
                      return (
                        <div
                          key={wd}
                          className="row between wrap"
                          style={{
                            padding: '8px 12px',
                            borderRadius: 9,
                            background: 'var(--surface-2)',
                            gap: 10,
                          }}
                        >
                          <label className="row" style={{ gap: 8, minWidth: 130, cursor: 'pointer' }}>
                            <input
                              type="checkbox"
                              checked={Boolean(wh)}
                              onChange={(e) => {
                                const nextWh = {
                                  ...(selectedProf.workHours || {}),
                                  [wd]: e.target.checked ? { start: '08:00', end: '18:00' } : null,
                                };
                                onUpdateProfessional(selectedProf.id, { workHours: nextWh });
                              }}
                            />
                            <b>{dayName}</b>
                          </label>

                          {wh ? (
                            <div className="row" style={{ gap: 8 }}>
                              <input
                                type="time"
                                className="input"
                                style={{ width: 115, padding: '5px 8px' }}
                                value={wh.start}
                                onChange={(e) =>
                                  onUpdateProfessional(selectedProf.id, {
                                    workHours: {
                                      ...selectedProf.workHours,
                                      [wd]: { ...wh, start: e.target.value },
                                    },
                                  })
                                }
                              />
                              <span className="small faint">até</span>
                              <input
                                type="time"
                                className="input"
                                style={{ width: 115, padding: '5px 8px' }}
                                value={wh.end}
                                onChange={(e) =>
                                  onUpdateProfessional(selectedProf.id, {
                                    workHours: {
                                      ...selectedProf.workHours,
                                      [wd]: { ...wh, end: e.target.value },
                                    },
                                  })
                                }
                              />
                            </div>
                          ) : (
                            <span className="small faint">Folga / Sem expediente</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}

          {tab === 'rbac' && (
            <div className="col" style={{ gap: 16 }}>
              <div className="grid g-2">
                {/* Regras do Dentista */}
                <div className="card" style={{ padding: 14, background: 'var(--surface-2)' }}>
                  <b style={{ display: 'block', marginBottom: 8 }}>Perfil Dentista</b>
                  {[
                    ['viewClinic', 'Ver agenda geral da clínica / cadeiras'],
                    ['viewOthers', 'Visualizar agendas de outros dentistas'],
                    ['editOthers', 'Agendar/mover em agendas de terceiros'],
                    ['manageOwnBlocks', 'Gerenciar bloqueios na própria agenda'],
                    ['overbook', 'Autorizar encaixes com conflito'],
                    ['viewFinancial', 'Ver valores de procedimentos na agenda'],
                  ].map(([key, label]) => (
                    <label key={key} className="row small" style={{ gap: 8, padding: '4px 0', cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={Boolean(perms.dentist[key])}
                        onChange={(e) =>
                          onUpdateSettings({
                            permissions: { dentist: { [key]: e.target.checked } },
                          })
                        }
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>

                {/* Regras da Recepção */}
                <div className="card" style={{ padding: 14, background: 'var(--surface-2)' }}>
                  <b style={{ display: 'block', marginBottom: 8 }}>Perfil Time de Recepção</b>
                  {[
                    ['viewClinic', 'Visualizar visão de cadeiras da clínica'],
                    ['cancel', 'Cancelar consultas e marcar faltas'],
                    ['overbook', 'Autorizar encaixes auditados'],
                    ['manageBlocks', 'Criar bloqueios em dentistas/cadeiras'],
                    ['startService', 'Iniciar status "Em atendimento"'],
                  ].map(([key, label]) => (
                    <label key={key} className="row small" style={{ gap: 8, padding: '4px 0', cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={Boolean(perms.reception[key])}
                        onChange={(e) =>
                          onUpdateSettings({
                            permissions: { reception: { [key]: e.target.checked } },
                          })
                        }
                      />
                      <span>{label}</span>
                    </label>
                  ))}

                  <div className="small" style={{ marginTop: 8, fontWeight: 700 }}>
                    Dentistas liberados para a Recepção operar:
                  </div>
                  <div className="row wrap" style={{ gap: 6, marginTop: 4 }}>
                    {professionals.map((p) => {
                      const allowed =
                        perms.reception.allowedDentists === 'all' ||
                        (perms.reception.allowedDentists || []).includes(p.id);
                      return (
                        <label key={p.id} className="row small" style={{ gap: 4, cursor: 'pointer' }}>
                          <input
                            type="checkbox"
                            checked={allowed}
                            onChange={() => toggleReceptionDentist(p.id)}
                          />
                          <span>{p.short}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Regras do Paciente */}
              <div className="card" style={{ padding: 14, background: 'var(--surface-2)' }}>
                <b style={{ display: 'block', marginBottom: 8 }}>Portal do Cliente (Paciente)</b>
                <div className="grid g-2">
                  <div>
                    {[
                      ['confirm', 'Permitir confirmar presença online'],
                      ['requestChange', 'Permitir solicitar reagendamento/cancelamento'],
                      ['onlineBooking', 'Habilitar autoagendamento em slots livres'],
                    ].map(([key, label]) => (
                      <label key={key} className="row small" style={{ gap: 8, padding: '4px 0', cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={Boolean(perms.patient[key])}
                          onChange={(e) =>
                            onUpdateSettings({
                              permissions: { patient: { [key]: e.target.checked } },
                            })
                          }
                        />
                        <span>{label}</span>
                      </label>
                    ))}
                  </div>
                  <div className="field">
                    <label>Antecedência mínima para alterações (horas)</label>
                    <input
                      type="number"
                      min={0}
                      max={168}
                      className="input"
                      value={perms.patient.minNoticeHours}
                      onChange={(e) =>
                        onUpdateSettings({
                          permissions: { patient: { minNoticeHours: Number(e.target.value) } },
                        })
                      }
                    />
                  </div>
                </div>
              </div>

              {/* Tabela resumo da Matriz */}
              <div style={{ overflowX: 'auto' }}>
                <table className="table" style={{ fontSize: 11.5 }}>
                  <thead>
                    <tr>
                      <th>Ação</th>
                      <th>Clínica (Admin)</th>
                      <th>Dentista</th>
                      <th>Recepção</th>
                      <th>Paciente</th>
                    </tr>
                  </thead>
                  <tbody>
                    {PERMISSION_MATRIX.map((row) => (
                      <tr key={row.action}>
                        <td><b>{row.action}</b></td>
                        <td>{row.admin}</td>
                        <td>{row.dentist}</td>
                        <td>{row.reception}</td>
                        <td>{row.patient}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'audit' && (
            <div className="col" style={{ gap: 6, maxHeight: 360, overflowY: 'auto' }}>
              {audit.length === 0 ? (
                <p className="empty">Nenhum evento auditado ainda nesta sessão.</p>
              ) : (
                audit.slice(0, 80).map((ev) => (
                  <div
                    key={ev.id}
                    className="small"
                    style={{ padding: '8px 10px', borderRadius: 8, background: 'var(--surface-2)' }}
                  >
                    <b>{ev.actor || 'Sistema'}</b> ({ev.role || 'admin'}) — {ev.summary}{' '}
                    <span className="faint">· {new Date(ev.at).toLocaleString('pt-BR')}</span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
