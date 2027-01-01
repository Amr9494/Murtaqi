-- 1) حذف حساب المدرس لا يمسح ملاحظاته
alter table public.notes alter column author_id drop not null;
alter table public.notes drop constraint if exists notes_author_id_fkey;
alter table public.notes add constraint notes_author_id_fkey
  foreign key (author_id) references public.profiles on delete set null;

-- 2) رسائل المدرس لا يكتبها إلا من يدرّس الطالب فعلًا
drop policy if exists notes_insert on public.notes;
create policy notes_insert on public.notes for insert to authenticated
  with check (
    author_id = auth.uid()
    and public.can_view_learner(learner_id)
    and (author_role = 'parent' or public.can_teach_learner(learner_id))
  );
