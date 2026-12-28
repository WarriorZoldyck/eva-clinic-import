// Camada de integração oficial do WhatsApp Business Platform (Meta Cloud API v27.0).
//
// Fluxo real (quando a clínica conecta a API oficial da Meta):
//  - `saveWhatsAppConfigOnServer`: grava credenciais na tabela `clinic_whatsapp_connections` via Edge Function.
//  - `testWhatsAppConnection`: valida Phone Number ID + Access Token contra a Graph API da Meta.
//  - `sendWhatsAppMessage`: envia texto livre ou template via Edge Function `whatsapp-send`
//    (o Access Token nunca é enviado diretamente do navegador para a Meta).
//  - `subscribeWhatsAppRealtime`: escuta `clinic_whatsapp_messages` no Supabase Realtime para receber
//    mensagens de clientes e atualizações de status (`sent` / `delivered` / `read`) em tempo real.
//
// Modo preparação (sem número conectado): mantém envio local no histórico do CRM e simulação de testes.
import { CLINIC_KEY, CLINIC_URL, clinicSupabase } from '../lib/supabase';

const CLEAN_URL = String(CLINIC_URL || '').replace(/\/$/, '');

export const WHATSAPP_PROVIDER = {
  id: 'meta_cloud_api',
  label: 'WhatsApp Business Platform (API oficial da Meta)',
  defaultGraphVersion: 'v27.0',
  webhookUrl: `${CLEAN_URL}/functions/v1/whatsapp-webhook`,
  webhookPlaceholderUrl: `${CLEAN_URL}/functions/v1/whatsapp-webhook`,
  sendFunctionUrl: `${CLEAN_URL}/functions/v1/whatsapp-send`,
};

function edgeHeaders() {
  return {
    'Content-Type': 'application/json',
    apikey: CLINIC_KEY,
    Authorization: `Bearer ${CLINIC_KEY}`,
  };
}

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
    verifiedName: wa.verifiedName || '',
    qualityRating: wa.qualityRating || '',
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
 * Persiste as credenciais da Meta no backend (Edge Function `whatsapp-send` -> `clinic_whatsapp_connections`).
 */
export async function saveWhatsAppConfigOnServer(clinicUserId, waConfig) {
  if (!clinicUserId) {
    return { ok: false, localOnly: true, error: 'Conta demo salva apenas localmente.' };
  }
  try {
    const res = await fetch(WHATSAPP_PROVIDER.sendFunctionUrl, {
      method: 'POST',
      headers: edgeHeaders(),
      body: JSON.stringify({
        action: 'save_config',
        clinicUserId,
        displayPhone: waConfig.displayPhone || '',
        wabaId: waConfig.wabaId || '',
        phoneNumberId: waConfig.phoneNumberId || '',
        accessToken: waConfig.accessToken || '',
        verifyToken: waConfig.verifyToken || '',
        graphVersion: waConfig.graphVersion || WHATSAPP_PROVIDER.defaultGraphVersion,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) {
      return { ok: false, error: data.error || `Servidor retornou HTTP ${res.status}` };
    }
    return { ok: true, saved: true };
  } catch (err) {
    return {
      ok: false,
      networkError: true,
      error: err?.message || 'Edge Function whatsapp-send ainda não publicada no Supabase.',
    };
  }
}

/**
 * Testa a conexão real contra a Graph API da Meta (valida Phone Number ID + Access Token)
 * e retorna nome verificado, número formatado e quality_rating.
 */
export async function testWhatsAppConnection(clinicUserId, waConfig) {
  if (!clinicUserId) {
    return {
      ok: false,
      error: 'Faça login com uma conta real da clínica para testar a conexão oficial com a Meta.',
    };
  }
  try {
    const res = await fetch(WHATSAPP_PROVIDER.sendFunctionUrl, {
      method: 'POST',
      headers: edgeHeaders(),
      body: JSON.stringify({
        action: 'test_connection',
        clinicUserId,
        wabaId: waConfig.wabaId || '',
        phoneNumberId: waConfig.phoneNumberId || '',
        accessToken: waConfig.accessToken || '',
        verifyToken: waConfig.verifyToken || '',
        graphVersion: waConfig.graphVersion || WHATSAPP_PROVIDER.defaultGraphVersion,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) {
      return { ok: false, error: data.error || `Falha na verificação Meta (HTTP ${res.status})` };
    }
    return {
      ok: true,
      connected: true,
      displayPhone: data.displayPhone || '',
      verifiedName: data.verifiedName || '',
      qualityRating: data.qualityRating || '',
    };
  } catch (err) {
    return {
      ok: false,
      networkError: true,
      error: err?.message || 'Não foi possível alcançar a Edge Function whatsapp-send. Verifique se foi publicada no Supabase.',
    };
  }
}

/**
 * Envia uma mensagem real via Edge Function `whatsapp-send` quando conectado.
 * Sem número conectado, retorna `local: true` (mensagem registrada só no histórico do CRM).
 * @returns {Promise<{ok:boolean, local:boolean, status:string, waMessageId?:string, error?:string}>}
 */
export async function sendWhatsAppMessage(
  { to, text, template, clinicUserId, contactName, author },
  settings
) {
  const { connected } = connectionStatus(settings);
  if (!to || (!String(text || '').trim() && !template)) {
    return { ok: false, local: true, status: 'failed', error: 'Mensagem vazia' };
  }
  if (!connected || !clinicUserId) {
    return { ok: true, local: true, status: 'sent' };
  }

  try {
    const res = await fetch(WHATSAPP_PROVIDER.sendFunctionUrl, {
      method: 'POST',
      headers: edgeHeaders(),
      body: JSON.stringify({
        action: 'send_message',
        clinicUserId,
        to,
        text: String(text || '').trim(),
        template: template || null,
        contactName: contactName || '',
        author: author || 'Recepção',
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) {
      return {
        ok: false,
        local: false,
        status: 'failed',
        error: data.error || `Erro ao enviar pelo WhatsApp Oficial (HTTP ${res.status})`,
      };
    }
    return {
      ok: true,
      local: false,
      waMessageId: data.waMessageId || null,
      status: data.status || 'sent',
    };
  } catch (err) {
    return {
      ok: false,
      local: false,
      status: 'failed',
      error: err?.message || 'Falha de rede ao enviar mensagem pela API oficial.',
    };
  }
}

/**
 * Assina eventos em tempo real de `clinic_whatsapp_messages` no Supabase Realtime
 * para receber mensagens de clientes e atualizações de entrega/leitura do webhook da Meta.
 */
export function subscribeWhatsAppRealtime(clinicUserId, { onIncoming, onStatus } = {}) {
  if (!clinicUserId || !clinicSupabase?.channel) return () => {};

  const channelName = `eva-wa-messages-${clinicUserId}`;
  const channel = clinicSupabase
    .channel(channelName)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'clinic_whatsapp_messages',
        filter: `clinic_user_id=eq.${clinicUserId}`,
      },
      (payload) => {
        const row = payload?.new;
        if (!row || row.direction !== 'in') return;
        onIncoming?.({
          messageId: row.wa_message_id || row.id,
          waMessageId: row.wa_message_id || null,
          phone: row.contact_phone || '',
          name: row.contact_name || row.contact_phone || 'Novo contato',
          text: row.body || '',
          at: row.created_at || new Date().toISOString(),
        });
      }
    )
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'clinic_whatsapp_messages',
        filter: `clinic_user_id=eq.${clinicUserId}`,
      },
      (payload) => {
        const row = payload?.new;
        if (!row || !row.status) return;
        onStatus?.({
          messageId: row.wa_message_id || row.id,
          waMessageId: row.wa_message_id || null,
          status: row.status,
        });
      }
    )
    .subscribe();

  return () => {
    try {
      clinicSupabase.removeChannel(channel);
    } catch {
      /* ignore */
    }
  };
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
