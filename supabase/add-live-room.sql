-- =====================================================================
--  مُرْتَقٍ — غرفة الحلقة المباشرة (قاعة الانتظار + النقل اللحظي للمساعد)
--  شغّله مرة واحدة بعد add-classroom.sql:
--  Supabase → SQL Editor → New query → الصق → Run
--  آمن لو اتشغّل أكتر من مرة، وما بيمسحش أي بيانات.
-- =====================================================================

-- 1) إضافة عمود الحالة لجدول الغرف: waiting (في قاعة الانتظار) | in_room (جوه المكالمة)
alter table public.learner_rooms
  add column if not exists status text not null default 'in_room'
  check (status in ('waiting', 'in_room'));

-- 2) السماح لولي الأمر/الطالب إنه يدخل قاعة الانتظار أو يخرج منها (ما يقدرش يدخل المكالمة بنفسه)
drop policy if exists lr_family_wait on public.learner_rooms;
create policy lr_family_wait on public.learner_rooms for insert to authenticated
  with check (
    status = 'waiting'
    and exists (
      select 1 from public.learners l
      where l.id = learner_id and l.family_id = auth.uid() and l.status = 'active' and l.teacher_id = host_id
    )
  );

drop policy if exists lr_family_leave on public.learner_rooms;
create policy lr_family_leave on public.learner_rooms for delete to authenticated
  using (
    exists (select 1 from public.learners l where l.id = learner_id and l.family_id = auth.uid())
  );

-- 3) تفعيل التحديث اللحظي (Supabase Realtime) عشان الطالب يتنقل لغرفة المدرس أو المساعد في ثانية
do $$
begin
  alter publication supabase_realtime add table public.learner_rooms;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;
