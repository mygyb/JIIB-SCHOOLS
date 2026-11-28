-- SchoolPay integration: payments made through SchoolPay arrive in the bursar's J-SCHOOLS finance by themselves.
-- Run once in the Supabase SQL editor. Safe to run again.

create table if not exists public.jsa_schoolpay_settings (
  school_id text primary key,
  school_code text not null,
  password_enc text not null,          -- encrypted on the server; never sent back to any browser
  webhook_token text not null unique,  -- the secret part of the school's webhook address
  enabled boolean not null default true,
  last_webhook_at timestamptz,
  last_sync_at timestamptz,
  last_error text,
  updated_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Which SchoolPay payment code belongs to which J-SCHOOLS student (filled from the SchoolPay Excel export).
create table if not exists public.jsa_schoolpay_codes (
  school_id text not null,
  payment_code text not null,
  student_id text,
  student_name text,
  class_name text,
  reg_no text,
  updated_at timestamptz not null default now(),
  primary key (school_id, payment_code)
);

-- Every payment SchoolPay reports. One row per SchoolPay receipt number, so nothing is ever counted twice.
create table if not exists public.jsa_schoolpay_payments (
  id uuid primary key default gen_random_uuid(),
  school_id text not null,
  receipt_no text not null,            -- SchoolPay's own receipt number
  payment_code text,
  student_name text,
  amount bigint not null,
  paid_at timestamptz,
  channel text,
  source text not null default 'webhook',   -- webhook | sync
  status text not null default 'unmatched', -- recorded | unmatched | ignored
  fee_payment_id uuid,
  raw jsonb,
  created_at timestamptz not null default now(),
  unique (school_id, receipt_no)
);
create index if not exists jsa_schoolpay_payments_school on public.jsa_schoolpay_payments (school_id, status, created_at desc);

alter table public.jsa_schoolpay_settings enable row level security;
alter table public.jsa_schoolpay_codes enable row level security;
alter table public.jsa_schoolpay_payments enable row level security;
-- No policies on purpose: only the server (service key) can read or write these.
