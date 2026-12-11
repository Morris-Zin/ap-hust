-- Load-test fixture: 20,000 users (10% Pro) and a full-size 40-question
-- IELTS Reading mock with three long passages, like the real content.
insert into auth.users (id, email)
select ('00000000-0000-4000-a000-' || lpad(to_hex(i), 12, '0'))::uuid, 'lt' || i || '@example.test'
  from generate_series(1, 20000) i
on conflict do nothing;

insert into subscriptions (user_id, plan, status, current_period_end)
select ('00000000-0000-4000-a000-' || lpad(to_hex(i), 12, '0'))::uuid, 'pro', 'active', now() + interval '30 days'
  from generate_series(1, 20000, 10) i
on conflict do nothing;

insert into tests (id, exam_id, title, kind, section, tier, duration_minutes, published, sort) values
  ('00000000-0000-4000-8000-00000000f001', 'ielts', 'Load test: Reading Mock', 'mock', 'reading', 'free', 60, true, 99)
on conflict do nothing;

insert into test_parts (id, test_id, section, sort, title, instructions, passage)
select ('00000000-0000-4000-8000-00000000f1' || lpad(p::text, 2, '0'))::uuid,
       '00000000-0000-4000-8000-00000000f001', 'reading', p, 'Reading Passage ' || p,
       'You should spend about 20 minutes on this passage.',
       repeat('Urban ecology is a growing field that studies how plants, animals and people interact in cities. ', 90)
  from generate_series(1, 3) p
on conflict do nothing;

insert into questions (part_id, number, qtype, prompt, options, answer, explanation)
select ('00000000-0000-4000-8000-00000000f1' || lpad((1 + (n - 1) / 14)::text, 2, '0'))::uuid, n,
       case when n % 3 = 0 then 'gap_fill' else 'mcq' end::question_type,
       'Question ' || n || ': which statement best matches the information in the passage?',
       case when n % 3 = 0 then null else '[{"key":"A","text":"First option"},{"key":"B","text":"Second option"},{"key":"C","text":"Third option"},{"key":"D","text":"Fourth option"}]'::jsonb end,
       case when n % 3 = 0 then '["pollinators"]'::jsonb else '"B"'::jsonb end,
       'The passage states this directly in the relevant paragraph.'
  from generate_series(1, 40) n
on conflict do nothing;
