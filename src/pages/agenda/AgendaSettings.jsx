import React, { useState } from 'react';
import {
  X,
  Plus,
  Trash2,
  UserPlus,
  Building2,
  Copy,
  Check,
  Send,
} from 'lucide-react';
import { todayISO, uid } from '../../lib/utils';
import { useAuth } from '../../store/AuthContext';
import {
  publishStaffInvite,
  MEMBER_PERMISSIONS_CATALOG,
  defaultPermissionsForRole,
} from '../../lib/staffInvites';
import { WEEKDAYS_LONG } from '../../lib/agenda/constants';
import { chairColor, clinicColor, defaultWorkHours } from '../../lib/agenda/model';
import { PERMISSION_MATRIX } from '../../lib/agenda/permissions';

export default function AgendaSettings({
  initialTab = 'clinics',
  openNewForm = false,
  clinics = [],
  chairs = [],
  professionals = [],
  staffMembers = [],
  settings,
  audit = [],
  onSaveClinic,
  onDeleteClinic,
  onSaveChair,
  onDeleteChair,
  onSaveProfessional,
  onDeleteProfessional,
  onUpdateProfessional,
  onSaveStaff,
  onDeleteStaff,
  onUpdateSettings,
  onToast,
  onClose,
}) {
  const { currentUser } = useAuth();
  const [tab, setTab] = useState(initialTab);

  // 1. Formulário de Nova Clínica (+ quantidade inicial de cadeiras!)
  const [showNewClinic, setShowNewClinic] = useState(openNewForm && initialTab === 'clinics');
  const [clinicName, setClinicName] = useState('');
  const [clinicAddress, setClinicAddress] = useState('');
  const [clinicChairsCount, setClinicChairsCount] = useState(2);

  // Nova cadeira dentro de uma clínica específica
  const [chairDraftByClinic, setChairDraftByClinic] = useState({});

  // 2. Dentistas & Expedientes
  const [selectedProfId, setSelectedProfId] = useState(professionals[0]?.id || '');
  const [showNewProf, setShowNewProf] = useState(openNewForm && initialTab === 'hours');
  const [profName, setProfName] = useState('');
  const [profSpec, setProfSpec] = useState('Clínica Geral');
  const [profCro, setProfCro] = useState('');
  const [profColor, setProfColor] = useState('#2ee6c5');
  const [profDefaultChair, setProfDefaultChair] = useState(chairs[0]?.id || '');

  // 3. Recepção & Equipe (convite e permissões de acesso)
  const [staffName, setStaffName] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffPhone, setStaffPhone] = useState('');
  const [staffRole, setStaffRole] = useState('reception');
  const [staffPermissions, setStaffPermissions] = useState(() => defaultPermissionsForRole('reception'));
  const [staffClinicId, setStaffClinicId] = useState('all');
  const [copiedId, setCopiedId] = useState(null);

  const selectedProf = professionals.find((p) => p.id === selectedProfId) || professionals[0];
  const perms = settings.permissions;

  const handleCreateClinic = (e) => {
    e.preventDefault();
    if (!clinicName.trim()) return;
    const newClinic = {
      id: uid('cl'),
      name: clinicName.trim(),
      address: clinicAddress.trim(),
      color: clinicColor(clinics.length),
      active: true,
    };
    onSaveClinic(newClinic, Number(clinicChairsCount) || 1);
    setClinicName('');
    setClinicAddress('');
    setClinicChairsCount(2);
    setShowNewClinic(false);
    onToast?.(
      `Clínica "${newClinic.name}" cadastrada com ${clinicChairsCount} cadeira(s)!`
    );
  };

  const handleAddChairToClinic = (e, clinicId) => {
    e.preventDefault();
    const draft = chairDraftByClinic[clinicId] || {};
    const existingInClinic = chairs.filter((c) => c.clinicId === clinicId).length;
    const name = (draft.name || '').trim() || `Cadeira ${existingInClinic + 1}`;
    const room = (draft.room || '').trim() || `Consultório ${existingInClinic + 1}`;
    onSaveChair({
      id: uid('ch'),
      clinicId,
      name,
      room,
      color: chairColor(chairs.length),
      active: true,
    });
    setChairDraftByClinic((prev) => ({ ...prev, [clinicId]: { name: '', room: '' } }));
    onToast?.(`${name} adicionada à clínica!`);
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
      clinicIds: clinics.map((c) => c.id),
      defaultChairId: profDefaultChair || chairs[0]?.id || null,
      workHours: defaultWorkHours(),
      lunch: { start: '12:00', end: '13:00' },
      active: true,
    };
    onSaveProfessional(newProf);
    setSelectedProfId(newProf.id);
    setProfName('');
    setProfCro('');
    setShowNewProf(false);
    onToast?.(`Agenda de ${newProf.name} criada!`);
  };

  const handleInviteStaff = async (e) => {
    e.preventDefault();
    if (!staffName.trim() || !staffEmail.trim()) return;
    const code = `EVA-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    const selectedClinicObj =
      staffClinicId !== 'all' ? clinics.find((c) => c.id === staffClinicId) : clinics[0];
    const member = {
      id: uid('st'),
      name: staffName.trim(),
      email: staffEmail.trim().toLowerCase(),
      phone: staffPhone.trim(),
      role: staffRole,
      permissions: staffPermissions,
      clinicIds: staffClinicId === 'all' ? clinics.map((c) => c.id) : [staffClinicId],
      status: 'convidado',
      inviteCode: code,
      createdAt: todayISO(),
    };
    onSaveStaff(member);
    await publishStaffInvite({
      member,
      ownerUser: currentUser,
      clinicName: selectedClinicObj?.name || currentUser?.clinicName || 'Clínica Odontológica',
    });
    setStaffName('');
    setStaffEmail('');
    setStaffPhone('');
    onToast?.(
      `Convite gerado para ${member.name} (Código da clínica: ${code})! Envie o link de convite por WhatsApp ou e-mail.`
    );
  };

  const copyInviteMessage = (m) => {
    const roleLabel =
      m.role === 'reception' ? 'Recepção' : m.role === 'dentist' ? 'Dentista' : 'Gestor(a)';
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const link = `${origin}/cadastro?modo=equipe&codigo=${encodeURIComponent(m.inviteCode)}&email=${encodeURIComponent(m.email)}`;
    const text = `Olá, ${m.name}! Você foi convidado(a) para acessar o EvaClinic com o cargo "${roleLabel}".\n\nAcesse: ${link}\nE-mail: ${m.email}\nCódigo da clínica: ${m.inviteCode}`;
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(text);
    }
    setCopiedId(m.id);
    setTimeout(() => setCopiedId(null), 2200);
    onToast?.('Mensagem de convite com Código da Clínica copiada! Cole no WhatsApp ou e-mail.');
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

  const chairLabelWithClinic = (ch) => {
    const cl = clinics.find((c) => c.id === ch.clinicId);
    return cl ? `${cl.name} → ${ch.name} (${ch.room || 'Consultório'})` : `${ch.name} (${ch.room || 'Consultório'})`;
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal wide"
        style={{ maxWidth: 880, maxHeight: '90vh', overflowY: 'auto' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <div>
            <h3>Estrutura da Clínica, Cadeiras, Dentistas & Recepção</h3>
            <span className="small faint">
              Siga a ordem: 1º Clínicas e suas Cadeiras · 2º Dentistas · 3º Recepção & Convites · 4º Permissões
            </span>
          </div>
          <button type="button" className="btn btn-ghost btn-xs" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          <div className="seg" style={{ alignSelf: 'flex-start', flexWrap: 'wrap' }}>
            <button type="button" className={tab === 'clinics' ? 'on' : ''} onClick={() => setTab('clinics')}>
              1. Clínicas & Cadeiras ({clinics.length}/{chairs.length})
            </button>
            <button type="button" className={tab === 'hours' ? 'on' : ''} onClick={() => setTab('hours')}>
              2. Dentistas & Expedientes ({professionals.length})
            </button>
            <button type="button" className={tab === 'staff' ? 'on' : ''} onClick={() => setTab('staff')}>
              3. Recepção & Equipe ({staffMembers.length})
            </button>
            <button type="button" className={tab === 'rbac' ? 'on' : ''} onClick={() => setTab('rbac')}>
              4. Permissões (RBAC)
            </button>
            <button type="button" className={tab === 'audit' ? 'on' : ''} onClick={() => setTab('audit')}>
              5. Auditoria ({audit.length})
            </button>
          </div>

          {/* ==================== ABA 1: CLÍNICAS & CADEIRAS ==================== */}
          {tab === 'clinics' && (
            <div className="col" style={{ gap: 14 }}>
              <div className="row between wrap" style={{ gap: 10 }}>
                <span className="small faint">
                  Cadastre uma ou mais unidades/clínicas e adicione quantas cadeiras (consultórios) cada clínica possuir.
                </span>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => setShowNewClinic((s) => !s)}
                >
                  <Building2 size={14} /> {showNewClinic ? 'Cancelar' : 'Cadastrar Nova Clínica'}
                </button>
              </div>

              {showNewClinic && (
                <form
                  onSubmit={handleCreateClinic}
                  className="card col"
                  style={{ padding: 16, background: 'var(--surface-2)', gap: 10, border: '1px solid var(--brand)' }}
                >
                  <b style={{ fontSize: 13.5 }}>Nova Clínica / Unidade de Atendimento</b>
                  <div className="grid" style={{ gridTemplateColumns: '1.4fr 1.2fr 0.9fr', gap: 10 }}>
                    <div className="field">
                      <label>Nome da Clínica *</label>
                      <input
                        type="text"
                        className="input"
                        placeholder="Ex.: Clínica Vitha Odontologia"
                        value={clinicName}
                        onChange={(e) => setClinicName(e.target.value)}
                        required
                      />
                    </div>
                    <div className="field">
                      <label>Endereço / Unidade (opcional)</label>
                      <input
                        type="text"
                        className="input"
                        placeholder="Ex.: Unidade Centro · Sala 402"
                        value={clinicAddress}
                        onChange={(e) => setClinicAddress(e.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label>Quantas cadeiras ela tem?</label>
                      <select
                        className="select"
                        value={clinicChairsCount}
                        onChange={(e) => setClinicChairsCount(Number(e.target.value))}
                      >
                        {[1, 2, 3, 4, 5, 6, 8, 10].map((n) => (
                          <option key={n} value={n}>
                            {n} {n === 1 ? 'cadeira' : 'cadeiras'}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="row" style={{ justifyContent: 'flex-end', gap: 8 }}>
                    <button type="submit" className="btn btn-primary btn-sm">
                      <Plus size={14} /> Criar Clínica e Gerar Cadeiras
                    </button>
                  </div>
                </form>
              )}

              {/* Lista de Clínicas e suas Cadeiras filhas */}
              {clinics.map((cl) => {
                const clinicChairs = chairs.filter((c) => c.clinicId === cl.id);
                const draft = chairDraftByClinic[cl.id] || { name: '', room: '' };

                return (
                  <div
                    key={cl.id}
                    className="card col"
                    style={{ padding: 16, background: 'var(--surface-2)', gap: 12 }}
                  >
                    <div className="row between wrap" style={{ gap: 10, borderBottom: '1px solid var(--border)', paddingBottom: 10 }}>
                      <div className="row" style={{ gap: 10, flex: 1 }}>
                        <input
                          type="color"
                          value={cl.color || '#0d9488'}
                          onChange={(e) => onSaveClinic({ ...cl, color: e.target.value }, 0)}
                          style={{ width: 30, height: 30, border: 'none', background: 'none' }}
                          title="Cor da clínica"
                        />
                        <div style={{ flex: 1 }}>
                          <input
                            type="text"
                            className="input"
                            style={{ fontWeight: 700, fontSize: 14, padding: '5px 10px', maxWidth: 320 }}
                            value={cl.name}
                            onChange={(e) => onSaveClinic({ ...cl, name: e.target.value }, 0)}
                          />
                          <div className="small faint" style={{ marginTop: 3 }}>
                            {clinicChairs.length} {clinicChairs.length === 1 ? 'cadeira cadastrada' : 'cadeiras cadastradas'}
                            {cl.address ? ` · ${cl.address}` : ''}
                          </div>
                        </div>
                      </div>

                      {clinics.length > 1 && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-xs"
                          style={{ color: 'var(--danger)' }}
                          onClick={() => onDeleteClinic(cl.id)}
                          title="Remover clínica e suas cadeiras"
                        >
                          <Trash2 size={14} /> Excluir clínica
                        </button>
                      )}
                    </div>

                    {/* Cadeiras desta Clínica */}
                    <div className="col" style={{ gap: 8 }}>
                      {clinicChairs.map((ch) => (
                        <div
                          key={ch.id}
                          className="row between wrap"
                          style={{
                            background: 'var(--surface-solid)',
                            border: '1px solid var(--border)',
                            borderRadius: 10,
                            padding: '8px 12px',
                            gap: 10,
                          }}
                        >
                          <div className="row wrap" style={{ gap: 8, flex: 1 }}>
                            <input
                              type="color"
                              value={ch.color || '#0ea5e9'}
                              onChange={(e) => onSaveChair({ ...ch, color: e.target.value })}
                              style={{ width: 24, height: 24, border: 'none', background: 'none' }}
                            />
                            <input
                              type="text"
                              className="input"
                              style={{ width: 150, padding: '5px 8px', fontSize: 12.5, fontWeight: 700 }}
                              value={ch.name}
                              onChange={(e) => onSaveChair({ ...ch, name: e.target.value })}
                              placeholder="Ex.: Cadeira 1"
                            />
                            <input
                              type="text"
                              className="input"
                              style={{ width: 190, padding: '5px 8px', fontSize: 12.5 }}
                              value={ch.room || ''}
                              onChange={(e) => onSaveChair({ ...ch, room: e.target.value })}
                              placeholder="Sala / Consultório"
                            />
                          </div>

                          <div className="row" style={{ gap: 8 }}>
                            <label className="row small" style={{ gap: 5, cursor: 'pointer' }}>
                              <input
                                type="checkbox"
                                checked={ch.active !== false}
                                onChange={(e) => onSaveChair({ ...ch, active: e.target.checked })}
                              />
                              Ativa
                            </label>
                            {chairs.length > 1 && (
                              <button
                                type="button"
                                className="btn btn-ghost btn-xs"
                                onClick={() => onDeleteChair(ch.id)}
                                title="Remover cadeira"
                              >
                                <Trash2 size={13} />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}

                      {/* Adicionar mais uma cadeira nesta clínica */}
                      <form
                        onSubmit={(e) => handleAddChairToClinic(e, cl.id)}
                        className="row wrap"
                        style={{ gap: 8, marginTop: 4 }}
                      >
                        <input
                          type="text"
                          className="input"
                          style={{ flex: 1, minWidth: 150, padding: '6px 10px', fontSize: 12.5 }}
                          placeholder={`Nova cadeira em ${cl.name} (ex.: Cadeira ${clinicChairs.length + 1})`}
                          value={draft.name}
                          onChange={(e) =>
                            setChairDraftByClinic((prev) => ({
                              ...prev,
                              [cl.id]: { ...draft, name: e.target.value },
                            }))
                          }
                        />
                        <input
                          type="text"
                          className="input"
                          style={{ flex: 1, minWidth: 150, padding: '6px 10px', fontSize: 12.5 }}
                          placeholder="Sala / Especialidade (ex.: Sala Cirúrgica)"
                          value={draft.room}
                          onChange={(e) =>
                            setChairDraftByClinic((prev) => ({
                              ...prev,
                              [cl.id]: { ...draft, room: e.target.value },
                            }))
                          }
                        />
                        <button type="submit" className="btn btn-sm">
                          <Plus size={14} /> + Adicionar Cadeira
                        </button>
                      </form>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* ==================== ABA 2: DENTISTAS & EXPEDIENTES ==================== */}
          {tab === 'hours' && (
            <div className="col" style={{ gap: 14 }}>
              <div className="row between wrap" style={{ gap: 8 }}>
                <span className="small faint">
                  Cadastre cada dentista da equipe, defina sua cadeira padrão, cor na agenda e dias/horários de atendimento.
                </span>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => setShowNewProf((s) => !s)}
                >
                  <UserPlus size={14} /> {showNewProf ? 'Cancelar' : 'Cadastrar Novo Dentista'}
                </button>
              </div>

              {showNewProf && (
                <form
                  onSubmit={handleAddProf}
                  className="card col"
                  style={{ padding: 16, background: 'var(--surface-2)', gap: 10, border: '1px solid var(--brand)' }}
                >
                  <b style={{ fontSize: 13.5 }}>Novo Cirurgião-Dentista</b>
                  <div className="grid g-2" style={{ gap: 10 }}>
                    <div className="field">
                      <label>Nome do(a) Dentista *</label>
                      <input
                        type="text"
                        className="input"
                        placeholder="Ex.: Dra. Juliana Rocha"
                        value={profName}
                        onChange={(e) => setProfName(e.target.value)}
                        required
                      />
                    </div>
                    <div className="field">
                      <label>Especialidade</label>
                      <input
                        type="text"
                        className="input"
                        placeholder="Ex.: Implantodontia · Prótese"
                        value={profSpec}
                        onChange={(e) => setProfSpec(e.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label>Registro CRO</label>
                      <input
                        type="text"
                        className="input"
                        placeholder="Ex.: CRO-SP 112.340"
                        value={profCro}
                        onChange={(e) => setProfCro(e.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label>Clínica & Cadeira Padrão</label>
                      <select
                        className="select"
                        value={profDefaultChair}
                        onChange={(e) => setProfDefaultChair(e.target.value)}
                      >
                        {chairs.map((c) => (
                          <option key={c.id} value={c.id}>
                            {chairLabelWithClinic(c)}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="row between">
                    <label className="row small" style={{ gap: 8 }}>
                      <span>Cor da agenda deste dentista:</span>
                      <input
                        type="color"
                        value={profColor}
                        onChange={(e) => setProfColor(e.target.value)}
                        style={{ width: 34, height: 30, border: 'none', background: 'none' }}
                      />
                    </label>
                    <button type="submit" className="btn btn-primary btn-sm">
                      <Plus size={14} /> Salvar Dentista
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
                      <label>Clínica & Cadeira Padrão do Dentista</label>
                      <select
                        className="select"
                        value={selectedProf.defaultChairId || ''}
                        onChange={(e) =>
                          onUpdateProfessional(selectedProf.id, { defaultChairId: e.target.value })
                        }
                      >
                        {chairs.map((c) => (
                          <option key={c.id} value={c.id}>
                            {chairLabelWithClinic(c)}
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

          {/* ==================== ABA 3: RECEPÇÃO & EQUIPE ==================== */}
          {tab === 'staff' && (
            <div className="col" style={{ gap: 14 }}>
              <form
                onSubmit={handleInviteStaff}
                className="card col"
                style={{ padding: 16, background: 'var(--surface-2)', gap: 10 }}
              >
                <div>
                  <b style={{ fontSize: 13.5, display: 'block' }}>
                    Cadastrar e Convidar Recepção / Colaborador
                  </b>
                  <span className="small faint">
                    Cadastre sua recepcionista, secretária ou dentista parceiro e envie o convite de acesso por WhatsApp ou e-mail.
                  </span>
                </div>

                <div className="grid g-2" style={{ gap: 10 }}>
                  <div className="field">
                    <label>Nome Completo *</label>
                    <input
                      type="text"
                      className="input"
                      placeholder="Ex.: Fernanda Alves (Recepção)"
                      value={staffName}
                      onChange={(e) => setStaffName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="field">
                    <label>E-mail de Acesso *</label>
                    <input
                      type="email"
                      className="input"
                      placeholder="recepcao@suaclinica.com.br"
                      value={staffEmail}
                      onChange={(e) => setStaffEmail(e.target.value)}
                      required
                    />
                  </div>
                  <div className="field">
                    <label>WhatsApp / Celular</label>
                    <input
                      type="text"
                      className="input"
                      placeholder="(11) 99999-9999"
                      value={staffPhone}
                      onChange={(e) => setStaffPhone(e.target.value)}
                    />
                  </div>
                  <div className="grid g-2" style={{ gap: 8 }}>
                    <div className="field">
                      <label>Função na Clínica</label>
                      <select
                        className="select"
                        value={staffRole}
                        onChange={(e) => {
                          const nextRole = e.target.value;
                          setStaffRole(nextRole);
                          setStaffPermissions(defaultPermissionsForRole(nextRole));
                        }}
                      >
                        <option value="reception">Recepção / Secretária</option>
                        <option value="dentist">Cirurgião-Dentista</option>
                        <option value="admin">Gestor(a) / Admin</option>
                      </select>
                    </div>
                    <div className="field">
                      <label>Unidade / Clínica</label>
                      <select
                        className="select"
                        value={staffClinicId}
                        onChange={(e) => setStaffClinicId(e.target.value)}
                      >
                        <option value="all">Todas as clínicas</option>
                        {clinics.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                {/* Permissões Individuais deste Membro */}
                <div
                  style={{
                    borderTop: '1px solid var(--border)',
                    paddingTop: 10,
                    marginTop: 4,
                  }}
                >
                  <b style={{ fontSize: 12, display: 'block', marginBottom: 6 }}>
                    Permissões Individuais de Acesso (selecione o que este membro pode ver/fazer):
                  </b>
                  <div className="grid g-2" style={{ gap: 6 }}>
                    {MEMBER_PERMISSIONS_CATALOG.map((perm) => (
                      <label
                        key={perm.key}
                        className="row"
                        style={{
                          gap: 8,
                          fontSize: 12,
                          cursor: 'pointer',
                          padding: '5px 8px',
                          borderRadius: 8,
                          background: staffPermissions[perm.key]
                            ? 'rgba(20, 184, 166, 0.1)'
                            : 'var(--surface)',
                          border: '1px solid var(--border)',
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={Boolean(staffPermissions[perm.key])}
                          onChange={(e) =>
                            setStaffPermissions((prev) => ({
                              ...prev,
                              [perm.key]: e.target.checked,
                            }))
                          }
                        />
                        <span>{perm.label}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="row" style={{ justifyContent: 'flex-end' }}>
                  <button type="submit" className="btn btn-primary btn-sm">
                    <Send size={14} /> Gerar Convite de Acesso
                  </button>
                </div>
              </form>

              <div className="col" style={{ gap: 8 }}>
                {staffMembers.length === 0 ? (
                  <p className="empty">
                    Nenhum membro da recepção/equipe convidado ainda. Preencha acima para gerar o primeiro convite.
                  </p>
                ) : (
                  staffMembers.map((m) => (
                    <div
                      key={m.id}
                      className="list-item row between wrap"
                      style={{ background: 'var(--surface-2)', padding: 12, gap: 10 }}
                    >
                      <div>
                        <div className="row" style={{ gap: 8 }}>
                          <b>{m.name}</b>
                          <span className="badge b-brand small">
                            {m.role === 'reception'
                              ? 'Recepção'
                              : m.role === 'dentist'
                              ? 'Dentista'
                              : 'Gestor(a)'}
                          </span>
                          <span className={`badge small ${m.status === 'ativo' ? 'b-ok' : 'b-warn'}`}>
                            {m.status === 'ativo' ? 'Ativo' : 'Convite pendente'}
                          </span>
                        </div>
                        <div className="small faint" style={{ marginTop: 3 }}>
                          {m.email} {m.phone ? `· ${m.phone}` : ''} · Código: <b>{m.inviteCode}</b>
                        </div>
                      </div>

                      <div className="row" style={{ gap: 6 }}>
                        <button
                          type="button"
                          className="btn btn-xs btn-primary"
                          onClick={() => copyInviteMessage(m)}
                        >
                          {copiedId === m.id ? <Check size={13} /> : <Copy size={13} />}
                          {copiedId === m.id ? 'Copiado!' : 'Copiar convite WhatsApp'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-xs"
                          onClick={() =>
                            onSaveStaff({
                              ...m,
                              status: m.status === 'ativo' ? 'convidado' : 'ativo',
                            })
                          }
                        >
                          {m.status === 'ativo' ? 'Suspender' : 'Marcar ativo'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-xs"
                          onClick={() => onDeleteStaff(m.id)}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* ==================== ABA 4: PERMISSÕES RBAC ==================== */}
          {tab === 'rbac' && (
            <div className="col" style={{ gap: 16 }}>
              <div className="grid g-2">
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

          {/* ==================== ABA 5: AUDITORIA ==================== */}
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
