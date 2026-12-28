// Edge Function: whatsapp-send
// Proxy seguro no servidor para salvar credenciais da Meta, testar conexão com a Graph API
// e enviar mensagens reais (texto livre ou template aprovado) sem expor o Access Token no browser.
import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
};

const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });

function getAdminClient() {
  const url = Deno.env.get('SUPABASE_URL');
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !key) throw new Error('SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY não configurados.');
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function toE164Brazil(rawPhone: string) {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('55') && digits.length >= 12) return digits;
  if (digits.length === 10 || digits.length === 11) return `55${digits}`;
  return digits;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return reply({ ok: false, error: 'Método inválido.' }, 405);

  try {
    const body = await req.json();
    const action = String(body.action || 'send_message');
    const clinicUserId = String(body.clinicUserId || '').trim();
    if (!clinicUserId) {
      return reply({ ok: false, error: 'clinicUserId é obrigatório.' }, 400);
    }

    const admin = getAdminClient();

    // 1. SALVAR CONFIGURAÇÃO DA CONTA WHATSAPP OFICIAL
    if (action === 'save_config') {
      const wabaId = String(body.wabaId || '').replace(/\s+/g, '');
      const phoneNumberId = String(body.phoneNumberId || '').replace(/\s+/g, '');
      const displayPhone = String(body.displayPhone || '').trim();
      const accessToken = String(body.accessToken || '').trim();
      const verifyToken = String(body.verifyToken || '').trim();
      const graphVersion = String(body.graphVersion || 'v27.0').trim();

      const { data: existing } = await admin
        .from('clinic_whatsapp_connections')
        .select('id, access_token')
        .eq('clinic_user_id', clinicUserId)
        .maybeSingle();

      const finalToken = accessToken || existing?.access_token || '';
      const row = {
        clinic_user_id: clinicUserId,
        display_phone: displayPhone,
        waba_id: wabaId,
        phone_number_id: phoneNumberId,
        access_token: finalToken,
        verify_token: verifyToken,
        graph_version: graphVersion,
        updated_at: new Date().toISOString(),
      };

      const { error } = await admin
        .from('clinic_whatsapp_connections')
        .upsert(row, { onConflict: 'clinic_user_id' });

      if (error) return reply({ ok: false, error: error.message }, 500);
      return reply({ ok: true, saved: true });
    }

    // 2. TESTAR CONEXÃO REAL CONTRA A GRAPH API DA META
    if (action === 'test_connection') {
      const { data: conn } = await admin
        .from('clinic_whatsapp_connections')
        .select('*')
        .eq('clinic_user_id', clinicUserId)
        .maybeSingle();

      const phoneNumberId = String(body.phoneNumberId || conn?.phone_number_id || '').trim();
      const accessToken = String(body.accessToken || conn?.access_token || '').trim();
      const graphVersion = String(body.graphVersion || conn?.graph_version || 'v27.0').trim();

      if (!phoneNumberId || !accessToken) {
        return reply({ ok: false, error: 'Preencha e salve o Phone Number ID e o Access Token Permanente primeiro.' }, 400);
      }

      const metaRes = await fetch(
        `https://graph.facebook.com/${encodeURIComponent(graphVersion)}/${encodeURIComponent(phoneNumberId)}?fields=display_phone_number,verified_name,quality_rating`,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
        }
      );
      const metaJson = await metaRes.json().catch(() => ({}));

      if (!metaRes.ok) {
        const msg = metaJson?.error?.message || `Meta Graph API retornou HTTP ${metaRes.status}`;
        return reply({ ok: false, error: msg, metaError: metaJson?.error }, 400);
      }

      await admin
        .from('clinic_whatsapp_connections')
        .upsert(
          {
            clinic_user_id: clinicUserId,
            phone_number_id: phoneNumberId,
            waba_id: String(body.wabaId || conn?.waba_id || ''),
            access_token: accessToken,
            verify_token: String(body.verifyToken || conn?.verify_token || ''),
            graph_version: graphVersion,
            display_phone: metaJson.display_phone_number || conn?.display_phone || '',
            verified_name: metaJson.verified_name || '',
            quality_rating: metaJson.quality_rating || '',
            connected: true,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'clinic_user_id' }
        );

      return reply({
        ok: true,
        connected: true,
        displayPhone: metaJson.display_phone_number || '',
        verifiedName: metaJson.verified_name || '',
        qualityRating: metaJson.quality_rating || '',
      });
    }

    // 3. ENVIAR MENSAGEM REAL (TEXTO LIVRE OU TEMPLATE APROVADO)
    const to = toE164Brazil(body.to || '');
    const text = String(body.text || '').trim();
    const template = body.template || null; // { name, languageCode, components? }
    const author = String(body.author || 'Recepção');

    if (!to || (!text && !template)) {
      return reply({ ok: false, error: 'Destinatário e conteúdo da mensagem são obrigatórios.' }, 400);
    }

    const { data: conn } = await admin
      .from('clinic_whatsapp_connections')
      .select('*')
      .eq('clinic_user_id', clinicUserId)
      .maybeSingle();

    if (!conn || !conn.phone_number_id || !conn.access_token) {
      return reply(
        { ok: false, notConfigured: true, error: 'WhatsApp Oficial ainda não configurado no servidor.' },
        400
      );
    }

    const metaPayload = template
      ? {
          messaging_product: 'whatsapp',
          to,
          type: 'template',
          template: {
            name: template.name,
            language: { code: template.languageCode || 'pt_BR' },
            ...(template.components ? { components: template.components } : {}),
          },
        }
      : {
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to,
          type: 'text',
          text: { preview_url: false, body: text },
        };

    const graphVersion = conn.graph_version || 'v27.0';
    const metaRes = await fetch(
      `https://graph.facebook.com/${encodeURIComponent(graphVersion)}/${encodeURIComponent(conn.phone_number_id)}/messages`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${conn.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(metaPayload),
      }
    );

    const metaJson = await metaRes.json().catch(() => ({}));
    if (!metaRes.ok) {
      const errMsg = metaJson?.error?.message || `Erro HTTP ${metaRes.status} ao enviar via Meta Cloud API`;
      return reply({ ok: false, status: 'failed', error: errMsg, metaError: metaJson?.error }, 400);
    }

    const waMessageId = metaJson?.messages?.[0]?.id || null;
    const now = new Date().toISOString();

    // Registra conversa + mensagem enviada no banco para rastrear entrega/leitura via webhook
    const { data: existingConv } = await admin
      .from('clinic_whatsapp_conversations')
      .select('id')
      .eq('clinic_user_id', clinicUserId)
      .eq('phone_digits', to)
      .maybeSingle();

    let convId = existingConv?.id;
    if (!convId) {
      const { data: created } = await admin
        .from('clinic_whatsapp_conversations')
        .insert({
          clinic_user_id: clinicUserId,
          phone_digits: to,
          phone: to,
          contact_name: String(body.contactName || to),
          last_message_at: now,
        })
        .select('id')
        .single();
      convId = created?.id;
    } else {
      await admin
        .from('clinic_whatsapp_conversations')
        .update({ last_message_at: now, unread_count: 0 })
        .eq('id', convId);
    }

    if (convId) {
      await admin.from('clinic_whatsapp_messages').insert({
        clinic_user_id: clinicUserId,
        conversation_id: convId,
        wa_message_id: waMessageId,
        direction: 'out',
        body: text || `[Template: ${template?.name}]`,
        message_type: template ? 'template' : 'text',
        contact_phone: to,
        contact_name: String(body.contactName || to),
        author,
        status: 'sent',
        created_at: now,
      });
    }

    return reply({ ok: true, local: false, waMessageId, status: 'sent' });
  } catch (err) {
    console.error('[whatsapp-send] error:', err);
    return reply({ ok: false, error: 'Erro interno ao processar envio WhatsApp.' }, 500);
  }
});
