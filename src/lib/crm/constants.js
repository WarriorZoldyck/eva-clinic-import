// Constantes do CRM (Pipeline de Leads + Chat WhatsApp + Indica+)
// Etapas pensadas para a jornada odontológica: cada mudança de etapa corresponde a uma ação objetiva.

export const CRM_STAGES = [
  { id: 'novo', label: 'Novo lead', color: '#60a5fa', hint: 'Chegou agora: WhatsApp, anúncio, indicação ou porta.' },
  { id: 'contato', label: 'Em atendimento', color: '#14b8a6', hint: 'Recepção conversando e qualificando o interesse.' },
  { id: 'avaliacao', label: 'Avaliação agendada', color: '#f59e0b', hint: 'Consulta de avaliação marcada na agenda.' },
  { id: 'compareceu', label: 'Compareceu / Avaliado', color: '#f97316', hint: 'Paciente veio à clínica e foi avaliado.' },
  { id: 'orcamento', label: 'Orçamento apresentado', color: '#8b5cf6', hint: 'Plano/orçamento entregue, em negociação.' },
  { id: 'ganho', label: 'Fechado (ganho)', color: '#22c55e', hint: 'Tratamento aprovado.' },
  { id: 'perdido', label: 'Perdido', color: '#f43f5e', hint: 'Sem resposta, desistiu ou fechou com outra clínica.' },
];

export const STAGE_BY_ID = Object.fromEntries(CRM_STAGES.map((s) => [s.id, s]));
export const OPEN_STAGES = new Set(['novo', 'contato', 'avaliacao', 'compareceu', 'orcamento']);

export const LEAD_SOURCES = [
  { id: 'Indicação', digital: false, icon: '🤝' },
  { id: 'WhatsApp', digital: true, icon: '💬' },
  { id: 'Anúncio (Tráfego Pago)', digital: true, icon: '📣' },
  { id: 'Instagram (orgânico)', digital: true, icon: '📸' },
  { id: 'Facebook (orgânico)', digital: true, icon: '👍' },
  { id: 'Google / Site', digital: true, icon: '🔎' },
  { id: 'Porta / Fachada', digital: false, icon: '🏪' },
  { id: 'Convênio', digital: false, icon: '🪪' },
  { id: 'Outro', digital: false, icon: '•' },
];

export const SOURCE_BY_ID = Object.fromEntries(LEAD_SOURCES.map((s) => [s.id, s]));
export const AD_SOURCES = ['Instagram Ads', 'Facebook Ads', 'Google Ads', 'TikTok / YouTube Ads', 'Outro anúncio'];

// Compatibilidade com leads antigos
export const LEGACY_SOURCE_MAP = {
  Instagram: 'Instagram (orgânico)',
  'Meta Ads': 'Anúncio (Tráfego Pago)',
  Site: 'Google / Site',
};

export const INTERESTS = [
  'Avaliação',
  'Implante',
  'Ortodontia / Alinhadores',
  'Clareamento',
  'Lentes / Facetas',
  'Limpeza / Profilaxia',
  'Canal (Endodontia)',
  'Prótese',
  'Urgência / Dor',
  'Outro',
];

export const LOSS_REASONS = [
  'Sem resposta',
  'Preço / orçamento',
  'Fechou com outra clínica',
  'Distância / localização',
  'Desistiu do tratamento',
  'Contato inválido',
  'Outro',
];

export const REFERRAL_BONUS_STATUS = {
  pendente: { label: 'Aguardando fechamento', tone: 'b-warn' },
  elegivel: { label: 'Bônus liberado', tone: 'b-ok' },
  pago: { label: 'Bônus pago', tone: 'b-brand' },
  cancelado: { label: 'Sem bônus', tone: 'b-danger' },
};

export const QUICK_REPLIES = [
  { shortcut: '/ola', title: 'Boas-vindas', text: 'Olá, {nome}! 😊 Aqui é da {clinica}. Como posso te ajudar hoje?' },
  { shortcut: '/avaliacao', title: 'Convite para avaliação', text: '{nome}, a melhor forma de indicarmos o tratamento ideal é com uma avaliação. Tenho horários disponíveis esta semana. Qual período fica melhor para você: manhã ou tarde?' },
  { shortcut: '/confirmar', title: 'Confirmar consulta', text: 'Olá, {nome}! Passando para confirmar sua consulta. Posso confirmar sua presença? ✅' },
  { shortcut: '/endereco', title: 'Endereço da clínica', text: 'Nosso endereço é {endereco}. Qualquer dúvida para chegar, é só me chamar por aqui! 📍' },
  { shortcut: '/orcamento', title: 'Follow-up de orçamento', text: 'Oi, {nome}! Conseguiu analisar o orçamento que preparamos? Posso te ajudar com alguma dúvida ou condição de pagamento?' },
  { shortcut: '/indicacao', title: 'Agradecer indicação', text: 'Que bom ter você aqui, {nome}! Vimos que você chegou por indicação 💚 Vamos cuidar muito bem do seu sorriso.' },
];

export const EMOJIS = ['😊', '😁', '🙏', '👍', '✅', '📅', '🦷', '✨', '💚', '📍', '⏰', '😉', '🙌', '👋', '❤️', '💬'];

export const DEFAULT_CRM_SETTINGS = {
  autoCreateLeadFromChat: true, // mensagem de número desconhecido cria lead em "Novo lead"
  autoAdvanceOnReply: true, // responder um "Novo lead" move para "Em atendimento"
  autoAdvanceOnSchedule: true, // agendar avaliação move para "Avaliação agendada"
  soundEnabled: true,
  desktopNotifications: true,
  defaultReferralBonus: 100,
  quickReplies: QUICK_REPLIES,
  whatsapp: {
    provider: 'meta_cloud_api',
    activeChannel: 'meta_cloud_api', // 'meta_cloud_api' | 'evolution_api'
    connected: false,
    webhookVerified: false,
    displayPhone: '',
    verifiedName: '',
    qualityRating: '',
    wabaId: '',
    phoneNumberId: '',
    accessToken: '',
    verifyToken: '',
    graphVersion: 'v27.0',
    updatedAt: '',
  },
  evolution: {
    connected: false,
    displayPhone: '',
    instanceName: '',
    serverUrl: '',
    apiKey: '',
    updatedAt: '',
  },
  metaTemplates: [],
};
