-- ============================================================================
-- AI Dairy — Single-Table Supabase PostgreSQL Schema
-- Paste this into Supabase Dashboard -> SQL Editor -> New query -> Run
--
-- Keeps ALL application data in ONE single table: public.ai_dairy_accounts
-- (Login credentials/password hashing stay securely inside Supabase Auth's
--  managed auth.users system — NEVER store plaintext passwords in public tables.)
-- ============================================================================

create table if not exists public.ai_dairy_accounts (
  -- Matches the signed-in user's ID from Supabase Auth (auth.users)
  id uuid primary key references auth.users(id) on delete cascade,

  -- Login / profile metadata (1 row per user)
  email text unique not null,
  user_name text not null default '',
  language text not null default 'en-IN',

  -- Entire AI Dairy state stored as one JSON document (1:1 with localStorage):
  -- { todos, reminders, shopping, notes, dumps, messages, activities, settings }
  -- Note: Strip geminiApiKey before saving so private keys stay in the browser.
  app_data jsonb not null default '{
    "todos": [],
    "reminders": [],
    "shopping": [],
    "notes": [],
    "dumps": [],
    "messages": [],
    "activities": [],
    "settings": {}
  }'::jsonb,

  last_login_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Fast email lookup
create index if not exists idx_ai_dairy_accounts_email
  on public.ai_dairy_accounts (email);

-- Auto-update updated_at whenever a row is modified
create or replace function public.handle_ai_dairy_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_ai_dairy_updated_at on public.ai_dairy_accounts;
create trigger trg_ai_dairy_updated_at
  before update on public.ai_dairy_accounts
  for each row execute function public.handle_ai_dairy_updated_at();

-- Auto-create a row in public.ai_dairy_accounts whenever a new user signs up
create or replace function public.handle_new_ai_dairy_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.ai_dairy_accounts (id, email, user_name, last_login_at)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'user_name', ''),
    now()
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_ai_dairy_user();

-- ============================================================================
-- Table Grants & Row Level Security (RLS)
-- Grant table access strictly to signed-in users (RLS enforces row ownership)
-- ============================================================================
grant usage on schema public to authenticated;
grant select, insert, update, delete on table public.ai_dairy_accounts to authenticated;

alter table public.ai_dairy_accounts enable row level security;

drop policy if exists "Users can view own account row" on public.ai_dairy_accounts;
create policy "Users can view own account row"
  on public.ai_dairy_accounts
  for select
  to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "Users can insert own account row" on public.ai_dairy_accounts;
create policy "Users can insert own account row"
  on public.ai_dairy_accounts
  for insert
  to authenticated
  with check ((select auth.uid()) = id);

drop policy if exists "Users can update own account row" on public.ai_dairy_accounts;
create policy "Users can update own account row"
  on public.ai_dairy_accounts
  for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

drop policy if exists "Users can delete own account row" on public.ai_dairy_accounts;
create policy "Users can delete own account row"
  on public.ai_dairy_accounts
  for delete
  to authenticated
  using ((select auth.uid()) = id);
