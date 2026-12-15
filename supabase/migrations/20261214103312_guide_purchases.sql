-- Who bought which paid guide. One row per Razorpay order, created by the server for a signed-in account.
create table if not exists public.guide_purchases (
  razorpay_order_id text primary key,
  razorpay_payment_id text unique,
  -- Kept as a sales record if the account is deleted.
  user_id uuid references auth.users(id) on delete set null,
  email text,
  guide_slug text not null,
  amount integer not null check (amount > 0), -- paise
  currency text not null default 'INR',
  status text not null default 'created' check (status in ('created', 'paid', 'refunded')),
  livemode boolean not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists guide_purchases_user_guide on public.guide_purchases (user_id, guide_slug);

-- Server only: row level security with no policies, and no grants to browser roles.
alter table public.guide_purchases enable row level security;
revoke all on public.guide_purchases from anon, authenticated;
grant select, insert, update on public.guide_purchases to service_role;

-- Private bucket for the PDFs. No storage policies, so only the server key can read it.
insert into storage.buckets (id, name, public, allowed_mime_types)
values ('paid-guides', 'paid-guides', false, array['application/pdf'])
on conflict (id) do update set public = false;
