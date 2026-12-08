import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../store/AppContext';
import { useAuth } from '../store/AuthContext';
import { todayISO } from '../lib/utils';
import { INACTIVE_STATUSES } from '../lib/agenda/constants';
import {
  addDays,
  addMonths,
  dayLabel,
  monthLabel,
  weekDays,
  weekLabel,
} from '../lib/agenda/time';
import {
  ensureAgendaState,
  isPatientIncomplete,
  resolveChairId,
} from '../lib/agenda/model';
import { AGENDA_ROLES, buildAccess } from '../lib/agenda/permissions';
import { evaluateIssues, validateAppointment } from '../lib/agenda/conflicts';

import AgendaToolbar from './agenda/AgendaToolbar';
import AgendaSidebar from './agenda/AgendaSidebar';
import TimeGrid from './agenda/TimeGrid';
import MonthView from './agenda/MonthView';
import AppointmentEditor from './agenda/AppointmentEditor';
import AppointmentDetails from './agenda/AppointmentDetails';
import BlockEditor from './agenda/BlockEditor';
import OpsPanel from './agenda/OpsPanel';
import AgendaSettings from './agenda/AgendaSettings';
import PatientPortal from './agenda/PatientPortal';
import './agenda/agenda.css';

export default function Agenda() {
  const { state: rawState, dispatch, toast } = useApp();
  const { currentUser } = useAuth();
  const navigate = useNavigate();

  const state = useMemo(() => ensureAgendaState(rawState), [rawState]);
  const {
    clinics,
    professionals,
    chairs,
    staffMembers,
    appointments,
    patients,
    agendaBlocks,
    agendaSettings,
    waitlist,
    appointmentRequests,
    agendaAudit,
  } = state;

  // Navegação e layout estilo Google Calendar
  const [currentDate, setCurrentDate] = useState(todayISO);
  const [viewMode, setViewMode] = useState('day'); // 'day' | 'week' | 'month' | 'chairs'
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedClinicId, setSelectedClinicId] = useState('all');

  // Papel ativo (RBAC) — inicia automaticamente com o cargo do membro convidado (ex: recepção/dentista)
  const [actor, setActor] = useState(() => ({
    role: currentUser?.agendaRole || 'admin',
    professionalId: professionals[0]?.id || '',
    patientId: patients[0]?.id || '',
  }));

  const effectiveActor = useMemo(() => {
    const validProf = professionals.some((p) => p.id === actor.professionalId)
      ? actor.professionalId
      : professionals[0]?.id || '';
    const validPatient = patients.some((p) => p.id === actor.patientId)
      ? actor.patientId
      : patients[0]?.id || '';
    return { ...actor, professionalId: validProf, patientId: validPatient };
  }, [actor, professionals, patients]);

  const access = useMemo(
    () => buildAccess(effectiveActor, agendaSettings, professionals),
    [effectiveActor, agendaSettings, professionals]
  );

  const actorName = useMemo(() => {
    if (effectiveActor.role === 'dentist') {
      return professionals.find((p) => p.id === effectiveActor.professionalId)?.name || 'Dentista';
    }
    if (effectiveActor.role === 'patient') {
      return patients.find((p) => p.id === effectiveActor.patientId)?.name || 'Paciente';
    }
    if (effectiveActor.role === 'reception') return 'Recepção';
    return currentUser?.name || 'Admin Clínica';
  }, [effectiveActor, professionals, patients, currentUser?.name]);

  // Checkboxes de visibilidade
  const [hiddenDentists, setHiddenDentists] = useState([]);
  const [hiddenChairs, setHiddenChairs] = useState([]);
  const [layers, setLayers] = useState({ blocks: true, cancelled: false });

  const activeClinicFilter =
    selectedClinicId !== 'all' && clinics.some((c) => c.id === selectedClinicId)
      ? selectedClinicId
      : 'all';

  const scopedClinics = useMemo(
    () =>
      activeClinicFilter === 'all'
        ? clinics
        : clinics.filter((c) => c.id === activeClinicFilter),
    [clinics, activeClinicFilter]
  );

  const scopedChairs = useMemo(
    () =>
      chairs.filter(
        (c) => activeClinicFilter === 'all' || c.clinicId === activeClinicFilter
      ),
    [chairs, activeClinicFilter]
  );

  const visibleDentists = useMemo(
    () => access.viewableDentists.filter((id) => !hiddenDentists.includes(id)),
    [access.viewableDentists, hiddenDentists]
  );

  const visibleChairs = useMemo(
    () =>
      scopedChairs
        .filter((c) => c.active !== false && !hiddenChairs.includes(c.id))
        .map((c) => c.id),
    [scopedChairs, hiddenChairs]
  );

  // Modais ativos
  const [editorInitial, setEditorInitial] = useState(null);
  const [selectedApptId, setSelectedApptId] = useState(null);
  const [blockInitial, setBlockInitial] = useState(null);
  const [opsOpen, setOpsOpen] = useState(false);
  const [settingsModal, setSettingsModal] = useState(null); // { tab, openNewForm }

  const selectedAppt = useMemo(
    () => appointments.find((a) => a.id === selectedApptId) || null,
    [appointments, selectedApptId]
  );

  const effectiveView = viewMode === 'chairs' && !access.canViewClinic ? 'day' : viewMode;

  const filteredAppointments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return appointments.filter((a) => {
      if (!access.canViewDentist(a.professionalId)) return false;
      if (!visibleDentists.includes(a.professionalId)) return false;
      const cid = resolveChairId(a, chairs);
      if (access.canViewClinic && cid && !visibleChairs.includes(cid)) return false;
      if (activeClinicFilter !== 'all') {
        const ch = chairs.find((c) => c.id === cid);
        if (ch && ch.clinicId !== activeClinicFilter) return false;
      }
      if (!layers.cancelled && INACTIVE_STATUSES.has(a.status)) return false;

      if (q) {
        const pt = patients.find((p) => p.id === a.patientId);
        const prof = professionals.find((p) => p.id === a.professionalId);
        const hay = `${pt?.name || ''} ${pt?.phone || ''} ${prof?.name || ''} ${a.procedure || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    appointments,
    access,
    visibleDentists,
    visibleChairs,
    chairs,
    activeClinicFilter,
    layers.cancelled,
    search,
    patients,
    professionals,
  ]);

  const appointmentDates = useMemo(
    () => new Set(filteredAppointments.map((a) => a.date)),
    [filteredAppointments]
  );

  const gridColumns = useMemo(() => {
    if (effectiveView === 'week') {
      return weekDays(currentDate).map((iso) => ({
        key: `d_${iso}`,
        date: iso,
        kind: 'date',
      }));
    }
    if (effectiveView === 'chairs') {
      return scopedChairs
        .filter((c) => c.active !== false && visibleChairs.includes(c.id))
        .map((c) => {
          const cl = clinics.find((x) => x.id === c.clinicId);
          return {
            key: `ch_${c.id}`,
            date: currentDate,
            kind: 'chair',
            chair: c,
            title: c.name,
            sub:
              clinics.length > 1 && cl
                ? `${cl.name} · ${c.room || 'Consultório'}`
                : c.room || 'Consultório',
            color: c.color || '#0ea5e9',
          };
        });
    }
    return professionals
      .filter((p) => p.active !== false && visibleDentists.includes(p.id))
      .map((p) => {
        const defChair = chairs.find((c) => c.id === p.defaultChairId);
        const defClinic = clinics.find((cl) => cl.id === defChair?.clinicId);
        const chairLabel = defChair
          ? clinics.length > 1 && defClinic
            ? `${defClinic.name} · ${defChair.name}`
            : defChair.name
          : '';
        return {
          key: `pr_${p.id}`,
          date: currentDate,
          kind: 'dentist',
          prof: p,
          title: p.short || p.name,
          sub: chairLabel ? `${p.specialty.split('·')[0].trim()} · ${chairLabel}` : p.specialty,
          color: p.color,
        };
      });
  }, [effectiveView, currentDate, scopedChairs, visibleChairs, clinics, professionals, visibleDentists, chairs]);

  const title = useMemo(() => {
    if (effectiveView === 'day' || effectiveView === 'chairs') return dayLabel(currentDate);
    if (effectiveView === 'week') return weekLabel(currentDate);
    return monthLabel(currentDate);
  }, [effectiveView, currentDate]);

  const navigatePeriod = (dir) => {
    if (effectiveView === 'day' || effectiveView === 'chairs') {
      setCurrentDate((d) => addDays(d, dir));
    } else if (effectiveView === 'week') {
      setCurrentDate((d) => addDays(d, dir * 7));
    } else {
      setCurrentDate((d) => addMonths(d, dir));
    }
  };

  const makeAudit = (summary) => ({
    actor: actorName,
    role: AGENDA_ROLES[effectiveActor.role]?.short || effectiveActor.role,
    summary,
  });

  const handleMoveOrResize = (appt, rawPatch) => {
    const patch = { ...rawPatch };
    const targetProfId = patch.professionalId || appt.professionalId;
    if (!access.canEditDentist(targetProfId)) {
      toast('Seu perfil não tem permissão para alterar a agenda deste dentista.');
      return;
    }

    if (patch.professionalId && patch.professionalId !== appt.professionalId && !patch.chairId) {
      const prevProf = professionals.find((p) => p.id === appt.professionalId);
      const nextProf = professionals.find((p) => p.id === patch.professionalId);
      const currentChairId = resolveChairId(appt, chairs);
      if (nextProf?.defaultChairId && (!currentChairId || currentChairId === prevProf?.defaultChairId)) {
        patch.chairId = nextProf.defaultChairId;
      }
    }

    const candidate = {
      ...appt,
      ...patch,
      chairId: patch.chairId || resolveChairId(appt, chairs),
    };
    const issues = validateAppointment(candidate, {
      appointments,
      blocks: agendaBlocks,
      professionals,
      chairs,
      patients,
    });
    const verdict = evaluateIssues(issues, access);

    if (verdict.clean) {
      dispatch({
        type: 'AGENDA_PATCH_APPT',
        id: appt.id,
        patch,
        audit: makeAudit(
          `Moveu/ajustou consulta de ${patients.find((p) => p.id === appt.patientId)?.name || 'paciente'} para ${candidate.date} às ${candidate.start} (${candidate.duration} min)`
        ),
      });
      toast('Horário atualizado na agenda!');
      return;
    }

    if (verdict.needsOverride) {
      toast('Conflito detectado: confirme o motivo caso deseje registrar um encaixe.');
      setEditorInitial(candidate);
      return;
    }

    toast(verdict.blocking[0]?.message || 'Não é possível mover para este horário.');
  };

  const pendingOpsCount =
    appointmentRequests.filter((r) => r.status === 'pendente').length + waitlist.length;

  const activePatient =
    patients.find((p) => p.id === effectiveActor.patientId) || patients[0] || null;

  return (
    <div className="gcal-shell">
      <AgendaToolbar
        title={title}
        viewMode={effectiveView}
        onViewModeChange={setViewMode}
        onPrev={() => navigatePeriod(-1)}
        onNext={() => navigatePeriod(1)}
        onToday={() => setCurrentDate(todayISO())}
        onToggleSidebar={() => setSidebarCollapsed((c) => !c)}
        search={search}
        onSearchChange={setSearch}
        clinics={clinics}
        selectedClinicId={activeClinicFilter}
        onSelectClinic={(id) => {
          setSelectedClinicId(id);
          setHiddenChairs([]);
        }}
        actor={effectiveActor}
        onActorChange={(nextActor) => {
          if (currentUser?.isTeamMember && currentUser?.agendaRole !== 'admin' && nextActor.role === 'admin') {
            toast('Apenas o gestor/administrador da clínica pode acessar o perfil Clínica (Admin).');
            return;
          }
          setActor(nextActor);
          setHiddenDentists([]);
        }}
        professionals={professionals}
        patients={patients}
        access={access}
        pendingCount={pendingOpsCount}
        onOpenOps={() => setOpsOpen(true)}
        onOpenSettings={(tab = 'clinics', openNewForm = false) =>
          setSettingsModal({ tab, openNewForm })
        }
      />

      {access.isPatient ? (
        <PatientPortal
          patient={activePatient}
          appointments={appointments}
          requests={appointmentRequests}
          professionals={professionals}
          chairs={chairs}
          blocks={agendaBlocks}
          patientRules={access.patientRules}
          onConfirmPresence={(ap) => {
            dispatch({
              type: 'AGENDA_PATCH_APPT',
              id: ap.id,
              patch: { status: 'confirmado' },
              audit: makeAudit(`Paciente confirmou presença (${ap.date} ${ap.start})`),
            });
            toast('Presença confirmada com sucesso!');
          }}
          onSubmitRequest={(req) => {
            dispatch({
              type: 'AGENDA_ADD_REQUEST',
              request: req,
              audit: makeAudit(`Solicitou ${req.type} de consulta`),
            });
            toast('Solicitação enviada para a recepção!');
          }}
          onBookOnline={(appt) => {
            dispatch({
              type: 'AGENDA_SAVE_APPT',
              appt,
              audit: makeAudit(`Agendou consulta online em ${appt.date} às ${appt.start}`),
            });
            toast('Consulta agendada com sucesso!');
          }}
        />
      ) : (
        <div className="gcal-body">
          <AgendaSidebar
            collapsed={sidebarCollapsed}
            currentDate={currentDate}
            onSelectDate={(iso) => setCurrentDate(iso)}
            clinics={scopedClinics}
            professionals={professionals}
            chairs={scopedChairs}
            visibleDentists={visibleDentists}
            onToggleDentist={(id) =>
              setHiddenDentists((prev) =>
                prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
              )
            }
            onOnlyDentist={(id) =>
              setHiddenDentists(access.viewableDentists.filter((x) => x !== id))
            }
            visibleChairs={visibleChairs}
            onToggleChair={(id) =>
              setHiddenChairs((prev) =>
                prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
              )
            }
            onOnlyChair={(id) => {
              setHiddenChairs(scopedChairs.map((c) => c.id).filter((x) => x !== id));
              if (access.canViewClinic) setViewMode('chairs');
            }}
            layers={layers}
            onToggleLayer={(key) => setLayers((l) => ({ ...l, [key]: !l[key] }))}
            access={access}
            appointmentDates={appointmentDates}
            onCreateAppt={(preset) =>
              setEditorInitial({
                date: currentDate,
                start: '09:00',
                professionalId: access.editableDentists[0] || professionals[0]?.id,
                ...preset,
              })
            }
            onCreateBlock={() => setBlockInitial({ date: currentDate })}
            onOpenOps={() => setOpsOpen(true)}
            onOpenSettings={(tab = 'clinics', openNewForm = false) =>
              setSettingsModal({ tab, openNewForm })
            }
          />

          <div className="gcal-main">
            {effectiveView === 'month' ? (
              <MonthView
                currentDate={currentDate}
                appointments={filteredAppointments}
                blocks={agendaBlocks}
                showBlocks={layers.blocks}
                professionals={professionals}
                patients={patients}
                onSelectDay={(iso) => {
                  setCurrentDate(iso);
                  setViewMode('day');
                }}
                onSelectAppt={(ap) => setSelectedApptId(ap.id)}
                onCreateOnDay={(iso) => {
                  if (!access.canCreate) return;
                  setEditorInitial({
                    date: iso,
                    start: '09:00',
                    professionalId: access.editableDentists[0],
                  });
                }}
              />
            ) : (
              <TimeGrid
                columns={gridColumns}
                appointments={filteredAppointments}
                blocks={agendaBlocks}
                showBlocks={layers.blocks}
                professionals={professionals}
                chairs={chairs}
                patients={patients}
                settings={agendaSettings}
                access={access}
                onSlotClick={(slot) => setEditorInitial(slot)}
                onSelectAppt={(ap) => setSelectedApptId(ap.id)}
                onSelectBlock={(blk) => {
                  if (access.canManageBlocks(blk.scope, blk.professionalId)) {
                    setBlockInitial(blk);
                  } else {
                    toast(`${blk.reason} (${blk.allDay ? 'dia inteiro' : `${blk.start}–${blk.end}`})`);
                  }
                }}
                onMoveOrResize={handleMoveOrResize}
                onJumpToDay={(iso) => {
                  setCurrentDate(iso);
                  setViewMode('day');
                }}
                onResetFilters={() => {
                  setHiddenDentists([]);
                  setHiddenChairs([]);
                  setSelectedClinicId('all');
                }}
              />
            )}
          </div>
        </div>
      )}

      {/* Modal de Criar / Editar Agendamento */}
      {editorInitial && (
        <AppointmentEditor
          initial={editorInitial}
          clinics={clinics}
          patients={patients}
          professionals={professionals}
          chairs={chairs}
          appointments={appointments}
          blocks={agendaBlocks}
          access={access}
          actorName={actorName}
          onCreateQuickPatient={(pt) => {
            dispatch({ type: 'ADD_PATIENT', patient: pt });
            toast(
              `Pré-cadastro criado para ${pt.name}. Conclua os dados em Pacientes & Prontuários quando chegar na recepção.`
            );
          }}
          onSave={(appt) => {
            dispatch({
              type: 'AGENDA_SAVE_APPT',
              appt,
              audit: makeAudit(
                `${editorInitial.id ? 'Atualizou' : appt.isOverbook ? 'Registrou ENCAIXE de' : 'Agendou'} consulta (${appt.date} ${appt.start} · ${appt.chair})${appt.isOverbook ? ` — Motivo: ${appt.overbookReason}` : ''}`
              ),
            });
            setEditorInitial(null);
            toast(appt.isOverbook ? 'Encaixe registrado e auditado!' : 'Agendamento salvo!');
          }}
          onClose={() => setEditorInitial(null)}
        />
      )}

      {/* Modal de Detalhes e Fluxo Clínico */}
      {selectedAppt && (
        <AppointmentDetails
          appt={selectedAppt}
          patient={patients.find((p) => p.id === selectedAppt.patientId)}
          professional={professionals.find((p) => p.id === selectedAppt.professionalId)}
          clinics={clinics}
          chairs={chairs}
          access={access}
          onSetStatus={(ap, status) => {
            const pt = patients.find((p) => p.id === ap.patientId);
            dispatch({
              type: 'AGENDA_PATCH_APPT',
              id: ap.id,
              patch: { status },
              audit: makeAudit(`Alterou status para "${status}" (${ap.date} ${ap.start})`),
            });
            if (status === 'recepcao' && isPatientIncomplete(pt)) {
              toast(
                `Chegada registrada! Atenção recepção: conclua os dados de ${pt?.name} em Pacientes & Prontuários.`
              );
            } else {
              toast('Status atualizado!');
            }
          }}
          onEdit={(ap) => {
            setSelectedApptId(null);
            setEditorInitial(ap);
          }}
          onScheduleReturn={(preset) => {
            setSelectedApptId(null);
            setEditorInitial(preset);
          }}
          onOpenRecord={(ptId) => {
            setSelectedApptId(null);
            navigate(`/pacientes/${ptId}`);
          }}
          onCompleteRegistration={(ptId) => {
            setSelectedApptId(null);
            navigate(`/pacientes?complete=${ptId}`);
          }}
          onWhatsApp={(pt) =>
            toast(`Mensagem de confirmação enviada via WhatsApp para ${pt?.phone || 'paciente'}!`)
          }
          onDelete={(id) => {
            dispatch({
              type: 'AGENDA_DELETE_APPT',
              id,
              audit: makeAudit(`Excluiu agendamento ${id}`),
            });
            setSelectedApptId(null);
            toast('Agendamento excluído.');
          }}
          onClose={() => setSelectedApptId(null)}
        />
      )}

      {/* Modal de Bloqueio / Folga / Feriado */}
      {blockInitial && (
        <BlockEditor
          initial={blockInitial}
          professionals={professionals}
          chairs={chairs}
          access={access}
          defaultDate={currentDate}
          onSave={(block) => {
            dispatch({
              type: 'AGENDA_SAVE_BLOCK',
              block,
              audit: makeAudit(`Salvou bloqueio "${block.reason}" em ${block.date}`),
            });
            setBlockInitial(null);
            toast('Bloqueio salvo na agenda!');
          }}
          onDelete={(id) => {
            dispatch({
              type: 'AGENDA_DELETE_BLOCK',
              id,
              audit: makeAudit(`Removeu bloqueio ${id}`),
            });
            setBlockInitial(null);
            toast('Bloqueio removido.');
          }}
          onClose={() => setBlockInitial(null)}
        />
      )}

      {/* Painel Operacional da Recepção */}
      {opsOpen && (
        <OpsPanel
          requests={appointmentRequests}
          waitlist={waitlist}
          patients={patients}
          professionals={professionals}
          appointments={appointments}
          onResolveRequest={(req, status, cancelAppt) => {
            if (cancelAppt && req.appointmentId) {
              dispatch({
                type: 'AGENDA_PATCH_APPT',
                id: req.appointmentId,
                patch: { status: 'cancelado' },
                audit: makeAudit(`Cancelou consulta a pedido do paciente`),
              });
            }
            dispatch({
              type: 'AGENDA_RESOLVE_REQUEST',
              id: req.id,
              status,
              audit: makeAudit(`Marcou solicitação ${req.id} como ${status}`),
            });
            toast('Solicitação atualizada!');
          }}
          onRescheduleFromRequest={(req, ap) => {
            dispatch({
              type: 'AGENDA_RESOLVE_REQUEST',
              id: req.id,
              status: 'atendida',
              audit: makeAudit(`Atendeu reagendamento solicitado pelo paciente`),
            });
            setOpsOpen(false);
            setEditorInitial({
              ...ap,
              date: req.preferredDate || ap.date,
            });
          }}
          onAddWaitlist={(entry) => {
            dispatch({
              type: 'AGENDA_ADD_WAITLIST',
              entry,
              audit: makeAudit(`Adicionou paciente à lista de espera`),
            });
            toast('Paciente incluído na fila de espera!');
          }}
          onRemoveWaitlist={(id) =>
            dispatch({
              type: 'AGENDA_REMOVE_WAITLIST',
              id,
              audit: makeAudit(`Removeu item ${id} da lista de espera`),
            })
          }
          onScheduleFromWaitlist={(w) => {
            dispatch({ type: 'AGENDA_REMOVE_WAITLIST', id: w.id });
            setOpsOpen(false);
            setEditorInitial({
              patientId: w.patientId,
              professionalId: w.professionalId,
              date: currentDate,
              start: '09:00',
              procedure: w.procedure,
              kind: 'encaixe',
              notes: w.notes,
            });
          }}
          onClose={() => setOpsOpen(false)}
        />
      )}

      {/* Estrutura da Clínica, Cadeiras, Dentistas, Recepção & Permissões */}
      {settingsModal && access.canManageSettings && (
        <AgendaSettings
          initialTab={settingsModal.tab}
          openNewForm={settingsModal.openNewForm}
          clinics={clinics}
          chairs={chairs}
          professionals={professionals}
          staffMembers={staffMembers}
          settings={agendaSettings}
          audit={agendaAudit}
          onSaveClinic={(clinic, initialChairsCount) =>
            dispatch({
              type: 'AGENDA_SAVE_CLINIC',
              clinic,
              initialChairsCount,
              audit: makeAudit(`Cadastrou/atualizou clínica "${clinic.name}"`),
            })
          }
          onDeleteClinic={(id) =>
            dispatch({
              type: 'AGENDA_DELETE_CLINIC',
              id,
              audit: makeAudit(`Removeu clínica ${id}`),
            })
          }
          onSaveChair={(chair) =>
            dispatch({
              type: 'AGENDA_SAVE_CHAIR',
              chair,
              audit: makeAudit(`Configurou cadeira "${chair.name}"`),
            })
          }
          onDeleteChair={(id) =>
            dispatch({
              type: 'AGENDA_DELETE_CHAIR',
              id,
              audit: makeAudit(`Removeu cadeira ${id}`),
            })
          }
          onSaveProfessional={(professional) =>
            dispatch({
              type: 'AGENDA_SAVE_PROFESSIONAL',
              professional,
              audit: makeAudit(`Cadastrou/atualizou dentista "${professional.name}"`),
            })
          }
          onDeleteProfessional={(id) =>
            dispatch({
              type: 'AGENDA_DELETE_PROFESSIONAL',
              id,
              audit: makeAudit(`Removeu dentista ${id}`),
            })
          }
          onUpdateProfessional={(id, patch) =>
            dispatch({
              type: 'AGENDA_UPDATE_PROFESSIONAL',
              id,
              patch,
              audit: makeAudit(`Atualizou expediente do profissional ${id}`),
            })
          }
          onSaveStaff={(member) =>
            dispatch({
              type: 'AGENDA_SAVE_STAFF',
              member,
              audit: makeAudit(`Cadastrou/convidou colaborador "${member.name}" (${member.role})`),
            })
          }
          onDeleteStaff={(id) =>
            dispatch({
              type: 'AGENDA_DELETE_STAFF',
              id,
              audit: makeAudit(`Removeu colaborador ${id}`),
            })
          }
          onUpdateSettings={(patch) =>
            dispatch({
              type: 'AGENDA_SET_SETTINGS',
              patch,
              audit: makeAudit(`Atualizou matriz de permissões/configurações da agenda`),
            })
          }
          onToast={toast}
          onClose={() => setSettingsModal(null)}
        />
      )}
    </div>
  );
}
