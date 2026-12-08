-- ============================================================================
-- Eva Clinic — Convites de Equipe por Código da Clínica + Permissões Individuais
-- Execute no SQL Editor do Supabase compartilhado (Eva OS / Eva Clinic).
-- Permite validar e aceitar convites de qualquer dispositivo mesmo com RLS ativo.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.clinic_team_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid NOT NULL,
  clinic_name text NOT NULL DEFAULT 'Clínica Odontológica',
  invite_code text NOT NULL UNIQUE,
  member_name text NOT NULL,
  member_email text NOT NULL,
  member_phone text DEFAULT '',
  role_key text NOT NULL DEFAULT 'reception' CHECK (role_key IN ('admin', 'dentist', 'reception')),
  role_label text NOT NULL DEFAULT 'Recepção',
  permissions jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'revoked')),
  accepted_user_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  accepted_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_clinic_team_invites_code ON public.clinic_team_invites (upper(invite_code));
CREATE INDEX IF NOT EXISTS idx_clinic_team_invites_email ON public.clinic_team_invites (lower(member_email));
CREATE INDEX IF NOT EXISTS idx_clinic_team_invites_owner ON public.clinic_team_invites (owner_user_id);

ALTER TABLE public.clinic_team_invites ENABLE ROW LEVEL SECURITY;

-- Dono da clínica pode criar, visualizar e revogar seus próprios convites
DROP POLICY IF EXISTS "owner_manage_team_invites" ON public.clinic_team_invites;
CREATE POLICY "owner_manage_team_invites"
  ON public.clinic_team_invites
  FOR ALL
  USING (auth.uid() = owner_user_id)
  WITH CHECK (auth.uid() = owner_user_id);

-- RPC segura para buscar convite pelo Código da Clínica (e opcionalmente e-mail) antes do login
CREATE OR REPLACE FUNCTION public.lookup_clinic_invite(
  p_code text DEFAULT NULL,
  p_email text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.clinic_team_invites%ROWTYPE;
  v_code text := upper(trim(coalesce(p_code, '')));
  v_email text := lower(trim(coalesce(p_email, '')));
BEGIN
  IF v_code <> '' THEN
    SELECT * INTO v_row
    FROM public.clinic_team_invites
    WHERE upper(invite_code) = v_code
      AND status = 'pending'
    ORDER BY created_at DESC
    LIMIT 1;
  ELSIF v_email <> '' THEN
    SELECT * INTO v_row
    FROM public.clinic_team_invites
    WHERE lower(member_email) = v_email
      AND status = 'pending'
    ORDER BY created_at DESC
    LIMIT 1;
  END IF;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('found', false);
  END IF;

  RETURN jsonb_build_object(
    'found', true,
    'id', v_row.id,
    'owner_user_id', v_row.owner_user_id,
    'clinic_name', v_row.clinic_name,
    'invite_code', v_row.invite_code,
    'member_name', v_row.member_name,
    'member_email', v_row.member_email,
    'member_phone', v_row.member_phone,
    'role_key', v_row.role_key,
    'role_label', v_row.role_label,
    'permissions', v_row.permissions,
    'status', v_row.status
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.lookup_clinic_invite(text, text) TO anon, authenticated;

-- RPC segura para aceitar convite com Código da Clínica e criar/ativar o acesso em clinic_users
CREATE OR REPLACE FUNCTION public.accept_clinic_invite(
  p_code text,
  p_email text,
  p_name text,
  p_phone text,
  p_cro text,
  p_password text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_inv public.clinic_team_invites%ROWTYPE;
  v_code text := upper(trim(coalesce(p_code, '')));
  v_email text := lower(trim(coalesce(p_email, '')));
  v_user_id uuid;
  v_avatar text;
BEGIN
  SELECT * INTO v_inv
  FROM public.clinic_team_invites
  WHERE upper(invite_code) = v_code
    AND status = 'pending'
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Código da clínica não encontrado ou já utilizado.');
  END IF;

  IF v_email <> '' AND lower(v_inv.member_email) <> v_email THEN
    RETURN jsonb_build_object('success', false, 'error', 'Este código pertence ao e-mail ' || v_inv.member_email || '.');
  END IF;

  v_email := lower(v_inv.member_email);
  v_avatar := upper(left(coalesce(nullif(trim(p_name), ''), v_inv.member_name, 'EQ'), 2));

  SELECT id INTO v_user_id FROM public.clinic_users WHERE lower(email) = v_email LIMIT 1;

  IF v_user_id IS NULL THEN
    v_user_id := gen_random_uuid();
    INSERT INTO public.clinic_users (
      id, eva_user_id, email, password_hash, name, clinic_name, cro, phone, role, avatar, is_active
    ) VALUES (
      v_user_id,
      v_inv.owner_user_id,
      v_email,
      p_password,
      coalesce(nullif(trim(p_name), ''), v_inv.member_name),
      v_inv.clinic_name,
      CASE WHEN v_inv.role_key = 'dentist' THEN coalesce(trim(p_cro), '') ELSE '' END,
      coalesce(nullif(trim(p_phone), ''), v_inv.member_phone),
      v_inv.role_label || ' (Equipe)',
      v_avatar,
      true
    );
  ELSE
    UPDATE public.clinic_users
    SET
      eva_user_id = v_inv.owner_user_id,
      password_hash = p_password,
      name = coalesce(nullif(trim(p_name), ''), v_inv.member_name),
      clinic_name = v_inv.clinic_name,
      cro = CASE WHEN v_inv.role_key = 'dentist' THEN coalesce(trim(p_cro), '') ELSE '' END,
      phone = coalesce(nullif(trim(p_phone), ''), v_inv.member_phone),
      role = v_inv.role_label || ' (Equipe)',
      avatar = v_avatar,
      is_active = true,
      updated_at = now()
    WHERE id = v_user_id;
  END IF;

  UPDATE public.clinic_team_invites
  SET status = 'accepted', accepted_user_id = v_user_id, accepted_at = now()
  WHERE id = v_inv.id;

  RETURN jsonb_build_object(
    'success', true,
    'user_id', v_user_id,
    'owner_user_id', v_inv.owner_user_id,
    'clinic_name', v_inv.clinic_name,
    'email', v_email,
    'name', coalesce(nullif(trim(p_name), ''), v_inv.member_name),
    'role_key', v_inv.role_key,
    'role_label', v_inv.role_label,
    'permissions', v_inv.permissions
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.accept_clinic_invite(text, text, text, text, text, text) TO anon, authenticated;
