-- Run this in the Supabase SQL editor to migrate an existing database.
-- Safe to run multiple times (uses IF NOT EXISTS / IF EXISTS guards).

-- profiles: drop Supabase Auth dependency, add server-auth columns
alter table public.profiles drop constraint if exists profiles_id_fkey;
alter table public.profiles alter column id set default gen_random_uuid();
alter table public.profiles add column if not exists password_hash text;
alter table public.profiles add column if not exists auth_provider text not null default 'password';
alter table public.profiles add column if not exists google_sub text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_auth_provider_check') then
    alter table public.profiles add constraint profiles_auth_provider_check
      check (auth_provider in ('password','google'));
  end if;
end $$;
create unique index if not exists profiles_google_sub_idx on public.profiles(google_sub);
create index if not exists profiles_email_lower_idx on public.profiles (lower(email));

-- addresses / orders / favorites: re-point FKs to profiles (best effort)
-- (existing rows already reference auth.users ids which equal profile ids)

-- customer sessions
create table if not exists public.customer_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);
create index if not exists customer_sessions_user_idx on public.customer_sessions(user_id);

-- otp codes
create table if not exists public.otp_codes (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  purpose text not null check (purpose in ('signup','login','reset')),
  code_hash text not null,
  expires_at timestamptz not null,
  attempts integer not null default 0,
  last_sent_at timestamptz not null default now(),
  send_count integer not null default 1,
  window_started_at timestamptz not null default now(),
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists otp_codes_email_purpose_idx on public.otp_codes (lower(email), purpose);

alter table public.customer_sessions enable row level security;
alter table public.otp_codes enable row level security;
