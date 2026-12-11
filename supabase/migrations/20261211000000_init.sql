-- AP Hust core schema.
-- Locales: 'en' and 'my' (Burmese). Exam questions stay in the exam's own
-- language; names, descriptions, explanations and AI feedback are localised.
-- The Rust core connects with a privileged role and enforces access itself.
-- RLS is enabled on every table as a second line of defence, so the
-- public anon/authenticated roles can only read what they should.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- enums
create type plan as enum ('free', 'pro');
create type test_kind as enum ('mock', 'practice');
create type question_type as enum (
  'mcq', 'multi_select', 'tfng', 'ynng', 'gap_fill',
  'short_answer', 'matching', 'essay', 'speaking'
);
create type attempt_status as enum ('in_progress', 'submitted', 'graded');

-- ---------------------------------------------------------------- users
create table profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  display_name  text,
  target_exam   text,
  target_band   double precision,
  locale        text not null default 'en' check (locale in ('en', 'my')),  -- UI + feedback language
  created_at    timestamptz not null default now()
);

-- Create a profile row for every new auth user.
create function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();

-- ---------------------------------------------------------------- catalogue
create table exams (
  id           text primary key,             -- 'ielts' | 'sat' | 'hsk'
  name         text not null,
  description  text not null,
  i18n         jsonb not null default '{}',   -- {"my": {"name": "...", "description": "..."}}
  sort         smallint not null default 0
);

create table exam_sections (
  exam_id          text not null references exams (id) on delete cascade,
  slug             text not null,
  name             text not null,
  i18n             jsonb not null default '{}',   -- {"my": {"name": "..."}}
  duration_minutes smallint not null,
  sort             smallint not null default 0,
  primary key (exam_id, slug)
);

create table tests (
  id               uuid primary key default gen_random_uuid(),
  exam_id          text not null references exams (id) on delete cascade,
  title            text not null,
  kind             test_kind not null,
  section          text,                     -- null = full mock (all sections)
  tier             plan not null default 'pro',
  duration_minutes smallint not null,
  published        boolean not null default false,
  sort             integer not null default 0,
  created_at       timestamptz not null default now(),
  foreign key (exam_id, section) references exam_sections (exam_id, slug)
);
create index tests_exam_idx on tests (exam_id, published, sort);

create table test_parts (
  id            uuid primary key default gen_random_uuid(),
  test_id       uuid not null references tests (id) on delete cascade,
  section       text not null,
  sort          smallint not null,
  title         text not null,
  instructions  text not null default '',
  passage       text,                        -- markdown
  audio_url     text,
  transcript    text,                        -- listening script (TTS fallback, results review)
  groups        jsonb,                       -- [{from, to, instructions, options}] shared instructions/option banks
  unique (test_id, sort)
);

create table questions (
  id           uuid primary key default gen_random_uuid(),
  part_id      uuid not null references test_parts (id) on delete cascade,
  number       smallint not null,            -- question number shown to the candidate
  qtype        question_type not null,
  prompt       text not null,
  options      jsonb,                        -- [{key, text}]
  answer       jsonb,                        -- never sent before submission
  explanation  text,
  explanation_i18n jsonb not null default '{}',   -- {"my": "..."}; exam text itself stays in the exam's language
  min_words    smallint,
  max_words    smallint,
  points       smallint not null default 1,
  unique (part_id, number)
);
create index questions_part_idx on questions (part_id, number);

-- ---------------------------------------------------------------- attempts
create table attempts (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users (id) on delete cascade,
  test_id       uuid not null references tests (id) on delete cascade,
  status        attempt_status not null default 'in_progress',
  answers       jsonb not null default '{}',  -- question_id -> response (autosave)
  started_at    timestamptz not null default now(),
  expires_at    timestamptz not null,
  submitted_at  timestamptz,
  raw           real not null default 0,
  max           real not null default 0,
  band          double precision,             -- IELTS band, SAT total, or HSK total
  sections      jsonb not null default '[]',  -- [{section, raw, max, band}]
  results       jsonb not null default '[]'   -- per-question results after grading
);
create index attempts_user_idx on attempts (user_id, started_at desc);
create index attempts_user_test_idx on attempts (user_id, test_id) where status <> 'in_progress';
-- At most one open attempt per user and test.
create unique index attempts_one_open_idx on attempts (user_id, test_id) where status = 'in_progress';

-- ---------------------------------------------------------------- billing
create table subscriptions (
  user_id                 uuid primary key references auth.users (id) on delete cascade,
  stripe_customer_id      text unique,
  stripe_subscription_id  text unique,
  plan                    plan not null default 'free',
  status                  text,               -- stripe status: active, trialing, past_due, canceled...
  price_id                text,
  current_period_end      timestamptz,
  cancel_at_period_end    boolean not null default false,
  updated_at              timestamptz not null default now()
);

-- Stripe event ids already processed (webhook idempotency).
create table stripe_events (
  id           text primary key,
  received_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------- RLS
alter table profiles       enable row level security;
alter table exams          enable row level security;
alter table exam_sections  enable row level security;
alter table tests          enable row level security;
alter table test_parts     enable row level security;
alter table questions      enable row level security;
alter table attempts       enable row level security;
alter table subscriptions  enable row level security;
alter table stripe_events  enable row level security;

create policy "own profile read"   on profiles for select using (auth.uid() = id);
create policy "own profile update" on profiles for update using (auth.uid() = id);
create policy "catalogue read"     on exams         for select using (true);
create policy "sections read"      on exam_sections for select using (true);
create policy "published tests"    on tests         for select using (published);
create policy "own attempts read"  on attempts      for select using (auth.uid() = user_id);
create policy "own subscription"   on subscriptions for select using (auth.uid() = user_id);
-- test_parts and questions (which hold answers) have no client policies:
-- only the core can read them.
