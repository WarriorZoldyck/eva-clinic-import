-- ============================================================================
-- Eva Clinic — Integração Real WhatsApp Business Platform (Meta Cloud API v27.0)
-- Tabelas: conexões por clínica, conversas e mensagens + Supabase Realtime.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.clinic_whatsapp_connections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_user_id text NOT NULL UNIQUE,
  display_phone text DEFAULT '',
  verified_name text DEFAULT '',
  quality_rating text DEFAULT '',
  waba_id text NOT NULL DEFAULT '',
  phone_number_id text NOT NULL DEFAULT '',
  access_token text NOT NULL DEFAULT '',
  verify_token text NOT NULL DEFAULT '',
  graph_version text NOT NULL DEFAULT 'v27.0',
  connected boolean NOT NULL DEFAULT false,
  webhook_verified boolean NOT NULL DEFAULT false,
  last_verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_wa_conn_phone_number_id
  ON public.clinic_whatsapp_connections (phone_number_id);
CREATE INDEX IF NOT EXISTS idx_wa_conn_verify_token
  ON public.clinic_whatsapp_connections (verify_token);

CREATE TABLE IF NOT EXISTS public.clinic_whatsapp_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_user_id text NOT NULL,
  phone_digits text NOT NULL,
  phone text NOT NULL DEFAULT '',
  contact_name text NOT NULL DEFAULT '',
  lead_id text,
  patient_id text,
  unread_count integer NOT NULL DEFAULT 0,
  archived boolean NOT NULL DEFAULT false,
  last_message_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (clinic_user_id, phone_digits)
);

CREATE INDEX IF NOT EXISTS idx_wa_conv_clinic_last
  ON public.clinic_whatsapp_conversations (clinic_user_id, last_message_at DESC);

CREATE TABLE IF NOT EXISTS public.clinic_whatsapp_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_user_id text NOT NULL,
  conversation_id uuid NOT NULL REFERENCES public.clinic_whatsapp_conversations(id) ON DELETE CASCADE,
  wa_message_id text UNIQUE,
  direction text NOT NULL CHECK (direction IN ('in', 'out', 'note')),
  body text NOT NULL DEFAULT '',
  message_type text NOT NULL DEFAULT 'text',
  contact_phone text DEFAULT '',
  contact_name text DEFAULT '',
  author text DEFAULT '',
  status text NOT NULL DEFAULT 'sent' CHECK (status IN ('sent', 'delivered', 'read', 'failed')),
  error_message text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_wa_msg_conv_created
  ON public.clinic_whatsapp_messages (conversation_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_wa_msg_clinic_created
  ON public.clinic_whatsapp_messages (clinic_user_id, created_at DESC);

-- RLS (Row Level Security)
-- As Edge Functions operam com SERVICE_ROLE_KEY; o frontend lê eventos Realtime autenticados ou filtrados por clinic_user_id.
ALTER TABLE public.clinic_whatsapp_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clinic_whatsapp_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clinic_whatsapp_messages ENABLE ROW LEVEL SECURITY;

-- Nunca expõe access_token diretamente via SELECT público no browser; leitura de conversas/mensagens permitida para Realtime
DROP POLICY IF EXISTS "wa_conversations_select" ON public.clinic_whatsapp_conversations;
CREATE POLICY "wa_conversations_select"
  ON public.clinic_whatsapp_conversations
  FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "wa_messages_select" ON public.clinic_whatsapp_messages;
CREATE POLICY "wa_messages_select"
  ON public.clinic_whatsapp_messages
  FOR SELECT
  USING (true);

-- Habilita Realtime para mensagens e conversas chegarem instantaneamente no Chat do CRM
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'clinic_whatsapp_messages'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.clinic_whatsapp_messages;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'clinic_whatsapp_conversations'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.clinic_whatsapp_conversations;
  END IF;
END $$;
