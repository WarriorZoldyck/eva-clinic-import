import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Settings as SettingsIcon,
  MessageCircle,
  Building2,
  Bell,
  ShieldCheck,
  Copy,
  Check,
  Eye,
  EyeOff,
  RefreshCw,
  Save,
  ExternalLink,
  AlertTriangle,
  CheckCircle2,
  Wrench,
  Sun,
  Moon,
  Zap,
  Plus,
  Trash2,
  Edit3,
  RotateCcw,
  Layers,
  DollarSign,
  Search,
} from 'lucide-react';
import { useApp } from '../store/AppContext';
import { useAuth } from '../store/AuthContext';
import { QUICK_REPLIES } from '../lib/crm/constants';
import { SPECIALTIES } from '../lib/dental';
import { BRL, uid } from '../lib/utils';
import { formatPhoneBR } from '../lib/crm/model';
import EvaOsPricingModal from '../components/EvaOsPricingModal';
import WhatsAppTemplatesSection from '../components/settings/WhatsAppTemplatesSection';
import EvolutionChannelSection from '../components/settings/EvolutionChannelSection';
import {
  connectionStatus,
  generateVerifyToken,
  saveWhatsAppConfigOnServer,
  testWhatsAppConnection,
  WHATSAPP_PROVIDER,
} from '../services/whatsapp';
import {
  desktopPermission,
  playIncomingSound,
  requestDesktopPermission,
} from '../lib/crm/notify';
import './crm/crm.css';

export default function Settings() {
  const { state, dispatch, toast, theme, setTheme, catalogProcedures } = useApp();
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const urlTab = searchParams.get('tab');
  const activeTab =
    urlTab === 'conta' ||
    urlTab === 'notificacoes' ||
    urlTab === 'respostas' ||
    urlTab === 'templates' ||
    urlTab === 'tratamentos'
      ? urlTab
      : 'whatsapp';

  const setTab = (next) => {
    const p = new URLSearchParams(searchParams);
    p.set('tab', next);
    setSearchParams(p, { replace: true });
  };

  // Tratamentos & Precificação (Eva OS + Personalizados)
  const pricingCfg = state.pricingConfig || {};
  const [pricingModalOpen, setPricingModalOpen] = useState(false);
  const [procQuery, setProcQuery] = useState('');
  const [procSpecialty, setProcSpecialty] = useState('Todas');
  const [newProcName, setNewProcName] = useState('');
  const [newProcCategory, setNewProcCategory] = useState('Dentística');
  const [newProcPrice, setNewProcPrice] = useState('');
  const [newProcDuration, setNewProcDuration] = useState('45');

  const handleAddCustomProcedure = (e) => {
    e.preventDefault();
    if (!newProcName.trim()) return;
    const price = Number(String(newProcPrice || '').replace(',', '.')) || 0;
    const duration = Number(newProcDuration) || 40;
    const item = {
      id: uid('p_custom'),
      name: newProcName.trim(),
      category: newProcCategory,
      price,
      duration,
      tooth: true,
      condition: 'tratamento',
      source: 'custom',
    };
    dispatch({
      type: 'PRICING_SET_CONFIG',
      patch: {
        customProcedures: [item, ...(pricingCfg.customProcedures || [])],
      },
    });
    setNewProcName('');
    setNewProcPrice('');
    toast(`Tratamento "${item.name}" cadastrado e disponível no Odontograma!`);
  };

  const handleOverridePrice = (procId, rawVal) => {
    const val = Number(String(rawVal || '').replace(',', '.'));
    if (!Number.isFinite(val) || val < 0) return;
    dispatch({
      type: 'PRICING_SET_CONFIG',
      patch: {
        priceOverrides: { ...(pricingCfg.priceOverrides || {}), [procId]: val },
      },
    });
  };

  const handleDeleteCustomProcedure = (procId) => {
    dispatch({
      type: 'PRICING_SET_CONFIG',
      patch: {
        customProcedures: (pricingCfg.customProcedures || []).filter((p) => p.id !== procId),
      },
    });
    toast('Tratamento personalizado removido.');
  };

  const filteredCatalog = catalogProcedures.filter((p) => {
    const matchSpec = procSpecialty === 'Todas' || p.category === procSpecialty;
    const matchQ =
      !procQuery.trim() ||
      p.name.toLowerCase().includes(procQuery.toLowerCase()) ||
      (p.category || '').toLowerCase().includes(procQuery.toLowerCase());
    return matchSpec && matchQ;
  });

  // Mensagens Rápidas do Chat WhatsApp
  const quickReplies = Array.isArray(state.crmSettings?.quickReplies)
    ? state.crmSettings.quickReplies
    : QUICK_REPLIES;
  const [editingQrIdx, setEditingQrIdx] = useState(null);
  const [qrShortcut, setQrShortcut] = useState('');
  const [qrTitle, setQrTitle] = useState('');
  const [qrText, setQrText] = useState('');

  const resetQrForm = () => {
    setEditingQrIdx(null);
    setQrShortcut('');
    setQrTitle('');
    setQrText('');
  };

  const handleSaveQuickReply = (e) => {
    e.preventDefault();
    const rawShortcut = qrShortcut.trim().replace(/\s+/g, '');
    if (!rawShortcut || !qrTitle.trim() || !qrText.trim()) {
      toast('Preencha atalho, título e texto da mensagem rápida.');
      return;
    }
    const normalizedShortcut = rawShortcut.startsWith('/') ? rawShortcut.toLowerCase() : `/${rawShortcut.toLowerCase()}`;
    const item = {
      shortcut: normalizedShortcut,
      title: qrTitle.trim(),
      text: qrText.trim(),
    };
    const nextList =
      editingQrIdx !== null
        ? quickReplies.map((r, i) => (i === editingQrIdx ? item : r))
        : [...quickReplies, item];

    dispatch({ type: 'CRM_SET_SETTINGS', patch: { quickReplies: nextList } });
    toast(editingQrIdx !== null ? 'Mensagem rápida atualizada!' : 'Mensagem rápida cadastrada!');
    resetQrForm();
  };

  const handleDeleteQuickReply = (idx) => {
    const nextList = quickReplies.filter((_, i) => i !== idx);
    dispatch({ type: 'CRM_SET_SETTINGS', patch: { quickReplies: nextList } });
    if (editingQrIdx === idx) resetQrForm();
    toast('Mensagem rápida removida.');
  };

  const handleRestoreQuickReplies = () => {
    dispatch({ type: 'CRM_SET_SETTINGS', patch: { quickReplies: QUICK_REPLIES } });
    resetQrForm();
    toast('Mensagens rápidas padrão restauradas.');
  };

  const savedWa = state.crmSettings?.whatsapp || {};
  const status = connectionStatus(state.crmSettings);

  // Estado do formulário WhatsApp (API Oficial Meta)
  const [displayPhone, setDisplayPhone] = useState(savedWa.displayPhone || '');
  const [wabaId, setWabaId] = useState(savedWa.wabaId || '');
  const [phoneNumberId, setPhoneNumberId] = useState(savedWa.phoneNumberId || '');
  const [accessToken, setAccessToken] = useState(savedWa.accessToken || '');
  const [verifyToken, setVerifyToken] = useState(
    () => savedWa.verifyToken || generateVerifyToken()
  );
  const [graphVersion, setGraphVersion] = useState(
    savedWa.graphVersion || WHATSAPP_PROVIDER.defaultGraphVersion
  );
  const [showToken, setShowToken] = useState(false);
  const [copiedField, setCopiedField] = useState('');
  const [savingWa, setSavingWa] = useState(false);
  const [testingWa, setTestingWa] = useState(false);
  const [waTestFeedback, setWaTestFeedback] = useState(null); // { ok, text }

  const workspaceId =
    currentUser && !currentUser.isDemo && currentUser.id !== 'usr_admin'
      ? currentUser.clinicOwnerId || currentUser.id
      : null;

  // Preferências de CRM / Notificações
  const [autoCreateLead, setAutoCreateLead] = useState(
    state.crmSettings?.autoCreateLeadFromChat !== false
  );
  const [autoAdvanceReply, setAutoAdvanceReply] = useState(
    state.crmSettings?.autoAdvanceOnReply !== false
  );
  const [autoAdvanceSchedule, setAutoAdvanceSchedule] = useState(
    state.crmSettings?.autoAdvanceOnSchedule !== false
  );
  const [soundEnabled, setSoundEnabled] = useState(
    state.crmSettings?.soundEnabled !== false
  );
  const [desktopNotif, setDesktopNotif] = useState(
    state.crmSettings?.desktopNotifications !== false
  );
  const [defaultBonus, setDefaultBonus] = useState(
    state.crmSettings?.defaultReferralBonus ?? 100
  );
  const [browserPerm, setBrowserPerm] = useState(() => desktopPermission());

  const copyText = async (label, value) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(label);
      toast(`${label} copiado!`);
      setTimeout(() => setCopiedField(''), 1800);
    } catch {
      toast('Não foi possível copiar automaticamente.');
    }
  };

  const handleSaveWhatsApp = async (e) => {
    e.preventDefault();
    const cleanWaba = wabaId.replace(/\s+/g, '');
    const cleanPhoneId = phoneNumberId.replace(/\s+/g, '');
    const cleanToken = accessToken.trim();
    const cleanVerify = verifyToken.trim();

    if (cleanWaba && !/^\d+$/.test(cleanWaba)) {
      toast('O WABA ID da Meta deve conter apenas números.');
      return;
    }
    if (cleanPhoneId && !/^\d+$/.test(cleanPhoneId)) {
      toast('O Phone Number ID da Meta deve conter apenas números.');
      return;
    }

    const payload = {
      ...savedWa,
      provider: 'meta_cloud_api',
      displayPhone: displayPhone.trim(),
      wabaId: cleanWaba,
      phoneNumberId: cleanPhoneId,
      accessToken: cleanToken,
      verifyToken: cleanVerify,
      graphVersion: graphVersion || WHATSAPP_PROVIDER.defaultGraphVersion,
      updatedAt: new Date().toISOString(),
    };

    dispatch({
      type: 'CRM_SET_SETTINGS',
      patch: { whatsapp: payload },
    });

    if (!workspaceId) {
      toast('Credenciais salvas localmente (modo demonstração).');
      return;
    }

    setSavingWa(true);
    setWaTestFeedback(null);
    const serverRes = await saveWhatsAppConfigOnServer(workspaceId, payload);
    setSavingWa(false);

    if (serverRes.ok) {
      toast('Credenciais salvas na clínica e sincronizadas com o servidor da Meta!');
    } else {
      toast('Salvo na clínica! Publique as Edge Functions no Supabase para sincronizar no servidor.');
      setWaTestFeedback({
        ok: false,
        text: `Salvo localmente. Servidor: ${serverRes.error}`,
      });
    }
  };

  const handleTestWhatsApp = async () => {
    const cleanWaba = wabaId.replace(/\s+/g, '');
    const cleanPhoneId = phoneNumberId.replace(/\s+/g, '');
    const cleanToken = accessToken.trim();
    const cleanVerify = verifyToken.trim();

    if (!cleanPhoneId || !cleanToken) {
      toast('Preencha o Phone Number ID e o Access Token Permanente antes de testar.');
      return;
    }

    setTestingWa(true);
    setWaTestFeedback(null);
    const res = await testWhatsAppConnection(workspaceId, {
      wabaId: cleanWaba,
      phoneNumberId: cleanPhoneId,
      accessToken: cleanToken,
      verifyToken: cleanVerify,
      graphVersion: graphVersion || WHATSAPP_PROVIDER.defaultGraphVersion,
    });
    setTestingWa(false);

    if (!res.ok) {
      setWaTestFeedback({ ok: false, text: res.error || 'Falha ao conectar com a Meta.' });
      toast(res.error || 'Falha ao testar conexão com a Meta.');
      return;
    }

    const verifiedPhone = res.displayPhone || displayPhone.trim();
    if (res.displayPhone) setDisplayPhone(res.displayPhone);
    dispatch({
      type: 'CRM_SET_SETTINGS',
      patch: {
        whatsapp: {
          ...savedWa,
          provider: 'meta_cloud_api',
          displayPhone: verifiedPhone,
          verifiedName: res.verifiedName || '',
          qualityRating: res.qualityRating || '',
          wabaId: cleanWaba,
          phoneNumberId: cleanPhoneId,
          accessToken: cleanToken,
          verifyToken: cleanVerify,
          graphVersion: graphVersion || WHATSAPP_PROVIDER.defaultGraphVersion,
          connected: true,
          updatedAt: new Date().toISOString(),
        },
      },
    });
    const detail = [
      res.verifiedName ? `Nome verificado: ${res.verifiedName}` : null,
      verifiedPhone ? `Número: ${verifiedPhone}` : null,
      res.qualityRating ? `Qualidade: ${res.qualityRating}` : null,
    ]
      .filter(Boolean)
      .join(' · ');
    setWaTestFeedback({ ok: true, text: `Conexão oficial ativa! ${detail}` });
    toast('WhatsApp Oficial da Meta conectado com sucesso!');
  };

  const handleSaveCrmPrefs = (e) => {
    e.preventDefault();
    dispatch({
      type: 'CRM_SET_SETTINGS',
      patch: {
        autoCreateLeadFromChat: autoCreateLead,
        autoAdvanceOnReply: autoAdvanceReply,
        autoAdvanceOnSchedule: autoAdvanceSchedule,
        soundEnabled,
        desktopNotifications: desktopNotif,
        defaultReferralBonus: Number(String(defaultBonus).replace(',', '.')) || 100,
      },
    });
    toast('Preferências de CRM e notificações salvas!');
  };

  const handleEnableBrowserNotifications = async () => {
    const res = await requestDesktopPermission();
    setBrowserPerm(res);
    if (res === 'granted') {
      toast('Notificações do navegador ativadas!');
    } else if (res === 'denied') {
      toast('Permissão negada no navegador. Libere nas configurações do site.');
    }
  };

  return (
    <div className="page" style={{ maxWidth: 1120, margin: '0 auto' }}>
      <div className="page-head">
        <div>
          <h1 style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <SettingsIcon size={22} color="var(--brand)" />
            Configurações da Conta
          </h1>
          <p>
            Gerencie a conexão oficial do WhatsApp Business (Meta Cloud API), automações do CRM e preferências da clínica.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-sm"
          onClick={() => navigate('/pipeline?tab=chat')}
        >
          <MessageCircle size={15} color="#25d366" /> Ir para o Chat WhatsApp
        </button>
      </div>

      {/* Abas */}
      <div className="crm-tabs mb" style={{ marginBottom: 18 }}>
        <button
          type="button"
          className={`crm-tab ${activeTab === 'whatsapp' ? 'active' : ''}`}
          onClick={() => setTab('whatsapp')}
        >
          <MessageCircle size={15} color="#25d366" /> WhatsApp & Canais
        </button>
        <button
          type="button"
          className={`crm-tab ${activeTab === 'templates' ? 'active' : ''}`}
          onClick={() => setTab('templates')}
        >
          <Layers size={15} color="#25d366" /> Templates Meta ({(state.crmSettings?.metaTemplates || []).length})
        </button>
        <button
          type="button"
          className={`crm-tab ${activeTab === 'respostas' ? 'active' : ''}`}
          onClick={() => setTab('respostas')}
        >
          <Zap size={15} /> Mensagens Rápidas ({quickReplies.length})
        </button>
        <button
          type="button"
          className={`crm-tab ${activeTab === 'tratamentos' ? 'active' : ''}`}
          onClick={() => setTab('tratamentos')}
        >
          <DollarSign size={15} /> Tratamentos & Precificação ({catalogProcedures.length})
        </button>
        <button
          type="button"
          className={`crm-tab ${activeTab === 'notificacoes' ? 'active' : ''}`}
          onClick={() => setTab('notificacoes')}
        >
          <Bell size={15} /> Notificações & CRM
        </button>
        <button
          type="button"
          className={`crm-tab ${activeTab === 'conta' ? 'active' : ''}`}
          onClick={() => setTab('conta')}
        >
          <Building2 size={15} /> Clínica & Conta
        </button>
      </div>

      {/* ================================================================= */}
      {/* ABA 1: WHATSAPP (API OFICIAL DA META)                              */}
      {/* ================================================================= */}
      {activeTab === 'whatsapp' && (
        <div className="col" style={{ gap: 16 }}>
          {/* Status da Conexão */}
          <div
            className="card row between wrap"
            style={{
              padding: '16px 20px',
              gap: 12,
              borderColor: status.connected
                ? 'rgba(34, 197, 94, 0.45)'
                : status.configured
                ? 'rgba(59, 130, 246, 0.45)'
                : 'rgba(245, 158, 11, 0.45)',
              background: status.connected
                ? 'rgba(34, 197, 94, 0.08)'
                : status.configured
                ? 'rgba(59, 130, 246, 0.08)'
                : 'rgba(245, 158, 11, 0.08)',
            }}
          >
            <div className="row" style={{ gap: 12 }}>
              {status.connected ? (
                <CheckCircle2 size={22} color="#22c55e" />
              ) : status.configured ? (
                <ShieldCheck size={22} color="#3b82f6" />
              ) : (
                <AlertTriangle size={22} color="#f59e0b" />
              )}
              <div>
                <b style={{ fontSize: 15 }}>
                  {status.connected
                    ? `Conectado à API Oficial da Meta (${status.displayPhone || status.phoneNumberId})`
                    : status.configured
                    ? 'Credenciais da Meta preenchidas — pronto para ativar sincronização do servidor'
                    : 'WhatsApp Oficial ainda não configurado'}
                </b>
                <div className="small faint" style={{ marginTop: 2 }}>
                  {status.connected
                    ? 'Envio e recebimento de mensagens sincronizados em tempo real com o CRM.'
                    : status.configured
                    ? 'Todos os dados da sua conta Meta estão salvos. Assim que o servidor/webhook for ativado, o número sincronizará automaticamente.'
                    : `Campos pendentes para conexão oficial: ${status.missing.join(', ')}.`}
                </div>
              </div>
            </div>

            <span
              className={`badge ${
                status.connected ? 'b-ok' : status.configured ? 'b-info' : 'b-warn'
              }`}
            >
              {status.connected
                ? 'Conectado'
                : status.configured
                ? 'Pronto p/ Sincronizar'
                : 'Pendente'}
            </span>
          </div>

          {/* Formulário do Usuário (Dados que a Clínica preenche) */}
          <form className="card col" style={{ gap: 18 }} onSubmit={handleSaveWhatsApp}>
            <div className="card-head" style={{ borderBottom: '1px solid var(--border)', paddingBottom: 12 }}>
              <div>
                <h3>1. Credenciais da Conta WhatsApp Business (Meta Cloud API)</h3>
                <span className="sub">
                  Dados obtidos no Meta Business Suite e no painel Meta for Developers (WhatsApp → Configuração da API).
                </span>
              </div>
              <button type="submit" className="btn btn-primary btn-sm" id="btn-save-wa-settings">
                <Save size={14} /> Salvar Configurações
              </button>
            </div>

            <div className="grid g-2">
              <div className="field">
                <label>Número do WhatsApp da Clínica (exibição)</label>
                <input
                  className="input"
                  placeholder="(11) 99999-9999"
                  value={displayPhone}
                  onChange={(e) => setDisplayPhone(formatPhoneBR(e.target.value))}
                  maxLength={15}
                />
                <span className="small faint">Número oficial cadastrado na sua conta do WhatsApp Business.</span>
              </div>

              <div className="field">
                <label>Versão da Graph API (Meta)</label>
                <select
                  className="select"
                  value={graphVersion}
                  onChange={(e) => setGraphVersion(e.target.value)}
                >
                  <option value="v27.0">v27.0 (Atual / Recomendada)</option>
                  <option value="v26.0">v26.0</option>
                  <option value="v25.0">v25.0</option>
                  <option value="v24.0">v24.0</option>
                  <option value="v23.0">v23.0</option>
                  <option value="v22.0">v22.0</option>
                  <option value="v21.0">v21.0</option>
                </select>
                <span className="small faint">Versão da API oficial usada nas chamadas de envio.</span>
              </div>

              <div className="field">
                <label>WABA ID (ID da Conta do WhatsApp Business) *</label>
                <input
                  className="input"
                  placeholder="Ex.: 104829384756123"
                  value={wabaId}
                  onChange={(e) => setWabaId(e.target.value)}
                />
                <span className="small faint">
                  Encontrado em Meta Business Suite → Contas do WhatsApp ou em WhatsApp → Configuração da API.
                </span>
              </div>

              <div className="field">
                <label>Phone Number ID (ID do Número de Telefone) *</label>
                <input
                  className="input"
                  placeholder="Ex.: 109283746512345"
                  value={phoneNumberId}
                  onChange={(e) => setPhoneNumberId(e.target.value)}
                />
                <span className="small faint">
                  ID numérico exibido logo abaixo do número selecionado em WhatsApp → Configuração da API (não é o telefone).
                </span>
              </div>

              <div className="field" style={{ gridColumn: '1 / -1' }}>
                <label>Access Token Permanente (System User Token) *</label>
                <div className="row" style={{ gap: 8 }}>
                  <input
                    type={showToken ? 'text' : 'password'}
                    className="input grow"
                    placeholder="EAAGm0PX4ZCps... (Token permanente gerado em Usuários do Sistema no Meta Business)"
                    value={accessToken}
                    onChange={(e) => setAccessToken(e.target.value)}
                    autoComplete="off"
                  />
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => setShowToken((v) => !v)}
                    title={showToken ? 'Ocultar token' : 'Mostrar token'}
                  >
                    {showToken ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
                <span className="small faint">
                  Use o token permanente de um <b>Usuário do Sistema</b> com permissões{' '}
                  <code>whatsapp_business_messaging</code> e <code>whatsapp_business_management</code> (o token temporário de teste expira em 24h).
                </span>
              </div>
            </div>

            {/* Seção 2: Webhook (para o usuário colar na Meta) */}
            <div style={{ borderTop: '1px solid var(--border)', paddingTop: 16 }}>
              <h4 style={{ fontSize: 13, textTransform: 'uppercase', color: 'var(--brand)', letterSpacing: '0.07em', marginBottom: 10 }}>
                2. Webhook (Recebimento de Mensagens em Tempo Real)
              </h4>
              <p className="small faint" style={{ marginBottom: 12 }}>
                No painel da Meta (<b>WhatsApp → Configuração → Webhook</b>), cole os dois valores abaixo e assine o campo <code>messages</code>.
              </p>

              <div className="grid g-2">
                <div className="field">
                  <label>Callback URL do Webhook (somente leitura)</label>
                  <div className="row" style={{ gap: 6 }}>
                    <input
                      className="input grow"
                      value={WHATSAPP_PROVIDER.webhookUrl}
                      readOnly
                      style={{ opacity: 0.9 }}
                    />
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => copyText('Callback URL', WHATSAPP_PROVIDER.webhookUrl)}
                    >
                      {copiedField === 'Callback URL' ? <Check size={14} /> : <Copy size={14} />}
                    </button>
                  </div>
                  <span className="small faint">
                    Cole esta URL exata no painel da Meta (WhatsApp → Configuração → Webhook) junto com o Verify Token ao lado.
                  </span>
                </div>

                <div className="field">
                  <label>Verify Token (Token de Verificação) *</label>
                  <div className="row" style={{ gap: 6 }}>
                    <input
                      className="input grow"
                      value={verifyToken}
                      onChange={(e) => setVerifyToken(e.target.value)}
                    />
                    <button
                      type="button"
                      className="btn btn-sm"
                      title="Gerar novo Verify Token seguro"
                      onClick={() => setVerifyToken(generateVerifyToken())}
                    >
                      <RefreshCw size={14} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      title="Copiar Verify Token"
                      onClick={() => copyText('Verify Token', verifyToken)}
                    >
                      {copiedField === 'Verify Token' ? <Check size={14} /> : <Copy size={14} />}
                    </button>
                  </div>
                  <span className="small faint">
                    Palavra-chave secreta validada pela Meta ao clicar em &ldquo;Verificar e salvar&rdquo; no Webhook.
                  </span>
                </div>
              </div>
            </div>

            {waTestFeedback && (
              <div
                className="card"
                style={{
                  padding: '10px 14px',
                  borderColor: waTestFeedback.ok ? 'rgba(34, 197, 94, 0.45)' : 'rgba(239, 68, 68, 0.45)',
                  background: waTestFeedback.ok ? 'rgba(34, 197, 94, 0.08)' : 'rgba(239, 68, 68, 0.08)',
                  fontSize: 13,
                }}
              >
                {waTestFeedback.text}
              </div>
            )}

            <div className="row between wrap" style={{ borderTop: '1px solid var(--border)', paddingTop: 14, gap: 10 }}>
              <a
                href="https://developers.facebook.com/apps/"
                target="_blank"
                rel="noreferrer"
                className="btn btn-sm btn-ghost"
              >
                Abrir Meta for Developers <ExternalLink size={13} />
              </a>
              <div className="row wrap" style={{ gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={handleTestWhatsApp}
                  disabled={testingWa || savingWa}
                  id="btn-test-wa-connection"
                >
                  <ShieldCheck size={15} color="#22c55e" />
                  {testingWa ? 'Validando na Meta...' : 'Testar Conexão com a Meta'}
                </button>
                <button type="submit" className="btn btn-primary" disabled={savingWa || testingWa}>
                  <Save size={15} /> {savingWa ? 'Salvando...' : 'Salvar Credenciais do WhatsApp'}
                </button>
              </div>
            </div>
          </form>

          {/* Seletor de Canal Ativo (Meta Oficial vs. Evolution API) */}
          <EvolutionChannelSection
            activeChannel={status.activeChannel}
            metaStatus={status}
            evolutionConfig={state.crmSettings?.evolution || {}}
            onChangeActiveChannel={(channel) => {
              dispatch({
                type: 'CRM_SET_SETTINGS',
                patch: {
                  whatsapp: {
                    ...savedWa,
                    activeChannel: channel,
                  },
                },
              });
              toast(
                channel === 'evolution_api'
                  ? 'Canal padrão alterado para Evolution API.'
                  : 'Canal padrão alterado para WhatsApp Oficial (Meta).'
              );
            }}
            onSaveEvolution={(evoPatch) => {
              dispatch({
                type: 'CRM_SET_SETTINGS',
                patch: { evolution: evoPatch },
              });
              toast('Configurações da Evolution API salvas!');
            }}
          />

          {/* Status da infraestrutura de backend */}
          <div className="card col" style={{ gap: 12 }}>
            <div className="row" style={{ gap: 10 }}>
              <Wrench size={18} color="var(--brand)" />
              <div>
                <h3 style={{ margin: 0 }}>3. Infraestrutura Oficial Pronta no Backend (Supabase Edge Functions)</h3>
                <span className="sub">
                  O webhook, o proxy de envio seguro e o recebimento em tempo real já estão implementados no servidor.
                </span>
              </div>
            </div>

            <div className="grid g-2">
              <div className="card" style={{ padding: 12, background: 'var(--surface-2)' }}>
                <b style={{ fontSize: 13 }}>Webhook HTTPS (whatsapp-webhook)</b>
                <p className="small faint" style={{ marginTop: 4 }}>
                  Responde ao desafio <code>hub.challenge</code> da Meta usando seu <b>Verify Token</b> e entrega novas mensagens e recibos (<code>sent / delivered / read</code>) em tempo real via Supabase Realtime.
                </p>
              </div>
              <div className="card" style={{ padding: 12, background: 'var(--surface-2)' }}>
                <b style={{ fontSize: 13 }}>Assinatura X-Hub-Signature-256</b>
                <p className="small faint" style={{ marginTop: 4 }}>
                  Validação criptográfica HMAC-SHA256 com o <b>META_APP_SECRET</b> no servidor para garantir autenticidade de todos os eventos da Meta.
                </p>
              </div>
              <div className="card" style={{ padding: 12, background: 'var(--surface-2)' }}>
                <b style={{ fontSize: 13 }}>Proxy Seguro de Envio (whatsapp-send)</b>
                <p className="small faint" style={{ marginTop: 4 }}>
                  Armazena o <b>Access Token Permanente</b> no banco com RLS e dispara mensagens de texto ou templates aprovados na Graph API sem expor o token no navegador.
                </p>
              </div>
              <div className="card" style={{ padding: 12, background: 'var(--surface-2)' }}>
                <b style={{ fontSize: 13 }}>Passo a passo de ativação</b>
                <p className="small faint" style={{ marginTop: 4 }}>
                  1) Preencha e salve suas credenciais acima. 2) Clique em <b>Testar Conexão com a Meta</b>. 3) Cole a <b>Callback URL</b> e o <b>Verify Token</b> na Meta e assine o campo <code>messages</code>.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* ABA 1B: TEMPLATES META (HSM — APROVAÇÃO & SINCRONIZAÇÃO)          */}
      {/* ================================================================= */}
      {activeTab === 'templates' && (
        <WhatsAppTemplatesSection
          workspaceId={workspaceId}
          waConfig={savedWa}
          templates={state.crmSettings?.metaTemplates || []}
          onUpdateTemplates={(nextList) =>
            dispatch({ type: 'CRM_SET_SETTINGS', patch: { metaTemplates: nextList } })
          }
          toast={toast}
        />
      )}

      {/* ================================================================= */}
      {/* ABA 2: MENSAGENS RÁPIDAS DO CHAT WHATSAPP                         */}
      {/* ================================================================= */}
      {activeTab === 'respostas' && (
        <div className="col" style={{ gap: 16 }}>
          <form className="card col" style={{ gap: 14 }} onSubmit={handleSaveQuickReply}>
            <div className="card-head" style={{ borderBottom: '1px solid var(--border)', paddingBottom: 12 }}>
              <div>
                <h3>{editingQrIdx !== null ? 'Editar Mensagem Rápida' : 'Cadastrar Nova Mensagem Rápida'}</h3>
                <span className="sub">
                  Digite o atalho com <code>/</code> no Chat WhatsApp (ou clique no ícone de raio) para disparar a mensagem pronta.
                </span>
              </div>
              {editingQrIdx !== null && (
                <button type="button" className="btn btn-xs" onClick={resetQrForm}>
                  Cancelar edição
                </button>
              )}
            </div>

            <div className="grid g-2">
              <div className="field">
                <label>Atalho *</label>
                <input
                  className="input"
                  placeholder="Ex.: /boasvindas ou /pix"
                  value={qrShortcut}
                  onChange={(e) => setQrShortcut(e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label>Título *</label>
                <input
                  className="input"
                  placeholder="Ex.: Boas-vindas da recepção"
                  value={qrTitle}
                  onChange={(e) => setQrTitle(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="field">
              <div className="row between wrap" style={{ marginBottom: 4, gap: 6 }}>
                <label style={{ marginBottom: 0 }}>Texto da mensagem *</label>
                <div className="row wrap" style={{ gap: 6 }}>
                  <span className="small faint">Inserir variável:</span>
                  {['{nome}', '{clinica}', '{endereco}'].map((v) => (
                    <button
                      key={v}
                      type="button"
                      className="btn btn-xs"
                      onClick={() => setQrText((t) => `${t}${t && !t.endsWith(' ') ? ' ' : ''}${v}`)}
                    >
                      + {v}
                    </button>
                  ))}
                </div>
              </div>
              <textarea
                className="textarea"
                rows={3}
                placeholder="Ex.: Olá, {nome}! Aqui é da {clinica}. Como posso te ajudar hoje?"
                value={qrText}
                onChange={(e) => setQrText(e.target.value)}
                required
              />
            </div>

            <div className="row between wrap" style={{ gap: 8 }}>
              <button
                type="button"
                className="btn btn-xs btn-ghost"
                onClick={handleRestoreQuickReplies}
              >
                <RotateCcw size={13} /> Restaurar exemplos padrão
              </button>
              <button type="submit" className="btn btn-primary btn-sm">
                <Plus size={14} /> {editingQrIdx !== null ? 'Salvar Alteração' : 'Adicionar Mensagem Rápida'}
              </button>
            </div>
          </form>

          <div className="card col" style={{ gap: 10 }}>
            <div className="card-head">
              <div>
                <h3>Mensagens Rápidas Cadastradas ({quickReplies.length})</h3>
                <span className="sub">Disponíveis imediatamente no Chat WhatsApp do CRM.</span>
              </div>
            </div>

            {quickReplies.length === 0 ? (
              <div className="empty">
                Nenhuma mensagem rápida cadastrada. Use o formulário acima para criar a primeira.
              </div>
            ) : (
              <div className="col" style={{ gap: 8 }}>
                {quickReplies.map((qr, idx) => (
                  <div
                    key={`${qr.shortcut}_${idx}`}
                    className="row between wrap"
                    style={{
                      padding: '12px 14px',
                      borderRadius: 10,
                      border: '1px solid var(--border)',
                      background: 'var(--surface-2)',
                      gap: 10,
                      alignItems: 'flex-start',
                    }}
                  >
                    <div style={{ flex: 1, minWidth: 220 }}>
                      <div className="row" style={{ gap: 8, marginBottom: 4 }}>
                        <code style={{ color: '#0d9488', fontWeight: 700, fontSize: 12.5 }}>{qr.shortcut}</code>
                        <b style={{ fontSize: 13.5 }}>{qr.title}</b>
                      </div>
                      <div className="small" style={{ color: 'var(--text-2)', whiteSpace: 'pre-wrap' }}>
                        {qr.text}
                      </div>
                    </div>
                    <div className="row" style={{ gap: 6 }}>
                      <button
                        type="button"
                        className="btn btn-xs"
                        onClick={() => {
                          setEditingQrIdx(idx);
                          setQrShortcut(qr.shortcut);
                          setQrTitle(qr.title);
                          setQrText(qr.text);
                        }}
                      >
                        <Edit3 size={12} /> Editar
                      </button>
                      <button
                        type="button"
                        className="btn btn-xs btn-ghost"
                        style={{ color: 'var(--danger)' }}
                        onClick={() => handleDeleteQuickReply(idx)}
                      >
                        <Trash2 size={12} /> Excluir
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* ABA 3: TRATAMENTOS & PRECIFICAÇÃO (EVA OS + TABELA DA CLÍNICA)    */}
      {/* ================================================================= */}
      {activeTab === 'tratamentos' && (
        <div className="col" style={{ gap: 16 }}>
          {/* Card de Sincronização com Contextos do Eva OS */}
          <div
            className="card row between wrap"
            style={{
              padding: '16px 20px',
              gap: 12,
              borderColor: pricingCfg.activeContextName
                ? 'rgba(20, 184, 166, 0.45)'
                : 'rgba(59, 130, 246, 0.4)',
              background: pricingCfg.activeContextName
                ? 'rgba(20, 184, 166, 0.08)'
                : 'rgba(59, 130, 246, 0.07)',
            }}
          >
            <div className="row" style={{ gap: 12 }}>
              <Layers size={22} color={pricingCfg.activeContextName ? '#0d9488' : '#3b82f6'} />
              <div>
                <b style={{ fontSize: 15 }}>
                  {pricingCfg.activeContextName
                    ? `Precificação sincronizada do Eva OS: ${pricingCfg.activeContextName}`
                    : 'Puxar Precificação do Eva OS (múltiplos contextos)'}
                </b>
                <div className="small faint" style={{ marginTop: 2 }}>
                  {pricingCfg.lastSyncedAt
                    ? `Última sincronização: ${new Date(pricingCfg.lastSyncedAt).toLocaleString('pt-BR')} · Valores refletidos automaticamente no Odontograma e em Planos & Orçamentos.`
                    : 'Escolha de qual contexto de precificação da sua conta Eva OS deseja importar os valores dos tratamentos.'}
                </div>
              </div>
            </div>

            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setPricingModalOpen(true)}
            >
              <RefreshCw size={14} />{' '}
              {pricingCfg.activeContextName ? 'Trocar / Sincronizar Contexto' : 'Escolher Contexto Eva OS'}
            </button>
          </div>

          {/* Cadastro de Tratamento Personalizado */}
          <form className="card col" style={{ gap: 12 }} onSubmit={handleAddCustomProcedure}>
            <div className="card-head" style={{ borderBottom: '1px solid var(--border)', paddingBottom: 10 }}>
              <div>
                <h3>Cadastrar Tratamento / Procedimento</h3>
                <span className="sub">Adicione procedimentos próprios da clínica além da tabela puxada do Eva OS.</span>
              </div>
            </div>
            <div className="grid g-4">
              <div className="field" style={{ gridColumn: 'span 2' }}>
                <label>Nome do Tratamento *</label>
                <input
                  className="input"
                  placeholder="Ex.: Faceta em Resina Composta (por dente)"
                  value={newProcName}
                  onChange={(e) => setNewProcName(e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label>Especialidade</label>
                <select
                  className="select"
                  value={newProcCategory}
                  onChange={(e) => setNewProcCategory(e.target.value)}
                >
                  {SPECIALTIES.filter((s) => s !== 'Todas').map((sp) => (
                    <option key={sp} value={sp}>
                      {sp}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Valor (R$) *</label>
                <input
                  className="input"
                  inputMode="decimal"
                  placeholder="0,00"
                  value={newProcPrice}
                  onChange={(e) => setNewProcPrice(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="row between wrap" style={{ gap: 10 }}>
              <div className="field" style={{ maxWidth: 160 }}>
                <label>Duração média (min)</label>
                <input
                  type="number"
                  min={10}
                  step={5}
                  className="input"
                  value={newProcDuration}
                  onChange={(e) => setNewProcDuration(e.target.value)}
                />
              </div>
              <button type="submit" className="btn btn-primary btn-sm" style={{ alignSelf: 'flex-end' }}>
                <Plus size={14} /> Adicionar Tratamento
              </button>
            </div>
          </form>

          {/* Tabela de Tratamentos & Preços Ativos */}
          <div className="card col" style={{ gap: 12 }}>
            <div className="row between wrap" style={{ gap: 10 }}>
              <div className="search" style={{ maxWidth: 340, flex: 1 }}>
                <Search size={15} />
                <input
                  placeholder="Buscar tratamento ou especialidade..."
                  value={procQuery}
                  onChange={(e) => setProcQuery(e.target.value)}
                />
              </div>
              <select
                className="select"
                style={{ width: 190 }}
                value={procSpecialty}
                onChange={(e) => setProcSpecialty(e.target.value)}
              >
                {SPECIALTIES.map((sp) => (
                  <option key={sp} value={sp}>
                    {sp}
                  </option>
                ))}
              </select>
            </div>

            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Tratamento / Procedimento</th>
                    <th>Especialidade</th>
                    <th>Origem</th>
                    <th>Duração</th>
                    <th>Valor Ativo (R$)</th>
                    <th style={{ textAlign: 'right' }}>Ação</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCatalog.map((proc) => (
                    <tr key={proc.id}>
                      <td>
                        <b>{proc.name}</b>
                      </td>
                      <td>{proc.category || 'Clínica Geral'}</td>
                      <td>
                        <span
                          className={`badge small ${
                            proc.source === 'eva_os'
                              ? 'b-brand'
                              : proc.source === 'custom'
                              ? 'b-violet'
                              : 'b-info'
                          }`}
                        >
                          {proc.source === 'eva_os'
                            ? `Eva OS`
                            : proc.source === 'custom'
                            ? 'Personalizado'
                            : 'Padrão'}
                        </span>
                      </td>
                      <td className="small faint">{proc.duration || 40} min</td>
                      <td style={{ width: 150 }}>
                        <input
                          type="number"
                          step="1"
                          min="0"
                          className="input"
                          style={{ padding: '4px 8px', fontWeight: 700 }}
                          defaultValue={proc.price}
                          key={`${proc.id}_${proc.price}`}
                          onBlur={(e) => {
                            if (Number(e.target.value) !== Number(proc.price)) {
                              handleOverridePrice(proc.id, e.target.value);
                              toast(`Valor de "${proc.name}" atualizado para ${BRL(Number(e.target.value) || 0)}.`);
                            }
                          }}
                        />
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        {proc.source === 'custom' ? (
                          <button
                            type="button"
                            className="btn btn-xs btn-ghost"
                            style={{ color: 'var(--danger)' }}
                            onClick={() => handleDeleteCustomProcedure(proc.id)}
                          >
                            <Trash2 size={13} />
                          </button>
                        ) : (
                          <span className="small faint">Editável</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* ABA 4: NOTIFICAÇÕES & AUTOMAÇÕES DO CRM                           */}
      {/* ================================================================= */}
      {activeTab === 'notificacoes' && (
        <form className="card col" style={{ gap: 16 }} onSubmit={handleSaveCrmPrefs}>
          <div className="card-head" style={{ borderBottom: '1px solid var(--border)', paddingBottom: 12 }}>
            <div>
              <h3>Notificações de Mensagens & Automações do Funil</h3>
              <span className="sub">
                Defina como o CRM reage quando chega uma nova mensagem ou quando você agenda um lead.
              </span>
            </div>
            <button type="submit" className="btn btn-primary btn-sm">
              <Save size={14} /> Salvar Preferências
            </button>
          </div>

          <div className="col" style={{ gap: 12 }}>
            <label className="crm-switch">
              <input
                type="checkbox"
                checked={autoCreateLead}
                onChange={(e) => setAutoCreateLead(e.target.checked)}
              />
              <span>Criar lead automaticamente em &ldquo;Novo lead&rdquo; quando chegar mensagem de número desconhecido</span>
            </label>

            <label className="crm-switch">
              <input
                type="checkbox"
                checked={autoAdvanceReply}
                onChange={(e) => setAutoAdvanceReply(e.target.checked)}
              />
              <span>Mover automaticamente de &ldquo;Novo lead&rdquo; para &ldquo;Em atendimento&rdquo; ao enviar a primeira resposta</span>
            </label>

            <label className="crm-switch">
              <input
                type="checkbox"
                checked={autoAdvanceSchedule}
                onChange={(e) => setAutoAdvanceSchedule(e.target.checked)}
              />
              <span>Mover automaticamente para &ldquo;Avaliação agendada&rdquo; ao agendar consulta pelo card do lead</span>
            </label>

            <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12 }} className="col">
              <div className="row between wrap" style={{ gap: 10 }}>
                <label className="crm-switch">
                  <input
                    type="checkbox"
                    checked={soundEnabled}
                    onChange={(e) => setSoundEnabled(e.target.checked)}
                  />
                  <span>Tocar alerta sonoro ao receber nova mensagem no WhatsApp</span>
                </label>
                <button
                  type="button"
                  className="btn btn-xs"
                  onClick={() => playIncomingSound()}
                >
                  Testar som
                </button>
              </div>

              <div className="row between wrap" style={{ gap: 10, marginTop: 10 }}>
                <label className="crm-switch">
                  <input
                    type="checkbox"
                    checked={desktopNotif}
                    onChange={(e) => setDesktopNotif(e.target.checked)}
                  />
                  <span>Exibir notificação do navegador mesmo em outra aba</span>
                </label>
                <button
                  type="button"
                  className="btn btn-xs"
                  onClick={handleEnableBrowserNotifications}
                >
                  {browserPerm === 'granted'
                    ? 'Permissão ativa ✓'
                    : browserPerm === 'denied'
                    ? 'Bloqueado no navegador'
                    : 'Ativar permissão do navegador'}
                </button>
              </div>
            </div>

            <div className="field" style={{ maxWidth: 260, marginTop: 6 }}>
              <label>Bônus padrão de indicação — Indica+ (R$)</label>
              <input
                className="input"
                inputMode="decimal"
                value={defaultBonus}
                onChange={(e) => setDefaultBonus(e.target.value)}
              />
            </div>
          </div>
        </form>
      )}

      {/* ================================================================= */}
      {/* ABA 3: CLÍNICA & CONTA                                            */}
      {/* ================================================================= */}
      {activeTab === 'conta' && (
        <div className="card col" style={{ gap: 16 }}>
          <div className="card-head" style={{ borderBottom: '1px solid var(--border)', paddingBottom: 12 }}>
            <div>
              <h3>Dados da Clínica & Aparência</h3>
              <span className="sub">Informações da conta conectada e acesso rápido à estrutura da clínica.</span>
            </div>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            >
              {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
              Tema {theme === 'dark' ? 'Claro' : 'Escuro'}
            </button>
          </div>

          <div className="grid g-2">
            <div className="card" style={{ padding: 14, background: 'var(--surface-2)' }}>
              <span className="small faint">Clínica</span>
              <div style={{ fontWeight: 700, marginTop: 2 }}>{state.clinicName || currentUser?.clinicName || 'Eva Clinic'}</div>
            </div>
            <div className="card" style={{ padding: 14, background: 'var(--surface-2)' }}>
              <span className="small faint">Responsável</span>
              <div style={{ fontWeight: 700, marginTop: 2 }}>
                {currentUser?.name || 'Dr(a). Responsável'} {currentUser?.cro ? `· ${currentUser.cro}` : ''}
              </div>
            </div>
            <div className="card" style={{ padding: 14, background: 'var(--surface-2)' }}>
              <span className="small faint">Estrutura operacional</span>
              <div style={{ fontWeight: 700, marginTop: 2 }}>
                {(state.clinics || []).length} unidade(s) · {(state.chairs || []).length} cadeira(s) ·{' '}
                {(state.professionals || []).length} dentista(s)
              </div>
            </div>
            <div className="card" style={{ padding: 14, background: 'var(--surface-2)' }}>
              <span className="small faint">E-mail de acesso</span>
              <div style={{ fontWeight: 700, marginTop: 2 }}>{currentUser?.email || '—'}</div>
            </div>
          </div>

          <div className="row wrap" style={{ gap: 8 }}>
            <button type="button" className="btn btn-sm" onClick={() => navigate('/agenda')}>
              Gerenciar Clínicas, Cadeiras e Equipe na Agenda
            </button>
            <button type="button" className="btn btn-sm" onClick={() => navigate('/docs')}>
              Abrir Documentação do Sistema
            </button>
          </div>
        </div>
      )}
      {pricingModalOpen && <EvaOsPricingModal onClose={() => setPricingModalOpen(false)} />}
    </div>
  );
}
