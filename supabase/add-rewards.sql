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
