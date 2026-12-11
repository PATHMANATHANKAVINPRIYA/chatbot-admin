-- Admin + Vendor management (updated model)
-- Run in Supabase SQL Editor.
--
-- Model:
-- - Admin login: Supabase Auth + public.profiles(role='admin')
-- - Vendor login: public.vendors table (email + password_hash), managed by admin
-- - Vendor dashboard uses server-side service role after custom vendor session cookie

-- 1) Admin profiles (for Supabase Auth admin users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  name text,
  role text not null default 'admin' check (role in ('admin', 'vendor')),
  status text not null default 'active' check (status in ('active', 'inactive', 'blocked')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists profiles_role_idx on public.profiles(role);
create index if not exists profiles_status_idx on public.profiles(status);

-- Auto-create profile for Supabase Auth users (admins)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, name, role, status)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'name', ''),
    coalesce(new.raw_user_meta_data ->> 'role', 'admin'),
    coalesce(new.raw_user_meta_data ->> 'status', 'active')
  )
  on conflict (id) do update
    set email = excluded.email,
        name = coalesce(excluded.name, public.profiles.name),
        updated_at = now();
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

alter table public.profiles enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles for select
  to authenticated
  using (auth.uid() = id);

-- Avoid self-referential RLS (causes infinite recursion). Admin reads use service role.

-- 2) Vendors table (custom login credentials, no Supabase Auth)
create table if not exists public.vendors (
  id uuid primary key default gen_random_uuid(),
  name text,
  email text not null unique,
  password_hash text not null,
  status text not null default 'active' check (status in ('active', 'inactive', 'blocked')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists vendors_status_idx on public.vendors(status);
create index if not exists vendors_email_idx on public.vendors(email);

alter table public.vendors enable row level security;

-- No write policies. Admin/vendor apps use SUPABASE_SERVICE_ROLE_KEY server-side.
-- Read policy for chatbot-user guard (anon) to check vendor status.
drop policy if exists "vendors_public_status_read" on public.vendors;
create policy "vendors_public_status_read"
  on public.vendors for select
  to anon
  using (true);

-- 3) Bot settings (chatbot appearance) - public read for widget, server-managed writes
create table if not exists public.bot_settings (
  vendor_id uuid primary key references public.vendors(id) on delete cascade,
  bot_name text not null default 'Support Assistant',
  header_subtitle text not null default 'Usually replies instantly',
  primary_color text not null default '#2563eb',
  position text not null default 'right' check (position in ('left', 'right')),
  welcome_messages text[] not null default array['Hi there! How can I help you today?'],
  quick_replies text[] not null default '{}',
  teaser_message text not null default '',
  updated_at timestamptz not null default now()
);

alter table public.bot_settings enable row level security;

drop policy if exists "bot_settings_public_read" on public.bot_settings;
create policy "bot_settings_public_read"
  on public.bot_settings for select
  to anon
  using (true);

-- 4) Training documents - public read for chatbot-user, server-managed writes
create table if not exists public.training_documents (
  id bigint generated always as identity primary key,
  vendor_id uuid not null references public.vendors(id) on delete cascade,
  title text not null,
  content text not null,
  source text not null default 'text' check (source in ('upload', 'text')),
  file_name text,
  char_count integer generated always as (char_length(content)) stored,
  created_at timestamptz not null default now()
);

create index if not exists training_documents_vendor_id_created_at_idx
  on public.training_documents (vendor_id, created_at desc);

alter table public.training_documents enable row level security;

drop policy if exists "training_documents_public_read" on public.training_documents;
create policy "training_documents_public_read"
  on public.training_documents for select
  to anon
  using (true);

-- 5) Chat leads (from chatbot-user widget)
create table if not exists public.chat_leads (
  id bigint generated always as identity primary key,
  vendor_id uuid not null references public.vendors(id) on delete cascade,
  session_id text not null,
  name text not null,
  contact_type text not null check (contact_type in ('email', 'phone')),
  contact text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (vendor_id, session_id)
);

create index if not exists chat_leads_vendor_id_created_at_idx
  on public.chat_leads (vendor_id, created_at desc);

alter table public.chat_leads enable row level security;

drop policy if exists "chat_leads_public_insert" on public.chat_leads;
create policy "chat_leads_public_insert"
  on public.chat_leads for insert
  to anon
  with check (true);

drop policy if exists "chat_leads_public_update" on public.chat_leads;
create policy "chat_leads_public_update"
  on public.chat_leads for update
  to anon
  using (true)
  with check (true);

-- 6) Make yourself admin (run manually with your Supabase Auth admin email)
-- update public.profiles set role = 'admin', status = 'active' where email = 'you@example.com';

-- 7) AI models (admin-managed). Vendors can select one model.
create table if not exists public.ai_models (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  provider text not null,
  base_url text,
  api_key text not null,
  model_id text not null,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists ai_models_active_sort_idx on public.ai_models (is_active, sort_order, created_at);

alter table public.ai_models enable row level security;
-- No public policies (contains API keys). Admin/vendor server code uses service role.

-- 8) Vendor selected models (many). If none selected, chatbot uses active models by admin sort order.
create table if not exists public.vendor_ai_models (
  vendor_id uuid not null references public.vendors(id) on delete cascade,
  ai_model_id uuid not null references public.ai_models(id) on delete cascade,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  primary key (vendor_id, ai_model_id)
);

create index if not exists vendor_ai_models_vendor_sort_idx on public.vendor_ai_models (vendor_id, sort_order, created_at);
alter table public.vendor_ai_models enable row level security;
-- No public policies. Server-side service role reads/writes.

-- Legacy single-select column (optional). New code uses vendor_ai_models.
alter table public.vendors add column if not exists ai_model_id uuid references public.ai_models(id) on delete set null;
create index if not exists vendors_ai_model_id_idx on public.vendors(ai_model_id);



-- 9) Appearance extensions (run on existing installs)
alter table public.bot_settings add column if not exists secondary_color text not null default '#00ac54';
alter table public.bot_settings add column if not exists color_mode text not null default 'gradient';
alter table public.bot_settings add column if not exists allowed_domains text[] not null default '{}';

-- 10) More appearance options
alter table public.bot_settings add column if not exists launcher_icon text not null default 'chat';
alter table public.bot_settings add column if not exists send_button_color text not null default '#2563eb';
alter table public.bot_settings add column if not exists use_brand_color_for_send_button boolean not null default true;
alter table public.bot_settings add column if not exists show_call_icon boolean not null default false;
alter table public.bot_settings add column if not exists support_phone text not null default '';

-- 11) Brand icon
alter table public.bot_settings add column if not exists brand_icon_url text not null default '';

-- 12) Vendor block reason
alter table public.vendors add column if not exists blocked_reason text;
