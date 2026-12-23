-- One row per scorecard someone starts. Written when they give their details, completed when they finish.
create table if not exists public.scorecard_leads (
  id uuid primary key default gen_random_uuid(),
  audience text not null check (audience in ('brand', 'shopper')),
  email text not null,
  name text,
  brand text,
  product_type text,
  phone text,
  -- Set only when the person ticked the separate box for further emails.
  marketing_consent_at timestamptz,
  source text not null default '',
  answers jsonb,
  area_scores jsonb,
  overall smallint check (overall between 0 and 100),
  tier text,
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  call_requested_at timestamptz
);
create index if not exists scorecard_leads_email on public.scorecard_leads (email, completed_at);

-- Server only: row level security with no policies, and no grants to browser roles.
alter table public.scorecard_leads enable row level security;
revoke all on public.scorecard_leads from anon, authenticated;
grant select, insert, update, delete on public.scorecard_leads to service_role;
