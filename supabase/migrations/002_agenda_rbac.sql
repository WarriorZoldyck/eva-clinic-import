-- ============================================================================
-- EvaClinic — Migração 002: Agenda Multi-Dentista, Cadeiras, Conflitos & RBAC
-- ============================================================================
create extension if not exists pgcrypto;
create extension if not exists btree_gist;

do $$ begin
  create type public.agenda_member_role as enum ('admin', 'dentist', 'reception', 'patient');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.agenda_appt_status as enum (
    'agendado', 'confirmado', 'recepcao', 'atendimento', 'concluido', 'faltou', 'cancelado'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.agenda_appt_kind as enum ('consulta', 'retorno', 'encaixe');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.agenda_block_scope as enum ('clinic', 'dentist', 'chair');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.agenda_block_kind as enum ('bloqueio', 'folga', 'feriado', 'intervalo', 'manutencao');
exception when duplicate_object then null; end $$;

-- 1. Clínicas e configurações da matriz de permissões
create table if not exists public.agenda_clinics (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  timezone text not null default 'America/Sao_Paulo',
  settings jsonb not null default '{
    "dentist": {"viewClinic": true, "viewOthers": true, "editOthers": false, "manageOwnBlocks": true, "overbook": false, "viewFinancial": false},
    "reception": {"viewClinic": true, "cancel": true, "overbook": true, "manageBlocks": true, "startService": false},
    "patient": {"confirm": true, "requestChange": true, "onlineBooking": true, "minNoticeHours": 24}
  }'::jsonb,
  created_at timestamptz not null default now()
);

-- 2. Cadeiras / Consultórios da Clínica
create table if not exists public.agenda_chairs (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.agenda_clinics(id) on delete cascade,
  name text not null,
  room text,
  color text not null default '#0ea5e9',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 3. Dentistas (cada um com agenda própria, cor e cadeira padrão)
create table if not exists public.agenda_dentists (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.agenda_clinics(id) on delete cascade,
  name text not null,
  short_name text,
  specialty text,
  cro text,
  color text not null default '#2ee6c5',
  default_chair_id uuid references public.agenda_chairs(id) on delete set null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 4. Expedientes por dia da semana (suporta múltiplos turnos por dia)
create table if not exists public.agenda_dentist_work_hours (
  id uuid primary key default gen_random_uuid(),
  dentist_id uuid not null references public.agenda_dentists(id) on delete cascade,
  weekday smallint not null check (weekday between 0 and 6),
  start_time time not null,
  end_time time not null,
  check (end_time > start_time)
);

-- 5. Vínculo de usuários autenticados aos 4 perfis (Admin, Dentista, Recepção, Paciente)
create table if not exists public.agenda_clinic_members (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.agenda_clinics(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.agenda_member_role not null,
  dentist_id uuid references public.agenda_dentists(id) on delete set null,
  patient_id uuid,
  allowed_dentists uuid[] default null, -- null = todos os dentistas ativos (para recepção)
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (clinic_id, user_id)
);

-- 6. Bloqueios, folgas, intervalos, manutenções e feriados
create table if not exists public.agenda_blocks (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.agenda_clinics(id) on delete cascade,
  scope public.agenda_block_scope not null,
  kind public.agenda_block_kind not null default 'bloqueio',
  dentist_id uuid references public.agenda_dentists(id) on delete cascade,
  chair_id uuid references public.agenda_chairs(id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  reason text not null,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  check (ends_at > starts_at),
  check (
    (scope = 'clinic' and dentist_id is null and chair_id is null) or
    (scope = 'dentist' and dentist_id is not null) or
    (scope = 'chair' and chair_id is not null)
  )
);

-- 7. Agendamentos (com restrição GiST dupla: dentista + cadeira)
create table if not exists public.agenda_appointments (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.agenda_clinics(id) on delete cascade,
  patient_id uuid not null,
  dentist_id uuid not null references public.agenda_dentists(id),
  chair_id uuid not null references public.agenda_chairs(id),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  procedure text not null,
  kind public.agenda_appt_kind not null default 'consulta',
  status public.agenda_appt_status not null default 'agendado',
  is_overbook boolean not null default false,
  overbook_reason text,
  overbook_authorized_by uuid references auth.users(id),
  reception_notes text,
  clinical_notes text,
  source text not null default 'clinic',
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at),
  check (not is_overbook or length(trim(coalesce(overbook_reason, ''))) > 0),

  -- Impede conflito na agenda do DENTISTA (salvo cancelado/faltou ou encaixe autorizado)
  exclude using gist (
    dentist_id with =,
    tstzrange(starts_at, ends_at, '[)') with &&
  ) where (status not in ('cancelado', 'faltou') and not is_overbook),

  -- Impede conflito na CADEIRA (salvo cancelado/faltou ou encaixe autorizado)
  exclude using gist (
    chair_id with =,
    tstzrange(starts_at, ends_at, '[)') with &&
  ) where (status not in ('cancelado', 'faltou') and not is_overbook)
);

-- 8. Auditoria automática de agendamentos
create table if not exists public.agenda_appointment_events (
  id bigint generated always as identity primary key,
  clinic_id uuid not null references public.agenda_clinics(id) on delete cascade,
  appointment_id uuid not null references public.agenda_appointments(id) on delete cascade,
  actor_id uuid references auth.users(id),
  action text not null,
  from_status public.agenda_appt_status,
  to_status public.agenda_appt_status,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- 9. Solicitações do paciente (reagendamento / cancelamento) e Lista de Espera
create table if not exists public.agenda_appointment_requests (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.agenda_clinics(id) on delete cascade,
  appointment_id uuid not null references public.agenda_appointments(id) on delete cascade,
  patient_id uuid not null,
  request_type text not null check (request_type in ('reagendar', 'cancelar')),
  preferred_date date,
  preferred_period text,
  note text,
  status text not null default 'pendente' check (status in ('pendente', 'atendida', 'recusada')),
  resolved_by uuid references auth.users(id),
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.agenda_waitlist (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.agenda_clinics(id) on delete cascade,
  patient_id uuid not null,
  dentist_id uuid references public.agenda_dentists(id) on delete set null,
  procedure text not null,
  preferred_period text,
  notes text,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- Funções auxiliares de RBAC (Security Definer)
-- ============================================================================
create or replace function public.agenda_member_of(p_clinic uuid)
returns public.agenda_clinic_members
language sql stable security definer set search_path = public as $$
  select * from public.agenda_clinic_members
  where clinic_id = p_clinic and user_id = auth.uid() and active = true
  limit 1;
$$;

create or replace function public.agenda_can_view_dentist(p_clinic uuid, p_dentist uuid)
returns boolean
language plpgsql stable security definer set search_path = public as $$
declare
  m public.agenda_clinic_members;
  cfg jsonb;
begin
  m := public.agenda_member_of(p_clinic);
  if m.id is null then return false; end if;
  if m.role = 'admin' then return true; end if;
  select settings into cfg from public.agenda_clinics where id = p_clinic;

  if m.role = 'dentist' then
    return m.dentist_id = p_dentist or coalesce((cfg->'dentist'->>'viewOthers')::boolean, false);
  end if;

  if m.role = 'reception' then
    return m.allowed_dentists is null or p_dentist = any(m.allowed_dentists);
  end if;

  return false;
end $$;

create or replace function public.agenda_can_edit_dentist(p_clinic uuid, p_dentist uuid)
returns boolean
language plpgsql stable security definer set search_path = public as $$
declare
  m public.agenda_clinic_members;
  cfg jsonb;
begin
  m := public.agenda_member_of(p_clinic);
  if m.id is null then return false; end if;
  if m.role = 'admin' then return true; end if;
  select settings into cfg from public.agenda_clinics where id = p_clinic;

  if m.role = 'dentist' then
    return m.dentist_id = p_dentist or coalesce((cfg->'dentist'->>'editOthers')::boolean, false);
  end if;

  if m.role = 'reception' then
    return m.allowed_dentists is null or p_dentist = any(m.allowed_dentists);
  end if;

  return false;
end $$;

-- Validação adicional em trigger: cadeira ativa, bloqueios e permissão de encaixe
create or replace function public.agenda_validate_appointment()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  m public.agenda_clinic_members;
  cfg jsonb;
  chair_active boolean;
  has_block boolean;
begin
  select active into chair_active from public.agenda_chairs where id = new.chair_id and clinic_id = new.clinic_id;
  if not coalesce(chair_active, false) then
    raise exception 'A cadeira selecionada está inativa.';
  end if;

  m := public.agenda_member_of(new.clinic_id);
  select settings into cfg from public.agenda_clinics where id = new.clinic_id;

  -- Verifica bloqueios ativos (somente admin pode sobrepor bloqueio/feriado)
  select exists(
    select 1 from public.agenda_blocks b
    where b.clinic_id = new.clinic_id
      and tstzrange(b.starts_at, b.ends_at, '[)') && tstzrange(new.starts_at, new.ends_at, '[)')
      and (
        b.scope = 'clinic'
        or (b.scope = 'dentist' and b.dentist_id = new.dentist_id)
        or (b.scope = 'chair' and b.chair_id = new.chair_id)
      )
  ) into has_block;

  if has_block and (m.id is null or m.role <> 'admin') then
    raise exception 'Horário bloqueado por folga, feriado ou manutenção.';
  end if;

  if new.is_overbook then
    if m.role = 'patient' then
      raise exception 'Pacientes não podem registrar encaixes.';
    end if;
    if m.role = 'reception' and not coalesce((cfg->'reception'->>'overbook')::boolean, true) then
      raise exception 'Recepção sem permissão para encaixe nesta clínica.';
    end if;
    if m.role = 'dentist' and not coalesce((cfg->'dentist'->>'overbook')::boolean, false) then
      raise exception 'Dentista sem permissão para encaixe nesta clínica.';
    end if;
    new.overbook_authorized_by := coalesce(new.overbook_authorized_by, auth.uid());
  end if;

  new.updated_at := now();
  return new;
end $$;

drop trigger if exists trg_agenda_validate_appt on public.agenda_appointments;
create trigger trg_agenda_validate_appt
before insert or update on public.agenda_appointments
for each row execute function public.agenda_validate_appointment();

-- Trigger de auditoria automática
create or replace function public.agenda_audit_appointment()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.agenda_appointment_events (
    clinic_id, appointment_id, actor_id, action, from_status, to_status, payload
  ) values (
    new.clinic_id,
    new.id,
    auth.uid(),
    case when tg_op = 'INSERT' then
      case when new.is_overbook then 'created_overbook' else 'created' end
    else 'updated' end,
    case when tg_op = 'UPDATE' then old.status else null end,
    new.status,
    jsonb_build_object(
      'starts_at', new.starts_at,
      'ends_at', new.ends_at,
      'dentist_id', new.dentist_id,
      'chair_id', new.chair_id,
      'is_overbook', new.is_overbook,
      'overbook_reason', new.overbook_reason
    )
  );
  return new;
end $$;

drop trigger if exists trg_agenda_audit_appt on public.agenda_appointments;
create trigger trg_agenda_audit_appt
after insert or update on public.agenda_appointments
for each row execute function public.agenda_audit_appointment();

-- ============================================================================
-- Row Level Security (RLS) para os 4 papéis
-- ============================================================================
alter table public.agenda_clinics enable row level security;
alter table public.agenda_chairs enable row level security;
alter table public.agenda_dentists enable row level security;
alter table public.agenda_dentist_work_hours enable row level security;
alter table public.agenda_clinic_members enable row level security;
alter table public.agenda_blocks enable row level security;
alter table public.agenda_appointments enable row level security;
alter table public.agenda_appointment_events enable row level security;
alter table public.agenda_appointment_requests enable row level security;
alter table public.agenda_waitlist enable row level security;

create policy clinics_member_read on public.agenda_clinics
  for select using ((public.agenda_member_of(id)).id is not null);
create policy clinics_admin_write on public.agenda_clinics
  for all using ((public.agenda_member_of(id)).role = 'admin')
  with check ((public.agenda_member_of(id)).role = 'admin');

create policy chairs_staff_read on public.agenda_chairs
  for select using ((public.agenda_member_of(clinic_id)).role in ('admin', 'dentist', 'reception'));
create policy chairs_admin_write on public.agenda_chairs
  for all using ((public.agenda_member_of(clinic_id)).role = 'admin')
  with check ((public.agenda_member_of(clinic_id)).role = 'admin');

create policy dentists_member_read on public.agenda_dentists
  for select using ((public.agenda_member_of(clinic_id)).id is not null);
create policy dentists_admin_write on public.agenda_dentists
  for all using ((public.agenda_member_of(clinic_id)).role = 'admin')
  with check ((public.agenda_member_of(clinic_id)).role = 'admin');

create policy appts_staff_or_own_patient_read on public.agenda_appointments
  for select using (
    public.agenda_can_view_dentist(clinic_id, dentist_id)
    or (
      (public.agenda_member_of(clinic_id)).role = 'patient'
      and patient_id = (public.agenda_member_of(clinic_id)).patient_id
    )
  );

create policy appts_staff_insert on public.agenda_appointments
  for insert with check (
    public.agenda_can_edit_dentist(clinic_id, dentist_id)
    or (
      (public.agenda_member_of(clinic_id)).role = 'patient'
      and patient_id = (public.agenda_member_of(clinic_id)).patient_id
      and not is_overbook
    )
  );

create policy appts_staff_update on public.agenda_appointments
  for update using (public.agenda_can_edit_dentist(clinic_id, dentist_id))
  with check (public.agenda_can_edit_dentist(clinic_id, dentist_id));

create policy appts_admin_delete on public.agenda_appointments
  for delete using ((public.agenda_member_of(clinic_id)).role = 'admin');

create policy blocks_staff_read on public.agenda_blocks
  for select using ((public.agenda_member_of(clinic_id)).role in ('admin', 'dentist', 'reception'));

create policy blocks_staff_write on public.agenda_blocks
  for all using (
    (public.agenda_member_of(clinic_id)).role = 'admin'
    or (
      (public.agenda_member_of(clinic_id)).role = 'dentist'
      and scope = 'dentist'
      and dentist_id = (public.agenda_member_of(clinic_id)).dentist_id
    )
    or (
      (public.agenda_member_of(clinic_id)).role = 'reception'
      and scope in ('dentist', 'chair')
    )
  );

create policy requests_patient_or_staff on public.agenda_appointment_requests
  for all using (
    (public.agenda_member_of(clinic_id)).role in ('admin', 'reception')
    or (
      (public.agenda_member_of(clinic_id)).role = 'patient'
      and patient_id = (public.agenda_member_of(clinic_id)).patient_id
    )
  );

create policy waitlist_staff_all on public.agenda_waitlist
  for all using ((public.agenda_member_of(clinic_id)).role in ('admin', 'reception', 'dentist'))
  with check ((public.agenda_member_of(clinic_id)).role in ('admin', 'reception', 'dentist'));

create policy events_admin_read on public.agenda_appointment_events
  for select using ((public.agenda_member_of(clinic_id)).role = 'admin');

-- Visão segura para o Portal do Paciente (sem clinical_notes nem dados internos)
create or replace view public.agenda_patient_my_appointments with (security_invoker = true) as
select
  a.id,
  a.clinic_id,
  a.patient_id,
  a.dentist_id,
  d.name as dentist_name,
  d.specialty as dentist_specialty,
  a.starts_at,
  a.ends_at,
  a.procedure,
  a.status
from public.agenda_appointments a
join public.agenda_dentists d on d.id = a.dentist_id
where a.patient_id = (public.agenda_member_of(a.clinic_id)).patient_id;
