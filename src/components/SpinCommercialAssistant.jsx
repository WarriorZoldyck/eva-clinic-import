import React, { useMemo, useState } from 'react';
import {
  Sparkles,
  Plus,
  Trash2,
  Send,
  MessageCircle,
  Copy,
  Check,
  Calendar,
  Clock,
  Lightbulb,
  CheckCircle2,
  ExternalLink,
  X,
  FileText,
} from 'lucide-react';
import { useApp } from '../store/AppContext';
import { useAuth } from '../store/AuthContext';
import { BRL, todayISO, uid } from '../lib/utils';
import { crmId, samePhone } from '../lib/crm/model';
import {
  SPIN_STAGES,
  SPIN_TRACKS,
  SPIN_QUESTION_BANK,
  normalizeSpinState,
  detectSpinTrack,
  analyzeSpinSession,
  buildDeadlineWhatsAppMessage,
} from '../lib/spinSelling';

/**
 * Assistente Comercial com IA (Metodologia SPIN Selling) integrado à Ficha do Paciente.
 * - Modo completo (`compact=false`): aba dedicada no prontuário (2 colunas, 1 etapa SPIN por vez).
 * - Modo co-piloto (`compact=true`): drawer lateral sobreposto para anotar sem sair do Odontograma/Plano.
 */
export default function SpinCommercialAssistant({
  patient,
  plans = [],
  compact = false,
  onClose,
}) {
  const { state, dispatch, toast } = useApp();
  const { currentUser } = useAuth();

  const initialSpin = useMemo(() => {
    if (patient?.spinCommercial) return normalizeSpinState(patient.spinCommercial);
    const detected = detectSpinTrack(patient, plans);
    const empty = normalizeSpinState({ track: detected });
    const defaultValid = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
    return {
      ...empty,
      deadline: {
        ...empty.deadline,
        treatmentSummary: plans[0]?.title || '',
        startDate: todayISO(),
        validUntil: defaultValid,
      },
    };
  }, [patient, plans]);

  const [spin, setSpin] = useState(initialSpin);
  const [activeStage, setActiveStage] = useState('S');
  const [customQuestion, setCustomQuestion] = useState('');
  const [customAnswer, setCustomAnswer] = useState('');
  const [copied, setCopied] = useState(false);

  const analysis = useMemo(
    () => analyzeSpinSession(spin, patient, plans),
    [spin, patient, plans]
  );

  const stageMeta = SPIN_STAGES.find((s) => s.key === activeStage) || SPIN_STAGES[0];
  const stageQuestions =
    (SPIN_QUESTION_BANK[spin.track] || SPIN_QUESTION_BANK.geral)[activeStage] || [];

  const persistSpin = (nextSpin, silent = true) => {
    const stamped = { ...nextSpin, updatedAt: new Date().toISOString() };
    setSpin(stamped);
    dispatch({
      type: 'UPDATE_PATIENT',
      id: patient.id,
      patch: { spinCommercial: stamped },
    });
    if (!silent) toast('Anotações comerciais SPIN salvas na ficha do paciente!');
  };

  const handleTrackChange = (track) => {
    persistSpin({ ...spin, track });
  };

  const handleAddQA = (e, presetQuestion = null) => {
    e?.preventDefault();
    const qText = (presetQuestion ?? customQuestion).trim();
    const aText = presetQuestion ? '' : customAnswer.trim();
    if (!qText) return;

    const entry = {
      id: uid('qa'),
      question: qText,
      answer: aText,
      createdAt: new Date().toISOString(),
    };

    const next = {
      ...spin,
      qa: {
        ...spin.qa,
        [activeStage]: [...spin.qa[activeStage], entry],
      },
    };
    persistSpin(next);
    if (!presetQuestion) {
      setCustomQuestion('');
      setCustomAnswer('');
    }
  };

  const handleUpdateAnswer = (qaId, newAnswer) => {
    const next = {
      ...spin,
      qa: {
        ...spin.qa,
        [activeStage]: spin.qa[activeStage].map((item) =>
          item.id === qaId ? { ...item, answer: newAnswer } : item
        ),
      },
    };
    persistSpin(next);
  };

  const handleDeleteQA = (qaId) => {
    const next = {
      ...spin,
      qa: {
        ...spin.qa,
        [activeStage]: spin.qa[activeStage].filter((item) => item.id !== qaId),
      },
    };
    persistSpin(next);
  };

  const handleStageNoteChange = (val) => {
    persistSpin({
      ...spin,
      notes: { ...spin.notes, [activeStage]: val },
    });
  };

  const handleDeadlineChange = (field, value) => {
    persistSpin({
      ...spin,
      deadline: { ...spin.deadline, [field]: value },
    });
  };

  const generatedMessage = useMemo(
    () =>
      spin.deadline.customMessage?.trim()
        ? spin.deadline.customMessage
        : buildDeadlineWhatsAppMessage({
            patient,
            clinicName: state.clinicName,
            spinState: spin,
            plans,
          }),
    [spin, patient, state.clinicName, plans]
  );

  const handleRegenerateMessage = () => {
    const fresh = buildDeadlineWhatsAppMessage({
      patient,
      clinicName: state.clinicName,
      spinState: { ...spin, deadline: { ...spin.deadline, customMessage: '' } },
      plans,
    });
    persistSpin({
      ...spin,
      deadline: { ...spin.deadline, customMessage: fresh },
    });
    toast('Mensagem de prazo regenerada pela IA com base nas respostas SPIN!');
  };

  const recordDeadlineSent = (channel, messageText) => {
    const logItem = {
      id: uid('dl'),
      sentAt: new Date().toISOString(),
      channel,
      message: messageText,
      estimatedTerm: spin.deadline.estimatedTerm || '',
      validUntil: spin.deadline.validUntil || '',
    };
    persistSpin({
      ...spin,
      sentDeadlines: [logItem, ...(spin.sentDeadlines || [])].slice(0, 20),
    });
  };

  const handleSendViaCrmWhatsApp = () => {
    const text = generatedMessage.trim();
    if (!text) return;

    const existingConv = (state.crmConversations || []).find(
      (c) => c.patientId === patient.id || samePhone(c.phone, patient.phone)
    );
    const convId = existingConv?.id || crmId('cv');

    if (!existingConv) {
      dispatch({
        type: 'CRM_OPEN_CONVERSATION',
        conversation: {
          id: convId,
          patientId: patient.id,
          name: patient.name,
          phone: patient.phone || '',
          messages: [],
        },
      });
    }

    dispatch({
      type: 'CRM_SEND_MESSAGE',
      conversationId: convId,
      message: {
        dir: 'out',
        text,
        author: currentUser?.name || 'Comercial / SPIN IA',
        status: 'sent',
      },
    });

    recordDeadlineSent('CRM WhatsApp', text);
    toast(`Prazo enviado no Chat WhatsApp do CRM para ${patient.name}!`);
  };

  const handleOpenExternalWhatsApp = () => {
    const text = generatedMessage.trim();
    const digits = String(patient?.phone || '').replace(/\D/g, '');
    const waPhone = digits.length >= 10 ? (digits.startsWith('55') ? digits : `55${digits}`) : '';
    const url = `https://wa.me/${waPhone}?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
    recordDeadlineSent('WhatsApp Web', text);
    toast('Abrindo WhatsApp com a mensagem de prazo pronta!');
  };

  const handleCopyMessage = async () => {
    try {
      await navigator.clipboard.writeText(generatedMessage);
      setCopied(true);
      toast('Mensagem de prazo copiada!');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast('Não foi possível copiar automaticamente.');
    }
  };

  const handleSaveSummaryToEvolution = () => {
    const summaryText =
      `[Resumo Comercial SPIN — Score ${analysis.score}%]\n` +
      `• Dor principal (P): ${analysis.mainPain}\n` +
      `• Impacto/Urgência (I): ${analysis.mainUrgency}\n` +
      `• Benefício desejado (N): ${analysis.mainDesire}` +
      (spin.deadline.estimatedTerm ? `\n• Prazo alinhado: ${spin.deadline.estimatedTerm}` : '');

    dispatch({
      type: 'ADD_EVOLUTION',
      evo: {
        id: uid('ev'),
        patientId: patient.id,
        professionalId: state.professionals?.[0]?.id || 'pr_main',
        date: todayISO(),
        text: summaryText,
      },
    });
    toast('Resumo SPIN registrado na aba Evolução do prontuário!');
  };

  const content = (
    <div className="col" style={{ gap: 16 }}>
      {/* Cabeçalho do Assistente SPIN */}
      <div
        className="card row between wrap"
        style={{
          padding: compact ? '12px 14px' : '16px 20px',
          gap: 12,
          borderColor: 'rgba(46, 230, 197, 0.35)',
          background: 'linear-gradient(135deg, rgba(46,230,197,0.08), rgba(124,92,255,0.08))',
        }}
      >
        <div className="row" style={{ gap: 10 }}>
          <div
            style={{
              width: 38,
              height: 38,
              borderRadius: 11,
              background: 'linear-gradient(135deg, #2ee6c5, #7c5cff)',
              display: 'grid',
              placeItems: 'center',
              color: '#070b16',
              flexShrink: 0,
            }}
          >
            <Sparkles size={19} />
          </div>
          <div>
            <b style={{ fontSize: compact ? 14 : 16, display: 'block' }}>
              Assistente Comercial IA — Metodologia SPIN
            </b>
            <span className="small faint">
              Roteiro guiado separado do prontuário clínico para conduzir a conversa sem embaralhar o atendimento.
            </span>
          </div>
        </div>

        <div className="row wrap" style={{ gap: 8 }}>
          <select
            className="select"
            style={{ width: compact ? 185 : 230 }}
            value={spin.track}
            onChange={(e) => handleTrackChange(e.target.value)}
            title="Foco comercial do atendimento"
          >
            {SPIN_TRACKS.map((tr) => (
              <option key={tr.id} value={tr.id}>
                {tr.label}
              </option>
            ))}
          </select>
          {compact && onClose && (
            <button type="button" className="btn btn-ghost btn-xs" onClick={onClose} aria-label="Fechar">
              <X size={16} />
            </button>
          )}
        </div>
      </div>

      {/* Barra de Etapas S · P · I · N (foco em 1 etapa por vez para não poluir a tela) */}
      <div className="grid g-4" style={{ gap: 8 }}>
        {SPIN_STAGES.map((st) => {
          const stInfo = analysis.stageStatus[st.key];
          const isActive = activeStage === st.key;
          return (
            <button
              key={st.key}
              type="button"
              onClick={() => setActiveStage(st.key)}
              className="card"
              style={{
                padding: '10px 12px',
                textAlign: 'left',
                cursor: 'pointer',
                borderWidth: isActive ? 2 : 1,
                borderColor: isActive ? st.color : 'var(--border)',
                background: isActive ? st.bg : 'var(--surface)',
                transition: 'all 0.15s ease',
              }}
            >
              <div className="row between" style={{ marginBottom: 3 }}>
                <b style={{ fontSize: 13, color: isActive ? st.color : 'var(--text)' }}>
                  {st.short}
                </b>
                {stInfo.filled && <CheckCircle2 size={14} color={st.color} />}
              </div>
              <div className="small faint" style={{ fontSize: 11 }}>
                {stInfo.count > 0
                  ? `${stInfo.count} resposta(s)`
                  : stInfo.hasNote
                  ? 'Anotação registrada'
                  : 'Pendente'}
              </div>
            </button>
          );
        })}
      </div>

      {/* Corpo Principal: 2 colunas no modo aba, 1 coluna no modo co-piloto */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: compact ? '1fr' : '1.25fr 1fr',
          gap: 16,
          alignItems: 'start',
        }}
      >
        {/* COLUNA ESQUERDA: PERGUNTAS, RESPOSTAS E ANOTAÇÕES DA ETAPA ATIVA */}
        <div className="card col" style={{ gap: 14 }}>
          <div
            style={{
              padding: '10px 12px',
              borderRadius: 10,
              background: stageMeta.bg,
              border: `1px solid ${stageMeta.border}`,
            }}
          >
            <div className="row between wrap" style={{ gap: 6 }}>
              <b style={{ fontSize: 13.5, color: stageMeta.color }}>
                Etapa {stageMeta.key} — {stageMeta.label}
              </b>
              <span className="small faint">Salvo automaticamente na ficha</span>
            </div>
            <div className="small" style={{ marginTop: 3 }}>
              {stageMeta.goal}
            </div>
          </div>

          {/* Perguntas sugeridas pela IA (1 clique para adicionar ao roteiro) */}
          <div>
            <div className="small" style={{ fontWeight: 700, marginBottom: 6, color: 'var(--text-2)' }}>
              Perguntas recomendadas pela IA (clique para usar no atendimento):
            </div>
            <div className="col" style={{ gap: 6 }}>
              {stageQuestions.map((q) => {
                const alreadyAdded = spin.qa[activeStage].some(
                  (item) => item.question.toLowerCase() === q.toLowerCase()
                );
                return (
                  <button
                    key={q}
                    type="button"
                    disabled={alreadyAdded}
                    onClick={() => handleAddQA(null, q)}
                    className="row between"
                    style={{
                      textAlign: 'left',
                      padding: '8px 10px',
                      borderRadius: 9,
                      border: '1px solid var(--border)',
                      background: alreadyAdded ? 'var(--surface-hover)' : 'var(--surface-2)',
                      color: 'var(--text)',
                      cursor: alreadyAdded ? 'default' : 'pointer',
                      opacity: alreadyAdded ? 0.6 : 1,
                      fontSize: 12.5,
                      gap: 8,
                    }}
                  >
                    <span>{q}</span>
                    <span className="badge small b-brand" style={{ flexShrink: 0 }}>
                      {alreadyAdded ? 'Usada ✓' : '+ Usar'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Lista de Perguntas & Respostas registradas nesta etapa */}
          {spin.qa[activeStage].length > 0 && (
            <div className="col" style={{ gap: 10 }}>
              <div className="small" style={{ fontWeight: 700, color: 'var(--text-2)' }}>
                Respostas registradas nesta etapa ({spin.qa[activeStage].length}):
              </div>
              {spin.qa[activeStage].map((item) => (
                <div
                  key={item.id}
                  style={{
                    padding: 10,
                    borderRadius: 10,
                    border: '1px solid var(--border)',
                    background: 'var(--surface-2)',
                  }}
                >
                  <div className="row between" style={{ gap: 8, marginBottom: 6 }}>
                    <b style={{ fontSize: 12.5, color: stageMeta.color }}>{item.question}</b>
                    <button
                      type="button"
                      className="btn btn-ghost btn-xs"
                      style={{ color: 'var(--danger)', padding: 2 }}
                      onClick={() => handleDeleteQA(item.id)}
                      title="Remover pergunta"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                  <textarea
                    className="textarea"
                    rows={2}
                    placeholder="Anote a resposta com as palavras do paciente..."
                    value={item.answer}
                    onChange={(e) => handleUpdateAnswer(item.id, e.target.value)}
                  />
                </div>
              ))}
            </div>
          )}

          {/* Adicionar pergunta personalizada */}
          <form
            onSubmit={handleAddQA}
            style={{
              padding: 12,
              borderRadius: 10,
              border: '1px dashed var(--border-strong)',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <span className="small" style={{ fontWeight: 700 }}>
              Adicionar pergunta & resposta personalizada ({stageMeta.label}):
            </span>
            <input
              className="input"
              placeholder="Pergunta feita ao paciente..."
              value={customQuestion}
              onChange={(e) => setCustomQuestion(e.target.value)}
            />
            <div className="row" style={{ gap: 8 }}>
              <input
                className="input grow"
                placeholder="Resposta do paciente (opcional agora)"
                value={customAnswer}
                onChange={(e) => setCustomAnswer(e.target.value)}
              />
              <button
                type="submit"
                className="btn btn-primary btn-sm"
                disabled={!customQuestion.trim()}
              >
                <Plus size={14} /> Registrar
              </button>
            </div>
          </form>

          {/* Anotações livres da etapa */}
          <div className="field">
            <label>Anotações livres da etapa {stageMeta.label} (uso interno comercial)</label>
            <textarea
              className="textarea"
              rows={2}
              placeholder={stageMeta.placeholder}
              value={spin.notes[activeStage]}
              onChange={(e) => handleStageNoteChange(e.target.value)}
            />
          </div>
        </div>

        {/* COLUNA DIREITA: DIAGNÓSTICO IA + ENVIO DE PRAZO VIA WHATSAPP */}
        <div className="col" style={{ gap: 14 }}>
          {/* Painel de Inteligência SPIN */}
          <div className="card col" style={{ gap: 12 }}>
            <div className="row between">
              <b style={{ fontSize: 14, display: 'flex', alignItems: 'center', gap: 6 }}>
                <Lightbulb size={16} color="var(--brand)" /> Diagnóstico IA (SPIN)
              </b>
              <span className={`badge small ${analysis.readiness.tone}`}>
                Score {analysis.score}%
              </span>
            </div>

            {/* Barra de prontidão */}
            <div>
              <div
                style={{
                  height: 8,
                  borderRadius: 99,
                  background: 'var(--surface-hover)',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    width: `${analysis.score}%`,
                    height: '100%',
                    background: analysis.readiness.color,
                    transition: 'width 0.3s ease',
                  }}
                />
              </div>
              <div className="small faint" style={{ marginTop: 4 }}>
                {analysis.readiness.label}
              </div>
            </div>

            {/* Próxima pergunta sugerida */}
            <div
              style={{
                padding: '10px 12px',
                borderRadius: 10,
                background: 'rgba(124, 92, 255, 0.1)',
                border: '1px solid rgba(124, 92, 255, 0.3)',
              }}
            >
              <div className="row between" style={{ marginBottom: 4 }}>
                <span className="small" style={{ fontWeight: 700, color: '#a78bfa' }}>
                  Próxima pergunta sugerida ({analysis.nextStageKey}):
                </span>
                <button
                  type="button"
                  className="btn btn-xs"
                  onClick={() => {
                    setActiveStage(analysis.nextStageKey);
                    const next = {
                      ...spin,
                      qa: {
                        ...spin.qa,
                        [analysis.nextStageKey]: [
                          ...spin.qa[analysis.nextStageKey],
                          {
                            id: uid('qa'),
                            question: analysis.nextQuestion,
                            answer: '',
                            createdAt: new Date().toISOString(),
                          },
                        ],
                      },
                    };
                    persistSpin(next);
                  }}
                >
                  Usar agora
                </button>
              </div>
              <div className="small">&ldquo;{analysis.nextQuestion}&rdquo;</div>
            </div>

            {/* Resumo estruturado para apresentação do orçamento */}
            <div className="col" style={{ gap: 6, fontSize: 12.5 }}>
              <div>
                <span className="faint">Dor principal (P):</span> <b>{analysis.mainPain}</b>
              </div>
              <div>
                <span className="faint">Urgência (I):</span> <b>{analysis.mainUrgency}</b>
              </div>
              <div>
                <span className="faint">Desejo (N):</span> <b>{analysis.mainDesire}</b>
              </div>
              {analysis.planTotal > 0 && (
                <div>
                  <span className="faint">Plano ativo:</span>{' '}
                  <b style={{ color: 'var(--brand)' }}>{BRL(analysis.planTotal)}</b>
                </div>
              )}
            </div>

            <div
              style={{
                padding: '9px 11px',
                borderRadius: 9,
                background: 'var(--surface-2)',
                border: '1px solid var(--border)',
                fontSize: 12,
                color: 'var(--text-2)',
              }}
            >
              <b>Argumento de fechamento:</b> {analysis.closingScript}
            </div>

            <button
              type="button"
              className="btn btn-xs"
              onClick={handleSaveSummaryToEvolution}
            >
              <FileText size={13} /> Salvar Resumo SPIN na Evolução
            </button>
          </div>

          {/* Bloco: Enviar Prazo via WhatsApp */}
          <div className="card col" style={{ gap: 12 }}>
            <div className="row between">
              <b style={{ fontSize: 14, display: 'flex', alignItems: 'center', gap: 6 }}>
                <MessageCircle size={16} color="#25d366" /> Enviar Prazo via WhatsApp
              </b>
              <button
                type="button"
                className="btn btn-xs btn-ghost"
                onClick={handleRegenerateMessage}
                title="Regenerar texto com IA usando as respostas SPIN atuais"
              >
                <Sparkles size={12} /> Atualizar texto IA
              </button>
            </div>

            <div className="field">
              <label>Tratamento / Resumo do Plano</label>
              <input
                className="input"
                placeholder="Ex.: Protocolo Superior + Guia Cirúrgico 3D"
                value={spin.deadline.treatmentSummary}
                onChange={(e) => handleDeadlineChange('treatmentSummary', e.target.value)}
              />
            </div>

            <div className="grid g-3" style={{ gap: 8 }}>
              <div className="field">
                <label>
                  <Calendar size={11} /> Previsão de Início
                </label>
                <input
                  type="date"
                  className="input"
                  value={spin.deadline.startDate}
                  onChange={(e) => handleDeadlineChange('startDate', e.target.value)}
                />
              </div>
              <div className="field">
                <label>
                  <Clock size={11} /> Prazo Estimado
                </label>
                <input
                  className="input"
                  placeholder="Ex.: 15 dias úteis"
                  value={spin.deadline.estimatedTerm}
                  onChange={(e) => handleDeadlineChange('estimatedTerm', e.target.value)}
                />
              </div>
              <div className="field">
                <label>Validade Condição</label>
                <input
                  type="date"
                  className="input"
                  value={spin.deadline.validUntil}
                  onChange={(e) => handleDeadlineChange('validUntil', e.target.value)}
                />
              </div>
            </div>

            <div className="field">
              <label>Mensagem WhatsApp (editável)</label>
              <textarea
                className="textarea"
                rows={6}
                value={generatedMessage}
                onChange={(e) => handleDeadlineChange('customMessage', e.target.value)}
              />
            </div>

            <div className="row wrap" style={{ gap: 8 }}>
              <button
                type="button"
                className="btn btn-primary btn-sm grow"
                style={{ background: '#25d366', color: '#071a0e', border: 'none' }}
                onClick={handleSendViaCrmWhatsApp}
                id="btn-spin-send-crm-wa"
              >
                <Send size={14} /> Enviar no Chat WhatsApp (CRM)
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={handleOpenExternalWhatsApp}
                title="Abrir conversa direta no WhatsApp Web/App"
              >
                <ExternalLink size={14} /> WhatsApp Web
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={handleCopyMessage}
                title="Copiar mensagem"
              >
                {copied ? <Check size={14} /> : <Copy size={14} />}
              </button>
            </div>

            {/* Histórico de prazos enviados */}
            {spin.sentDeadlines.length > 0 && (
              <div style={{ borderTop: '1px solid var(--border)', paddingTop: 10 }}>
                <div className="small faint" style={{ fontWeight: 700, marginBottom: 6 }}>
                  Prazos enviados ({spin.sentDeadlines.length}):
                </div>
                <div className="col" style={{ gap: 6 }}>
                  {spin.sentDeadlines.slice(0, 3).map((d) => (
                    <div
                      key={d.id}
                      className="row between small"
                      style={{
                        padding: '6px 8px',
                        borderRadius: 8,
                        background: 'var(--surface-2)',
                      }}
                    >
                      <span>
                        <b>{d.channel}</b>
                        {d.estimatedTerm ? ` · ${d.estimatedTerm}` : ''}
                      </span>
                      <span className="faint">
                        {new Date(d.sentAt).toLocaleString('pt-BR', {
                          day: '2-digit',
                          month: '2-digit',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  if (compact) {
    return (
      <div
        style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(7, 11, 22, 0.45)',
          zIndex: 1150,
          display: 'flex',
          justifyContent: 'flex-end',
        }}
        onClick={onClose}
      >
        <div
          style={{
            width: 'min(540px, 100vw)',
            height: '100%',
            background: 'var(--surface-solid)',
            borderLeft: '1px solid var(--border)',
            overflowY: 'auto',
            padding: 16,
            boxShadow: '-20px 0 50px -15px rgba(0, 0, 0, 0.45)',
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {content}
        </div>
      </div>
    );
  }

  return content;
}
