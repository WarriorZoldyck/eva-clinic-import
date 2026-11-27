create extension if not exists pgcrypto;

create type public.app_role as enum ('patient','commercial','admin');
create type public.account_status as enum ('active','blocked','cancelled');
create type public.referral_stage as enum ('new','contact_attempted','answered','response_recorded','scheduled','attended','open_quote','closed','treatment_started');
create type public.lead_stage as enum ('new','contact_attempted','answered','response_recorded','scheduled','attended','open_quote','closed','treatment_started');
create type public.credit_movement_kind as enum ('release','use','expiration','renewal','adjustment');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  phone text,
  role public.app_role not null default 'patient',
  status public.account_status not null default 'active',
  is_owner boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.referrals (
  id uuid primary key default gen_random_uuid(),
  referrer_id uuid not null default auth.uid() references public.profiles(id),
  indicated_name text not null,
  indicated_phone text not null,
  consent_confirmed boolean not null default false,
  internal_stage public.referral_stage not null default 'new',
  internal_response text,
  assigned_to uuid references public.profiles(id),
  treatment_value numeric(12,2),
  treatment_name text,
  credited_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.leads (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  phone text not null,
  source text not null,
  interest text,
  internal_stage public.lead_stage not null default 'new',
  internal_response text,
  assigned_to uuid references public.profiles(id),
  treatment_value numeric(12,2),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.interactions (
  id uuid primary key default gen_random_uuid(),
  referral_id uuid references public.referrals(id) on delete cascade,
  lead_id uuid references public.leads(id) on delete cascade,
  channel text not null,
  note text not null,
  performed_by uuid not null default auth.uid() references public.profiles(id),
  created_at timestamptz not null default now(),
  constraint interaction_single_parent check ((referral_id is not null)::int + (lead_id is not null)::int = 1)
);

create table public.credit_lots (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.profiles(id),
  referral_id uuid unique references public.referrals(id),
  original_amount numeric(12,2) not null check (original_amount > 0),
  remaining_amount numeric(12,2) not null check (remaining_amount >= 0),
  released_at timestamptz not null default now(),
  expires_at timestamptz not null,
  renewed_at timestamptz,
  renewed_by uuid references public.profiles(id),
  renewal_reason text,
  created_at timestamptz not null default now()
);

create table public.credit_movements (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.profiles(id),
  credit_lot_id uuid references public.credit_lots(id),
  kind public.credit_movement_kind not null,
  amount numeric(12,2) not null,
  treatment text,
  beneficiary_name text,
  relationship text,
  performed_by uuid references public.profiles(id),
  note text,
  created_at timestamptz not null default now()
);

create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles(id),
  action text not null,
  entity_type text not null,
  entity_id text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index idx_referrals_referrer on public.referrals(referrer_id, created_at desc);
create index idx_referrals_assigned_stage on public.referrals(assigned_to, internal_stage);
create index idx_leads_assigned_stage on public.leads(assigned_to, internal_stage);
create index idx_interactions_referral on public.interactions(referral_id, created_at desc);
create index idx_interactions_lead on public.interactions(lead_id, created_at desc);
create index idx_credit_lots_patient_expiry on public.credit_lots(patient_id, expires_at);
create index idx_credit_movements_patient on public.credit_movements(patient_id, created_at desc);
create index idx_audit_entity on public.audit_logs(entity_type, entity_id, created_at desc);

create or replace function public.current_role() returns public.app_role language sql stable security definer set search_path=public as $$
  select role from public.profiles where id=auth.uid() and status='active'
$$;
create or replace function public.is_admin() returns boolean language sql stable security definer set search_path=public as $$
  select coalesce((select role='admin' and status='active' from public.profiles where id=auth.uid()),false)
$$;
create or replace function public.is_staff() returns boolean language sql stable security definer set search_path=public as $$
  select coalesce((select role in ('commercial','admin') and status='active' from public.profiles where id=auth.uid()),false)
$$;

create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$
begin
  insert into public.profiles(id,full_name,phone) values(new.id,coalesce(new.raw_user_meta_data->>'full_name',split_part(new.email,'@',1)),new.raw_user_meta_data->>'phone');
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create or replace function public.set_updated_at() returns trigger language plpgsql as $$ begin new.updated_at=now(); return new; end $$;
create trigger profiles_updated before update on public.profiles for each row execute function public.set_updated_at();
create trigger referrals_updated before update on public.referrals for each row execute function public.set_updated_at();
create trigger leads_updated before update on public.leads for each row execute function public.set_updated_at();

create or replace function public.protect_owner() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if old.is_owner and (new.status<>old.status or new.role<>old.role or not new.is_owner) then raise exception 'O administrador proprietário não pode ser bloqueado, cancelado ou rebaixado'; end if;
  return new;
end $$;
create trigger protect_owner_profile before update on public.profiles for each row execute function public.protect_owner();

create or replace function public.release_referral_credit() returns trigger language plpgsql security definer set search_path=public as $$
declare v_amount numeric(12,2);
begin
  if new.internal_stage='treatment_started' and old.internal_stage is distinct from new.internal_stage and new.treatment_value>0 and new.credited_at is null then
    v_amount=round(new.treatment_value*0.05,2);
    insert into public.credit_lots(patient_id,referral_id,original_amount,remaining_amount,released_at,expires_at)
      values(new.referrer_id,new.id,v_amount,v_amount,now(),now()+interval '6 months');
    insert into public.credit_movements(patient_id,credit_lot_id,kind,amount,note,performed_by)
      select new.referrer_id,id,'release',v_amount,'Crédito interno liberado após validação da indicação',auth.uid() from public.credit_lots where referral_id=new.id;
    new.credited_at=now();
  end if;
  return new;
end $$;
create trigger referral_credit_release before update on public.referrals for each row execute function public.release_referral_credit();

create or replace function public.admin_renew_credit(p_credit_lot_id uuid,p_reason text) returns public.credit_lots language plpgsql security definer set search_path=public as $$
declare v_lot public.credit_lots;
begin
  if not public.is_admin() then raise exception 'Apenas administradores podem renovar créditos'; end if;
  update public.credit_lots set expires_at=now()+interval '6 months',renewed_at=now(),renewed_by=auth.uid(),renewal_reason=p_reason where id=p_credit_lot_id returning * into v_lot;
  if v_lot.id is null then raise exception 'Crédito não encontrado'; end if;
  insert into public.credit_movements(patient_id,credit_lot_id,kind,amount,performed_by,note) values(v_lot.patient_id,v_lot.id,'renewal',0,auth.uid(),p_reason);
  insert into public.audit_logs(actor_id,action,entity_type,entity_id,details) values(auth.uid(),'credit_renewed','credit_lot',v_lot.id::text,jsonb_build_object('reason',p_reason,'expires_at',v_lot.expires_at));
  return v_lot;
end $$;

create or replace function public.use_internal_credits(p_amount numeric,p_treatment text,p_beneficiary_name text default null,p_relationship text default 'self') returns numeric language plpgsql security definer set search_path=public as $$
declare v_remaining numeric:=p_amount; v_lot record; v_take numeric;
begin
  if p_amount<=0 then raise exception 'Valor inválido'; end if;
  if p_relationship not in ('self','parent','child') then raise exception 'Transferência permitida apenas para parente de primeiro grau'; end if;
  if (select coalesce(sum(remaining_amount),0) from public.credit_lots where patient_id=auth.uid() and expires_at>=now())<p_amount then raise exception 'Saldo válido insuficiente'; end if;
  for v_lot in select * from public.credit_lots where patient_id=auth.uid() and remaining_amount>0 and expires_at>=now() order by expires_at for update loop
    exit when v_remaining<=0; v_take=least(v_remaining,v_lot.remaining_amount);
    update public.credit_lots set remaining_amount=remaining_amount-v_take where id=v_lot.id;
    insert into public.credit_movements(patient_id,credit_lot_id,kind,amount,treatment,beneficiary_name,relationship,performed_by) values(auth.uid(),v_lot.id,'use',-v_take,p_treatment,p_beneficiary_name,p_relationship,auth.uid());
    v_remaining=v_remaining-v_take;
  end loop;
  return p_amount;
end $$;

create or replace view public.patient_referral_status as
select id,referrer_id,indicated_name,created_at,
case when credited_at is not null then 'Crédito liberado'
     when internal_stage='closed' then 'Indicação validada'
     when internal_stage in ('scheduled','attended','open_quote') then 'Em andamento'
     when internal_stage in ('contact_attempted','answered','response_recorded') then 'Contato realizado'
     else 'Indicação recebida' end as public_status
from public.referrals where referrer_id=auth.uid() and public.current_role()='patient';

create or replace function public.get_staff_referrals() returns jsonb language plpgsql security definer set search_path=public as $$
begin
  if not public.is_staff() then raise exception 'Acesso restrito à equipe'; end if;
  return (select coalesce(jsonb_agg(to_jsonb(r) || jsonb_build_object('interactions',coalesce((select jsonb_agg(to_jsonb(i) order by i.created_at desc) from public.interactions i where i.referral_id=r.id),'[]'::jsonb)) order by r.created_at desc),'[]'::jsonb) from public.referrals r);
end $$;

create or replace view public.patient_wallets with (security_invoker=true) as
select p.id as patient_id,p.full_name,
coalesce(sum(case when c.expires_at>=now() then c.remaining_amount else 0 end),0)::numeric(12,2) as available_balance,
min(c.expires_at) filter(where c.expires_at>=now() and c.remaining_amount>0) as next_expiration
from public.profiles p left join public.credit_lots c on c.patient_id=p.id where p.role='patient' group by p.id,p.full_name;

create or replace view public.admin_credit_control with (security_invoker=true) as
select c.id,p.id patient_id,p.full_name,c.original_amount,c.remaining_amount,c.released_at,c.expires_at,c.renewed_at,c.renewal_reason,
case when c.expires_at<now() then 'expired' when c.expires_at<=now()+interval '30 days' then 'expiring' else 'active' end status
from public.credit_lots c join public.profiles p on p.id=c.patient_id;

alter table public.profiles enable row level security;
alter table public.referrals enable row level security;
alter table public.leads enable row level security;
alter table public.interactions enable row level security;
alter table public.credit_lots enable row level security;
alter table public.credit_movements enable row level security;
alter table public.audit_logs enable row level security;

create policy profiles_self_read on public.profiles for select using(id=auth.uid() or public.is_staff());
create policy profiles_admin_update on public.profiles for update using(public.is_admin()) with check(public.is_admin());
create policy referrals_staff_read on public.referrals for select using(public.is_staff());
create policy referrals_patient_insert on public.referrals for insert with check(referrer_id=auth.uid() and consent_confirmed and public.current_role()='patient');
create policy referrals_staff_update on public.referrals for update using(public.is_staff()) with check(public.is_staff());
create policy leads_staff_all on public.leads for all using(public.is_staff()) with check(public.is_staff());
create policy interactions_staff_all on public.interactions for all using(public.is_staff()) with check(public.is_staff());
create policy credit_lots_owner_read on public.credit_lots for select using((patient_id=auth.uid() and public.current_role()='patient') or public.is_admin());
create policy credit_movements_owner_read on public.credit_movements for select using((patient_id=auth.uid() and public.current_role()='patient') or public.is_admin());
create policy audit_admin_read on public.audit_logs for select using(public.is_admin());

grant select,update on public.profiles to authenticated;
grant select on public.patient_referral_status,public.patient_wallets,public.admin_credit_control,public.credit_lots,public.credit_movements to authenticated;
grant select,insert,update on public.referrals to authenticated;
grant select,insert,update on public.leads,public.interactions to authenticated;
grant execute on function public.admin_renew_credit(uuid,text),public.use_internal_credits(numeric,text,text,text),public.get_staff_referrals() to authenticated;
