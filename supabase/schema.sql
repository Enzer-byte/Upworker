-- Upwork Proposal Platform Schema (Ebenezer O.)
-- Single-user workspace with strict Row Level Security (auth.uid() = user_id)

create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table if not exists public.knowledge_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('case_study', 'certification', 'brand_experience', 'testimonial')),
  external_id text not null,
  title text not null,
  esp text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, kind, external_id)
);

create table if not exists public.proposals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  job_title text not null,
  job_url text,
  raw_job_text text not null,
  screening_questions_input text,
  job_analysis jsonb not null,
  proof_matches jsonb not null default '[]'::jsonb,
  angles jsonb not null default '[]'::jsonb,
  loom_script jsonb not null default '{}'::jsonb,
  active_angle_index integer not null default 0 check (active_angle_index >= 0 and active_angle_index <= 2),
  outcome_status text not null default 'draft' check (
    outcome_status in ('draft', 'sent', 'viewed', 'interview', 'hired', 'archived')
  ),
  outcome_notes text,
  connects_spent integer check (connects_spent is null or connects_spent >= 0),
  is_boosted boolean not null default false,
  is_demo_mode boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.proposal_revisions (
  id uuid primary key default gen_random_uuid(),
  proposal_id uuid not null references public.proposals(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  angle_index integer not null check (angle_index >= 0 and angle_index <= 2),
  mode text not null check (mode in ('shorter', 'more_technical', 'stronger_hook', 'manual', 'auto_repair')),
  previous_body text not null,
  revised_body text not null,
  lint_report jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists proposals_user_created_idx
  on public.proposals (user_id, created_at desc);

create index if not exists proposals_user_outcome_idx
  on public.proposals (user_id, outcome_status);

create index if not exists proposal_revisions_proposal_idx
  on public.proposal_revisions (proposal_id, created_at desc);

drop trigger if exists knowledge_items_set_updated_at on public.knowledge_items;
create trigger knowledge_items_set_updated_at
  before update on public.knowledge_items
  for each row execute function public.set_updated_at();

drop trigger if exists proposals_set_updated_at on public.proposals;
create trigger proposals_set_updated_at
  before update on public.proposals
  for each row execute function public.set_updated_at();

alter table public.knowledge_items enable row level security;
alter table public.proposals enable row level security;
alter table public.proposal_revisions enable row level security;

create policy "knowledge_items_select_own"
  on public.knowledge_items for select
  using (auth.uid() = user_id);

create policy "knowledge_items_insert_own"
  on public.knowledge_items for insert
  with check (auth.uid() = user_id);

create policy "knowledge_items_update_own"
  on public.knowledge_items for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "knowledge_items_delete_own"
  on public.knowledge_items for delete
  using (auth.uid() = user_id);

create policy "proposals_select_own"
  on public.proposals for select
  using (auth.uid() = user_id);

create policy "proposals_insert_own"
  on public.proposals for insert
  with check (auth.uid() = user_id);

create policy "proposals_update_own"
  on public.proposals for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "proposals_delete_own"
  on public.proposals for delete
  using (auth.uid() = user_id);

create policy "proposal_revisions_select_own"
  on public.proposal_revisions for select
  using (auth.uid() = user_id);

create policy "proposal_revisions_insert_own"
  on public.proposal_revisions for insert
  with check (auth.uid() = user_id);

create policy "proposal_revisions_update_own"
  on public.proposal_revisions for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "proposal_revisions_delete_own"
  on public.proposal_revisions for delete
  using (auth.uid() = user_id);
