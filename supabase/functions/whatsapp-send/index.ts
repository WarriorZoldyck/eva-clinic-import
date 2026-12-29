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

      const wabaId = String(body.wabaId || conn?.waba_id || '').trim();
      let wabaSubscribed = false;
      let wabaSubscribeError = '';
      if (wabaId) {
        try {
          const subRes = await fetch(
            `https://graph.facebook.com/${encodeURIComponent(graphVersion)}/${encodeURIComponent(wabaId)}/subscribed_apps`,
            {
              method: 'POST',
              headers: { Authorization: `Bearer ${accessToken}` },
            }
          );
          const subJson = await subRes.json().catch(() => ({}));
          wabaSubscribed = Boolean(subRes.ok && subJson?.success !== false);
          if (!wabaSubscribed) {
            wabaSubscribeError = subJson?.error?.message || `HTTP ${subRes.status}`;
          }
        } catch (e) {
          wabaSubscribed = false;
          wabaSubscribeError = String(e);
        }
      }

      await admin
        .from('clinic_whatsapp_connections')
        .upsert(
          {
            clinic_user_id: clinicUserId,
            phone_number_id: phoneNumberId,
            waba_id: wabaId,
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
        wabaSubscribed,
        ...(wabaSubscribeError ? { wabaSubscribeError } : {}),
        displayPhone: metaJson.display_phone_number || '',
        verifiedName: metaJson.verified_name || '',
        qualityRating: metaJson.quality_rating || '',
      });
    }

    // 2B. LISTAR / SINCRONIZAR TEMPLATES DA META (WABA)
    if (action === 'list_templates') {
      const { data: conn } = await admin
        .from('clinic_whatsapp_connections')
        .select('*')
        .eq('clinic_user_id', clinicUserId)
        .maybeSingle();

      const wabaId = String(body.wabaId || conn?.waba_id || '').trim();
      const accessToken = String(body.accessToken || conn?.access_token || '').trim();
      const graphVersion = String(body.graphVersion || conn?.graph_version || 'v27.0').trim();

      if (!wabaId || !accessToken) {
        return reply({ ok: false, error: 'Salve o WABA ID e o Access Token Permanente primeiro.' }, 400);
      }

      const metaRes = await fetch(
        `https://graph.facebook.com/${encodeURIComponent(graphVersion)}/${encodeURIComponent(wabaId)}/message_templates?limit=100`,
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      const metaJson = await metaRes.json().catch(() => ({}));
      if (!metaRes.ok) {
        return reply(
          { ok: false, error: metaJson?.error?.message || `Erro HTTP ${metaRes.status} ao buscar templates.` },
          400
        );
      }

      const templates = (metaJson.data || []).map((t: Record<string, any>) => ({
        id: String(t.id || t.name),
        name: String(t.name || ''),
        status: String(t.status || 'PENDING'),
        category: String(t.category || 'UTILITY'),
        language: String(t.language || 'pt_BR'),
        rejectedReason: t.rejected_reason || '',
        components: Array.isArray(t.components) ? t.components : [],
      }));

      return reply({ ok: true, templates });
    }

    // 2C. CRIAR TEMPLATE E SUBMETER PARA APROVAÇÃO DA META
    if (action === 'create_template') {
      const { data: conn } = await admin
        .from('clinic_whatsapp_connections')
        .select('*')
        .eq('clinic_user_id', clinicUserId)
        .maybeSingle();

      const wabaId = String(body.wabaId || conn?.waba_id || '').trim();
      const accessToken = String(body.accessToken || conn?.access_token || '').trim();
      const graphVersion = String(body.graphVersion || conn?.graph_version || 'v27.0').trim();

      if (!wabaId || !accessToken) {
        return reply({ ok: false, error: 'Salve o WABA ID e o Access Token Permanente primeiro.' }, 400);
      }

      const rawName = String(body.name || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9_]+/g, '_')
        .replace(/^_+|_+$/g, '');
      const category = ['UTILITY', 'MARKETING', 'AUTHENTICATION'].includes(String(body.category || '').toUpperCase())
        ? String(body.category).toUpperCase()
        : 'UTILITY';
      const language = String(body.language || 'pt_BR').trim();
      const bodyText = String(body.bodyText || '').trim();
      const headerText = String(body.headerText || '').trim();
      const footerText = String(body.footerText || '').trim();
      const bodyExamples = Array.isArray(body.bodyExamples) ? body.bodyExamples.map((x: unknown) => String(x || 'Exemplo')) : [];
      const quickButtons = Array.isArray(body.quickButtons)
        ? body.quickButtons.map((b: unknown) => String(b || '').trim()).filter(Boolean).slice(0, 3)
        : [];

      if (!rawName || !bodyText) {
        return reply({ ok: false, error: 'Nome e corpo da mensagem do template são obrigatórios.' }, 400);
      }

      const components: Record<string, unknown>[] = [];
      if (headerText) {
        components.push({ type: 'HEADER', format: 'TEXT', text: headerText });
      }
      const varMatches = bodyText.match(/\{\{\d+\}\}/g) || [];
      const bodyComp: Record<string, unknown> = { type: 'BODY', text: bodyText };
      if (varMatches.length > 0) {
        const uniqueCount = new Set(varMatches).size;
        const sampleRow = Array.from({ length: uniqueCount }, (_, i) => bodyExamples[i] || `Exemplo ${i + 1}`);
        bodyComp.example = { body_text: [sampleRow] };
      }
      components.push(bodyComp);

      if (footerText) {
        components.push({ type: 'FOOTER', text: footerText });
      }
      if (quickButtons.length > 0) {
        components.push({
          type: 'BUTTONS',
          buttons: quickButtons.map((txt) => ({ type: 'QUICK_REPLY', text: txt.slice(0, 25) })),
        });
      }

      const metaRes = await fetch(
        `https://graph.facebook.com/${encodeURIComponent(graphVersion)}/${encodeURIComponent(wabaId)}/message_templates`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            name: rawName,
            category,
            language,
            components,
          }),
        }
      );

      const metaJson = await metaRes.json().catch(() => ({}));
      if (!metaRes.ok) {
        const msg =
          metaJson?.error?.error_user_msg ||
          metaJson?.error?.message ||
          `Meta retornou HTTP ${metaRes.status} ao criar template.`;
        return reply({ ok: false, error: msg, metaError: metaJson?.error }, 400);
      }

      return reply({
        ok: true,
        id: String(metaJson.id || rawName),
        name: rawName,
        status: String(metaJson.status || 'PENDING'),
        category,
        language,
        components,
      });
    }

    // 2D. EXCLUIR TEMPLATE NA META
    if (action === 'delete_template') {
      const { data: conn } = await admin
        .from('clinic_whatsapp_connections')
        .select('*')
        .eq('clinic_user_id', clinicUserId)
        .maybeSingle();

      const wabaId = String(body.wabaId || conn?.waba_id || '').trim();
      const accessToken = String(body.accessToken || conn?.access_token || '').trim();
      const graphVersion = String(body.graphVersion || conn?.graph_version || 'v27.0').trim();
      const name = String(body.name || '').trim();

      if (!wabaId || !accessToken || !name) {
        return reply({ ok: false, error: 'WABA ID, Access Token e nome do template são obrigatórios.' }, 400);
      }

      const metaRes = await fetch(
        `https://graph.facebook.com/${encodeURIComponent(graphVersion)}/${encodeURIComponent(wabaId)}/message_templates?name=${encodeURIComponent(name)}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${accessToken}` },
        }
      );
      const metaJson = await metaRes.json().catch(() => ({}));
      if (!metaRes.ok) {
        return reply({ ok: false, error: metaJson?.error?.message || `Erro HTTP ${metaRes.status}` }, 400);
      }
      return reply({ ok: true, deleted: true });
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

    const templateComponents = template
      ? Array.isArray(template.components) && template.components.length > 0
        ? template.components
        : Array.isArray(template.bodyParams) && template.bodyParams.length > 0
        ? [
            {
              type: 'body',
              parameters: template.bodyParams.map((val: unknown) => ({
                type: 'text',
                text: String(val ?? ''),
              })),
            },
          ]
        : undefined
      : undefined;

    const metaPayload = template
      ? {
          messaging_product: 'whatsapp',
          to,
          type: 'template',
          template: {
            name: template.name,
            language: { code: template.languageCode || template.language || 'pt_BR' },
            ...(templateComponents ? { components: templateComponents } : {}),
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
