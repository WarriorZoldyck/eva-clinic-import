import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3';

const EVA_URL = 'https://rrrnnrjefyffllnrwhkz.supabase.co';
const EVA_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJycm5ucmplZnlmZmxsbnJ3aGt6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTA5NjQ4NjksImV4cCI6MjA2NjU0MDg2OX0.1YgMkSGAvo-1zY9RtI7M9zau1mBGLksxRLHLD3vaaZA';
// The public Eva OS key is injected below from the existing integration, never a private credential.
const Body = z.object({
  operation: z.enum(['read', 'write']),
  source: z.enum(['clinic', 'eva']),
  token: z.string().min(20).max(16000),
  workspaceId: z.string().uuid().optional(),
  revision: z.string().datetime({ offset: true }).nullable().optional(),
  data: z.record(z.unknown()).optional(),
});
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
});

async function externalId(id: string) {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`eva-os-clinic:${id}`)));
  bytes[6] = (bytes[6] & 15) | 80;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes.slice(0, 16), b => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0,8)}-${hex.slice(8,12)}-${hex.slice(12,16)}-${hex.slice(16,20)}-${hex.slice(20)}`;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return reply({ error: 'Método inválido.' }, 405);
  try {
    const text = await req.text();
    if (text.length > 8_000_000) return reply({ error: 'Os dados excedem o limite de sincronização.' }, 413);
    const parsed = Body.safeParse(JSON.parse(text));
    if (!parsed.success) return reply({ error: 'Solicitação inválida.' }, 400);
    const { source, token, operation, data, revision, workspaceId } = parsed.data;
    const url = Deno.env.get('SUPABASE_URL');
    const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!url || !key) return reply({ error: 'Sincronização indisponível.' }, 503);
    const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const verifier = source === 'clinic' ? admin : createClient(EVA_URL, EVA_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: identity, error: authError } = await verifier.auth.getUser(token);
    if (authError || !identity.user) return reply({ error: 'Sessão expirada. Entre novamente para sincronizar.' }, 401);
    // A supplied workspace is never authorization. Sharing needs verified server-side membership.
    if (workspaceId && workspaceId !== identity.user.id) {
      return reply({ error: 'A sincronização de equipe requer uma sessão verificada da clínica responsável.' }, 403);
    }
    const owner = source === 'eva' ? await externalId(identity.user.id) : identity.user.id;
    if (operation === 'read') {
      const result = await admin.from('clinic_state').select('data,updated_at').eq('user_id', owner).maybeSingle();
      if (result.error) throw result.error;
      return reply({ data: result.data?.data || null, revision: result.data?.updated_at || null });
    }
    if (!data || !Array.isArray(data.patients) || !Array.isArray(data.appointments)) {
      return reply({ error: 'Estado da clínica inválido.' }, 400);
    }
    const updatedAt = new Date(Math.max(Date.now(), revision ? Date.parse(revision) + 1 : 0)).toISOString();
    if (!revision) {
      const result = await admin.from('clinic_state').insert({ user_id: owner, data, updated_at: updatedAt });
      if (result.error?.code === '23505') return reply({ conflict: true });
      if (result.error) throw result.error;
    } else {
      const result = await admin.from('clinic_state').update({ data, updated_at: updatedAt })
        .eq('user_id', owner).eq('updated_at', revision).select('updated_at').maybeSingle();
      if (result.error) throw result.error;
      if (!result.data) return reply({ conflict: true });
    }
    return reply({ revision: updatedAt });
  } catch {
    return reply({ error: 'Não foi possível sincronizar. Seus dados continuam guardados nesta máquina.' }, 500);
  }
});
