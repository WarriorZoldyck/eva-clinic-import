import React, { useMemo, useState } from 'react';
import {
  FileText,
  RefreshCw,
  Send,
  Trash2,
  CheckCircle2,
  Clock,
  XCircle,
  Plus,
  Sparkles,
} from 'lucide-react';
import {
  createMetaTemplate,
  deleteMetaTemplate,
  fetchMetaTemplates,
  getTemplateParts,
} from '../../services/whatsapp';

const STATUS_META = {
  APPROVED: { label: 'Aprovado', cls: 'b-ok', Icon: CheckCircle2, color: '#22c55e' },
  PENDING: { label: 'Em análise', cls: 'b-warn', Icon: Clock, color: '#f59e0b' },
  IN_APPEAL: { label: 'Em revisão', cls: 'b-warn', Icon: Clock, color: '#f59e0b' },
  REJECTED: { label: 'Rejeitado', cls: 'b-danger', Icon: XCircle, color: '#ef4444' },
  PAUSED: { label: 'Pausado', cls: 'b-muted', Icon: Clock, color: '#94a3b8' },
};

const CATEGORY_LABEL = {
  UTILITY: 'Utilidade',
  MARKETING: 'Marketing',
  AUTHENTICATION: 'Autenticação',
};

const STARTER_EXAMPLES = [
  {
    label: 'Lembrete de Consulta',
    name: 'lembrete_consulta_clinica',
    category: 'UTILITY',
    headerText: 'Lembrete da sua consulta',
    bodyText: 'Olá, {{1}}! Passando para lembrar da sua consulta na nossa clínica no dia {{2}} às {{3}}. Podemos confirmar sua presença?',
    footerText: 'Responda por aqui caso precise reagendar.',
    bodyExamples: ['Maria', '15/01', '14:30'],
    quickButtons: ['Confirmar presença', 'Preciso reagendar'],
  },
  {
    label: 'Retomar Lead (Fora de 24h)',
    name: 'retomada_avaliacao_odonto',
    category: 'MARKETING',
    headerText: 'Horários disponíveis',
    bodyText: 'Olá, {{1}}! Tudo bem? Separei horários para sua avaliação odontológica esta semana. Gostaria que eu te enviasse as opções?',
    footerText: 'Equipe de atendimento',
    bodyExamples: ['Carlos'],
    quickButtons: ['Quero ver horários', 'Agora não'],
  },
];

export default function WhatsAppTemplatesSection({
  workspaceId,
  waConfig,
  templates = [],
  onUpdateTemplates,
  toast,
}) {
  const [syncing, setSyncing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [deletingName, setDeletingName] = useState('');
  const [feedback, setFeedback] = useState(null);

  const [name, setName] = useState('');
  const [category, setCategory] = useState('UTILITY');
  const [language, setLanguage] = useState('pt_BR');
  const [headerText, setHeaderText] = useState('');
  const [bodyText, setBodyText] = useState('');
  const [footerText, setFooterText] = useState('');
  const [examples, setExamples] = useState(['Maria', '15/01', '14:30']);
  const [btn1, setBtn1] = useState('');
  const [btn2, setBtn2] = useState('');

  const normalizedName = useMemo(
    () =>
      String(name || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9_]+/g, '_')
        .replace(/^_+|_+$/g, ''),
    [name]
  );

  const varIndices = useMemo(() => {
    const matches = bodyText.match(/\{\{\d+\}\}/g) || [];
    return [...new Set(matches.map((m) => Number(m.replace(/\D/g, ''))))].sort((a, b) => a - b);
  }, [bodyText]);

  const previewBody = useMemo(() => {
    let txt = bodyText || 'O texto do seu modelo aparecerá aqui exatamente como o paciente receberá no WhatsApp...';
    varIndices.forEach((n, idx) => {
      txt = txt.replaceAll(`{{${n}}}`, examples[idx] || `{{${n}}}`);
    });
    return txt;
  }, [bodyText, varIndices, examples]);

  const handleSync = async () => {
    setSyncing(true);
    setFeedback(null);
    const res = await fetchMetaTemplates(workspaceId, waConfig);
    setSyncing(false);
    if (!res.ok) {
      setFeedback({ ok: false, text: res.error });
      toast(res.error);
      return;
    }
    onUpdateTemplates(res.templates);
    setFeedback({
      ok: true,
      text: `${res.templates.length} template(s) sincronizado(s) diretamente da sua conta Meta!`,
    });
    toast(`${res.templates.length} templates sincronizados da Meta!`);
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!normalizedName || !bodyText.trim()) {
      toast('Informe o nome e o texto do template.');
      return;
    }
    setSubmitting(true);
    setFeedback(null);
    const quickButtons = [btn1, btn2].map((b) => b.trim()).filter(Boolean);
    const res = await createMetaTemplate(
      workspaceId,
      {
        name: normalizedName,
        category,
        language,
        headerText: headerText.trim(),
        bodyText: bodyText.trim(),
        footerText: footerText.trim(),
        bodyExamples: varIndices.map((_, i) => examples[i] || `Exemplo ${i + 1}`),
        quickButtons,
      },
      waConfig
    );
    setSubmitting(false);

    if (!res.ok) {
      setFeedback({ ok: false, text: res.error });
      toast(res.error);
      return;
    }

    const nextList = [res.template, ...templates.filter((t) => t.name !== res.template.name)];
    onUpdateTemplates(nextList);
    setFeedback({
      ok: true,
      text: `Template "${res.template.name}" enviado para aprovação da Meta (status atual: ${res.template.status}).`,
    });
    toast(`Template "${res.template.name}" enviado para a Meta!`);
    setName('');
    setHeaderText('');
    setBodyText('');
    setFooterText('');
    setBtn1('');
    setBtn2('');
  };

  const handleDelete = async (tplName) => {
    if (!window.confirm(`Excluir o template "${tplName}" da sua conta Meta?`)) return;
    setDeletingName(tplName);
    const res = await deleteMetaTemplate(workspaceId, tplName, waConfig);
    setDeletingName('');
    if (!res.ok) {
      toast(res.error);
      return;
    }
    onUpdateTemplates(templates.filter((t) => t.name !== tplName));
    toast(`Template "${tplName}" removido.`);
  };

  const applyStarter = (st) => {
    setName(st.name);
    setCategory(st.category);
    setLanguage('pt_BR');
    setHeaderText(st.headerText);
    setBodyText(st.bodyText);
    setFooterText(st.footerText);
    setExamples([...st.bodyExamples, '', '']);
    setBtn1(st.quickButtons[0] || '');
    setBtn2(st.quickButtons[1] || '');
  };

  const insertVar = () => {
    const nextN = varIndices.length > 0 ? Math.max(...varIndices) + 1 : 1;
    setBodyText((t) => `${t}${t && !t.endsWith(' ') ? ' ' : ''}{{${nextN}}}`);
  };

  return (
    <div className="col" style={{ gap: 16 }}>
      {/* Cabeçalho & Sincronização */}
      <div className="card row between wrap" style={{ gap: 12, padding: '16px 20px' }}>
        <div>
          <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <FileText size={18} color="#25d366" />
            Templates Oficiais da Meta (HSM)
          </h3>
          <p className="small faint" style={{ marginTop: 4 }}>
            Modelos aprovados pela Meta para iniciar conversas ou retomar pacientes fora da janela de 24h. Todos os templates <b>Aprovados</b> ficam disponíveis direto no Chat do CRM.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={handleSync}
          disabled={syncing}
          id="btn-sync-meta-templates"
        >
          <RefreshCw size={14} className={syncing ? 'spin' : ''} />
          {syncing ? 'Sincronizando...' : 'Sincronizar Templates da Meta'}
        </button>
      </div>

      {feedback && (
        <div
          className="card"
          role={feedback.ok ? 'status' : 'alert'}
          style={{
            padding: '10px 14px',
            borderColor: feedback.ok ? 'rgba(34, 197, 94, 0.45)' : 'rgba(239, 68, 68, 0.45)',
            background: feedback.ok ? 'rgba(34, 197, 94, 0.08)' : 'rgba(239, 68, 68, 0.08)',
            fontSize: 13,
          }}
        >
          {feedback.text}
          {!feedback.ok && (
            <div style={{ marginTop: 8 }}>
              <a href="https://business.facebook.com/latest/whatsapp_manager" target="_blank" rel="noopener noreferrer">
                Abrir Gerenciador do WhatsApp
              </a>
            </div>
          )}
        </div>
      )}

      {/* Criador + Prévia lado a lado */}
      <div className="grid g-2" style={{ alignItems: 'start' }}>
        <form className="card col" style={{ gap: 14 }} onSubmit={handleCreate}>
          <div className="row between wrap" style={{ gap: 8, borderBottom: '1px solid var(--border)', paddingBottom: 10 }}>
            <div>
              <h3 style={{ margin: 0 }}>Criar Novo Template para Aprovação</h3>
              <span className="sub">Enviado direto para a fila de aprovação da Meta (geralmente 1 a 5 min).</span>
            </div>
          </div>

          <div className="row wrap" style={{ gap: 6 }}>
            <span className="small faint" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <Sparkles size={13} color="var(--brand)" /> Modelos prontos:
            </span>
            {STARTER_EXAMPLES.map((st) => (
              <button
                key={st.name}
                type="button"
                className="btn btn-xs"
                onClick={() => applyStarter(st)}
              >
                {st.label}
              </button>
            ))}
          </div>

          <div className="grid g-2">
            <div className="field">
              <label>Nome do Template *</label>
              <input
                className="input"
                placeholder="ex: lembrete_consulta_24h"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
              {name && (
                <span className="small faint">
                  Será enviado como: <code>{normalizedName || '...'}</code>
                </span>
              )}
            </div>

            <div className="field">
              <label>Categoria (Meta) *</label>
              <select className="select" value={category} onChange={(e) => setCategory(e.target.value)}>
                <option value="UTILITY">Utilidade (confirmação, lembrete, pós-consulta)</option>
                <option value="MARKETING">Marketing (campanha, retomada, avaliação)</option>
              </select>
            </div>
          </div>

          <div className="grid g-2">
            <div className="field">
              <label>Idioma</label>
              <select className="select" value={language} onChange={(e) => setLanguage(e.target.value)}>
                <option value="pt_BR">Português (Brasil — pt_BR)</option>
                <option value="en_US">Inglês (en_US)</option>
                <option value="es">Espanhol (es)</option>
              </select>
            </div>
            <div className="field">
              <label>Cabeçalho (opcional)</label>
              <input
                className="input"
                placeholder="Ex.: Lembrete da sua consulta"
                value={headerText}
                onChange={(e) => setHeaderText(e.target.value)}
                maxLength={60}
              />
            </div>
          </div>

          <div className="field">
            <div className="row between wrap" style={{ marginBottom: 4 }}>
              <label style={{ marginBottom: 0 }}>Corpo da Mensagem *</label>
              <button type="button" className="btn btn-xs" onClick={insertVar}>
                <Plus size={12} /> Inserir Variável ({`{{${varIndices.length + 1}}}`})
              </button>
            </div>
            <textarea
              className="textarea"
              rows={4}
              placeholder="Olá, {{1}}! Passando para confirmar sua consulta no dia {{2}}."
              value={bodyText}
              onChange={(e) => setBodyText(e.target.value)}
              required
            />
          </div>

          {varIndices.length > 0 && (
            <div className="card" style={{ padding: 12, background: 'var(--surface-2)' }}>
              <b style={{ fontSize: 12 }}>Exemplos das variáveis (obrigatório pela Meta para aprovar)</b>
              <div className="grid g-2" style={{ marginTop: 8 }}>
                {varIndices.map((n, idx) => (
                  <div className="field" key={n}>
                    <label>{`Exemplo para {{${n}}}`}</label>
                    <input
                      className="input"
                      placeholder={`Ex.: ${n === 1 ? 'Maria' : n === 2 ? '15/01' : '14:30'}`}
                      value={examples[idx] || ''}
                      onChange={(e) => {
                        const next = [...examples];
                        next[idx] = e.target.value;
                        setExamples(next);
                      }}
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid g-2">
            <div className="field">
              <label>Rodapé (opcional)</label>
              <input
                className="input"
                placeholder="Ex.: Equipe Eva Clinic"
                value={footerText}
                onChange={(e) => setFooterText(e.target.value)}
                maxLength={60}
              />
            </div>
            <div className="field">
              <label>Botões de resposta rápida (opcional)</label>
              <div className="row" style={{ gap: 6 }}>
                <input
                  className="input grow"
                  placeholder="Botão 1 (ex: Confirmar)"
                  value={btn1}
                  onChange={(e) => setBtn1(e.target.value)}
                  maxLength={25}
                />
                <input
                  className="input grow"
                  placeholder="Botão 2 (ex: Remarcar)"
                  value={btn2}
                  onChange={(e) => setBtn2(e.target.value)}
                  maxLength={25}
                />
              </div>
            </div>
          </div>

          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              <Send size={14} /> {submitting ? 'Enviando para a Meta...' : 'Enviar para Aprovação da Meta'}
            </button>
          </div>
        </form>

        {/* Prévia ao vivo estilo WhatsApp */}
        <div className="card col" style={{ gap: 12 }}>
          <div>
            <h3 style={{ margin: 0 }}>Prévia no WhatsApp do Paciente</h3>
            <span className="sub">Visualize exatamente como a mensagem chegará antes de enviar à Meta.</span>
          </div>

          <div
            style={{
              background: '#e5ddd5',
              borderRadius: 12,
              padding: 18,
              minHeight: 220,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
            }}
          >
            <div
              style={{
                background: '#ffffff',
                color: '#111b21',
                borderRadius: '0 10px 10px 10px',
                padding: '10px 12px',
                maxWidth: 340,
                boxShadow: '0 1px 2px rgba(0,0,0,0.14)',
                fontSize: 13.5,
                lineHeight: 1.45,
              }}
            >
              {headerText && (
                <div style={{ fontWeight: 700, marginBottom: 6, fontSize: 14 }}>{headerText}</div>
              )}
              <div style={{ whiteSpace: 'pre-wrap' }}>{previewBody}</div>
              {footerText && (
                <div style={{ fontSize: 11.5, color: '#667781', marginTop: 6 }}>{footerText}</div>
              )}
              <div style={{ textAlign: 'right', fontSize: 10.5, color: '#667781', marginTop: 4 }}>
                14:30
              </div>
              {(btn1.trim() || btn2.trim()) && (
                <div style={{ borderTop: '1px solid #e9edef', marginTop: 8, paddingTop: 6, display: 'grid', gap: 6 }}>
                  {[btn1, btn2].filter((b) => b.trim()).map((b, i) => (
                    <div
                      key={i}
                      style={{
                        textAlign: 'center',
                        color: '#00a884',
                        fontWeight: 600,
                        fontSize: 13,
                        padding: '4px 0',
                        borderRadius: 6,
                        background: '#f7f8fa',
                      }}
                    >
                      {b}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="small faint">
            <b>Dica de aprovação rápida:</b> a Meta aprova templates de <b>Utilidade</b> em poucos minutos quando o texto é claro, sem erros de digitação e com exemplos realistas para cada variável.
          </div>
        </div>
      </div>

      {/* Lista de Templates Cadastrados na Meta */}
      <div className="card col" style={{ gap: 12 }}>
        <div className="row between wrap" style={{ gap: 8 }}>
          <div>
            <h3 style={{ margin: 0 }}>Templates Cadastrados na sua Conta Meta ({templates.length})</h3>
            <span className="sub">Clique em &ldquo;Sincronizar Templates da Meta&rdquo; acima para atualizar os status de aprovação.</span>
          </div>
        </div>

        {templates.length === 0 ? (
          <div className="small faint" style={{ padding: '16px 0', textAlign: 'center' }}>
            Nenhum template sincronizado ainda. Clique em <b>Sincronizar Templates da Meta</b> ou crie o primeiro acima.
          </div>
        ) : (
          <div className="grid g-2">
            {templates.map((tpl) => {
              const st = STATUS_META[tpl.status] || STATUS_META.PENDING;
              const StIcon = st.Icon;
              const parts = getTemplateParts(tpl);
              return (
                <div
                  key={tpl.id || tpl.name}
                  className="card col"
                  style={{ padding: 14, gap: 8, background: 'var(--surface-2)' }}
                >
                  <div className="row between wrap" style={{ gap: 6 }}>
                    <div className="row" style={{ gap: 6 }}>
                      <code style={{ fontSize: 12.5 }}>{tpl.name}</code>
                      <span className="badge b-muted" style={{ fontSize: 11 }}>
                        {CATEGORY_LABEL[tpl.category] || tpl.category} · {tpl.language}
                      </span>
                    </div>
                    <div className="row" style={{ gap: 6 }}>
                      <span className={`badge ${st.cls}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <StIcon size={12} /> {st.label}
                      </span>
                      <button
                        type="button"
                        className="btn btn-xs btn-ghost"
                        title="Excluir template na Meta"
                        disabled={deletingName === tpl.name}
                        onClick={() => handleDelete(tpl.name)}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                  {parts.header && <b style={{ fontSize: 12.5 }}>{parts.header}</b>}
                  <div className="small" style={{ whiteSpace: 'pre-wrap', lineHeight: 1.45 }}>
                    {parts.body || '—'}
                  </div>
                  {parts.footer && <div className="small faint">{parts.footer}</div>}
                  {tpl.rejectedReason && tpl.rejectedReason !== 'NONE' && (
                    <div className="small" style={{ color: '#ef4444' }}>
                      Motivo da rejeição: {tpl.rejectedReason}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
