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
import { EVA_OS_ANON, EVA_OS_URL, evaOsSupabase } from '../lib/supabase';
import { whatsappErrorMessage } from '../lib/whatsappErrors';

const CLEAN_URL = String(EVA_OS_URL || '').replace(/\/$/, '');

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
    apikey: EVA_OS_ANON,
    Authorization: `Bearer ${EVA_OS_ANON}`,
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
  const evo = settings?.evolution || {};
  const evoConfigured = Boolean(
    String(evo.serverUrl || '').trim() &&
      String(evo.apiKey || '').trim() &&
      String(evo.instanceName || '').trim()
  );
  const activeChannel = wa.activeChannel === 'evolution_api' ? 'evolution_api' : 'meta_cloud_api';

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
    activeChannel,
    evolution: {
      configured: evoConfigured,
      connected: Boolean(evo.connected && evoConfigured),
      displayPhone: evo.displayPhone || '',
      instanceName: evo.instanceName || '',
      serverUrl: evo.serverUrl || '',
    },
  };
}

/**
 * Retorna os canais disponíveis e qual conexão/número está ativo no momento
 * para exibir no Chat (Meta Oficial vs. Evolution API).
 */
export function getActiveChannelInfo(settings, overrideChannel = null) {
  const st = connectionStatus(settings);
  const channelId = overrideChannel || st.activeChannel || 'meta_cloud_api';
  const isOfficial = channelId !== 'evolution_api';

  const metaInfo = {
    id: 'meta_cloud_api',
    label: 'WhatsApp Oficial (Meta)',
    shortLabel: 'API Oficial Meta',
    connected: st.connected,
    configured: st.configured,
    displayPhone: st.displayPhone || '',
    verifiedName: st.verifiedName || '',
    isOfficial: true,
    requiresTemplateAfter24h: true,
  };

  const evoInfo = {
    id: 'evolution_api',
    label: 'Evolution API (QR Code)',
    shortLabel: 'Evolution API',
    connected: st.evolution.connected,
    configured: st.evolution.configured,
    displayPhone: st.evolution.displayPhone || st.evolution.instanceName || '',
    verifiedName: st.evolution.instanceName || '',
    isOfficial: false,
    requiresTemplateAfter24h: false,
  };

  return {
    active: isOfficial ? metaInfo : evoInfo,
    meta: metaInfo,
    evolution: evoInfo,
    channels: [metaInfo, evoInfo],
  };
}

/** Extrai o texto do componente BODY de um template da Meta. */
export function getTemplateBodyText(tpl) {
  if (!tpl) return '';
  if (typeof tpl.bodyText === 'string' && tpl.bodyText) return tpl.bodyText;
  const bodyComp = (tpl.components || []).find((c) => String(c.type || '').toUpperCase() === 'BODY');
  return bodyComp?.text || '';
}

/** Extrai cabeçalho, rodapé e botões de um template da Meta. */
export function getTemplateParts(tpl) {
  const comps = Array.isArray(tpl?.components) ? tpl.components : [];
  const header = comps.find((c) => String(c.type || '').toUpperCase() === 'HEADER')?.text || '';
  const body = getTemplateBodyText(tpl);
  const footer = comps.find((c) => String(c.type || '').toUpperCase() === 'FOOTER')?.text || '';
  const buttons = comps.find((c) => String(c.type || '').toUpperCase() === 'BUTTONS')?.buttons || [];
  const matches = body.match(/\{\{\d+\}\}/g) || [];
  const varIndices = [...new Set(matches.map((m) => Number(m.replace(/\D/g, ''))))].sort((a, b) => a - b);
  return { header, body, footer, buttons, varIndices };
}

/** Substitui {{1}}, {{2}}... no texto do template para prévia e registro no histórico do chat. */
export function renderTemplateText(tpl, params = []) {
  let out = getTemplateBodyText(tpl);
  params.forEach((val, idx) => {
    out = out.replaceAll(`{{${idx + 1}}}`, String(val || `{{${idx + 1}}}`));
  });
  return out;
}

/** Lista / sincroniza templates reais da WABA na Meta. */
export async function fetchMetaTemplates(clinicUserId, waConfig = {}) {
  if (!clinicUserId) {
    return { ok: false, error: 'Faça login em uma conta real da clínica para sincronizar templates da Meta.' };
  }
  try {
    const res = await fetch(WHATSAPP_PROVIDER.sendFunctionUrl, {
      method: 'POST',
      headers: edgeHeaders(),
      body: JSON.stringify({
        action: 'list_templates',
        clinicUserId,
        wabaId: waConfig.wabaId || '',
        accessToken: waConfig.accessToken || '',
        graphVersion: waConfig.graphVersion || WHATSAPP_PROVIDER.defaultGraphVersion,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) {
      return { ok: false, error: whatsappErrorMessage(data, `Erro HTTP ${res.status} ao sincronizar templates.`, { templates: true }) };
    }
    return { ok: true, templates: data.templates || [] };
  } catch (err) {
    return { ok: false, error: err?.message || 'Falha de rede ao consultar templates na Meta.' };
  }
}

/** Cria um novo template e submete direto para aprovação na Meta. */
export async function createMetaTemplate(clinicUserId, payload, waConfig = {}) {
  if (!clinicUserId) {
    return { ok: false, error: 'Faça login em uma conta real da clínica para enviar templates à Meta.' };
  }
  try {
    const res = await fetch(WHATSAPP_PROVIDER.sendFunctionUrl, {
      method: 'POST',
      headers: edgeHeaders(),
      body: JSON.stringify({
        action: 'create_template',
        clinicUserId,
        wabaId: waConfig.wabaId || '',
        accessToken: waConfig.accessToken || '',
        graphVersion: waConfig.graphVersion || WHATSAPP_PROVIDER.defaultGraphVersion,
        ...payload,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) {
      return { ok: false, error: whatsappErrorMessage(data, `Erro HTTP ${res.status} ao criar template.`) };
    }
    return { ok: true, template: data };
  } catch (err) {
    return { ok: false, error: err?.message || 'Falha de rede ao enviar template para a Meta.' };
  }
}

/** Exclui um template da WABA na Meta. */
export async function deleteMetaTemplate(clinicUserId, name, waConfig = {}) {
  if (!clinicUserId) {
    return { ok: false, error: 'Faça login em uma conta real da clínica.' };
  }
  try {
    const res = await fetch(WHATSAPP_PROVIDER.sendFunctionUrl, {
      method: 'POST',
      headers: edgeHeaders(),
      body: JSON.stringify({
        action: 'delete_template',
        clinicUserId,
        name,
        wabaId: waConfig.wabaId || '',
        accessToken: waConfig.accessToken || '',
        graphVersion: waConfig.graphVersion || WHATSAPP_PROVIDER.defaultGraphVersion,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) {
      return { ok: false, error: whatsappErrorMessage(data, `Erro HTTP ${res.status} ao excluir template.`) };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err?.message || 'Falha de rede ao excluir template.' };
  }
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
      return { ok: false, error: whatsappErrorMessage(data, `Servidor retornou HTTP ${res.status}`) };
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
      return { ok: false, error: whatsappErrorMessage(data, `Falha na verificação Meta (HTTP ${res.status})`) };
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
        error: whatsappErrorMessage(data, `Erro ao enviar pelo WhatsApp Oficial (HTTP ${res.status})`),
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
 * Busca mensagens recentes gravadas em `clinic_whatsapp_messages` no Supabase
 * para sincronizar qualquer mensagem recebida enquanto a aba estava fechada ou antes do Realtime conectar.
 */
export async function fetchRecentWhatsAppMessages(clinicUserId, limit = 100) {
  if (!clinicUserId || !evaOsSupabase?.from) return [];
  try {
    const { data, error } = await evaOsSupabase
      .from('clinic_whatsapp_messages')
      .select('id, wa_message_id, direction, body, contact_phone, contact_name, status, created_at')
      .eq('clinic_user_id', clinicUserId)
      .order('created_at', { ascending: true })
      .limit(limit);
    if (error || !Array.isArray(data)) return [];
    return data;
  } catch {
    return [];
  }
}

/**
 * Assina eventos em tempo real de `clinic_whatsapp_messages` no Supabase Realtime
 * para receber mensagens de clientes e atualizações de entrega/leitura do webhook da Meta.
 */
export function subscribeWhatsAppRealtime(clinicUserId, { onIncoming, onStatus } = {}) {
  if (!clinicUserId || !evaOsSupabase?.channel) return () => {};

  const channelName = `eva-wa-messages-${clinicUserId}`;
  const channel = evaOsSupabase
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
      evaOsSupabase.removeChannel(channel);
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
