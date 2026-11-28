import React, { useState, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useApp } from '../store/AppContext';
import { age, fmtDate, uid, todayISO, colorFor } from '../lib/utils';
import { isPatientIncomplete } from '../lib/agenda/model';
import { PatientFichaClinicaForm } from './PatientDetails';
import {
  Search,
  Plus,
  ChevronRight,
  ShieldAlert,
  Phone,
  HeartPulse,
  AlertTriangle,
  ClipboardCheck,
} from 'lucide-react';

export default function Patients() {
  const { state, dispatch, toast } = useApp();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [query, setQuery] = useState('');
  const [filterInsurance, setFilterInsurance] = useState('all');
  const [filterTag, setFilterTag] = useState('all');
  const [newModalOpen, setNewModalOpen] = useState(false);
  const [manualCompleteId, setManualCompleteId] = useState(null);

  // Paciente aberto para conclusão cadastral (via ?complete= na URL vindo da Agenda ou clique direto na tabela)
  const completeTargetId = manualCompleteId || searchParams.get('complete');
  const completingPatient = useMemo(
    () => state.patients.find((p) => p.id === completeTargetId) || null,
    [state.patients, completeTargetId]
  );

  const closeCompleteModal = () => {
    setManualCompleteId(null);
    if (searchParams.has('complete')) {
      const next = new URLSearchParams(searchParams);
      next.delete('complete');
      setSearchParams(next, { replace: true });
    }
  };

  const incompleteCount = useMemo(
    () => state.patients.filter((p) => isPatientIncomplete(p)).length,
    [state.patients]
  );

  const filteredPatients = useMemo(() => {
    return state.patients.filter((p) => {
      const matchQuery =
        !query.trim() ||
        p.name.toLowerCase().includes(query.toLowerCase()) ||
        (p.cpf || '').includes(query) ||
        (p.phone || '').includes(query);

      const matchInsurance = filterInsurance === 'all' || p.insurance === filterInsurance;
      const matchTag =
        filterTag === 'all'
          ? true
          : filterTag === 'incomplete'
          ? isPatientIncomplete(p)
          : p.tags && p.tags.includes(filterTag);

      return matchQuery && matchInsurance && matchTag;
    });
  }, [state.patients, query, filterInsurance, filterTag]);

  const handleSaveNewPatient = (data) => {
    const newPatient = {
      id: uid('pt'),
      ...data,
      createdAt: todayISO(),
      color: colorFor(data.name || 'Paciente'),
      incompleteRegistration: !data.cpf || !data.birth,
      anamnesis: {
        allergies: 'Nenhuma',
        conditions: 'Nenhuma',
        medications: 'Nenhum',
        smoker: false,
        pregnant: false,
        bleeding: false,
        complaint: data.notes || 'Consulta inicial de avaliação',
        updatedAt: todayISO(),
      },
    };

    dispatch({ type: 'ADD_PATIENT', patient: newPatient });
    setNewModalOpen(false);
    toast(`Paciente ${newPatient.name} cadastrado com sucesso!`);
    navigate(`/pacientes/${newPatient.id}`);
  };

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Base de Pacientes & Prontuários</h1>
          <p>
            {state.patients.length} pacientes na clínica. Cadastros completos, anamnese e odontograma centralizados.
          </p>
        </div>

        <div className="actions">
          <button
            className="btn btn-primary"
            onClick={() => setNewModalOpen(true)}
            id="btn-open-new-patient-modal"
          >
            <Plus size={16} />
            Cadastrar Novo Paciente
          </button>
        </div>
      </div>

      {/* Alerta de Recepção quando existem pacientes pré-cadastrados rapidamente pela Agenda */}
      {incompleteCount > 0 && (
        <div
          className="card row between wrap mb"
          style={{
            padding: '12px 18px',
            borderColor: 'rgba(245, 158, 11, 0.45)',
            background: 'rgba(245, 158, 11, 0.1)',
            gap: 12,
          }}
        >
          <div className="row" style={{ gap: 10 }}>
            <AlertTriangle size={18} color="#f59e0b" />
            <div className="small">
              <b style={{ color: '#f59e0b' }}>
                Atenção Recepção — {incompleteCount}{' '}
                {incompleteCount === 1
                  ? 'pré-cadastro rápido aguardando conclusão'
                  : 'pré-cadastros rápidos aguardando conclusão'}
                :
              </b>{' '}
              pacientes agendados rapidamente pela Agenda precisam ter CPF, nascimento, endereço e convênio
              concluídos ao chegarem na recepção.
            </div>
          </div>
          <button
            type="button"
            className="btn btn-xs btn-primary"
            onClick={() => setFilterTag(filterTag === 'incomplete' ? 'all' : 'incomplete')}
          >
            {filterTag === 'incomplete' ? 'Mostrar todos' : `Ver pendentes (${incompleteCount})`}
          </button>
        </div>
      )}

      {/* Barra de Busca e Filtros */}
      <div className="card row between wrap mb" style={{ padding: '14px 18px' }}>
        <div className="row wrap grow" style={{ maxWidth: 780 }}>
          <div className="search grow" style={{ maxWidth: 340 }}>
            <Search size={16} />
            <input
              type="text"
              placeholder="Filtrar por nome, CPF ou telefone..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              id="patients-search-input"
            />
          </div>

          <select
            className="select"
            style={{ width: 170 }}
            value={filterInsurance}
            onChange={(e) => setFilterInsurance(e.target.value)}
          >
            <option value="all">Todos os Convênios</option>
            <option value="Particular">Particular</option>
            <option value="OdontoPrev">OdontoPrev</option>
            <option value="Amil Dental">Amil Dental</option>
            <option value="SulAmérica Odonto">SulAmérica</option>
            <option value="Bradesco Dental">Bradesco Dental</option>
          </select>

          <div className="seg">
            <button
              className={filterTag === 'all' ? 'on' : ''}
              onClick={() => setFilterTag('all')}
            >
              Todos
            </button>
            <button
              className={filterTag === 'incomplete' ? 'on' : ''}
              onClick={() => setFilterTag('incomplete')}
            >
              Pendentes ({incompleteCount})
            </button>
            <button
              className={filterTag === 'VIP' ? 'on' : ''}
              onClick={() => setFilterTag('VIP')}
            >
              VIP
            </button>
            <button
              className={filterTag === 'Ortodontia' ? 'on' : ''}
              onClick={() => setFilterTag('Ortodontia')}
            >
              Orto
            </button>
          </div>
        </div>

        <span className="small muted">
          Mostrando <b>{filteredPatients.length}</b> pacientes
        </span>
      </div>

      {/* Se a clínica ainda não tiver pacientes cadastrados, exibe o formulário completo direto na página! */}
      {state.patients.length === 0 && !newModalOpen && (
        <div className="mb">
          <PatientFichaClinicaForm
            isNew
            initial={{}}
            onSave={(data) => {
              const newPt = {
                id: uid('pt'),
                ...data,
                createdAt: todayISO(),
                color: colorFor(data.name || 'Paciente'),
                incompleteRegistration: !data.cpf || !data.birth,
                anamnesis: {
                  allergies: 'Nenhuma',
                  conditions: 'Nenhuma',
                  medications: 'Nenhum',
                  smoker: false,
                  pregnant: false,
                  bleeding: false,
                  complaint: data.notes || 'Avaliação inicial',
                  updatedAt: todayISO(),
                },
              };
              dispatch({ type: 'ADD_PATIENT', patient: newPt });
              toast(`Paciente ${newPt.name} cadastrado com sucesso!`);
              navigate(`/pacientes/${newPt.id}`);
            }}
          />
        </div>
      )}

      {/* Tabela de Pacientes */}
      <div className="card table-wrap" style={{ padding: 0 }}>
        <table className="table">
          <thead>
            <tr>
              <th>Paciente</th>
              <th>Contato</th>
              <th>Convênio</th>
              <th>Idade / Nascimento</th>
              <th>Status / Alertas</th>
              <th style={{ textAlign: 'right' }}>Ação</th>
            </tr>
          </thead>
          <tbody>
            {filteredPatients.length === 0 ? (
              <tr>
                <td colSpan={6} className="empty">
                  Nenhum paciente encontrado com esses filtros.
                </td>
              </tr>
            ) : (
              filteredPatients.map((pt) => {
                const hasAllergy =
                  pt.anamnesis?.allergies && pt.anamnesis.allergies !== 'Nenhuma';
                const hasCondition =
                  pt.anamnesis?.conditions && pt.anamnesis.conditions !== 'Nenhuma';
                const incomplete = isPatientIncomplete(pt);

                return (
                  <tr
                    key={pt.id}
                    className="clickable"
                    onClick={() =>
                      incomplete
                        ? setManualCompleteId(pt.id)
                        : navigate(`/pacientes/${pt.id}`)
                    }
                  >
                    <td>
                      <div className="row">
                        <div className="avatar" style={{ background: pt.color }}>
                          {pt.name.slice(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <b style={{ fontSize: 13.5 }}>{pt.name}</b>
                          {incomplete && (
                            <span
                              className="badge b-warn small"
                              style={{ marginLeft: 6, padding: '1px 6px', fontSize: 10 }}
                            >
                              Pré-cadastro Agenda
                            </span>
                          )}
                          {!incomplete && pt.tags?.length > 0 && (
                            <span
                              className="badge b-violet small"
                              style={{ marginLeft: 6, padding: '1px 6px', fontSize: 10 }}
                            >
                              {pt.tags[0]}
                            </span>
                          )}
                          <div className="small faint">
                            CPF: {pt.cpf || 'Pendente de preenchimento'}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td>
                      <div className="small">
                        <div className="row" style={{ gap: 4 }}>
                          <Phone size={12} color="var(--brand)" />
                          <span>{pt.phone || '—'}</span>
                        </div>
                        <div className="faint">{pt.email || 'E-mail não informado'}</div>
                      </div>
                    </td>

                    <td>
                      <span
                        className={`badge small ${
                          pt.insurance === 'Particular' ? 'b-brand' : 'b-info'
                        }`}
                      >
                        {pt.insurance || 'Particular'}
                      </span>
                    </td>

                    <td>
                      {pt.birth ? (
                        <div className="small">
                          <b>{age(pt.birth)} anos</b>
                          <div className="faint">{fmtDate(pt.birth)}</div>
                        </div>
                      ) : (
                        <span className="small faint">Nascimento pendente</span>
                      )}
                    </td>

                    <td>
                      <div className="row wrap" style={{ gap: 4 }}>
                        {incomplete && (
                          <span className="badge b-warn small">
                            <AlertTriangle size={11} /> Concluir na recepção
                          </span>
                        )}
                        {hasAllergy && (
                          <span className="badge b-danger small" title="Alergia grave">
                            <ShieldAlert size={12} />
                            {pt.anamnesis.allergies}
                          </span>
                        )}
                        {hasCondition && (
                          <span className="badge b-warn small">
                            <HeartPulse size={12} />
                            {pt.anamnesis.conditions}
                          </span>
                        )}
                        {!incomplete && !hasAllergy && !hasCondition && (
                          <span className="small faint">Cadastro completo</span>
                        )}
                      </div>
                    </td>

                    <td style={{ textAlign: 'right' }}>
                      <div className="row" style={{ justifyContent: 'flex-end', gap: 6 }}>
                        {incomplete && (
                          <button
                            type="button"
                            className="btn btn-xs btn-primary"
                            onClick={(e) => {
                              e.stopPropagation();
                              setManualCompleteId(pt.id);
                            }}
                          >
                            <ClipboardCheck size={13} /> Concluir Cadastro
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-sm btn-ghost"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/pacientes/${pt.id}`);
                          }}
                        >
                          Prontuário <ChevronRight size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Modal de Conclusão de Pré-Cadastro Rápido (Recepção) */}
      {completingPatient && (
        <div className="modal-backdrop" onClick={closeCompleteModal}>
          <div
            className="modal wide"
            style={{ maxWidth: 980, maxHeight: '92vh', overflowY: 'auto', padding: 0 }}
            onClick={(e) => e.stopPropagation()}
          >
            <PatientFichaClinicaForm
              key={completingPatient.id}
              initial={completingPatient}
              professionals={state.professionals}
              onCancel={closeCompleteModal}
              onSave={(patch) => {
                dispatch({
                  type: 'UPDATE_PATIENT',
                  id: completingPatient.id,
                  patch: {
                    ...patch,
                    incompleteRegistration: false,
                    tags: (patch.tags || []).filter((t) => t !== 'Pré-cadastro'),
                  },
                });
                closeCompleteModal();
                toast(`Ficha cadastral de ${patch.name} concluída com sucesso!`);
                navigate(`/pacientes/${completingPatient.id}`);
              }}
            />
          </div>
        </div>
      )}

      {/* Modal de Cadastro Completo de Novo Paciente */}
      {newModalOpen && (
        <div className="modal-backdrop" onClick={() => setNewModalOpen(false)}>
          <div
            className="modal wide"
            style={{ maxWidth: 980, maxHeight: '92vh', overflowY: 'auto', padding: 0 }}
            onClick={(e) => e.stopPropagation()}
          >
            <PatientFichaClinicaForm
              isNew
              initial={{}}
              professionals={state.professionals}
              onCancel={() => setNewModalOpen(false)}
              onSave={handleSaveNewPatient}
            />
          </div>
        </div>
      )}
    </div>
  );
}
