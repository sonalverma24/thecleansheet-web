-- One row per NEW analysis an account starts, so a day's analyses can be capped (src/lib/analysis-cap.ts).
-- 'running' is written before the analysis; it becomes 'done' when an analysis comes back, and is deleted when none does.
create table if not exists public.analysis_usage (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'running' check (status in ('running', 'done')),
  created_at timestamptz not null default now()
);
create index if not exists analysis_usage_user_day on public.analysis_usage (user_id, created_at);

-- Server only: row level security with no policies, and no grants to browser roles.
alter table public.analysis_usage enable row level security;
revoke all on public.analysis_usage from anon, authenticated;
grant select, insert, update, delete on public.analysis_usage to service_role;
