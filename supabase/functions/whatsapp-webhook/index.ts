// Edge Function: whatsapp-webhook
// Recebe verificação (GET) e eventos em tempo real (POST) da Meta WhatsApp Business Cloud API.
// Deploy com --no-verify-jwt (configurado em supabase/config.toml), pois a Meta chama sem JWT do Supabase.
import { createClient } from 'npm:@supabase/supabase-js@2';

function getAdminClient() {
  const url = Deno.env.get('SUPABASE_URL');
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !key) throw new Error('SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY não configurados.');
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function normalizeDigits(phone: string) {
  return String(phone || '').replace(/\D/g, '');
}

async function verifyMetaSignature(rawBody: string, signatureHeader: string | null, appSecret: string) {
  if (!signatureHeader || !signatureHeader.startsWith('sha256=')) return false;
  const expectedHex = signatureHeader.slice(7).trim().toLowerCase();
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(appSecret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sigBuf = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(rawBody));
  const actualHex = Array.from(new Uint8Array(sigBuf), (b) => b.toString(16).padStart(2, '0')).join('');
  if (actualHex.length !== expectedHex.length) return false;
  let diff = 0;
  for (let i = 0; i < actualHex.length; i += 1) {
    diff |= actualHex.charCodeAt(i) ^ expectedHex.charCodeAt(i);
  }
  return diff === 0;
}

function extractMessageBody(msg: Record<string, any>): { body: string; type: string } {
  const type = String(msg.type || 'text');
  if (type === 'text') return { body: String(msg.text?.body || ''), type };
  if (type === 'button') return { body: String(msg.button?.text || '[Botão]'), type };
  if (type === 'interactive') {
    const reply = msg.interactive?.button_reply?.title || msg.interactive?.list_reply?.title;
    return { body: String(reply || '[Interação]'), type };
  }
  if (type === 'image') return { body: msg.image?.caption ? `📷 ${msg.image.caption}` : '📷 Imagem recebida', type };
  if (type === 'audio') return { body: '🎤 Áudio recebido', type };
  if (type === 'document') return { body: `📄 Documento: ${msg.document?.filename || 'arquivo'}`, type };
  if (type === 'video') return { body: msg.video?.caption ? `🎥 ${msg.video.caption}` : '🎥 Vídeo recebido', type };
  if (type === 'location') return { body: '📍 Localização recebida', type };
  return { body: `[Mensagem do tipo ${type}]`, type };
}

Deno.serve(async (req) => {
  const url = new URL(req.url);

  // 1. Verificação do Webhook pela Meta (GET ?hub.mode=subscribe&hub.verify_token=...&hub.challenge=...)
  if (req.method === 'GET') {
    const mode = url.searchParams.get('hub.mode');
    const token = url.searchParams.get('hub.verify_token');
    const challenge = url.searchParams.get('hub.challenge');

    if (mode !== 'subscribe' || !token || !challenge) {
      return new Response('Missing hub verification parameters', { status: 400 });
    }

    try {
      const admin = getAdminClient();
      const envVerify = Deno.env.get('META_WEBHOOK_VERIFY_TOKEN');

      const { data: conn } = await admin
        .from('clinic_whatsapp_connections')
        .select('id')
        .eq('verify_token', token)
        .maybeSingle();

      if (!conn && (!envVerify || token !== envVerify)) {
        return new Response('Forbidden: invalid verify_token', { status: 403 });
      }

      if (conn) {
        await admin
          .from('clinic_whatsapp_connections')
          .update({ webhook_verified: true, last_verified_at: new Date().toISOString() })
          .eq('id', conn.id);
      }

      return new Response(challenge, {
        status: 200,
        headers: { 'Content-Type': 'text/plain' },
      });
    } catch (err) {
      console.error('[whatsapp-webhook] GET error:', err);
      return new Response('Internal server error', { status: 500 });
    }
  }

  // 2. Recebimento de eventos (mensagens e status de entrega/leitura)
  if (req.method === 'POST') {
    const rawBody = await req.text();
    const appSecret = Deno.env.get('META_APP_SECRET');

    if (appSecret) {
      const valid = await verifyMetaSignature(rawBody, req.headers.get('x-hub-signature-256'), appSecret);
      if (!valid) {
        return new Response('Invalid signature', { status: 403 });
      }
    }

    try {
      const payload = JSON.parse(rawBody);
      const admin = getAdminClient();

      for (const entry of payload.entry || []) {
        for (const change of entry.changes || []) {
          const value = change?.value || {};
          const phoneNumberId = String(value.metadata?.phone_number_id || '');
          if (!phoneNumberId) continue;

          const { data: conn } = await admin
            .from('clinic_whatsapp_connections')
            .select('id, clinic_user_id')
            .eq('phone_number_id', phoneNumberId)
            .maybeSingle();

          if (!conn) {
            console.warn('[whatsapp-webhook] phone_number_id não encontrado em clinic_whatsapp_connections:', phoneNumberId);
            continue;
          }

          const contactsByWaId = new Map<string, string>();
          for (const c of value.contacts || []) {
            if (c?.wa_id) contactsByWaId.set(String(c.wa_id), String(c.profile?.name || ''));
          }

          // 2a. Mensagens recebidas de pacientes/leads
          for (const msg of value.messages || []) {
            const fromDigits = normalizeDigits(msg.from || '');
            if (!fromDigits) continue;
            const contactName = contactsByWaId.get(String(msg.from)) || fromDigits;
            const { body, type } = extractMessageBody(msg);
            const msgAt = msg.timestamp
              ? new Date(Number(msg.timestamp) * 1000).toISOString()
              : new Date().toISOString();

            const { data: existingConv } = await admin
              .from('clinic_whatsapp_conversations')
              .select('id, unread_count')
              .eq('clinic_user_id', conn.clinic_user_id)
              .eq('phone_digits', fromDigits)
              .maybeSingle();

            let conversationId = existingConv?.id;
            if (conversationId) {
              await admin
                .from('clinic_whatsapp_conversations')
                .update({
                  contact_name: contactName,
                  unread_count: (existingConv.unread_count || 0) + 1,
                  archived: false,
                  last_message_at: msgAt,
                })
                .eq('id', conversationId);
            } else {
              const { data: createdConv } = await admin
                .from('clinic_whatsapp_conversations')
                .insert({
                  clinic_user_id: conn.clinic_user_id,
                  phone_digits: fromDigits,
                  phone: fromDigits,
                  contact_name: contactName,
                  unread_count: 1,
                  last_message_at: msgAt,
                })
                .select('id')
                .single();
              conversationId = createdConv?.id;
            }

            if (conversationId) {
              await admin.from('clinic_whatsapp_messages').upsert(
                {
                  clinic_user_id: conn.clinic_user_id,
                  conversation_id: conversationId,
                  wa_message_id: msg.id || null,
                  direction: 'in',
                  body,
                  message_type: type,
                  contact_phone: fromDigits,
                  contact_name: contactName,
                  status: 'delivered',
                  created_at: msgAt,
                },
                { onConflict: 'wa_message_id', ignoreDuplicates: true }
              );
            }
          }

          // 2b. Atualizações de status (sent -> delivered -> read -> failed)
          for (const st of value.statuses || []) {
            if (!st?.id || !st?.status) continue;
            const mapped = ['sent', 'delivered', 'read', 'failed'].includes(st.status)
              ? st.status
              : 'sent';
            const errMsg = st.errors?.[0]?.title || st.errors?.[0]?.message || null;
            await admin
              .from('clinic_whatsapp_messages')
              .update({ status: mapped, ...(errMsg ? { error_message: errMsg } : {}) })
              .eq('wa_message_id', st.id);
          }
        }
      }

      return new Response(JSON.stringify({ received: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    } catch (err) {
      console.error('[whatsapp-webhook] POST error:', err);
      return new Response(JSON.stringify({ error: 'Webhook processing failed' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      });
    }
  }

  return new Response('Method Not Allowed', { status: 405 });
});
