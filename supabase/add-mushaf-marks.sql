-- =====================================================================
--  مُرْتَقٍ — علامات وتلوين كلمات المصحف لكل طالب (حفظ / تجويد / تشكيل)
--  شغّله مرة واحدة في Supabase:
--  Supabase → SQL Editor → New query → الصق → Run
--  آمن لو اتشغّل أكتر من مرة، وما بيمسحش أي بيانات.
-- =====================================================================

create table if not exists public.mushaf_marks (
  id          uuid primary key default gen_random_uuid(),
  learner_id  uuid not null references public.learners on delete cascade,
  surah       int  not null check (surah between 1 and 114),
  ayah        int  not null check (ayah >= 1),
  word_index  int  not null check (word_index >= 0),
  kind        text not null check (kind in ('hifz', 'tajweed', 'tashkeel')),
  created_by  uuid references public.profiles on delete set null default auth.uid(),
  created_at  timestamptz not null default now(),
  unique (learner_id, surah, ayah, word_index)
);

create index if not exists mushaf_marks_learner_surah_idx on public.mushaf_marks(learner_id, surah);
create index if not exists mushaf_marks_learner_recent_idx on public.mushaf_marks(learner_id, created_at desc);

alter table public.mushaf_marks enable row level security;

-- القراءة: الطالب/الأسرة + المدرس/المساعد + المالك
drop policy if exists mushaf_marks_select on public.mushaf_marks;
create policy mushaf_marks_select on public.mushaf_marks for select to authenticated
  using (public.can_view_learner(learner_id));

-- الإضافة والتعديل والحذف: المدرس أو المساعد أو المالك فقط
drop policy if exists mushaf_marks_insert on public.mushaf_marks;
create policy mushaf_marks_insert on public.mushaf_marks for insert to authenticated
  with check (public.can_teach_learner(learner_id));

drop policy if exists mushaf_marks_update on public.mushaf_marks;
create policy mushaf_marks_update on public.mushaf_marks for update to authenticated
  using (public.can_teach_learner(learner_id))
  with check (public.can_teach_learner(learner_id));

drop policy if exists mushaf_marks_delete on public.mushaf_marks;
create policy mushaf_marks_delete on public.mushaf_marks for delete to authenticated
  using (public.can_teach_learner(learner_id));

grant select, insert, update, delete on public.mushaf_marks to authenticated, service_role;

do $$
begin
  alter publication supabase_realtime add table public.mushaf_marks;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;
