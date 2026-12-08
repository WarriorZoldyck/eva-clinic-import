-- ============================================================================
-- Eva Clinic <-> Eva OS: Busca automática de Workspaces e Precificação por E-mail
-- Execute no SQL Editor do Supabase compartilhado (Eva OS / Eva Clinic).
-- Permite puxar automaticamente todos os contextos (workspaces) e procedimentos
-- precificados (pricing_procedures) do usuário logado cruzando pelo e-mail.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.get_eva_pricing_by_email(_email text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_user_id uuid;
  v_workspaces jsonb := '[]'::jsonb;
  v_procedures jsonb := '[]'::jsonb;
  v_categories jsonb := '[]'::jsonb;
BEGIN
  IF coalesce(trim(_email), '') = '' THEN
    RETURN jsonb_build_object(
      'found', false,
      'workspaces', '[]'::jsonb,
      'procedures', '[]'::jsonb,
      'categories', '[]'::jsonb
    );
  END IF;

  -- 1. Localiza o usuário no Eva OS (auth.users) pelo e-mail
  SELECT id INTO v_user_id
  FROM auth.users
  WHERE lower(email) = lower(trim(_email))
  LIMIT 1;

  -- 2. Fallback: se for membro da equipe em clinic_users, pega o eva_user_id (dono da clínica)
  IF v_user_id IS NULL THEN
    SELECT coalesce(eva_user_id, id) INTO v_user_id
    FROM public.clinic_users
    WHERE lower(email) = lower(trim(_email))
    LIMIT 1;
  END IF;

  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object(
      'found', false,
      'workspaces', '[]'::jsonb,
      'procedures', '[]'::jsonb,
      'categories', '[]'::jsonb
    );
  END IF;

  -- 3. Busca todos os workspaces (contextos de precificação) do usuário
  SELECT coalesce(jsonb_agg(to_jsonb(w)), '[]'::jsonb) INTO v_workspaces
  FROM public.workspaces w
  WHERE (to_jsonb(w)->>'user_id') = v_user_id::text
     OR (to_jsonb(w)->>'owner_id') = v_user_id::text;

  -- 4. Busca todos os procedimentos precificados do usuário ou dos seus workspaces
  SELECT coalesce(jsonb_agg(to_jsonb(p)), '[]'::jsonb) INTO v_procedures
  FROM public.pricing_procedures p
  WHERE (to_jsonb(p)->>'user_id') = v_user_id::text
     OR (to_jsonb(p)->>'workspace_id') IN (
       SELECT elem->>'id' FROM jsonb_array_elements(v_workspaces) elem
     );

  -- 5. Busca categorias (especialidades) associadas
  SELECT coalesce(jsonb_agg(to_jsonb(c)), '[]'::jsonb) INTO v_categories
  FROM public.categories c
  WHERE (to_jsonb(c)->>'user_id') = v_user_id::text
     OR (to_jsonb(c)->>'user_id') IS NULL
     OR (to_jsonb(c)->>'workspace_id') IN (
       SELECT elem->>'id' FROM jsonb_array_elements(v_workspaces) elem
     );

  RETURN jsonb_build_object(
    'found', true,
    'user_id', v_user_id,
    'workspaces', v_workspaces,
    'procedures', v_procedures,
    'categories', v_categories
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_eva_pricing_by_email(text) TO anon, authenticated;
