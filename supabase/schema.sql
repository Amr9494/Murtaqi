-- =====================================================================
--  مُرْتَقٍ (Murtaqi) — Supabase schema
--  شغّل الملف ده كله مرة واحدة في: Supabase Dashboard → SQL Editor → New query → Run
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- 1) الحسابات (Profiles)
--    role:  owner  = صاحب التطبيق (أنت)  | teacher = مدرس | family = أسرة/ولي أمر
--    status: أي حساب جديد بيبدأ pending لحد ما حد يوافق عليه
--      • المدرس: الـ owner بس اللي يوافق عليه
--      • الأسرة: الـ owner أو المدرس اللي كوده اتكتب في التسجيل (requested_teacher_id)
--    الحسابات بتتعمل من السيرفر بس (api/login.js) — التسجيل المفتوح في Supabase مقفول
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id                    uuid primary key references auth.users on delete cascade,
  username              text not null,
  display_name          text not null,
  role                  text not null default 'family' check (role in ('owner','teacher','family')),
  status                text not null default 'pending' check (status in ('pending','active','rejected')),
  requested_teacher_id  uuid references public.profiles on delete set null,
  parent_pin            text,
  created_at            timestamptz not null default now()
);
create unique index if not exists profiles_username_key on public.profiles (lower(username));

-- بيتعمل profile تلقائي مع كل تسجيل جديد
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare r text := coalesce(new.raw_user_meta_data->>'role', 'family');
begin
  if r not in ('teacher','family') then r := 'family'; end if;
  insert into public.profiles (id, username, display_name, role, status, requested_teacher_id)
  values (
    new.id,
    lower(trim(new.raw_user_meta_data->>'username')),
    coalesce(nullif(trim(new.raw_user_meta_data->>'display_name'),''), trim(new.raw_user_meta_data->>'username')),
    r,
    'pending',
    case when r = 'family' then nullif(new.raw_user_meta_data->>'teacher_id','')::uuid else null end
  );
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- دوال مساعدة
create or replace function public.is_owner()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'owner');
$$;

create or replace function public.is_active_teacher(uid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = uid and role in ('teacher','owner') and status = 'active');
$$;

create or replace function public.is_active_user()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and status = 'active');
$$;

-- ممنوع حد يغيّر الـ role أو الـ status أو المدرس بتاعه غير الـ owner
create or replace function public.protect_profile()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_owner() and coalesce(current_setting('murtaqi.bypass', true), '') <> 'on' then
    new.role := old.role;
    new.status := old.status;
    new.username := old.username;
    new.requested_teacher_id := old.requested_teacher_id;
  end if;
  if new.requested_teacher_id is not null and new.requested_teacher_id is distinct from old.requested_teacher_id
     and not public.is_active_teacher(new.requested_teacher_id) then
    raise exception 'teacher_not_active';
  end if;
  return new;
end $$;

drop trigger if exists protect_profile on public.profiles;
create trigger protect_profile before update on public.profiles
  for each row execute function public.protect_profile();

-- الموافقة على أسرة (الـ owner أو المدرس اللي الأسرة اختارته)
create or replace function public.approve_family(p_family uuid, p_accept boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not (
    public.is_owner()
    or (public.is_active_teacher(auth.uid())
        and exists (select 1 from profiles where id = p_family and role = 'family' and requested_teacher_id = auth.uid()))
  ) then
    raise exception 'not_allowed';
  end if;
  perform set_config('murtaqi.bypass', 'on', true);
  update profiles set status = case when p_accept then 'active' else 'rejected' end where id = p_family and role = 'family';
  perform set_config('murtaqi.bypass', 'off', true);
end $$;

-- ---------------------------------------------------------------------
-- 1-ب) كود كل مدرس — الأسرة بتكتبه مرة واحدة وهي بتعمل الحساب
--      محدش يشوف الكود غير المدرس نفسه والـ owner
-- ---------------------------------------------------------------------
create table if not exists public.teacher_codes (
  teacher_id  uuid primary key references public.profiles on delete cascade,
  code        text not null,
  updated_at  timestamptz not null default now()
);
create unique index if not exists teacher_codes_code_key on public.teacher_codes (upper(code));

create or replace function public.random_code()
returns text language sql volatile as $$
  select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1), '')
  from generate_series(1, 6);
$$;

-- أول ما المدرس يتقبل بيتعمله كود تلقائي
create or replace function public.ensure_teacher_code()
returns trigger language plpgsql security definer set search_path = public as $$
declare c text;
begin
  if new.role in ('teacher','owner') and new.status = 'active'
     and not exists (select 1 from teacher_codes where teacher_id = new.id) then
    loop
      c := public.random_code();
      exit when not exists (select 1 from teacher_codes where upper(code) = c);
    end loop;
    insert into teacher_codes (teacher_id, code) values (new.id, c);
  end if;
  return new;
end $$;

drop trigger if exists ensure_teacher_code on public.profiles;
create trigger ensure_teacher_code after insert or update of status, role on public.profiles
  for each row execute function public.ensure_teacher_code();

-- المدرس (أو الـ owner) يغيّر الكود
create or replace function public.regenerate_teacher_code(p_teacher uuid)
returns text language plpgsql security definer set search_path = public as $$
declare c text;
begin
  if not (public.is_owner() or (p_teacher = auth.uid() and public.is_active_teacher(auth.uid()))) then
    raise exception 'not_allowed';
  end if;
  loop
    c := public.random_code();
    exit when not exists (select 1 from teacher_codes where upper(code) = c);
  end loop;
  insert into teacher_codes (teacher_id, code, updated_at) values (p_teacher, c, now())
  on conflict (teacher_id) do update set code = excluded.code, updated_at = now();
  return c;
end $$;

-- ---------------------------------------------------------------------
-- 2) الطلاب (Learners) — كل أسرة ممكن يكون عندها أكتر من طفل
-- ---------------------------------------------------------------------
create table if not exists public.learners (
  id          uuid primary key default gen_random_uuid(),
  family_id   uuid not null references public.profiles on delete cascade,
  teacher_id  uuid references public.profiles on delete set null,
  name        text not null,
  avatar      text not null default 'hero-0-0',
  world       text not null default 'space',
  juz_worlds  jsonb not null default '{}'::jsonb,
  direction   text not null default 'desc' check (direction in ('desc','asc')),
  status      text not null default 'pending' check (status in ('pending','active')),
  created_at  timestamptz not null default now()
);
create index if not exists learners_family_idx on public.learners(family_id);
create index if not exists learners_teacher_idx on public.learners(teacher_id);

create or replace function public.can_view_learner(lid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_owner() or exists (
    select 1 from learners l where l.id = lid and (l.family_id = auth.uid() or l.teacher_id = auth.uid())
  );
$$;

create or replace function public.can_teach_learner(lid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_owner() or exists (
    select 1 from learners l where l.id = lid and l.teacher_id = auth.uid() and l.status = 'active'
  );
$$;

-- حماية: الأسرة ما تقدرش تقبل نفسها، والمدرس ما يقدرش يغيّر بيانات الطفل
create or replace function public.protect_learner()
returns trigger language plpgsql security definer set search_path = public as $$
declare s text;
begin
  if new.teacher_id is not null and not public.is_active_teacher(new.teacher_id) then
    raise exception 'teacher_not_active';
  end if;
  if auth.uid() is null or public.is_owner() or current_setting('murtaqi.bypass', true) = 'on' then
    return new;
  end if;
  -- لو الطفل رايح لنفس المدرس اللي وافق على الأسرة، بيتقبل على طول
  if tg_op = 'INSERT' then
    new.family_id := auth.uid();
    new.status := case when new.teacher_id is not null and exists (
      select 1 from profiles where id = auth.uid() and status = 'active' and requested_teacher_id = new.teacher_id
    ) then 'active' else 'pending' end;
    return new;
  end if;
  if old.family_id = auth.uid() then
    new.family_id := old.family_id;
    if new.teacher_id is distinct from old.teacher_id then
      new.status := case when new.teacher_id is not null and exists (
        select 1 from profiles where id = auth.uid() and status = 'active' and requested_teacher_id = new.teacher_id
      ) then 'active' else 'pending' end;
    else
      new.status := old.status;
    end if;
  elsif old.teacher_id = auth.uid() then
    s := new.status;
    new := old;
    new.status := s;
  end if;
  return new;
end $$;

drop trigger if exists protect_learner on public.learners;
create trigger protect_learner before insert or update on public.learners
  for each row execute function public.protect_learner();

-- المدرس يقبل أو يرفض طالب جديد
create or replace function public.teacher_respond(p_learner uuid, p_accept boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from learners where id = p_learner and (teacher_id = auth.uid() or public.is_owner())) then
    raise exception 'not_allowed';
  end if;
  perform set_config('murtaqi.bypass', 'on', true);
  if p_accept then
    update learners set status = 'active' where id = p_learner;
  else
    update learners set teacher_id = null, status = 'pending' where id = p_learner;
  end if;
  perform set_config('murtaqi.bypass', 'off', true);
end $$;

-- ---------------------------------------------------------------------
-- 3) الحلقات/التسميع (Sessions) — المدرس بيسجّل، الأسرة بتشوف
-- ---------------------------------------------------------------------
create table if not exists public.sessions (
  id                uuid primary key default gen_random_uuid(),
  learner_id        uuid not null references public.learners on delete cascade,
  teacher_id        uuid references public.profiles on delete set null default auth.uid(),
  session_date      date not null default current_date,
  kind              text not null check (kind in ('new','review')),
  surah             int  not null check (surah between 1 and 114),
  from_ayah         int  not null check (from_ayah >= 1),
  to_ayah           int  not null check (to_ayah >= from_ayah),
  score             int  check (score between 0 and 10),
  mistakes          int  not null default 0 check (mistakes >= 0),
  tajweed_mistakes  int  not null default 0 check (tajweed_mistakes >= 0),
  teacher_note      text,
  created_at        timestamptz not null default now()
);
create index if not exists sessions_learner_idx on public.sessions(learner_id, session_date desc);

-- حالة كل سورة (المدرس يقدر يعلّم السورة إنها اتحفظت)
create table if not exists public.surah_status (
  learner_id  uuid not null references public.learners on delete cascade,
  surah       int  not null check (surah between 1 and 114),
  status      text not null check (status in ('in_progress','memorized')),
  updated_at  timestamptz not null default now(),
  primary key (learner_id, surah)
);

-- ملاحظات (من ولي الأمر أو المدرس)
create table if not exists public.notes (
  id           uuid primary key default gen_random_uuid(),
  learner_id   uuid not null references public.learners on delete cascade,
  session_id   uuid references public.sessions on delete cascade,
  author_id    uuid default auth.uid() references public.profiles on delete set null,
  author_name  text,
  author_role  text,
  body         text not null check (length(body) between 1 and 1000),
  created_at   timestamptz not null default now()
);
create index if not exists notes_learner_idx on public.notes(learner_id, created_at desc);

-- ---------------------------------------------------------------------
-- 4) التجويد (تحفة الأطفال) — محتوى عام يعدّله الـ owner
-- ---------------------------------------------------------------------
create table if not exists public.tajweed_lessons (
  id          uuid primary key default gen_random_uuid(),
  position    int  not null,
  title_ar    text not null,
  title_en    text not null,
  summary_ar  text,
  summary_en  text,
  verses      text,          -- كل بيت في سطر، والشطرين بينهم " * "
  created_at  timestamptz not null default now()
);

create table if not exists public.tajweed_questions (
  id          uuid primary key default gen_random_uuid(),
  lesson_id   uuid not null references public.tajweed_lessons on delete cascade,
  prompt      text not null,          -- الكلمة/المثال
  audio_url   text,                   -- رابط صوت الشيخ (اختياري)
  choices     jsonb not null,         -- ["إظهار","إدغام بغنة",...]
  answer      int  not null,          -- رقم الاختيار الصح (من 0)
  explain     text,
  created_at  timestamptz not null default now()
);

create table if not exists public.tajweed_progress (
  learner_id   uuid not null references public.learners on delete cascade,
  lesson_id    uuid not null references public.tajweed_lessons on delete cascade,
  best_score   int  not null default 0,
  attempts     int  not null default 0,
  verses_done  boolean not null default false,
  updated_at   timestamptz not null default now(),
  primary key (learner_id, lesson_id)
);

-- ---------------------------------------------------------------------
-- 5) صلاحيات الصفوف (Row Level Security)
-- ---------------------------------------------------------------------
alter table public.profiles          enable row level security;
alter table public.teacher_codes     enable row level security;
alter table public.learners          enable row level security;
alter table public.sessions          enable row level security;
alter table public.surah_status      enable row level security;
alter table public.notes             enable row level security;
alter table public.tajweed_lessons   enable row level security;
alter table public.tajweed_questions enable row level security;
alter table public.tajweed_progress  enable row level security;

-- profiles
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated using (
  id = auth.uid()
  or public.is_owner()
  or (role in ('teacher','owner') and status = 'active')
  or exists (select 1 from learners l where l.family_id = profiles.id and l.teacher_id = auth.uid())
  or requested_teacher_id = auth.uid()
);
drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid() or public.is_owner()) with check (id = auth.uid() or public.is_owner());

-- teacher_codes: المدرس يشوف كوده بس، والـ owner يشوف الكل. التعديل من الدوال بس
drop policy if exists codes_select on public.teacher_codes;
create policy codes_select on public.teacher_codes for select to authenticated
  using (teacher_id = auth.uid() or public.is_owner());

-- learners
drop policy if exists learners_select on public.learners;
create policy learners_select on public.learners for select to authenticated
  using (family_id = auth.uid() or teacher_id = auth.uid() or public.is_owner());
drop policy if exists learners_insert on public.learners;
create policy learners_insert on public.learners for insert to authenticated
  with check ((family_id = auth.uid() and public.is_active_user()) or public.is_owner());
drop policy if exists learners_update on public.learners;
create policy learners_update on public.learners for update to authenticated
  using (family_id = auth.uid() or teacher_id = auth.uid() or public.is_owner());
drop policy if exists learners_delete on public.learners;
create policy learners_delete on public.learners for delete to authenticated
  using (family_id = auth.uid() or public.is_owner());

-- sessions
drop policy if exists sessions_select on public.sessions;
create policy sessions_select on public.sessions for select to authenticated using (public.can_view_learner(learner_id));
drop policy if exists sessions_write on public.sessions;
create policy sessions_write on public.sessions for all to authenticated
  using (public.can_teach_learner(learner_id)) with check (public.can_teach_learner(learner_id));

-- surah_status
drop policy if exists surah_status_select on public.surah_status;
create policy surah_status_select on public.surah_status for select to authenticated using (public.can_view_learner(learner_id));
drop policy if exists surah_status_write on public.surah_status;
create policy surah_status_write on public.surah_status for all to authenticated
  using (public.can_teach_learner(learner_id)) with check (public.can_teach_learner(learner_id));

-- notes
drop policy if exists notes_select on public.notes;
create policy notes_select on public.notes for select to authenticated using (public.can_view_learner(learner_id));
drop policy if exists notes_insert on public.notes;
create policy notes_insert on public.notes for insert to authenticated
  with check (
    author_id = auth.uid()
    and public.can_view_learner(learner_id)
    and (author_role = 'parent' or public.can_teach_learner(learner_id))
  );
drop policy if exists notes_delete on public.notes;
create policy notes_delete on public.notes for delete to authenticated
  using (author_id = auth.uid() or public.is_owner());

-- tajweed content: الكل يقرأ، الـ owner بس يكتب
drop policy if exists tl_select on public.tajweed_lessons;
create policy tl_select on public.tajweed_lessons for select to authenticated using (true);
drop policy if exists tl_write on public.tajweed_lessons;
create policy tl_write on public.tajweed_lessons for all to authenticated using (public.is_owner()) with check (public.is_owner());
drop policy if exists tq_select on public.tajweed_questions;
create policy tq_select on public.tajweed_questions for select to authenticated using (true);
drop policy if exists tq_write on public.tajweed_questions;
create policy tq_write on public.tajweed_questions for all to authenticated using (public.is_owner()) with check (public.is_owner());

-- tajweed progress: الأسرة تكتب (الطفل بيلعب)، المدرس يشوف
drop policy if exists tp_select on public.tajweed_progress;
create policy tp_select on public.tajweed_progress for select to authenticated using (public.can_view_learner(learner_id));
drop policy if exists tp_write on public.tajweed_progress;
create policy tp_write on public.tajweed_progress for all to authenticated
  using (exists (select 1 from learners l where l.id = learner_id and l.family_id = auth.uid()))
  with check (exists (select 1 from learners l where l.id = learner_id and l.family_id = auth.uid()));

-- =====================================================================
-- 6) محتوى مبدئي للتجويد (تحفة الأطفال)
--    ⚠️ راجع الأبيات مع شيخ قبل الاستخدام، وكمّل الأبواب الفاضية من صفحة الإدارة
-- =====================================================================
do $$
declare
  l_intro uuid; l_izhar uuid; l_idgham uuid; l_iqlab uuid; l_ikhfa uuid;
  ch jsonb := '["إظهار","إدغام بغنة","إدغام بغير غنة","إقلاب","إخفاء"]'::jsonb;
begin
  if exists (select 1 from tajweed_lessons) then return; end if;

  insert into tajweed_lessons (position, title_ar, title_en, summary_ar, summary_en, verses) values
  (1, 'مقدمة التحفة', 'Introduction', 'تعريف بالناظم والمنظومة.', 'About the poem and its author.', null)
  returning id into l_intro;

  insert into tajweed_lessons (position, title_ar, title_en, summary_ar, summary_en, verses) values
  (2, 'الإظهار الحلقي', 'Idh-har (Clear)',
   'لو جه بعد النون الساكنة أو التنوين حرف من حروف الحلق الستة (ء هـ ع ح غ خ) بننطق النون واضحة من غير غنة زيادة.',
   'If a throat letter (ء هـ ع ح غ خ) follows noon sakinah or tanween, pronounce the noon clearly.',
   E'للنونِ إن تسكنْ وللتنوينِ * أربعُ أحكامٍ فخذْ تبييني\nفالأولُ الإظهارُ قبلَ أحرفِ * للحلقِ ستٌّ رُتّبتْ فلْتعرفِ\nهمزٌ فهاءٌ ثمَّ عينٌ حاءُ * مهملتانِ ثمَّ غينٌ خاءُ')
  returning id into l_izhar;

  insert into tajweed_lessons (position, title_ar, title_en, summary_ar, summary_en, verses) values
  (3, 'الإدغام', 'Idgham (Merging)',
   'حروفه ستة مجموعة في كلمة «يرملون». مع (ي ن م و) بغنة، ومع (ل ر) بغير غنة. ولو النون والحرف في كلمة واحدة يبقى إظهار (دنيا، صنوان).',
   'Six letters in «يرملون»: with غنة for (ي ن م و), without for (ل ر).',
   E'والثانِ إدغامٌ بستةٍ أتتْ * في يرملونَ عندهمْ قد ثبتتْ\nلكنّها قسمانِ قسمٌ يُدغما * فيهِ بغنّةٍ بينمو عُلما\nإلّا إذا كانا بكلْمةٍ فلا * تُدغمْ كدنيا ثمَّ صنوانٍ تلا\nوالثانِ إدغامٌ بغيرِ غنّهْ * في اللامِ والرا ثمَّ كرّرنّهْ')
  returning id into l_idgham;

  insert into tajweed_lessons (position, title_ar, title_en, summary_ar, summary_en, verses) values
  (4, 'الإقلاب', 'Iqlab (Conversion)',
   'لو جه بعد النون الساكنة أو التنوين حرف الباء، النون بتتقلب ميم مخفاة مع الغنة.',
   'Before ب, the noon turns into a hidden meem with ghunnah.',
   E'والثالثُ الإقلابُ عندَ الباءِ * ميمًا بغنّةٍ معَ الإخفاءِ')
  returning id into l_iqlab;

  insert into tajweed_lessons (position, title_ar, title_en, summary_ar, summary_en, verses) values
  (5, 'الإخفاء', 'Ikhfa (Hiding)',
   'باقي الحروف الخمسة عشر: النون بتتخفى مع الغنة. الحروف في أوائل كلمات البيت الأخير.',
   'The remaining 15 letters: the noon is hidden with ghunnah.',
   E'والرابعُ الإخفاءُ عندَ الفاضلِ * منَ الحروفِ واجبٌ للفاضلِ\nفي خمسةٍ من بعدِ عشرٍ رمزُها * في كِلْمِ هذا البيتِ قد ضمّنتُها\nصِفْ ذا ثَنا كمْ جادَ شخصٌ قدْ سما * دُمْ طيّبًا زِدْ في تُقًى ضَعْ ظالما')
  returning id into l_ikhfa;

  insert into tajweed_lessons (position, title_ar, title_en, summary_ar, summary_en) values
  (6,  'الميم والنون المشددتان', 'Shaddah Meem & Noon', 'غنة واجبة.', 'Obligatory ghunnah.'),
  (7,  'أحكام الميم الساكنة', 'Meem Sakinah', 'إخفاء شفوي، إدغام صغير، إظهار شفوي.', 'Labial ikhfa, idgham, idh-har.'),
  (8,  'لام أل ولام الفعل', 'The Lams', 'اللام القمرية والشمسية.', 'Moon & sun letters.'),
  (9,  'المثلين والمتقاربين والمتجانسين', 'Similar Letters', 'أنواع التقاء الحروف.', 'Types of adjacent letters.'),
  (10, 'أقسام المد', 'Types of Madd', 'المد الأصلي والفرعي.', 'Natural and secondary madd.'),
  (11, 'أحكام المد', 'Rules of Madd', 'الواجب والجائز واللازم.', 'Obligatory, permissible, necessary.'),
  (12, 'أقسام المد اللازم', 'Necessary Madd', 'الكلمي والحرفي، المثقل والمخفف.', 'Word & letter types.'),
  (13, 'الخاتمة', 'Conclusion', null, null);

  insert into tajweed_questions (lesson_id, prompt, choices, answer, explain) values
  (l_izhar, 'مَنْ آمَنَ', ch, 0, 'النون الساكنة جه بعدها همزة (حرف حلقي).'),
  (l_izhar, 'مِنْ عِلْمٍ', ch, 0, 'بعد النون عين (حرف حلقي).'),
  (l_izhar, 'عَذَابٌ أَلِيمٌ', ch, 0, 'تنوين بعده همزة.'),
  (l_izhar, 'يَنْأَوْنَ', ch, 0, 'نون ساكنة بعدها همزة في نفس الكلمة.'),
  (l_idgham, 'مَن يَقُولُ', ch, 1, 'بعد النون ياء من «ينمو».'),
  (l_idgham, 'مِن نِّعْمَةٍ', ch, 1, 'بعد النون نون.'),
  (l_idgham, 'مِن وَالٍ', ch, 1, 'بعد النون واو.'),
  (l_idgham, 'مِن لَّدُنْهُ', ch, 2, 'بعد النون لام: إدغام بغير غنة.'),
  (l_idgham, 'مِن رَّبِّهِمْ', ch, 2, 'بعد النون راء: إدغام بغير غنة.'),
  (l_idgham, 'غَفُورٌ رَّحِيمٌ', ch, 2, 'تنوين بعده راء.'),
  (l_iqlab, 'مِنۢ بَعْدِ', ch, 3, 'بعد النون باء.'),
  (l_iqlab, 'سَمِيعٌۢ بَصِيرٌ', ch, 3, 'تنوين بعده باء.'),
  (l_iqlab, 'أَنۢبِئْهُم', ch, 3, 'نون ساكنة بعدها باء.'),
  (l_ikhfa, 'مِن قَبْلِ', ch, 4, 'بعد النون قاف من حروف الإخفاء.'),
  (l_ikhfa, 'أَنتُمْ', ch, 4, 'بعد النون تاء.'),
  (l_ikhfa, 'مَنضُودٍ', ch, 4, 'بعد النون ضاد.'),
  (l_ikhfa, 'رِيحًا صَرْصَرًا', ch, 4, 'تنوين بعده صاد.');
end $$;

-- =====================================================================
-- 7) بعد ما تعمل حسابك من التطبيق («أنا مدرس» ← حساب جديد)، شغّل السطر ده (حط اسم المستخدم بتاعك):
--    update public.profiles set role = 'owner', status = 'active' where lower(username) = 'اسم_المستخدم';
-- =====================================================================

-- ---------------------------------------------------------------------
-- 7) صلاحيات الـ Data API
--    مشاريع Supabase الجديدة (من مايو 2026) ما بتديش الجداول صلاحيات تلقائي،
--    فلازم ندّيها هنا. الـ RLS اللي فوق هو اللي بيحدد مين يشوف إيه.
--    (الـ anon مالوش صلاحية على الجداول: الدخول بيمر على السيرفر بس)
-- ---------------------------------------------------------------------
grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated, service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;
grant execute on all functions in schema public to authenticated, service_role;

-- =====================================================================
--  مُرْتَقٍ — الملصقات واسم الشهادة
--  شغّله مرة واحدة: Supabase → SQL Editor → New query → الصق → Run
--  (آمن لو اتشغّل أكتر من مرة، وما بيمسحش أي بيانات)
-- =====================================================================

-- ملصقات كل طفل: المدرس بيديها، والأسرة بتشوف بس
create table if not exists public.learner_stickers (
  id          uuid primary key default gen_random_uuid(),
  learner_id  uuid not null references public.learners on delete cascade,
  sticker     text not null check (length(sticker) between 1 and 40),
  given_by    uuid references public.profiles on delete set null default auth.uid(),
  created_at  timestamptz not null default now()
);
create index if not exists learner_stickers_idx on public.learner_stickers(learner_id, created_at desc);

-- الملصق اللي الطفل نفسه فيه (واحد في المرة)
create table if not exists public.sticker_wishes (
  learner_id  uuid primary key references public.learners on delete cascade,
  sticker     text not null check (length(sticker) between 1 and 40),
  created_at  timestamptz not null default now()
);

-- الاسم اللي يتكتب على الشهادات (لو مختلف عن اسم الطفل في التطبيق)
create table if not exists public.certificate_names (
  learner_id  uuid primary key references public.learners on delete cascade,
  name        text not null check (length(name) between 1 and 60),
  updated_at  timestamptz not null default now()
);

alter table public.learner_stickers  enable row level security;
alter table public.sticker_wishes    enable row level security;
alter table public.certificate_names enable row level security;

drop policy if exists ls_select on public.learner_stickers;
create policy ls_select on public.learner_stickers for select to authenticated using (public.can_view_learner(learner_id));
drop policy if exists ls_insert on public.learner_stickers;
create policy ls_insert on public.learner_stickers for insert to authenticated with check (public.can_teach_learner(learner_id));
drop policy if exists ls_delete on public.learner_stickers;
create policy ls_delete on public.learner_stickers for delete to authenticated using (public.can_teach_learner(learner_id));

drop policy if exists sw_select on public.sticker_wishes;
create policy sw_select on public.sticker_wishes for select to authenticated using (public.can_view_learner(learner_id));
drop policy if exists sw_write on public.sticker_wishes;
create policy sw_write on public.sticker_wishes for all to authenticated
  using (exists (select 1 from public.learners l where l.id = learner_id and l.family_id = auth.uid()))
  with check (exists (select 1 from public.learners l where l.id = learner_id and l.family_id = auth.uid()));
drop policy if exists sw_teacher_delete on public.sticker_wishes;
create policy sw_teacher_delete on public.sticker_wishes for delete to authenticated using (public.can_teach_learner(learner_id));

drop policy if exists cn_select on public.certificate_names;
create policy cn_select on public.certificate_names for select to authenticated using (public.can_view_learner(learner_id));
drop policy if exists cn_write on public.certificate_names;
create policy cn_write on public.certificate_names for all to authenticated
  using (public.can_teach_learner(learner_id) or exists (select 1 from public.learners l where l.id = learner_id and l.family_id = auth.uid()))
  with check (public.can_teach_learner(learner_id) or exists (select 1 from public.learners l where l.id = learner_id and l.family_id = auth.uid()));

grant select, insert, update, delete on public.learner_stickers, public.sticker_wishes, public.certificate_names to authenticated, service_role;

-- =====================================================================
--  مُرْتَقٍ — واجب المرة الجاية
--  شغّله مرة واحدة: Supabase → SQL Editor → New query → الصق → Run
--  (آمن لو اتشغّل أكتر من مرة، وما بيمسحش أي بيانات)
-- =====================================================================

-- واجب واحد مفتوح لكل طفل من كل نوع (مراجعة / حفظ جديد). السورة بتتشال منه لما المدرس يقيّمها
create table if not exists public.homework (
  learner_id  uuid not null references public.learners on delete cascade,
  kind        text not null check (kind in ('new','review')),
  surahs      int[] not null check (cardinality(surahs) between 1 and 114),
  note        text check (length(note) <= 500),
  due_date    date,
  updated_at  timestamptz not null default now(),
  primary key (learner_id, kind)
);

-- السور اللي الطفل علّم إنه راجعها في البيت
create table if not exists public.homework_ticks (
  learner_id  uuid not null references public.learners on delete cascade,
  kind        text not null check (kind in ('new','review')),
  surah       int  not null check (surah between 1 and 114),
  created_at  timestamptz not null default now(),
  primary key (learner_id, kind, surah)
);

alter table public.homework       enable row level security;
alter table public.homework_ticks enable row level security;

drop policy if exists hw_select on public.homework;
create policy hw_select on public.homework for select to authenticated using (public.can_view_learner(learner_id));
drop policy if exists hw_write on public.homework;
create policy hw_write on public.homework for all to authenticated
  using (public.can_teach_learner(learner_id)) with check (public.can_teach_learner(learner_id));

drop policy if exists hwt_select on public.homework_ticks;
create policy hwt_select on public.homework_ticks for select to authenticated using (public.can_view_learner(learner_id));
drop policy if exists hwt_write on public.homework_ticks;
create policy hwt_write on public.homework_ticks for all to authenticated
  using (exists (select 1 from public.learners l where l.id = learner_id and l.family_id = auth.uid()))
  with check (exists (select 1 from public.learners l where l.id = learner_id and l.family_id = auth.uid()));
drop policy if exists hwt_teacher_delete on public.homework_ticks;
create policy hwt_teacher_delete on public.homework_ticks for delete to authenticated using (public.can_teach_learner(learner_id));

grant select, insert, update, delete on public.homework, public.homework_ticks to authenticated, service_role;
