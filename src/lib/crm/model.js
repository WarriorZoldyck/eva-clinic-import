// Modelo de dados do CRM: leads, conversas de WhatsApp, notificações e indicações (Indica+).
import {
  DEFAULT_CRM_SETTINGS,
  LEGACY_SOURCE_MAP,
  SOURCE_BY_ID,
  STAGE_BY_ID,
} from './constants.js';

export const CRM_VERSION = 1;

let _seq = 0;
export const crmId = (prefix = 'id') =>
  `${prefix}_${Date.now().toString(36)}${(_seq++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export const nowISO = () => new Date().toISOString();

export const phoneDigits = (p) => String(p || '').replace(/\D/g, '');

/** Compara telefones ignorando máscara e DDI 55. */
export function samePhone(a, b) {
  const da = phoneDigits(a).replace(/^55(?=\d{10,11}$)/, '');
  const db = phoneDigits(b).replace(/^55(?=\d{10,11}$)/, '');
  return Boolean(da) && da.length >= 8 && da === db;
}

export function formatPhoneBR(val) {
  const digits = phoneDigits(val).slice(0, 11);
  if (!digits) return '';
  if (digits.length <= 2) return `(${digits}`;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

export const isDigitalSource = (source) => Boolean(SOURCE_BY_ID[source]?.digital);

export function normalizeLead(l) {
  if (!l) return l;
  const source = LEGACY_SOURCE_MAP[l.source] || l.source || 'WhatsApp';
  const adSource = l.adSource || (l.source === 'Meta Ads' ? 'Facebook Ads' : '');
  const stage = STAGE_BY_ID[l.stage] ? l.stage : 'novo';
  const createdAt = l.createdAt || new Date().toISOString().slice(0, 10);
  return {
    ...l,
    source,
    adSource,
    stage,
    inPipeline: l.inPipeline !== false,
    value: Number(l.value) || 0,
    proposalValue: Number(l.proposalValue) || 0,
    closedValue: Number(l.closedValue) || 0,
    tags: Array.isArray(l.tags) ? l.tags : [],
    referral:
      source === 'Indicação'
        ? {
            referrerName: '',
            referrerPhone: '',
            referrerPatientId: '',
            bonusStatus: stage === 'ganho' ? 'elegivel' : 'pendente',
            bonusValue: DEFAULT_CRM_SETTINGS.defaultReferralBonus,
            ...(l.referral || {}),
          }
        : l.referral || null,
    nextAction: l.nextAction || null,
    timeline: Array.isArray(l.timeline) ? l.timeline : [],
    appointmentIds: Array.isArray(l.appointmentIds) ? l.appointmentIds : [],
    createdAt,
    stageChangedAt: l.stageChangedAt || createdAt,
  };
}

export function normalizeConversation(c) {
  return {
    channel: 'whatsapp',
    unread: 0,
    pinned: false,
    archived: false,
    messages: [],
    ...c,
    lastAt: c.lastAt || c.messages?.[c.messages.length - 1]?.at || nowISO(),
  };
}

export const timelineEntry = (type, text, by = 'Equipe') => ({ id: crmId('tl'), at: nowISO(), type, text, by });

// ---------------------------------------------------------------------------
// Seed de demonstração (somente no modo demo; contas reais começam vazias)
// ---------------------------------------------------------------------------
function minutesAgo(n) {
  return new Date(Date.now() - n * 60000).toISOString();
}

function demoCrm(state) {
  const referrer = (state.patients || [])[0];
  const today = new Date().toISOString().slice(0, 10);
  const leads = [
    {
      id: 'ld_demo_1', name: 'Juliana Prado', phone: '(11) 98123-4501', source: 'Anúncio (Tráfego Pago)', adSource: 'Instagram Ads',
      interest: 'Lentes / Facetas', value: 12000, stage: 'novo', conversationId: 'cv_demo_1', createdAt: today,
      nextAction: { text: 'Responder e oferecer avaliação', due: today },
    },
    {
      id: 'ld_demo_2', name: 'Rafael Monteiro', phone: '(11) 97654-2210', source: 'Indicação', interest: 'Implante', value: 8500,
      stage: 'contato', conversationId: 'cv_demo_2', createdAt: today,
      referral: { referrerName: referrer?.name || 'Ana Beatriz Carvalho', referrerPhone: referrer?.phone || '', referrerPatientId: referrer?.id || '', bonusStatus: 'pendente', bonusValue: 150 },
    },
    {
      id: 'ld_demo_3', name: 'Camila Duarte', phone: '(11) 99812-7788', source: 'Google / Site', interest: 'Ortodontia / Alinhadores',
      value: 6900, stage: 'avaliacao', conversationId: 'cv_demo_3', createdAt: today,
    },
    {
      id: 'ld_demo_4', name: 'Marcos Vinícius Lopes', phone: '(11) 96543-1020', source: 'Porta / Fachada', interest: 'Clareamento',
      value: 1800, proposalValue: 1800, stage: 'orcamento', createdAt: today,
      nextAction: { text: 'Follow-up do orçamento', due: today },
    },
    {
      id: 'ld_demo_5', name: 'Patrícia Nogueira', phone: '(11) 95432-6677', source: 'Indicação', interest: 'Lentes / Facetas', value: 9600,
      proposalValue: 9600, closedValue: 9200, stage: 'ganho', createdAt: today,
      referral: { referrerName: referrer?.name || 'Ana Beatriz Carvalho', referrerPhone: referrer?.phone || '', referrerPatientId: referrer?.id || '', bonusStatus: 'elegivel', bonusValue: 200 },
    },
    {
      id: 'ld_demo_6', name: 'Bruno Esteves', phone: '(11) 94321-8899', source: 'Anúncio (Tráfego Pago)', adSource: 'Google Ads',
      interest: 'Implante', value: 15000, proposalValue: 14200, closedValue: 13800, stage: 'ganho', createdAt: today,
    },
  ].map((l) => normalizeLead({ ...l, timeline: [timelineEntry('created', `Lead criado em "${STAGE_BY_ID[l.stage].label}"`, 'Sistema')] }));

  const conversations = [
    {
      id: 'cv_demo_1', leadId: 'ld_demo_1', name: 'Juliana Prado', phone: '(11) 98123-4501', unread: 2,
      messages: [
        { id: 'm1', dir: 'in', text: 'Oi! Vi o anúncio de lentes de contato dental no Instagram 😍', at: minutesAgo(14), status: 'read' },
        { id: 'm2', dir: 'in', text: 'Quanto custa mais ou menos? E vocês parcelam?', at: minutesAgo(13), status: 'delivered' },
      ],
    },
    {
      id: 'cv_demo_2', leadId: 'ld_demo_2', name: 'Rafael Monteiro', phone: '(11) 97654-2210', unread: 0,
      messages: [
        { id: 'm1', dir: 'in', text: `Boa tarde! A ${referrer?.name?.split(' ')[0] || 'Ana'} me indicou vocês para fazer um implante.`, at: minutesAgo(180), status: 'read' },
        { id: 'm2', dir: 'out', text: 'Olá, Rafael! Que bom ter você aqui 💚 Vamos agendar uma avaliação?', at: minutesAgo(170), status: 'read', author: 'Recepção' },
        { id: 'm3', dir: 'in', text: 'Pode ser na quinta à tarde?', at: minutesAgo(160), status: 'read' },
      ],
    },
    {
      id: 'cv_demo_3', leadId: 'ld_demo_3', name: 'Camila Duarte', phone: '(11) 99812-7788', unread: 0,
      messages: [
        { id: 'm1', dir: 'out', text: 'Camila, sua avaliação de alinhadores está confirmada para amanhã às 10h ✅', at: minutesAgo(60 * 26), status: 'read', author: 'Recepção' },
        { id: 'm2', dir: 'in', text: 'Perfeito, obrigada!', at: minutesAgo(60 * 25), status: 'read' },
      ],
    },
  ].map(normalizeConversation);

  return { leads, conversations };
}

/** Garante que o estado tenha a estrutura do CRM (idempotente). */
export function ensureCrmState(state) {
  if (!state || state.crmVersion === CRM_VERSION) return state;
  let leads = (state.leads || []).map(normalizeLead);
  let conversations = Array.isArray(state.crmConversations) ? state.crmConversations.map(normalizeConversation) : [];

  const isDemo = (state.patients || []).some((p) => p.id === 'p1' || p.name === 'Ana Beatriz Carvalho');
  if (isDemo && leads.length === 0 && conversations.length === 0) {
    const demo = demoCrm(state);
    leads = demo.leads;
    conversations = demo.conversations;
  }

  return {
    ...state,
    crmVersion: CRM_VERSION,
    leads,
    crmConversations: conversations,
    crmNotifications: Array.isArray(state.crmNotifications) ? state.crmNotifications : [],
    crmSettings: {
      ...DEFAULT_CRM_SETTINGS,
      ...(state.crmSettings || {}),
      whatsapp: { ...DEFAULT_CRM_SETTINGS.whatsapp, ...(state.crmSettings?.whatsapp || {}) },
    },
  };
}

/** Chaves do CRM que vivem apenas localmente e precisam sobreviver à sincronização da nuvem. */
export function pickCrmState(local) {
  if (!local) return {};
  const out = {};
  ['leads', 'crmConversations', 'crmNotifications', 'crmSettings'].forEach((k) => {
    if (local[k] !== undefined) out[k] = local[k];
  });
  return out;
}

// ---------------------------------------------------------------------------
// Helpers de leitura
// ---------------------------------------------------------------------------
export const daysSince = (iso) => {
  if (!iso) return 0;
  const base = iso.length <= 10 ? new Date(`${iso}T12:00:00`) : new Date(iso);
  return Math.max(0, Math.floor((Date.now() - base.getTime()) / 86400000));
};

export function isOverdue(nextAction) {
  if (!nextAction?.due) return false;
  return nextAction.due < new Date().toISOString().slice(0, 10);
}

export const conversationForLead = (state, lead) =>
  (state.crmConversations || []).find((c) => c.id === lead?.conversationId || (lead && c.leadId === lead.id)) || null;

export const lastMessage = (conv) => conv?.messages?.filter((m) => m.dir !== 'note')?.slice(-1)[0] || null;

export function crmMetrics(state) {
  const leads = state.leads || [];
  const open = leads.filter((l) => l.inPipeline && !['ganho', 'perdido'].includes(l.stage));
  const won = leads.filter((l) => l.stage === 'ganho');
  const revenue = (l) => Number(l.closedValue) || Number(l.proposalValue) || Number(l.value) || 0;
  const referrals = leads.filter((l) => l.source === 'Indicação');
  return {
    openCount: open.length,
    pipelineValue: open.reduce((s, l) => s + (Number(l.proposalValue) || Number(l.value) || 0), 0),
    wonValue: won.reduce((s, l) => s + revenue(l), 0),
    digitalRevenue: won.filter((l) => isDigitalSource(l.source)).reduce((s, l) => s + revenue(l), 0),
    conversion: leads.length ? Math.round((won.length / leads.length) * 100) : 0,
    referralCount: referrals.length,
    referralEligible: referrals.filter((l) => l.referral?.bonusStatus === 'elegivel').length,
    unread: (state.crmConversations || []).reduce((s, c) => s + (c.archived ? 0 : c.unread || 0), 0),
  };
}

/** Substitui variáveis das respostas rápidas. */
export function fillTemplate(text, { lead, conversation, clinicName }) {
  const first = (lead?.name || conversation?.name || '').split(' ')[0] || '';
  return text
    .replaceAll('{nome}', first)
    .replaceAll('{clinica}', clinicName || 'nossa clínica')
    .replaceAll('{endereco}', 'o endereço da clínica');
}
