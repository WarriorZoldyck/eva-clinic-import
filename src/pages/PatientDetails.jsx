import React, { useState } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { useApp } from '../store/AppContext';
import { age, fmtDate, BRL, todayISO, uid, colorFor } from '../lib/utils';
import { isPatientIncomplete } from '../lib/agenda/model';
import { PLAN_STATUS } from '../lib/dental';
import Odontogram from '../components/Odontogram';
import DentalViewer3D from '../components/DentalViewer3D';
import SpinCommercialAssistant from '../components/SpinCommercialAssistant';
import {
  User,
  Layers,
  Sparkles,
  FileSpreadsheet,
  HeartPulse,
  Clock,
  Image as ImageIcon,
  DollarSign,
  Plus,
  CheckCircle,
  AlertTriangle,
  Printer,
  ChevronLeft,
  X,
  FileCheck,
  Eye,
  ShieldCheck,
  Send,
  Box,
  Save,
  UserPlus,
  Edit3,
} from 'lucide-react';

function formatPhone(val) {
  if (!val) return '';
  const digits = String(val).replace(/\D/g, '').slice(0, 11);
  if (!digits) return '';
  if (digits.length <= 2) return `(${digits}`;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7, 11)}`;
}

function formatCpf(val) {
  if (!val) return '';
  const digits = String(val).replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 3)}.${digits.slice(3)}`;
  if (digits.length <= 9) return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9, 11)}`;
}

function formatCep(val) {
  if (!val) return '';
  const digits = String(val).replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 5) return digits;
  return `${digits.slice(0, 5)}-${digits.slice(5, 8)}`;
}

function normalizeOriginCategory(raw) {
  if (!raw) return 'Indicação';
  const s = String(raw).toLowerCase();
  if (s.includes('anúncio') || s.includes('anuncio') || s.includes('tráfego') || s.includes('ads')) {
    return 'Anúncio (Tráfego Pago)';
  }
  if (s.includes('porta') || s.includes('fachada') || s.includes('passante') || s.includes('recepção')) {
    return 'Porta / Fachada';
  }
  if (s.includes('indica')) return 'Indicação';
  if (s.includes('instagram') || s.includes('facebook') || s.includes('redes')) {
    return 'Redes Sociais (Orgânico)';
  }
  if (s.includes('google') || s.includes('site')) return 'Busca no Google / Site';
  if (s.includes('convênio') || s.includes('convenio')) return 'Convênio';
  if (s.includes('whatsapp')) return 'WhatsApp';
  return raw;
}

function normalizeAddressString(addr) {
  if (!addr) return '';
  if (typeof addr === 'string') return addr;
  if (typeof addr === 'object') return addr.full || addr.street || '';
  return '';
}

export default function PatientDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { state, dispatch, toast } = useApp();

  const isCreatingNew = id === 'novo' || state.patients.length === 0;
  const patient = isCreatingNew
    ? null
    : state.patients.find((p) => p.id === id) || state.patients[0];

  const requestedTab = searchParams.get('tab');
  const [activeTab, setActiveTab] = useState(() => {
    if (requestedTab) return requestedTab;
    if (patient && isPatientIncomplete(patient)) return 'ficha';
    return 'ficha';
  });

  const [selectedTooth3D, setSelectedTooth3D] = useState(16);
  const [newEvoText, setNewEvoText] = useState('');
  const [newEvoProf, setNewEvoProf] = useState(state.professionals[0]?.id || 'pr1');
  const [viewingXray, setViewingXray] = useState(false);
  const [spinCopilotOpen, setSpinCopilotOpen] = useState(false);

  // Se não há pacientes na clínica ou a rota é /pacientes/novo, exibe o formulário completo de Novo Paciente diretamente na página!
  if (isCreatingNew || !patient) {
    return (
      <div className="page" style={{ maxWidth: 1180, margin: '0 auto' }}>
        <div className="row between wrap mb" style={{ marginBottom: 12 }}>
          <button className="btn btn-ghost btn-sm" onClick={() => navigate('/pacientes')}>
            <ChevronLeft size={16} /> Voltar para Lista de Pacientes
          </button>
        </div>

        <PatientFichaClinicaForm
          isNew
          initial={{}}
          professionals={state.professionals}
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
                complaint: data.notes || 'Avaliação odontológica inicial',
                updatedAt: todayISO(),
              },
            };
            dispatch({ type: 'ADD_PATIENT', patient: newPt });
            toast(`Paciente ${newPt.name} cadastrado com sucesso!`);
            navigate(`/pacientes/${newPt.id}`);
          }}
          onCancel={() => navigate('/pacientes')}
        />
      </div>
    );
  }

  const patientPlans = state.plans.filter((p) => p.patientId === patient.id);
  const patientEvolutions = state.evolutions.filter((e) => e.patientId === patient.id);
  const patientDocs = state.documents.filter((d) => d.patientId === patient.id);
  const patientOdonto = state.odontogram[patient.id] || {};
  const patientTx = state.transactions.filter((t) => t.patientId === patient.id);
  const incomplete = isPatientIncomplete(patient);
  const patientAge = age(patient.birth);

  const handleAddEvolution = (e) => {
    e.preventDefault();
    if (!newEvoText.trim()) return;

    const evo = {
      id: uid('ev'),
      patientId: patient.id,
      professionalId: newEvoProf,
      date: todayISO(),
      text: newEvoText.trim(),
    };

    dispatch({ type: 'ADD_EVOLUTION', evo });
    setNewEvoText('');
    toast('Evolução clínica registrada no prontuário.');
  };

  const handleApprovePlan = (planId) => {
    dispatch({ type: 'PLAN_APPROVE', id: planId });
    toast('Plano aprovado! As parcelas foram geradas no contas a receber.');
  };

  const handleExecuteItem = (planId, itemId) => {
    dispatch({ type: 'ITEM_DONE', planId, itemId });
    toast('Procedimento realizado! Estoque atualizado e evolução gerada automaticamente.');
  };

  return (
    <div className="page" style={{ maxWidth: 1680 }}>
      {/* Barra Superior de Navegação + Botão de Cadastrar Novo Paciente */}
      <div className="row between wrap mb" style={{ marginBottom: 12, gap: 10 }}>
        <button className="btn btn-ghost btn-sm" onClick={() => navigate('/pacientes')}>
          <ChevronLeft size={16} /> Voltar para Lista de Pacientes
        </button>

        <div className="row wrap" style={{ gap: 8 }}>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setActiveTab('ficha')}
          >
            <Edit3 size={14} /> Editar Dados Cadastrais
          </button>
          <button
            type="button"
            className="btn btn-sm btn-primary"
            onClick={() => navigate('/pacientes/novo')}
          >
            <UserPlus size={14} /> + Cadastrar Novo Paciente
          </button>
        </div>
      </div>

      {/* Alerta caso tenha vindo de Pré-cadastro Rápido pela Agenda */}
      {incomplete && (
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
            <span className="small">
              <b style={{ color: '#f59e0b' }}>Ficha Cadastral Pendente:</b> este paciente foi adicionado por pré-cadastro rápido na Agenda. Preencha os campos na aba <b>Ficha Clínica</b> abaixo para concluir o cadastro.
            </span>
          </div>
          {activeTab !== 'ficha' && (
            <button
              type="button"
              className="btn btn-primary btn-xs"
              onClick={() => setActiveTab('ficha')}
            >
              Abrir Ficha Clínica Editável →
            </button>
          )}
        </div>
      )}

      {/* Hero do Paciente */}
      <div className="patient-clinical-header-card mb">
        <div className="row" style={{ gap: 16 }}>
          <div
            className="patient-photo-circle"
            style={{
              width: 58,
              height: 58,
              borderRadius: '50%',
              background: patient.color || 'linear-gradient(135deg, #0d9488, #0284c7)',
              display: 'grid',
              placeItems: 'center',
              color: '#fff',
              fontWeight: 800,
              fontSize: 20,
              boxShadow: '0 4px 12px rgba(13, 148, 136, 0.25)',
              flexShrink: 0,
            }}
          >
            {(patient.name || 'PA').slice(0, 2).toUpperCase()}
          </div>

          <div>
            <div className="row wrap" style={{ gap: 8 }}>
              <h2 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', letterSpacing: '-0.02em', margin: 0 }}>
                {patient.name}
              </h2>
              {incomplete && <span className="badge b-warn small">Cadastro pendente</span>}
            </div>
            <div className="small faint" style={{ marginTop: 2 }}>
              {patientAge !== null ? `${patientAge} anos` : 'Idade pendente'},{' '}
              {patient.gender === 'M' ? 'Masculino' : patient.gender === 'O' ? 'Outro' : 'Feminino'} •{' '}
              {patient.birth ? fmtDate(patient.birth) : 'Nascimento pendente'} • CPF:{' '}
              {patient.cpf || 'Não informado'}
            </div>
          </div>
        </div>

        {/* Coluna Contato */}
        <div className="header-info-col">
          <span className="info-col-label">Contato</span>
          <div className="info-col-val">{patient.phone || '—'}</div>
          <div className="info-col-sub">{patient.email || 'E-mail não informado'}</div>
        </div>

        {/* Coluna Convênio / Endereço */}
        <div className="header-info-col">
          <span className="info-col-label">Convênio / Cidade</span>
          <div className="info-col-val">{patient.insurance || 'Particular'}</div>
          <div className="info-col-sub">
            {normalizeAddressString(patient.address) || 'Endereço não informado'}
          </div>
        </div>

        {/* Coluna Último Atendimento */}
        <div className="header-info-col">
          <span className="info-col-label">Último atendimento</span>
          <div className="info-col-val">
            {patientEvolutions[0]?.date ? fmtDate(patientEvolutions[0].date) : 'Sem registro'}
          </div>
          <div className="info-col-sub">
            {patientPlans[0]?.title || 'Avaliação Inicial'}
          </div>
        </div>

        {/* Botões de Ação Primária */}
        <div className="header-action-col row wrap" style={{ gap: 8 }}>
          <button
            type="button"
            className="btn"
            style={{
              height: 40,
              borderRadius: 10,
              borderColor: 'rgba(124, 92, 255, 0.4)',
              background: 'rgba(124, 92, 255, 0.1)',
              fontWeight: 700,
            }}
            onClick={() => setSpinCopilotOpen(true)}
            title="Abrir Co-piloto Comercial SPIN sem sair da tela clínica atual"
            id="btn-open-spin-copilot"
          >
            <Sparkles size={15} color="#7c5cff" /> Co-piloto SPIN
          </button>
          <button
            className="btn btn-primary"
            style={{
              background: '#0d9488',
              color: '#ffffff',
              borderRadius: 10,
              fontWeight: 700,
              padding: '0 18px',
              height: 40,
              boxShadow: '0 4px 14px rgba(13, 148, 136, 0.3)',
            }}
            onClick={() => navigate('/agenda')}
            id="btn-new-appointment-hero"
          >
            <Plus size={16} /> Agendar Consulta
          </button>
        </div>
      </div>

      {/* Barra de Abas do Prontuário */}
      <div className="clinical-nav-tabs mb">
        <button
          className={`clinical-tab-item ${activeTab === 'ficha' ? 'active' : ''}`}
          onClick={() => setActiveTab('ficha')}
          id="tab-ficha-clinica"
        >
          <User size={15} /> Ficha Clínica (Dados Cadastrais)
        </button>

        <button
          className={`clinical-tab-item ${activeTab === 'anamnesis' ? 'active' : ''}`}
          onClick={() => setActiveTab('anamnesis')}
        >
          <HeartPulse size={15} /> Anamnese
        </button>

        <button
          className={`clinical-tab-item ${activeTab === 'odonto' ? 'active' : ''}`}
          onClick={() => setActiveTab('odonto')}
          id="tab-odonto-main"
        >
          <Layers size={15} /> Odontograma
        </button>

        <button
          className={`clinical-tab-item ${activeTab === 'evolution' ? 'active' : ''}`}
          onClick={() => setActiveTab('evolution')}
        >
          <Clock size={15} /> Evolução
        </button>

        <button
          className={`clinical-tab-item ${activeTab === 'docs' ? 'active' : ''}`}
          onClick={() => setActiveTab('docs')}
        >
          <FileSpreadsheet size={15} /> Documentos
        </button>

        <button
          className={`clinical-tab-item ${activeTab === 'imagens' ? 'active' : ''}`}
          onClick={() => setActiveTab('imagens')}
        >
          <ImageIcon size={15} /> Imagens & Raio-X
        </button>

        <button
          className={`clinical-tab-item ${activeTab === 'plans' ? 'active' : ''}`}
          onClick={() => setActiveTab('plans')}
        >
          <FileCheck size={15} /> Plano de Tratamento
        </button>

        <button
          className={`clinical-tab-item ${activeTab === '3d' ? 'active' : ''}`}
          onClick={() => setActiveTab('3d')}
          id="tab-3d-main"
        >
          <Box size={15} /> Escaneamento 3D (iTero)
        </button>

        <button
          className={`clinical-tab-item ${activeTab === 'financial' ? 'active' : ''}`}
          onClick={() => setActiveTab('financial')}
        >
          <DollarSign size={15} /> Financeiro
        </button>

        <button
          className={`clinical-tab-item ${activeTab === 'spin' ? 'active' : ''}`}
          onClick={() => setActiveTab('spin')}
          id="tab-spin-ia"
        >
          <Sparkles size={15} /> Assistente SPIN (IA)
        </button>
      </div>

      {/* 0. ABA FICHA CLÍNICA (DADOS CADASTRAIS COMPLETOS E EDITÁVEIS) */}
      {activeTab === 'ficha' && (
        <PatientFichaClinicaForm
          key={patient.id}
          initial={patient}
          professionals={state.professionals}
          onSave={(patch) => {
            dispatch({
              type: 'UPDATE_PATIENT',
              id: patient.id,
              patch: {
                ...patch,
                incompleteRegistration: false,
                tags: (patch.tags || []).filter((t) => t !== 'Pré-cadastro'),
              },
            });
            toast(`Dados cadastrais de ${patch.name} atualizados com sucesso!`);
          }}
        />
      )}

      {/* 0B. ABA ASSISTENTE COMERCIAL SPIN (IA) */}
      {activeTab === 'spin' && (
        <SpinCommercialAssistant
          key={patient.id}
          patient={patient}
          plans={patientPlans}
        />
      )}

      {/* CO-PILOTO LATERAL SPIN (permite anotar sem sair do Odontograma/Plano) */}
      {spinCopilotOpen && (
        <SpinCommercialAssistant
          key={`${patient.id}_copilot`}
          patient={patient}
          plans={patientPlans}
          compact
          onClose={() => setSpinCopilotOpen(false)}
        />
      )}

      {/* 1. Odontograma 2D */}
      {activeTab === 'odonto' && (
        <Odontogram patientId={patient.id} onOpen3D={() => setActiveTab('3d')} />
      )}

      {/* 2. Visualizador 3D */}
      {activeTab === '3d' && (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="card-head" style={{ padding: '14px 20px', borderBottom: '1px solid var(--border)' }}>
            <div>
              <h3 style={{ display: 'flex', alignItems: 'center', gap: 8, margin: 0, fontSize: 15 }}>
                <Sparkles size={18} color="var(--brand)" />
                Escaneamento Odontológico 3D (estilo iTero) — {patient.name}
              </h3>
              <span className="sub" style={{ fontSize: 12, color: 'var(--text-2)' }}>
                Modelo intraoral flutuante sem pedestal • Gire com botão esquerdo, translade com direito, zoom no scroll e clique para inspecionar
              </span>
            </div>
            <button className="btn btn-sm btn-ghost" onClick={() => setActiveTab('odonto')}>
              <Layers size={14} /> Voltar ao Odontograma 2D
            </button>
          </div>

          <DentalViewer3D
            patientOdonto={patientOdonto}
            initialSelected={selectedTooth3D}
            onSelectTooth={(n) => setSelectedTooth3D(n)}
          />
        </div>
      )}

      {/* 3. Planos de Tratamento & Orçamentos */}
      {activeTab === 'plans' && (
        <div className="col" style={{ gap: 20 }}>
          {patientPlans.length === 0 ? (
            <div className="card empty">
              <FileSpreadsheet size={40} />
              <p>Nenhum plano de tratamento criado para este paciente ainda.</p>
              <button
                className="btn btn-primary btn-sm mt"
                onClick={() => setActiveTab('odonto')}
              >
                Abrir Odontograma para Adicionar Procedimentos
              </button>
            </div>
          ) : (
            patientPlans.map((plan) => {
              const prof = state.professionals.find((pr) => pr.id === plan.professionalId);
              const total = plan.items.reduce((s, i) => s + i.price, 0) * (1 - (plan.discount || 0) / 100);
              const doneCount = plan.items.filter((i) => i.status === 'realizado').length;
              const pct = Math.round((doneCount / plan.items.length) * 100) || 0;

              return (
                <div key={plan.id} className="card">
                  <div className="card-head">
                    <div>
                      <div className="row">
                        <h3>{plan.title}</h3>
                        <span className={`badge ${PLAN_STATUS[plan.status]?.cls}`}>
                          {PLAN_STATUS[plan.status]?.label}
                        </span>
                      </div>
                      <span className="sub">
                        Criado em {fmtDate(plan.createdAt)} · Responsável: {prof?.name}
                      </span>
                    </div>

                    <div className="row wrap">
                      {plan.status === 'aguardando' && (
                        <button
                          className="btn btn-ok btn-sm"
                          onClick={() => handleApprovePlan(plan.id)}
                          id={`btn-approve-plan-${plan.id}`}
                        >
                          <CheckCircle size={14} /> Aprovar Orçamento
                        </button>
                      )}
                      <button
                        className="btn btn-sm"
                        onClick={() => toast('Comprovante / Orçamento impresso com sucesso!')}
                      >
                        <Printer size={14} /> Imprimir Orçamento
                      </button>
                    </div>
                  </div>

                  <div className="mb">
                    <div className="row between small mb" style={{ marginBottom: 6 }}>
                      <span className="muted">Progresso Clínico</span>
                      <b>
                        {doneCount} de {plan.items.length} procedimentos realizados ({pct}%)
                      </b>
                    </div>
                    <div className="progress">
                      <div style={{ width: `${pct}%` }} />
                    </div>
                  </div>

                  <div className="table-wrap mb">
                    <table className="table">
                      <thead>
                        <tr>
                          <th>Procedimento</th>
                          <th>Dente / Faces</th>
                          <th>Valor</th>
                          <th>Status de Execução</th>
                          <th style={{ textAlign: 'right' }}>Ação Clínica</th>
                        </tr>
                      </thead>
                      <tbody>
                        {plan.items.map((it) => (
                          <tr key={it.id}>
                            <td>
                              <b>{it.name}</b>
                            </td>
                            <td>
                              {it.tooth ? (
                                <span className="mono badge plain">
                                  Dente {it.tooth} {it.faces?.length > 0 ? `(${it.faces.join(', ')})` : ''}
                                </span>
                              ) : (
                                <span className="faint">—</span>
                              )}
                            </td>
                            <td>
                              <b>{BRL(it.price)}</b>
                            </td>
                            <td>
                              <span
                                className={`badge small ${
                                  it.status === 'realizado' ? 'b-ok' : 'b-warn'
                                }`}
                              >
                                {it.status === 'realizado' ? 'Realizado' : 'Pendente'}
                              </span>
                              {it.doneAt && (
                                <span className="small faint mono display-block">
                                  em {fmtDate(it.doneAt)}
                                </span>
                              )}
                            </td>
                            <td style={{ textAlign: 'right' }}>
                              {it.status !== 'realizado' ? (
                                <button
                                  className="btn btn-ok btn-xs"
                                  onClick={() => handleExecuteItem(plan.id, it.id)}
                                  id={`btn-execute-${it.id}`}
                                >
                                  <CheckCircle size={12} /> Marcar como Realizado
                                </button>
                              ) : (
                                <span className="small faint">Concluído</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div
                    className="row between wrap"
                    style={{
                      background: 'var(--surface-2)',
                      padding: '12px 16px',
                      borderRadius: 'var(--radius)',
                    }}
                  >
                    <div className="row">
                      <span className="small muted">
                        Condição: <b>{plan.installments}x de {BRL(total / plan.installments)}</b> via{' '}
                        <b>{plan.method}</b>
                      </span>
                    </div>

                    <div className="row">
                      <span className="muted small">Total do Tratamento:</span>
                      <h4 style={{ fontSize: 18, color: 'var(--brand)' }}>{BRL(total)}</h4>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* 4. Anamnese Completa */}
      {activeTab === 'anamnesis' && (
        <AnamnesisForm
          key={patient.id}
          patient={patient}
          onSave={(nextAnamnesis) => {
            dispatch({
              type: 'UPDATE_PATIENT',
              id: patient.id,
              patch: {
                anamnesis: {
                  ...nextAnamnesis,
                  updatedAt: todayISO(),
                },
              },
            });
            toast('Anamnese do paciente atualizada com sucesso!');
          }}
        />
      )}

      {/* 5. Evolução Clínica */}
      {activeTab === 'evolution' && (
        <div className="grid g-main">
          <div className="card">
            <div className="card-head">
              <h3>
                <Clock size={18} color="var(--brand)" />
                Linha do Tempo das Sessões Clínicas
              </h3>
            </div>

            {patientEvolutions.length === 0 ? (
              <p className="empty">Nenhuma evolução clínica registrada ainda para este paciente.</p>
            ) : (
              <div className="timeline">
                {patientEvolutions.map((evo) => {
                  const prof = state.professionals.find((pr) => pr.id === evo.professionalId);
                  return (
                    <div key={evo.id} className="tl-item">
                      <div className="row between mb" style={{ marginBottom: 4 }}>
                        <b style={{ fontSize: 13 }}>{prof?.name || 'Profissional'}</b>
                        <span className="mono small faint">{fmtDate(evo.date)}</span>
                      </div>
                      <p style={{ fontSize: 13.5, color: 'var(--text)', whiteSpace: 'pre-wrap' }}>
                        {evo.text}
                      </p>
                      {evo.auto && (
                        <span className="badge b-brand small mt" style={{ marginTop: 6 }}>
                          Registro Automático de Procedimento
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <form onSubmit={handleAddEvolution} className="card">
            <div className="card-head">
              <h3>Nova Evolução Clínica</h3>
            </div>

            <div className="field mb">
              <label>Dentista Atendente:</label>
              <select
                className="select"
                value={newEvoProf}
                onChange={(e) => setNewEvoProf(e.target.value)}
              >
                {state.professionals.map((pr) => (
                  <option key={pr.id} value={pr.id}>
                    {pr.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="field mb">
              <label>Relato do Procedimento / Anotações:</label>
              <textarea
                className="textarea"
                rows={6}
                placeholder="Ex: Anestesia infiltrativa terminal. Preparo cavitário, aplicação de silano e restauração em resina composta no dente 16..."
                value={newEvoText}
                onChange={(e) => setNewEvoText(e.target.value)}
                required
              />
            </div>

            <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
              <Send size={15} /> Gravar no Prontuário
            </button>
          </form>
        </div>
      )}

      {/* 6. Documentos & Imagens / Raio-X */}
      {(activeTab === 'docs' || activeTab === 'imagens') && (
        <div className="card">
          <div className="card-head">
            <div>
              <h3>
                <ImageIcon size={18} color="var(--brand)" />
                {activeTab === 'imagens'
                  ? 'Imagens Intraorais & Exames Radiológicos'
                  : 'Documentação Digital, Receituários & Termos'}
              </h3>
              <span className="sub">
                Radiografias panorâmicas, periapicais, atestados e termos de consentimento assinados
              </span>
            </div>
            <button
              className="btn btn-sm btn-primary"
              onClick={() => {
                const newDoc = {
                  id: uid('dc'),
                  patientId: patient.id,
                  name:
                    activeTab === 'imagens'
                      ? 'Radiografia Panorâmica Digital'
                      : 'Termo de Consentimento Livre e Esclarecido',
                  type: activeTab === 'imagens' ? 'Imagem' : 'PDF',
                  date: todayISO(),
                };
                dispatch({ type: 'ADD_DOCUMENT', doc: newDoc });
                toast('Documento/exame anexado ao prontuário do paciente!');
              }}
            >
              <Plus size={14} /> Anexar {activeTab === 'imagens' ? 'Imagem / Raio-X' : 'Documento'}
            </button>
          </div>

          {patientDocs.length === 0 ? (
            <div className="empty">
              <ImageIcon size={36} />
              <p>Nenhum documento ou imagem anexado ainda. Clique no botão acima para adicionar.</p>
            </div>
          ) : (
            <div className="grid g-3">
              {patientDocs.map((doc) => (
                <div
                  key={doc.id}
                  className="card"
                  style={{
                    background: 'var(--surface-solid)',
                    padding: 14,
                    cursor: doc.type === 'Imagem' ? 'pointer' : 'default',
                    transition: 'transform 0.2s',
                  }}
                  onClick={() => doc.type === 'Imagem' && setViewingXray(true)}
                >
                  {doc.type === 'Imagem' ? (
                    <div
                      style={{
                        position: 'relative',
                        height: 140,
                        borderRadius: 'var(--radius-sm)',
                        overflow: 'hidden',
                        marginBottom: 10,
                        border: '1px solid var(--border)',
                      }}
                    >
                      <img
                        src="/images/panoramica.jpg"
                        alt={doc.name || doc.title}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                      <span
                        style={{
                          position: 'absolute',
                          inset: 0,
                          background: 'rgba(0,0,0,0.3)',
                          display: 'grid',
                          placeItems: 'center',
                          opacity: 0,
                          transition: 'opacity 0.2s',
                        }}
                        className="hover-show"
                      >
                        <Eye size={24} color="#fff" />
                      </span>
                    </div>
                  ) : (
                    <div
                      style={{
                        height: 140,
                        borderRadius: 'var(--radius-sm)',
                        background: 'var(--surface-2)',
                        display: 'grid',
                        placeItems: 'center',
                        marginBottom: 10,
                      }}
                    >
                      <FileCheck size={36} color="var(--brand)" />
                    </div>
                  )}

                  <b style={{ fontSize: 13, display: 'block' }}>{doc.name || doc.title}</b>
                  <div className="row between mt" style={{ fontSize: 11, color: 'var(--text-3)' }}>
                    <span>{doc.type}</span>
                    <span>{fmtDate(doc.date)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {viewingXray && (
            <div className="modal-backdrop" onClick={() => setViewingXray(false)}>
              <div
                className="modal wide"
                style={{ maxWidth: 960, background: '#000' }}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="modal-head" style={{ borderBottom: '1px solid #333' }}>
                  <h3 style={{ color: '#fff' }}>Radiografia Panorâmica — {patient.name}</h3>
                  <button className="btn btn-ghost btn-xs" onClick={() => setViewingXray(false)}>
                    <X size={18} color="#fff" />
                  </button>
                </div>
                <div style={{ padding: 14, textAlign: 'center' }}>
                  <img
                    src="/images/panoramica.jpg"
                    alt="Radiografia Panorâmica em alta definição"
                    style={{ width: '100%', maxHeight: '70vh', objectFit: 'contain' }}
                  />
                  <div className="row between mt" style={{ color: '#aaa', fontSize: 12 }}>
                    <span>Imagem médica em tons de cinza com alta fidelidade diagnóstica.</span>
                    <button
                      className="btn btn-sm btn-ghost"
                      onClick={() => toast('Baixando imagem médica em tamanho original...')}
                    >
                      Download DICOM / JPG
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 7. Financeiro do Paciente */}
      {activeTab === 'financial' && (
        <div className="card">
          <div className="card-head">
            <div>
              <h3>
                <DollarSign size={18} color="var(--brand)" />
                Histórico Financeiro do Paciente
              </h3>
              <span className="sub">
                Todas as faturas, parcelas de orçamentos e comprovantes emitidos
              </span>
            </div>
          </div>

          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Descrição</th>
                  <th>Forma de Pagamento</th>
                  <th>Vencimento / Data</th>
                  <th>Valor</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Ação</th>
                </tr>
              </thead>
              <tbody>
                {patientTx.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="empty">
                      Nenhum lançamento financeiro para este paciente.
                    </td>
                  </tr>
                ) : (
                  patientTx.map((tx) => (
                    <tr key={tx.id}>
                      <td>
                        <b>{tx.description}</b>
                      </td>
                      <td>{tx.method}</td>
                      <td className="mono">{fmtDate(tx.dueDate || tx.date)}</td>
                      <td>
                        <b>{BRL(tx.amount)}</b>
                      </td>
                      <td>
                        <span
                          className={`badge small ${tx.status === 'pago' ? 'b-ok' : 'b-warn'}`}
                        >
                          {tx.status === 'pago' ? 'Pago' : 'Pendente'}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        {tx.status !== 'pago' ? (
                          <button
                            className="btn btn-ok btn-xs"
                            onClick={() => {
                              dispatch({ type: 'PAY_TX', id: tx.id });
                              toast('Pagamento registrado com sucesso!');
                            }}
                          >
                            Dar Baixa
                          </button>
                        ) : (
                          <button
                            className="btn btn-ghost btn-xs"
                            onClick={() => toast('Recibo odontológico gerado em PDF.')}
                          >
                            Emitir Recibo
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// FORMULÁRIO COMPLETO E EDITÁVEL DE FICHA CLÍNICA (DADOS CADASTRAIS DO PACIENTE)
// ============================================================================
export function PatientFichaClinicaForm({
  initial = {},
  isNew = false,
  professionals: professionalsProp,
  onSave,
  onCancel,
}) {
  const { state } = useApp();
  const professionals = professionalsProp || state?.professionals || [];

  const [name, setName] = useState(initial.name || '');
  const [gender, setGender] = useState(initial.gender || 'F');
  const [birth, setBirth] = useState(initial.birth || initial.birthDate || '');
  const [cpf, setCpf] = useState(initial.cpf || '');
  const [rg, setRg] = useState(initial.rg || '');
  const [responsibleProfessionalId, setResponsibleProfessionalId] = useState(
    initial.responsibleProfessionalId || professionals[0]?.id || ''
  );

  const [phone, setPhone] = useState(initial.phone || '');
  const [secondaryPhone, setSecondaryPhone] = useState(initial.secondaryPhone || '');
  const [showSecondPhone, setShowSecondPhone] = useState(Boolean(initial.secondaryPhone));
  const [email, setEmail] = useState(initial.email || '');
  const [instagram, setInstagram] = useState(initial.instagram || '');
  const [facebook, setFacebook] = useState(initial.facebook || '');

  const [quickOrigin, setQuickOrigin] = useState(normalizeOriginCategory(initial.quickOrigin));
  const [adSource, setAdSource] = useState(initial.adSource || 'Instagram Ads');
  const [referredBy, setReferredBy] = useState(initial.referredBy || '');

  const [cep, setCep] = useState(initial.cep || '');
  const [address, setAddress] = useState(normalizeAddressString(initial.address));
  const [neighborhood, setNeighborhood] = useState(initial.neighborhood || '');
  const [city, setCity] = useState(initial.city || 'São Paulo/SP');

  const [maritalStatus, setMaritalStatus] = useState(initial.maritalStatus || 'Solteiro(a)');
  const [occupation, setOccupation] = useState(initial.occupation || '');
  const [fatherName, setFatherName] = useState(initial.fatherName || '');
  const [motherName, setMotherName] = useState(initial.motherName || '');
  const [guardianName, setGuardianName] = useState(initial.guardianName || '');
  const [guardianPhone, setGuardianPhone] = useState(initial.guardianPhone || '');

  const [insurance, setInsurance] = useState(initial.insurance || 'Particular');
  const [tags, setTags] = useState(Array.isArray(initial.tags) ? initial.tags : []);
  const [notes, setNotes] = useState(initial.notes || initial.quickNotes || '');

  const calculatedAge = age(birth);
  const isMinor = calculatedAge !== null && calculatedAge < 18;

  const toggleTag = (tag) => {
    setTags((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSave({
      name: name.trim(),
      gender,
      birth,
      birthDate: birth,
      cpf: cpf.trim(),
      rg: rg.trim(),
      responsibleProfessionalId,
      phone: phone.trim(),
      secondaryPhone: showSecondPhone ? secondaryPhone.trim() : '',
      email: email.trim(),
      instagram: instagram.trim(),
      facebook: facebook.trim(),
      quickOrigin,
      adSource: quickOrigin === 'Anúncio (Tráfego Pago)' ? adSource : '',
      referredBy: quickOrigin === 'Indicação' ? referredBy.trim() : '',
      cep: cep.trim(),
      address: address.trim(),
      neighborhood: neighborhood.trim(),
      city: city.trim(),
      maritalStatus,
      occupation: occupation.trim(),
      fatherName: isMinor ? fatherName.trim() : '',
      motherName: isMinor ? motherName.trim() : '',
      guardianName: isMinor ? guardianName.trim() : '',
      guardianPhone: isMinor ? guardianPhone.trim() : '',
      insurance,
      tags,
      notes: notes.trim(),
    });
  };

  return (
    <form onSubmit={handleSubmit} className="card col" style={{ gap: 20 }}>
      <div className="card-head" style={{ borderBottom: '1px solid var(--border)', paddingBottom: 14 }}>
        <div>
          <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <User size={18} color="var(--brand)" />
            {isNew ? 'Cadastrar Novo Paciente — Ficha Cadastral' : `Ficha Clínica & Dados Cadastrais — ${initial.name}`}
          </h3>
          <span className="sub">
            Dados cadastrais completos, prestador responsável, origem de aquisição, endereço e dados complementares.
          </span>
        </div>

        <div className="row" style={{ gap: 8 }}>
          {onCancel && (
            <button type="button" className="btn btn-sm" onClick={onCancel}>
              Cancelar
            </button>
          )}
          <button type="submit" className="btn btn-primary btn-sm" id="btn-save-ficha-clinica">
            <Save size={15} /> {isNew ? 'Cadastrar Paciente' : 'Salvar Alterações Cadastrais'}
          </button>
        </div>
      </div>

      {/* 1. Identificação Pessoal & Prestador Responsável */}
      <div>
        <h4 style={{ fontSize: 12.5, textTransform: 'uppercase', color: 'var(--brand)', letterSpacing: '0.08em', marginBottom: 12 }}>
          1. Identificação Pessoal & Prestador Responsável
        </h4>
        <div className="grid g-3">
          <div className="field" style={{ gridColumn: 'span 2' }}>
            <label>Nome Completo *</label>
            <input
              type="text"
              className="input"
              placeholder="Ex.: Mariana Costa Oliveira"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div className="field">
            <label>Sexo *</label>
            <select className="select" value={gender} onChange={(e) => setGender(e.target.value)}>
              <option value="F">Feminino</option>
              <option value="M">Masculino</option>
              <option value="O">Outro</option>
            </select>
          </div>

          <div className="field">
            <label>
              Data de Nascimento *{' '}
              {calculatedAge !== null && (
                <span style={{ color: isMinor ? '#f59e0b' : 'var(--brand)', fontWeight: 700 }}>
                  ({calculatedAge} anos{isMinor ? ' • Menor de idade' : ''})
                </span>
              )}
            </label>
            <input
              type="date"
              className="input"
              value={birth}
              onChange={(e) => setBirth(e.target.value)}
              required
            />
          </div>

          <div className="field">
            <label>CPF *</label>
            <input
              type="text"
              className="input"
              placeholder="000.000.000-00"
              value={cpf}
              onChange={(e) => setCpf(formatCpf(e.target.value))}
              maxLength={14}
              required
            />
          </div>

          <div className="field">
            <label>Documento (RG)</label>
            <input
              type="text"
              className="input"
              placeholder="00.000.000-0"
              value={rg}
              onChange={(e) => setRg(e.target.value)}
            />
          </div>

          <div className="field" style={{ gridColumn: 'span 2' }}>
            <label>Prestador Responsável (Dentista) *</label>
            <select
              className="select"
              value={responsibleProfessionalId}
              onChange={(e) => setResponsibleProfessionalId(e.target.value)}
            >
              {professionals.length === 0 ? (
                <option value="">Profissional Principal da Clínica</option>
              ) : (
                professionals.map((pr) => (
                  <option key={pr.id} value={pr.id}>
                    {pr.name} {pr.specialty ? `— ${pr.specialty}` : ''} {pr.cro ? `(${pr.cro})` : ''}
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="field">
            <label>Convênio / Plano Odontológico</label>
            <select
              className="select"
              value={insurance}
              onChange={(e) => setInsurance(e.target.value)}
            >
              <option value="Particular">Particular</option>
              <option value="OdontoPrev">OdontoPrev</option>
              <option value="Amil Dental">Amil Dental</option>
              <option value="SulAmérica Odonto">SulAmérica Odonto</option>
              <option value="Bradesco Dental">Bradesco Dental</option>
              <option value="Unimed Odonto">Unimed Odonto</option>
            </select>
          </div>
        </div>
      </div>

      {/* 2. Telefones, E-mail, Redes Sociais & Como Conheceu a Clínica */}
      <div>
        <h4 style={{ fontSize: 12.5, textTransform: 'uppercase', color: 'var(--brand)', letterSpacing: '0.08em', marginBottom: 12 }}>
          2. Contatos, Redes Sociais & Como Conheceu a Clínica
        </h4>
        <div className="grid g-3">
          <div className="field">
            <div className="row between" style={{ marginBottom: 4 }}>
              <label style={{ marginBottom: 0 }}>Telefone / Celular (WhatsApp) *</label>
              {!showSecondPhone && (
                <button
                  type="button"
                  className="btn btn-ghost btn-xs"
                  style={{ padding: '1px 6px', fontSize: 11, color: 'var(--brand)' }}
                  onClick={() => setShowSecondPhone(true)}
                >
                  + Mais um telefone
                </button>
              )}
            </div>
            <input
              type="text"
              className="input"
              placeholder="(11) 99999-9999"
              value={phone}
              onChange={(e) => setPhone(formatPhone(e.target.value))}
              maxLength={15}
              required
            />
          </div>

          {showSecondPhone && (
            <div className="field">
              <div className="row between" style={{ marginBottom: 4 }}>
                <label style={{ marginBottom: 0 }}>2º Telefone / Recado</label>
                <button
                  type="button"
                  className="btn btn-ghost btn-xs"
                  style={{ padding: '1px 6px', fontSize: 11 }}
                  onClick={() => {
                    setSecondaryPhone('');
                    setShowSecondPhone(false);
                  }}
                >
                  Remover
                </button>
              </div>
              <input
                type="text"
                className="input"
                placeholder="(11) 3333-4444 ou 2º celular"
                value={secondaryPhone}
                onChange={(e) => setSecondaryPhone(formatPhone(e.target.value))}
                maxLength={15}
              />
            </div>
          )}

          <div className="field">
            <label>E-mail</label>
            <input
              type="email"
              className="input"
              placeholder="paciente@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="field">
            <label>Instagram</label>
            <input
              type="text"
              className="input"
              placeholder="@usuario"
              value={instagram}
              onChange={(e) => setInstagram(e.target.value)}
            />
          </div>

          <div className="field">
            <label>Facebook</label>
            <input
              type="text"
              className="input"
              placeholder="Nome ou link do perfil no Facebook"
              value={facebook}
              onChange={(e) => setFacebook(e.target.value)}
            />
          </div>

          <div className="field">
            <label>Como conheceu a clínica *</label>
            <select
              className="select"
              value={quickOrigin}
              onChange={(e) => setQuickOrigin(e.target.value)}
            >
              <option value="Indicação">Indicação (Paciente / Amigo / Familiar)</option>
              <option value="Porta / Fachada">Porta / Fachada (Passante)</option>
              <option value="Anúncio (Tráfego Pago)">Anúncio (Tráfego Pago)</option>
              <option value="Redes Sociais (Orgânico)">Redes Sociais (Orgânico)</option>
              <option value="Busca no Google / Site">Busca no Google / Site</option>
              <option value="Convênio">Convênio</option>
              <option value="WhatsApp">WhatsApp</option>
              <option value="Outro">Outro</option>
            </select>
          </div>

          {/* Subfiltro automático quando for Anúncio */}
          {quickOrigin === 'Anúncio (Tráfego Pago)' && (
            <div className="field">
              <label style={{ color: 'var(--brand)', fontWeight: 700 }}>
                Origem do Anúncio (Canal de Tráfego) *
              </label>
              <select
                className="select"
                value={adSource}
                onChange={(e) => setAdSource(e.target.value)}
              >
                <option value="Instagram Ads">Instagram Ads</option>
                <option value="Facebook Ads">Facebook Ads</option>
                <option value="Google Ads">Google Ads (Pesquisa / Maps)</option>
                <option value="TikTok / YouTube Ads">TikTok / YouTube Ads</option>
                <option value="Campanha WhatsApp / Meta">Campanha WhatsApp / Meta</option>
                <option value="Outro Anúncio">Outro Anúncio</option>
              </select>
            </div>
          )}

          {/* Campo complementar quando for Indicação */}
          {quickOrigin === 'Indicação' && (
            <div className="field">
              <label>Quem indicou? (Opcional — Indica+)</label>
              <input
                type="text"
                className="input"
                placeholder="Nome de quem indicou a clínica"
                value={referredBy}
                onChange={(e) => setReferredBy(e.target.value)}
              />
            </div>
          )}
        </div>
      </div>

      {/* 3. Endereço com CEP */}
      <div>
        <h4 style={{ fontSize: 12.5, textTransform: 'uppercase', color: 'var(--brand)', letterSpacing: '0.08em', marginBottom: 12 }}>
          3. Endereço Residencial (com CEP)
        </h4>
        <div className="grid g-3">
          <div className="field">
            <label>CEP</label>
            <input
              type="text"
              className="input"
              placeholder="00000-000"
              value={cep}
              onChange={(e) => setCep(formatCep(e.target.value))}
              maxLength={9}
            />
          </div>

          <div className="field" style={{ gridColumn: 'span 2' }}>
            <label>Endereço (Rua, Avenida, Número e Complemento)</label>
            <input
              type="text"
              className="input"
              placeholder="Ex.: Av. Paulista, 1578 — Conj. 42"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
          </div>

          <div className="field">
            <label>Bairro</label>
            <input
              type="text"
              className="input"
              placeholder="Ex.: Bela Vista"
              value={neighborhood}
              onChange={(e) => setNeighborhood(e.target.value)}
            />
          </div>

          <div className="field" style={{ gridColumn: 'span 2' }}>
            <label>Cidade / UF</label>
            <input
              type="text"
              className="input"
              placeholder="Ex.: São Paulo/SP"
              value={city}
              onChange={(e) => setCity(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* 4. Dados Complementares (Estado Civil, Profissão e Filiação apenas para Menores de Idade) */}
      <div>
        <h4 style={{ fontSize: 12.5, textTransform: 'uppercase', color: 'var(--brand)', letterSpacing: '0.08em', marginBottom: 12 }}>
          4. Dados Complementares
        </h4>
        <div className="grid g-3">
          <div className="field">
            <label>Estado Civil</label>
            <select
              className="select"
              value={maritalStatus}
              onChange={(e) => setMaritalStatus(e.target.value)}
            >
              <option>Solteiro(a)</option>
              <option>Casado(a)</option>
              <option>União Estável</option>
              <option>Divorciado(a)</option>
              <option>Viúvo(a)</option>
            </select>
          </div>

          <div className="field" style={{ gridColumn: 'span 2' }}>
            <label>Profissão / Ocupação</label>
            <input
              type="text"
              className="input"
              placeholder="Ex.: Engenheira Civil, Empresário, Estudante..."
              value={occupation}
              onChange={(e) => setOccupation(e.target.value)}
            />
          </div>
        </div>

        {/* Filiação (Nome do Pai e da Mãe) exibida APENAS se for menor de idade (< 18 anos) */}
        {isMinor && (
          <div
            className="card mt"
            style={{
              marginTop: 14,
              padding: 16,
              borderColor: 'rgba(245, 158, 11, 0.45)',
              background: 'rgba(245, 158, 11, 0.08)',
            }}
          >
            <div className="row between wrap" style={{ marginBottom: 12, gap: 8 }}>
              <span className="small" style={{ fontWeight: 700, color: '#f59e0b' }}>
                Paciente Menor de Idade ({calculatedAge} anos) — Dados Obrigatórios de Filiação / Responsáveis
              </span>
            </div>
            <div className="grid g-2">
              <div className="field">
                <label>Nome da Mãe *</label>
                <input
                  type="text"
                  className="input"
                  placeholder="Nome completo da mãe"
                  value={motherName}
                  onChange={(e) => setMotherName(e.target.value)}
                  required={isMinor}
                />
              </div>

              <div className="field">
                <label>Nome do Pai</label>
                <input
                  type="text"
                  className="input"
                  placeholder="Nome completo do pai"
                  value={fatherName}
                  onChange={(e) => setFatherName(e.target.value)}
                />
              </div>

              <div className="field">
                <label>Responsável Legal pelo Acompanhamento (se diferente)</label>
                <input
                  type="text"
                  className="input"
                  placeholder="Nome do responsável legal"
                  value={guardianName}
                  onChange={(e) => setGuardianName(e.target.value)}
                />
              </div>

              <div className="field">
                <label>Telefone do Responsável Legal</label>
                <input
                  type="text"
                  className="input"
                  placeholder="(11) 99999-9999"
                  value={guardianPhone}
                  onChange={(e) => setGuardianPhone(formatPhone(e.target.value))}
                  maxLength={15}
                />
              </div>
            </div>
          </div>
        )}

        <div className="grid g-2" style={{ marginTop: 14 }}>
          <div className="field">
            <label>Etiquetas do Prontuário</label>
            <div className="row wrap" style={{ gap: 6, paddingTop: 4 }}>
              {['VIP', 'Ortodontia', 'Implantodontia', 'Estética', 'Reabilitação'].map((tg) => {
                const active = tags.includes(tg);
                return (
                  <button
                    key={tg}
                    type="button"
                    className={`btn btn-xs ${active ? 'btn-primary' : ''}`}
                    onClick={() => toggleTag(tg)}
                  >
                    {tg}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="field">
            <label>Observações Cadastrais / Preferências</label>
            <input
              type="text"
              className="input"
              placeholder="Ex.: Prefere atendimento pela manhã, nota fiscal para reembolso..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
        </div>
      </div>

      <div className="row" style={{ justifyContent: 'flex-end', gap: 10, borderTop: '1px solid var(--border)', paddingTop: 14 }}>
        {onCancel && (
          <button type="button" className="btn" onClick={onCancel}>
            Cancelar
          </button>
        )}
        <button type="submit" className="btn btn-primary">
          <Save size={15} /> {isNew ? 'Concluir Cadastro e Abrir Prontuário' : 'Salvar Alterações Cadastrais'}
        </button>
      </div>
    </form>
  );
}

function AnamnesisForm({ patient, onSave }) {
  const [anamnesis, setAnamnesis] = useState(patient.anamnesis || {});

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSave(anamnesis);
      }}
      className="card"
    >
      <div className="card-head">
        <div>
          <h3>
            <HeartPulse size={18} color="var(--brand)" />
            Ficha de Anamnese & Histórico Geral
          </h3>
          <span className="sub">
            Última atualização: {fmtDate(patient.anamnesis?.updatedAt || todayISO())}
          </span>
        </div>
        <button type="submit" className="btn btn-primary btn-sm" id="btn-save-anamnesis">
          <ShieldCheck size={14} /> Salvar Anamnese
        </button>
      </div>

      <div className="grid g-2 mb">
        <div className="field">
          <label>Alergias a Medicamentos / Alimentos / Látex:</label>
          <input
            type="text"
            className="input"
            value={anamnesis.allergies || ''}
            onChange={(e) => setAnamnesis({ ...anamnesis, allergies: e.target.value })}
          />
        </div>

        <div className="field">
          <label>Doenças Sistêmicas Crônicas:</label>
          <input
            type="text"
            className="input"
            value={anamnesis.conditions || ''}
            onChange={(e) => setAnamnesis({ ...anamnesis, conditions: e.target.value })}
          />
        </div>

        <div className="field">
          <label>Medicamentos em Uso Contínuo:</label>
          <input
            type="text"
            className="input"
            value={anamnesis.medications || ''}
            onChange={(e) => setAnamnesis({ ...anamnesis, medications: e.target.value })}
          />
        </div>

        <div className="field">
          <label>Queixa Principal / Desconforto Atual:</label>
          <input
            type="text"
            className="input"
            value={anamnesis.complaint || ''}
            onChange={(e) => setAnamnesis({ ...anamnesis, complaint: e.target.value })}
          />
        </div>
      </div>

      <div className="grid g-3">
        <div className="card" style={{ padding: 14 }}>
          <label className="row between" style={{ cursor: 'pointer' }}>
            <span>Fumante?</span>
            <input
              type="checkbox"
              checked={Boolean(anamnesis.smoker)}
              onChange={(e) => setAnamnesis({ ...anamnesis, smoker: e.target.checked })}
            />
          </label>
        </div>

        <div className="card" style={{ padding: 14 }}>
          <label className="row between" style={{ cursor: 'pointer' }}>
            <span>Tendência a Hemorragia / Sangramento?</span>
            <input
              type="checkbox"
              checked={Boolean(anamnesis.bleeding)}
              onChange={(e) => setAnamnesis({ ...anamnesis, bleeding: e.target.checked })}
            />
          </label>
        </div>

        <div className="card" style={{ padding: 14 }}>
          <label className="row between" style={{ cursor: 'pointer' }}>
            <span>Gestante / Lactante?</span>
            <input
              type="checkbox"
              checked={Boolean(anamnesis.pregnant)}
              onChange={(e) => setAnamnesis({ ...anamnesis, pregnant: e.target.checked })}
            />
          </label>
        </div>
      </div>
    </form>
  );
}
