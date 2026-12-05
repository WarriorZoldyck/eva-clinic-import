// Camada de integração do WhatsApp.
//
// Hoje: nenhum número conectado — mensagens enviadas ficam registradas no histórico do CRM
// e mensagens recebidas podem ser simuladas para testar o fluxo (lead automático + notificação).
//
// Futuro (API oficial — WhatsApp Business Platform / Cloud API da Meta):
//  - A conexão do número será feita nas Configurações da conta (Embedded Signup da Meta).
//  - O envio passará por um endpoint do backend; o token de acesso NUNCA fica no navegador.
//  - Mensagens recebidas chegam via webhook no backend e são entregues ao app em tempo real,
//    disparando a mesma ação `CRM_RECEIVE_MESSAGE` usada pela simulação.
//  - Regras da Meta: fora da janela de 24h desde a última mensagem do cliente, só modelos aprovados.

export const WHATSAPP_PROVIDER = {
  id: 'meta_cloud_api',
  label: 'WhatsApp Business Platform (API oficial da Meta)',
  defaultGraphVersion: 'v27.0',
  webhookPlaceholderUrl: 'https://api.evaclinic.com.br/webhooks/whatsapp',
};

export function generateVerifyToken() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  let out = 'eva_wa_';
  for (let i = 0; i < 24; i += 1) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function connectionStatus(settings) {
  const wa = settings?.whatsapp || {};
  const missing = [];
  if (!String(wa.wabaId || '').trim()) missing.push('WABA ID');
  if (!String(wa.phoneNumberId || '').trim()) missing.push('Phone Number ID');
  if (!String(wa.accessToken || '').trim()) missing.push('Access Token Permanente');
  if (!String(wa.verifyToken || '').trim()) missing.push('Verify Token');

  const configured = missing.length === 0;
  return {
    connected: Boolean(wa.connected && configured),
    configured,
    missing,
    displayPhone: wa.displayPhone || '',
    wabaId: wa.wabaId || '',
    phoneNumberId: wa.phoneNumberId || '',
    webhookVerified: Boolean(wa.webhookVerified),
    providerLabel: WHATSAPP_PROVIDER.label,
  };
}

/** Janela de atendimento de 24h (regra da API oficial). */
export function serviceWindow(conversation) {
  const lastIn = [...(conversation?.messages || [])].reverse().find((m) => m.dir === 'in');
  if (!lastIn) return { open: false, hoursLeft: 0 };
  const hoursLeft = 24 - (Date.now() - new Date(lastIn.at).getTime()) / 3600000;
  return { open: hoursLeft > 0, hoursLeft: Math.max(0, Math.floor(hoursLeft)) };
}

/**
 * Envia uma mensagem. Sem número conectado, retorna `local: true` (mensagem só no histórico do CRM).
 * @returns {Promise<{ok:boolean, local:boolean, status:string, error?:string}>}
 */
export async function sendWhatsAppMessage({ to, text }, settings) {
  const { connected } = connectionStatus(settings);
  if (!to || !String(text || '').trim()) return { ok: false, local: true, status: 'failed', error: 'Mensagem vazia' };
  if (!connected) return { ok: true, local: true, status: 'sent' };
  // TODO(api-oficial): chamar endpoint do backend que usa a Cloud API da Meta.
  return { ok: true, local: false, status: 'sent' };
}

const SAMPLE_INCOMING = [
  { name: 'Larissa Mendes', phone: '(11) 98777-1234', text: 'Oi, boa tarde! Queria saber o valor do clareamento 🦷' },
  { name: 'Diego Ramos', phone: '(11) 97222-4455', text: 'Olá! Vocês atendem implante? Vi o anúncio no Google.' },
  { name: 'Fernanda Lima', phone: '(11) 96111-9988', text: 'Bom dia! Estou com dor no dente, tem horário hoje?' },
  { name: 'Thiago Alves', phone: '(11) 95333-2211', text: 'Oi! O Carlos me indicou vocês para fazer alinhador.' },
];

let sampleIdx = 0;
/** Gera uma mensagem recebida fictícia (para testar notificações enquanto a API não está conectada). */
export function sampleIncoming(existing) {
  if (existing) {
    const texts = ['Ok, obrigado!', 'Pode ser às 15h?', 'Vocês parcelam no cartão?', 'Perfeito, combinado 👍', 'Qual o endereço?'];
    return { phone: existing.phone, name: existing.name, conversationId: existing.id, text: texts[Math.floor(Math.random() * texts.length)] };
  }
  const s = SAMPLE_INCOMING[sampleIdx % SAMPLE_INCOMING.length];
  sampleIdx += 1;
  return { ...s };
}
