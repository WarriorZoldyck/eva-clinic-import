import React, { useState } from 'react';
import { X, Trash2, UserPlus, Sparkles, HeartHandshake } from 'lucide-react';
import {
  AD_SOURCES,
  CRM_STAGES,
  DEFAULT_CRM_SETTINGS,
  INTERESTS,
  LEAD_SOURCES,
  LOSS_REASONS,
  REFERRAL_BONUS_STATUS,
} from '../../lib/crm/constants';
import { formatPhoneBR, isDigitalSource } from '../../lib/crm/model';

export default function LeadEditorModal({
  initial,
  patients = [],
  professionals = [],
  onClose,
  onSave,
  onDelete,
  onConvert,
}) {
  const isEdit = Boolean(initial?.id);
  const [patientId, setPatientId] = useState(initial?.patientId || '');
  const [name, setName] = useState(initial?.name || '');
  const [phone, setPhone] = useState(initial?.phone || '');
  const [email, setEmail] = useState(initial?.email || '');
  const [interest, setInterest] = useState(initial?.interest || 'Avaliação');
  const [customInterest, setCustomInterest] = useState(
    initial?.interest && !INTERESTS.includes(initial.interest) ? initial.interest : ''
  );

  const [inPipeline, setInPipeline] = useState(initial?.inPipeline !== false);
  const [stage, setStage] = useState(initial?.stage || 'novo');
  const [lossReason, setLossReason] = useState(initial?.lossReason || LOSS_REASONS[0]);
  const [ownerId, setOwnerId] = useState(initial?.ownerId || professionals[0]?.id || '');

  const [source, setSource] = useState(initial?.source || 'WhatsApp');
  const [adSource, setAdSource] = useState(initial?.adSource || AD_SOURCES[0]);
  const [campaignId, setCampaignId] = useState(initial?.campaignId || '');

  // Indica+ (quando origem === 'Indicação')
  const [referrerPatientId, setReferrerPatientId] = useState(initial?.referral?.referrerPatientId || '');
  const [referrerName, setReferrerName] = useState(initial?.referral?.referrerName || '');
  const [referrerPhone, setReferrerPhone] = useState(initial?.referral?.referrerPhone || '');
  const [bonusValue, setBonusValue] = useState(
    initial?.referral?.bonusValue ?? DEFAULT_CRM_SETTINGS.defaultReferralBonus
  );
  const [bonusStatus, setBonusStatus] = useState(initial?.referral?.bonusStatus || 'pendente');

  // Receita & valores
  const [value, setValue] = useState(initial?.value || '');
  const [proposalValue, setProposalValue] = useState(initial?.proposalValue || '');
  const [closedValue, setClosedValue] = useState(initial?.closedValue || '');

  // Próximo passo & notas
  const [nextActionText, setNextActionText] = useState(initial?.nextAction?.text || '');
  const [nextActionDue, setNextActionDue] = useState(initial?.nextAction?.due || '');
  const [tags, setTags] = useState(
    Array.isArray(initial?.tags) ? initial.tags.join(', ') : initial?.tags || ''
  );
  const [notes, setNotes] = useState(initial?.notes || '');

  const isDigital = isDigitalSource(source);

  const handleSelectExistingPatient = (id) => {
    setPatientId(id);
    const p = patients.find((x) => x.id === id);
    if (p) {
      setName(p.name || '');
      setPhone(p.phone || '');
      setEmail(p.email || '');
    }
  };

  const handleSelectReferrerPatient = (id) => {
    setReferrerPatientId(id);
    const p = patients.find((x) => x.id === id);
    if (p) {
      setReferrerName(p.name || '');
      setReferrerPhone(p.phone || '');
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    const finalInterest = interest === 'Outro' && customInterest.trim() ? customInterest.trim() : interest;
    const parseMoney = (v) => Number(String(v || '').replace(',', '.')) || 0;

    onSave({
      ...(initial?.id ? { id: initial.id } : {}),
      ...(initial?.conversationId ? { conversationId: initial.conversationId } : {}),
      patientId: patientId || undefined,
      name: name.trim(),
      phone: phone.trim(),
      email: email.trim(),
      interest: finalInterest,
      inPipeline,
      stage: inPipeline ? stage : 'novo',
      lossReason: stage === 'perdido' ? lossReason : '',
      ownerId,
      source,
      adSource: source === 'Anúncio (Tráfego Pago)' ? adSource : '',
      campaignId: source === 'Anúncio (Tráfego Pago)' ? campaignId.trim() : '',
      referral:
        source === 'Indicação'
          ? {
              referrerPatientId,
              referrerName: referrerName.trim(),
              referrerPhone: referrerPhone.trim(),
              bonusValue: parseMoney(bonusValue),
              bonusStatus: stage === 'ganho' && bonusStatus === 'pendente' ? 'elegivel' : bonusStatus,
            }
          : null,
      value: parseMoney(value),
      proposalValue: parseMoney(proposalValue),
      closedValue: parseMoney(closedValue),
      nextAction: nextActionText.trim()
        ? { text: nextActionText.trim(), due: nextActionDue || '' }
        : null,
      tags: String(tags)
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      notes: notes.trim(),
    });
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal wide"
        style={{ maxWidth: 780, maxHeight: '92vh', overflowY: 'auto' }}
        onClick={(e) => e.stopPropagation()}
      >
        <form onSubmit={handleSubmit}>
          <div className="modal-head">
            <div>
              <h3>{isEdit ? `Editar lead — ${initial.name}` : 'Cadastrar Novo Lead'}</h3>
              <span className="small faint">
                Escolha se o lead entra direto no Kanban, defina a etapa, origem (Indica+ ou digital) e receita prevista.
              </span>
            </div>
            <button type="button" className="btn btn-ghost btn-xs" onClick={onClose} aria-label="Fechar">
              <X size={16} />
            </button>
          </div>

          <div className="modal-body col" style={{ gap: 14 }}>
            {/* 1. Destino no Pipeline (Kanban) */}
            <div className="crm-form-section">
              <h4>1. Posição no Pipeline (Kanban)</h4>
              <label className="crm-switch">
                <input
                  type="checkbox"
                  checked={inPipeline}
                  onChange={(e) => setInPipeline(e.target.checked)}
                />
                <span>Colocar este lead no Pipeline (Kanban) agora</span>
              </label>
              {inPipeline ? (
                <>
                  <div className="crm-hint">Selecione em qual etapa do funil este lead deve entrar:</div>
                  <div className="crm-stage-picker">
                    {CRM_STAGES.map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        className={`crm-stage-opt ${stage === st.id ? 'on' : ''}`}
                        style={{ color: stage === st.id ? st.color : undefined }}
                        onClick={() => setStage(st.id)}
                      >
                        <i style={{ background: st.color }} />
                        <span>{st.label}</span>
                      </button>
                    ))}
                  </div>
                  {stage === 'perdido' && (
                    <div className="field">
                      <label>Motivo da perda</label>
                      <select
                        className="select"
                        value={lossReason}
                        onChange={(e) => setLossReason(e.target.value)}
                      >
                        {LOSS_REASONS.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </>
              ) : (
                <div className="crm-callout info">
                  <Sparkles size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                  <span>
                    O lead será salvo fora do Kanban (na bandeja de contatos fora do pipeline). Você poderá enviá-lo para qualquer etapa quando quiser.
                  </span>
                </div>
              )}
            </div>

            {/* 2. Dados do Contato */}
            <div className="crm-form-section">
              <h4>2. Dados do Contato & Interesse</h4>
              {!isEdit && patients.length > 0 && (
                <div className="field">
                  <label>Vincular a um paciente já cadastrado (opcional)</label>
                  <select
                    className="select"
                    value={patientId}
                    onChange={(e) => handleSelectExistingPatient(e.target.value)}
                  >
                    <option value="">— Novo contato (preencher abaixo) —</option>
                    {[...patients]
                      .sort((a, b) => (a.name || '').localeCompare(b.name || ''))
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                          {p.phone ? ` · ${p.phone}` : ''}
                        </option>
                      ))}
                  </select>
                </div>
              )}

              <div className="crm-grid-2">
                <div className="field">
                  <label>Nome completo *</label>
                  <input
                    className="input"
                    placeholder="Ex.: Juliana Prado"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    autoFocus
                  />
                </div>
                <div className="field">
                  <label>WhatsApp / Telefone *</label>
                  <input
                    className="input"
                    placeholder="(11) 99999-9999"
                    value={phone}
                    onChange={(e) => setPhone(formatPhoneBR(e.target.value))}
                    maxLength={15}
                  />
                </div>
                <div className="field">
                  <label>E-mail</label>
                  <input
                    type="email"
                    className="input"
                    placeholder="contato@email.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>Interesse principal</label>
                  <select
                    className="select"
                    value={INTERESTS.includes(interest) ? interest : 'Outro'}
                    onChange={(e) => setInterest(e.target.value)}
                  >
                    {INTERESTS.map((it) => (
                      <option key={it} value={it}>
                        {it}
                      </option>
                    ))}
                  </select>
                </div>
                {interest === 'Outro' && (
                  <div className="field" style={{ gridColumn: '1 / -1' }}>
                    <label>Descreva o interesse</label>
                    <input
                      className="input"
                      placeholder="Ex.: Harmonização, protocolo..."
                      value={customInterest}
                      onChange={(e) => setCustomInterest(e.target.value)}
                    />
                  </div>
                )}
              </div>
            </div>

            {/* 3. Origem & Indica+ */}
            <div className="crm-form-section">
              <h4>3. Origem do Lead {isDigital ? '· Canal Digital' : ''}</h4>
              <div className="crm-grid-2">
                <div className="field">
                  <label>Como conheceu a clínica</label>
                  <select className="select" value={source} onChange={(e) => setSource(e.target.value)}>
                    {LEAD_SOURCES.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.icon} {s.id}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label>Responsável pelo atendimento</label>
                  <select className="select" value={ownerId} onChange={(e) => setOwnerId(e.target.value)}>
                    <option value="">Recepção / Comercial</option>
                    {professionals.map((pr) => (
                      <option key={pr.id} value={pr.id}>
                        {pr.name}
                      </option>
                    ))}
                  </select>
                </div>

                {source === 'Anúncio (Tráfego Pago)' && (
                  <>
                    <div className="field">
                      <label>Canal do anúncio</label>
                      <select
                        className="select"
                        value={adSource}
                        onChange={(e) => setAdSource(e.target.value)}
                      >
                        {AD_SOURCES.map((a) => (
                          <option key={a} value={a}>
                            {a}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="field">
                      <label>Nome / ID da campanha (opcional)</label>
                      <input
                        className="input"
                        placeholder="Ex.: Campanha Implantes Nov/26"
                        value={campaignId}
                        onChange={(e) => setCampaignId(e.target.value)}
                      />
                    </div>
                  </>
                )}
              </div>

              {source === 'Indicação' && (
                <div className="col" style={{ gap: 10 }}>
                  <div className="crm-callout">
                    <HeartHandshake size={16} color="#4d7c0f" style={{ flexShrink: 0, marginTop: 2 }} />
                    <span>
                      <b>Integrado ao Indica+:</b> registre quem indicou para acompanhar o fechamento e liberar automaticamente a bonificação de indicação quando o lead for ganho.
                    </span>
                  </div>
                  <div className="crm-grid-2">
                    <div className="field">
                      <label>Paciente indicador (da base)</label>
                      <select
                        className="select"
                        value={referrerPatientId}
                        onChange={(e) => handleSelectReferrerPatient(e.target.value)}
                      >
                        <option value="">— Informar manualmente —</option>
                        {patients.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                            {p.phone ? ` · ${p.phone}` : ''}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="field">
                      <label>Nome de quem indicou *</label>
                      <input
                        className="input"
                        placeholder="Nome do indicador"
                        value={referrerName}
                        onChange={(e) => setReferrerName(e.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label>Telefone do indicador</label>
                      <input
                        className="input"
                        placeholder="(11) 99999-9999"
                        value={referrerPhone}
                        onChange={(e) => setReferrerPhone(formatPhoneBR(e.target.value))}
                        maxLength={15}
                      />
                    </div>
                    <div className="crm-grid-2">
                      <div className="field">
                        <label>Bônus previsto (R$)</label>
                        <input
                          className="input"
                          inputMode="decimal"
                          value={bonusValue}
                          onChange={(e) => setBonusValue(e.target.value)}
                        />
                      </div>
                      <div className="field">
                        <label>Status do bônus</label>
                        <select
                          className="select"
                          value={bonusStatus}
                          onChange={(e) => setBonusStatus(e.target.value)}
                        >
                          {Object.entries(REFERRAL_BONUS_STATUS).map(([k, v]) => (
                            <option key={k} value={k}>
                              {v.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* 4. Receita & Próximo Passo */}
            <div className="crm-form-section">
              <h4>4. Receita Digital / Orçamento & Follow-up</h4>
              <div className="grid g-3">
                <div className="field">
                  <label>Valor estimado (R$)</label>
                  <input
                    className="input"
                    inputMode="decimal"
                    placeholder="0,00"
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>Orçamento apresentado (R$)</label>
                  <input
                    className="input"
                    inputMode="decimal"
                    placeholder="0,00"
                    value={proposalValue}
                    onChange={(e) => setProposalValue(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>Valor fechado (R$)</label>
                  <input
                    className="input"
                    inputMode="decimal"
                    placeholder="0,00"
                    value={closedValue}
                    onChange={(e) => setClosedValue(e.target.value)}
                  />
                </div>
              </div>

              <div className="crm-grid-2">
                <div className="field">
                  <label>Próximo passo (tarefa)</label>
                  <input
                    className="input"
                    placeholder="Ex.: Enviar horários disponíveis no WhatsApp"
                    value={nextActionText}
                    onChange={(e) => setNextActionText(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>Data do próximo passo</label>
                  <input
                    type="date"
                    className="input"
                    value={nextActionDue}
                    onChange={(e) => setNextActionDue(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>Etiquetas (separadas por vírgula)</label>
                  <input
                    className="input"
                    placeholder="Ex.: Urgente, VIP, Parcelamento"
                    value={tags}
                    onChange={(e) => setTags(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>Observações</label>
                  <input
                    className="input"
                    placeholder="Resumo da necessidade do paciente..."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="modal-foot" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <div className="row" style={{ gap: 8 }}>
              {isEdit && onDelete && (
                <button type="button" className="btn btn-sm" onClick={() => onDelete(initial.id)}>
                  <Trash2 size={14} /> Excluir
                </button>
              )}
              {isEdit && onConvert && (
                <button type="button" className="btn btn-sm" onClick={() => onConvert(initial)}>
                  <UserPlus size={14} /> {initial.patientId ? 'Abrir Paciente' : 'Converter em Paciente'}
                </button>
              )}
            </div>
            <div className="row" style={{ gap: 8 }}>
              <button type="button" className="btn" onClick={onClose}>
                Cancelar
              </button>
              <button type="submit" className="btn btn-primary" id="btn-save-crm-lead">
                {isEdit ? 'Salvar alterações' : inPipeline ? 'Criar lead no Kanban' : 'Salvar fora do Kanban'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
