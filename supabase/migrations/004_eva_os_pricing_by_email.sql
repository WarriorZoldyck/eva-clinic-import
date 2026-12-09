-- ============================================================================
-- Eva Clinic <-> Eva OS: Cruzamento Automático no Banco por E-mail (v2)
-- Puxa SOMENTE contextos de empresa (public.companies) +
--   • public.pricing_v2_configurations
--   • public.pricing_v2_procedures (tratamentos precificados v2)
--   • public.pricing_procedures (fallback v1)
--   • public.categories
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
  v_v2_configs jsonb := '[]'::jsonb;
  v_v2_procedures jsonb := '[]'::jsonb;
  v_procedures jsonb := '[]'::jsonb;
  v_categories jsonb := '[]'::jsonb;
BEGIN
  IF coalesce(trim(_email), '') = '' THEN
    RETURN jsonb_build_object(
      'found', false,
      'companies', '[]'::jsonb,
      'v2_configurations', '[]'::jsonb,
      'v2_procedures', '[]'::jsonb,
      'procedures', '[]'::jsonb,
      'categories', '[]'::jsonb
    );
  END IF;

  -- 1. Localiza o usuário no Eva OS (auth.users) pelo e-mail
  SELECT id INTO v_user_id
  FROM auth.users
  WHERE lower(email) = lower(trim(_email))
  LIMIT 1;

  IF v_user_id IS NULL THEN
    SELECT id INTO v_user_id
    FROM public.profiles
    WHERE lower(coalesce(to_jsonb(profiles)->>'email', '')) = lower(trim(_email))
    LIMIT 1;
  END IF;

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
      'v2_configurations', '[]'::jsonb,
      'v2_procedures', '[]'::jsonb,
      'procedures', '[]'::jsonb,
      'categories', '[]'::jsonb
    );
  END IF;

  -- 2. Somente contextos de empresa (public.companies) do usuário
  SELECT coalesce(jsonb_agg(to_jsonb(co)), '[]'::jsonb) INTO v_companies
  FROM public.companies co
  WHERE (to_jsonb(co)->>'user_id') = v_user_id::text
     OR (to_jsonb(co)->>'owner_id') = v_user_id::text
     OR (to_jsonb(co)->>'created_by') = v_user_id::text;

  -- 3. Configurações de precificação v2 (pricing_v2_configurations)
  SELECT coalesce(jsonb_agg(to_jsonb(cfg)), '[]'::jsonb) INTO v_v2_configs
  FROM public.pricing_v2_configurations cfg
  WHERE (to_jsonb(cfg)->>'user_id') = v_user_id::text
     OR (to_jsonb(cfg)->>'company_id') IN (
       SELECT elem->>'id' FROM jsonb_array_elements(v_companies) elem
     );

  -- 4. Procedimentos precificados v2 (pricing_v2_procedures)
  SELECT coalesce(jsonb_agg(to_jsonb(p2)), '[]'::jsonb) INTO v_v2_procedures
  FROM public.pricing_v2_procedures p2
  WHERE (to_jsonb(p2)->>'user_id') = v_user_id::text
     OR (to_jsonb(p2)->>'company_id') IN (
       SELECT elem->>'id' FROM jsonb_array_elements(v_companies) elem
     )
     OR (to_jsonb(p2)->>'configuration_id') IN (
       SELECT elem->>'id' FROM jsonb_array_elements(v_v2_configs) elem
     );

  -- 5. Fallback: procedimentos v1 (pricing_procedures)
  SELECT coalesce(jsonb_agg(to_jsonb(p1)), '[]'::jsonb) INTO v_procedures
  FROM public.pricing_procedures p1
  WHERE (to_jsonb(p1)->>'user_id') = v_user_id::text
     OR (to_jsonb(p1)->>'company_id') IN (
       SELECT elem->>'id' FROM jsonb_array_elements(v_companies) elem
     );

  -- 6. Categorias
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
    'v2_configurations', v_v2_configs,
    'v2_procedures', v_v2_procedures,
    'procedures', v_procedures,
    'categories', v_categories
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_eva_pricing_by_email(text) TO anon, authenticated;
