-- One row per scorecard. Written when the last question is answered, with no email or account yet;
-- completed when the person signs in to see the score. Rows never signed in for are deleted after 7 days.
create table if not exists public.scorecard_leads (
  id uuid primary key default gen_random_uuid(),
  audience text not null check (audience in ('brand', 'shopper')),
  -- The account that signed in for the score. Deleting the account deletes its scorecards.
  user_id uuid references auth.users (id) on delete cascade,
  email text,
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
  call_requested_at timestamptz,
  check (completed_at is null or (email is not null and user_id is not null))
);
create index if not exists scorecard_leads_email on public.scorecard_leads (email, completed_at);
create index if not exists scorecard_leads_user on public.scorecard_leads (user_id, audience, completed_at desc);

-- Server only: row level security with no policies, and no grants to browser roles.
alter table public.scorecard_leads enable row level security;
revoke all on public.scorecard_leads from anon, authenticated;
grant select, insert, update, delete on public.scorecard_leads to service_role;
