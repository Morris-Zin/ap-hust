-- Catalogue and a small set of ORIGINAL sample content (written for AP Hust,
-- following the official formats). Never paste copyrighted exam material here.

insert into exams (id, name, description, sort) values
  ('ielts', 'IELTS Academic', 'Listening, Reading, Writing and Speaking, scored in bands from 0 to 9.', 1),
  ('sat',   'Digital SAT',    'Reading and Writing plus Math, scored from 400 to 1600.', 2),
  ('hsk',   'HSK 4',          'Chinese proficiency: Listening, Reading and Writing, scored out of 300.', 3);

insert into exam_sections (exam_id, slug, name, duration_minutes, sort) values
  ('ielts', 'listening',       'Listening',          30, 1),
  ('ielts', 'reading',         'Reading',            60, 2),
  ('ielts', 'writing',         'Writing',            60, 3),
  ('ielts', 'speaking',        'Speaking',           14, 4),
  ('sat',   'reading_writing', 'Reading and Writing', 64, 1),
  ('sat',   'math',            'Math',               70, 2),
  ('hsk',   'listening',       'Listening',          30, 1),
  ('hsk',   'reading',         'Reading',            40, 2),
  ('hsk',   'writing',         'Writing',            25, 3);

-- ---------------------------------------------------------------- IELTS Reading practice (free)
insert into tests (id, exam_id, title, kind, section, tier, duration_minutes, published, sort) values
  ('00000000-0000-4000-8000-000000000101', 'ielts', 'Reading Practice 1: Bees on the Rooftops', 'practice', 'reading', 'free', 20, true, 1);

insert into test_parts (id, test_id, section, sort, title, instructions, passage) values
  ('00000000-0000-4000-8000-000000000111', '00000000-0000-4000-8000-000000000101', 'reading', 1,
   'Reading Passage 1',
   'You should spend about 20 minutes on Questions 1–10, which are based on the passage below.',
$$## Bees on the Rooftops

**A** Twenty years ago, the idea of keeping honeybees in the middle of a large city would have struck most people as eccentric. Today, hives sit on the roofs of office towers, hotels and libraries in cities from London to Tokyo. Supporters describe urban beekeeping as a simple way to reconnect city dwellers with nature, and many companies now advertise their rooftop hives in annual sustainability reports.

**B** The appeal is partly practical. Cities are often warmer than the surrounding countryside, which can extend the foraging season, and parks, gardens and street trees offer a surprising variety of flowers. Some city beekeepers report honey yields per hive that are higher than those of their rural neighbours, where large fields of a single crop may flower for only a few weeks each year.

**C** However, ecologists have begun to question whether the trend is as beneficial as it appears. Honeybees are only one of hundreds of bee species, and most wild bees live alone rather than in colonies. A single honeybee hive can contain tens of thousands of workers, all competing for the same nectar and pollen as wild species. A study of one European capital found that, as the number of hives rose, the amount of food available per bee fell sharply, and the researchers warned that wild pollinators could be pushed out.

**D** Disease is a second concern. Densely packed hives make it easier for parasites and viruses to spread, both among honeybees and, some evidence suggests, to wild bees visiting the same flowers. Because many urban hives are managed by enthusiastic beginners, problems may go unnoticed until they are severe.

**E** None of this means that city beekeeping should be banned. Instead, many experts now argue that the priority should be planting rather than placing hives. Adding flowering plants to roofs, balconies and verges benefits every pollinator, while new hives benefit only one. A few cities have already introduced registration schemes so that the number of hives in each district can be monitored and, if necessary, limited.$$);

insert into questions (part_id, number, qtype, prompt, options, answer, explanation) values
  ('00000000-0000-4000-8000-000000000111', 1, 'tfng',
   'Urban beekeeping was already a common practice twenty years ago.',
   null, '"FALSE"', 'Paragraph A says the idea "would have struck most people as eccentric" twenty years ago.'),
  ('00000000-0000-4000-8000-000000000111', 2, 'tfng',
   'Some companies mention their rooftop hives in sustainability reports.',
   null, '"TRUE"', 'Paragraph A: "many companies now advertise their rooftop hives in annual sustainability reports".'),
  ('00000000-0000-4000-8000-000000000111', 3, 'tfng',
   'Honey produced in cities tastes better than honey produced in the countryside.',
   null, '"NOT GIVEN"', 'Paragraph B compares yields, not taste.'),
  ('00000000-0000-4000-8000-000000000111', 4, 'tfng',
   'Most wild bee species live in large colonies.',
   null, '"FALSE"', 'Paragraph C: "most wild bees live alone rather than in colonies".'),
  ('00000000-0000-4000-8000-000000000111', 5, 'mcq',
   'According to paragraph B, why can city bees sometimes produce more honey?',
   '[{"key":"A","text":"City beekeepers use more modern equipment."},{"key":"B","text":"Cities offer warmer conditions and a wider variety of flowers."},{"key":"C","text":"Rural hives are often damaged by farm machinery."},{"key":"D","text":"City bees are a more productive species."}]',
   '"B"', 'Paragraph B mentions warmer temperatures and "a surprising variety of flowers".'),
  ('00000000-0000-4000-8000-000000000111', 6, 'mcq',
   'What did the study of one European capital find?',
   '[{"key":"A","text":"Wild bees had disappeared completely from the city."},{"key":"B","text":"More hives meant less food for each bee."},{"key":"C","text":"Honeybees preferred different flowers from wild bees."},{"key":"D","text":"Rooftop hives produced less honey each year."}]',
   '"B"', 'Paragraph C: "as the number of hives rose, the amount of food available per bee fell sharply".'),
  ('00000000-0000-4000-8000-000000000111', 7, 'mcq',
   'What is the writer''s main point in paragraph E?',
   '[{"key":"A","text":"Urban beekeeping should be made illegal."},{"key":"B","text":"Beginners should not be allowed to keep bees."},{"key":"C","text":"Providing more flowers is more useful than adding hives."},{"key":"D","text":"Every district should have the same number of hives."}]',
   '"C"', 'Paragraph E: "the priority should be planting rather than placing hives".'),
  ('00000000-0000-4000-8000-000000000111', 8, 'gap_fill',
   'In the countryside, large fields of a single crop may flower for only a few ________ each year.',
   null, '["weeks"]', 'Paragraph B.'),
  ('00000000-0000-4000-8000-000000000111', 9, 'gap_fill',
   'Densely packed hives help ________ and viruses to spread.',
   null, '["parasites"]', 'Paragraph D.'),
  ('00000000-0000-4000-8000-000000000111', 10, 'gap_fill',
   'Some cities have introduced ________ schemes to monitor the number of hives.',
   null, '["registration"]', 'Paragraph E.');

-- ---------------------------------------------------------------- IELTS Writing Task 2 practice (free)
insert into tests (id, exam_id, title, kind, section, tier, duration_minutes, published, sort) values
  ('00000000-0000-4000-8000-000000000201', 'ielts', 'Writing Task 2: Working from Home', 'practice', 'writing', 'free', 40, true, 2);

insert into test_parts (id, test_id, section, sort, title, instructions) values
  ('00000000-0000-4000-8000-000000000211', '00000000-0000-4000-8000-000000000201', 'writing', 1,
   'Writing Task 2',
   'You should spend about 40 minutes on this task. Write at least 250 words.');

insert into questions (part_id, number, qtype, prompt, min_words, points) values
  ('00000000-0000-4000-8000-000000000211', 1, 'essay',
   'Many companies now allow employees to work from home for some or all of the week. Do the advantages of this trend outweigh the disadvantages?

Give reasons for your answer and include any relevant examples from your own knowledge or experience.',
   250, 9);

-- ---------------------------------------------------------------- Burmese (my) labels
-- Draft translations: have a native speaker review before launch.
update exams set i18n = '{"my": {"description": "နားထောင်ခြင်း၊ စာဖတ်ခြင်း၊ စာရေးခြင်းနှင့် စကားပြောခြင်း။ အဆင့် (band) ၀ မှ ၉ အထိ အမှတ်ပေးသည်။"}}' where id = 'ielts';
update exams set i18n = '{"my": {"description": "စာဖတ်ခြင်းနှင့် စာရေးခြင်း၊ သင်္ချာ။ အမှတ် ၄၀၀ မှ ၁၆၀၀ အထိ။"}}' where id = 'sat';
update exams set i18n = '{"my": {"description": "တရုတ်ဘာသာ ကျွမ်းကျင်မှု - နားထောင်ခြင်း၊ စာဖတ်ခြင်းနှင့် စာရေးခြင်း။ အမှတ် ၃၀၀ ပြည့်။"}}' where id = 'hsk';
update exam_sections set i18n = '{"my": {"name": "နားထောင်ခြင်း"}}' where slug = 'listening';
update exam_sections set i18n = '{"my": {"name": "စာဖတ်ခြင်း"}}' where slug = 'reading';
update exam_sections set i18n = '{"my": {"name": "စာရေးခြင်း"}}' where slug = 'writing';
update exam_sections set i18n = '{"my": {"name": "စကားပြောခြင်း"}}' where slug = 'speaking';
update exam_sections set i18n = '{"my": {"name": "စာဖတ်ခြင်းနှင့် စာရေးခြင်း"}}' where slug = 'reading_writing';
update exam_sections set i18n = '{"my": {"name": "သင်္ချာ"}}' where slug = 'math';
