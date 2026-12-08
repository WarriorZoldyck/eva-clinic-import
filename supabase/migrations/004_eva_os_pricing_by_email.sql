-- ============================================================================
-- Eva Clinic <-> Eva OS: Cruzamento Automático no Banco por E-mail
-- Cruza o e-mail logado (auth.users / profiles / clinic_users) com:
--   • public.companies (contextos/empresas de precificação no Eva OS)
--   • public.workspaces / public.workspace_members
--   • public.pricing_procedures (tratamentos precificados)
--   • public.categories (especialidades)
-- Execute no SQL Editor do Supabase compartilhado.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.get_eva_pricing_by_email(_email text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_user_id uuid;
  v_companies jsonb := '[]'::jsonb;
  v_workspaces jsonb := '[]'::jsonb;
  v_procedures jsonb := '[]'::jsonb;
  v_categories jsonb := '[]'::jsonb;
BEGIN
  IF coalesce(trim(_email), '') = '' THEN
    RETURN jsonb_build_object(
      'found', false,
      'companies', '[]'::jsonb,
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

  -- 2. Fallback em profiles
  IF v_user_id IS NULL THEN
    SELECT id INTO v_user_id
    FROM public.profiles
    WHERE lower(coalesce(to_jsonb(profiles)->>'email', '')) = lower(trim(_email))
    LIMIT 1;
  END IF;

  -- 3. Fallback para membro convidado em clinic_users (usa o dono da clínica)
  IF v_user_id IS NULL THEN
    SELECT coalesce(eva_user_id, id) INTO v_user_id
    FROM public.clinic_users
    WHERE lower(email) = lower(trim(_email))
    LIMIT 1;
  END IF;

  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object(
      'found', false,
      'companies', '[]'::jsonb,
      'workspaces', '[]'::jsonb,
      'procedures', '[]'::jsonb,
      'categories', '[]'::jsonb
    );
  END IF;

  -- 4. Busca todas as empresas/contextos (companies) do usuário
  SELECT coalesce(jsonb_agg(to_jsonb(co)), '[]'::jsonb) INTO v_companies
  FROM public.companies co
  WHERE (to_jsonb(co)->>'user_id') = v_user_id::text
     OR (to_jsonb(co)->>'owner_id') = v_user_id::text
     OR (to_jsonb(co)->>'created_by') = v_user_id::text;

  -- 5. Busca também workspaces do usuário (diretos ou via workspace_members)
  SELECT coalesce(jsonb_agg(to_jsonb(w)), '[]'::jsonb) INTO v_workspaces
  FROM public.workspaces w
  WHERE (to_jsonb(w)->>'user_id') = v_user_id::text
     OR (to_jsonb(w)->>'owner_id') = v_user_id::text
     OR (to_jsonb(w)->>'created_by') = v_user_id::text
     OR w.id::text IN (
       SELECT to_jsonb(wm)->>'workspace_id'
       FROM public.workspace_members wm
       WHERE (to_jsonb(wm)->>'user_id') = v_user_id::text
     );

  -- 6. Busca todos os procedimentos precificados do usuário, das suas empresas (company_id) ou workspaces
  SELECT coalesce(jsonb_agg(to_jsonb(p)), '[]'::jsonb) INTO v_procedures
  FROM public.pricing_procedures p
  WHERE (to_jsonb(p)->>'user_id') = v_user_id::text
     OR (to_jsonb(p)->>'company_id') IN (
       SELECT elem->>'id' FROM jsonb_array_elements(v_companies) elem
     )
     OR (to_jsonb(p)->>'workspace_id') IN (
       SELECT elem->>'id' FROM jsonb_array_elements(v_workspaces) elem
     );

  -- 7. Busca categorias (especialidades)
  SELECT coalesce(jsonb_agg(to_jsonb(c)), '[]'::jsonb) INTO v_categories
  FROM public.categories c
  WHERE (to_jsonb(c)->>'user_id') = v_user_id::text
     OR (to_jsonb(c)->>'company_id') IN (
       SELECT elem->>'id' FROM jsonb_array_elements(v_companies) elem
     );

  RETURN jsonb_build_object(
    'found', true,
    'user_id', v_user_id,
    'companies', v_companies,
    'workspaces', v_workspaces,
    'procedures', v_procedures,
    'categories', v_categories
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_eva_pricing_by_email(text) TO anon, authenticated;
