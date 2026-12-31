-- StrideStyle Supabase (PostgreSQL) schema.
-- Holds all user, order, payment, address, settings and OTP data (ACID).
-- Product catalog lives in MongoDB. Run in the Supabase SQL editor.

create extension if not exists "pgcrypto";

-- Customer profile. Authentication is handled by the Fastify server
-- (argon2 passwords, server-issued JWT access + refresh tokens). No Supabase Auth.
create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  name text not null default '',
  email text not null unique,
  phone text not null default '',
  password_hash text,
  auth_provider text not null default 'password'
    check (auth_provider in ('password', 'google')),
  google_sub text unique,
  is_verified boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists profiles_email_idx on public.profiles (lower(email));

create table if not exists public.addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  full_name text not null,
  address_line1 text not null,
  address_line2 text,
  city text not null,
  state text not null,
  pincode text not null,
  country text not null default 'India',
  phone text not null,
  type text not null default 'home' check (type in ('home','work','other')),
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists addresses_user_idx on public.addresses(user_id);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text unique not null,
  user_id uuid references public.profiles(id) on delete set null,
  subtotal numeric(12,2) not null default 0,
  delivery_fee numeric(12,2) not null default 0,
  discount_amount numeric(12,2) not null default 0,
  total_amount numeric(12,2) not null default 0,
  coupon_code text,
  order_status text not null default 'placed'
    check (order_status in ('placed','packed','shipped','delivered','cancelled','returned')),
  payment_method text not null default 'cod',
  payment_status text not null default 'pending'
    check (payment_status in ('pending','paid','failed','refunded')),
  shipping_address jsonb not null,
  billing_address jsonb,
  shipping_address_id uuid,
  billing_address_id uuid,
  tracking_number text,
  internal_notes jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists orders_user_idx on public.orders(user_id);
create index if not exists orders_created_idx on public.orders(created_at desc);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id text not null,
  variant_id text not null,
  sku text not null,
  product_name text not null,
  variant_name text not null default '',
  size text not null,
  image text not null default '',
  quantity integer not null check (quantity > 0),
  price numeric(12,2) not null,
  created_at timestamptz not null default now()
);
create index if not exists order_items_order_idx on public.order_items(order_id);

create table if not exists public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  status text not null,
  note text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists order_history_order_idx on public.order_status_history(order_id);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  provider text not null default 'cod',
  provider_order_id text,
  provider_payment_id text,
  amount numeric(12,2) not null,
  currency text not null default 'INR',
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists payments_order_idx on public.payments(order_id);

create table if not exists public.store_settings (
  id integer primary key default 1 check (id = 1),
  store_name text not null default 'Stride Style',
  store_tagline text not null default '',
  logo_url text not null default '',
  contact_email text not null default 'support@stridestyle.in',
  contact_phone text not null default '',
  gst_number text not null default '',
  address text not null default '',
  city text not null default '',
  state text not null default '',
  pincode text not null default '',
  free_delivery_threshold numeric(12,2) not null default 1499,
  flat_shipping_fee numeric(12,2) not null default 99,
  estimated_delivery_days text not null default '3-5 days',
  enable_cod boolean not null default true,
  enable_upi boolean not null default true,
  enable_card boolean not null default true,
  enable_netbanking boolean not null default true,
  low_stock_threshold integer not null default 5,
  email_on_new_order boolean not null default true,
  email_on_low_stock boolean not null default true,
  daily_summary_email boolean not null default false,
  updated_at timestamptz not null default now()
);
insert into public.store_settings (id) values (1) on conflict (id) do nothing;

create table if not exists public.favorites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  product_id text not null,
  created_at timestamptz not null default now(),
  unique (user_id, product_id)
);

-- Server-issued refresh tokens (opaque, stored hashed).
create table if not exists public.customer_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);
create index if not exists customer_sessions_user_idx on public.customer_sessions(user_id);
create index if not exists customer_sessions_expires_idx on public.customer_sessions(expires_at);

-- Email OTP codes (hashed). Moved from Mongo to Supabase.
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

-- Server uses the service-role key, which bypasses RLS. Enable RLS so anon
-- clients cannot read or write these tables directly.
alter table public.profiles enable row level security;
alter table public.addresses enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_status_history enable row level security;
alter table public.payments enable row level security;
alter table public.store_settings enable row level security;
alter table public.favorites enable row level security;
alter table public.customer_sessions enable row level security;
alter table public.otp_codes enable row level security;
