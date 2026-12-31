import { useNavigate } from 'react-router-dom'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useI18n, lessonTitle } from '../lib/i18n'
import type { Learner, Profile, TajweedLesson, TajweedQuestion } from '../lib/types'
import { lessonAudio, lessonVerses } from '../lib/tuhfa'
import { isGrown, learnerAge, learnerAvatar } from '../lib/age'
import Avatar from '../components/Avatar'
import { Btn, Card, Empty, Field, Modal, Spinner, TopBar } from '../components/ui'
import { Stat } from './Family'
import PasswordResetButton from '../components/PasswordReset'
import TeacherCode from '../components/TeacherCode'

type Tab = 'teachers' | 'students' | 'tajweed'
type StudentSort = 'newest' | 'name' | 'ageAsc' | 'ageDesc' | 'teacher'

export default function AdminHome() {
  const { t, lang } = useI18n()
  const nav = useNavigate()
  const [tab, setTab] = useState<Tab>('teachers')
  const [profiles, setProfiles] = useState<Profile[] | null>(null)
  const [learners, setLearners] = useState<Learner[]>([])
  const [weekSessions, setWeekSessions] = useState(0)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  // فلاتر وترتيب تبويب الطلاب
  const [q, setQ] = useState('')
  const [teacherFilter, setTeacherFilter] = useState<'all' | 'none' | string>('all')
  const [ageFilter, setAgeFilter] = useState<'all' | 'kid' | 'grown'>('all')
  const [sortBy, setSortBy] = useState<StudentSort>('newest')

  const load = useCallback(async () => {
    const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10)
    const [p, l, s] = await Promise.all([
      supabase.from('profiles').select('*').order('created_at', { ascending: false }),
      supabase.from('learners').select('*').order('created_at', { ascending: false }),
      supabase.from('sessions').select('created_at, learner_id').gte('session_date', weekAgo).limit(5000)
    ])
    setProfiles((p.data as Profile[]) ?? [])
    setLearners((l.data as Learner[]) ?? [])
    setWeekSessions(new Set((s.data ?? []).map((x) => `${x.learner_id}|${x.created_at}`)).size)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const setStatus = async (id: string, status: Profile['status']) => {
    await supabase.from('profiles').update({ status }).eq('id', id)
    load()
  }
  // المدرس المسؤول عن الأسرة
  const setFamilyTeacher = async (id: string, teacherId: string) => {
    const kids = learners.filter((l) => l.family_id === id)
    const teacher = teacherId ? famName[teacherId] : t('noTeacher')
    if (kids.length && !confirm(t('moveConfirm', { kids: kids.map((k) => k.name).join('، '), teacher }))) return
    // الأسرة وأولادها بيتنقلوا مع بعض، عشان المدرس الجديد يلاقيهم عنده
    const a = await supabase.from('profiles').update({ requested_teacher_id: teacherId || null }).eq('id', id)
    const b = a.error || !kids.length ? a : await supabase.from('learners').update({ teacher_id: teacherId || null, status: teacherId ? 'active' : 'pending' }).eq('family_id', id)
    if (b.error) alert(t('error'))
    load()
  }
  const reassign = async (lid: string, teacher_id: string) => {
    const { error } = await supabase.from('learners').update({ teacher_id: teacher_id || null, status: teacher_id ? 'active' : 'pending' }).eq('id', lid)
    if (error) alert(t('error'))
    load()
  }

  const deleteAccount = async (p: Profile) => {
    const kids = learners.filter((l) => l.family_id === p.id)
    const msg =
      p.role === 'teacher'
        ? t('deleteTeacherNote', { name: p.display_name })
        : kids.length > 0
          ? t('deleteFamilyKidsConfirm', { name: p.display_name, kids: kids.map((k) => k.name).join('، ') })
          : t('deleteAccountConfirm', { name: p.display_name })
    if (!confirm(msg)) return
    setDeletingId(p.id)
    try {
      const { data } = await supabase.auth.getSession()
      const token = data.session?.access_token
      if (!token) throw new Error('unauthorized')
      const res = await fetch('/api/delete-user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ user_id: p.id })
      })
      if (!res.ok) {
        const j = await res.json().catch(() => ({}))
        throw new Error(j.error || 'error')
      }
      await load()
    } catch {
      alert(t('error'))
    } finally {
      setDeletingId(null)
    }
  }

  const famName = useMemo(() => Object.fromEntries((profiles ?? []).map((p) => [p.id, p.display_name])), [profiles])

  const filteredLearners = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const list = learners.filter((l) => {
      if (teacherFilter === 'none' && l.teacher_id) return false
      if (teacherFilter !== 'all' && teacherFilter !== 'none' && l.teacher_id !== teacherFilter) return false
      if (ageFilter === 'kid' && isGrown(l)) return false
      if (ageFilter === 'grown' && !isGrown(l)) return false
      if (needle) {
        const fam = (famName[l.family_id] ?? '').toLowerCase()
        if (!l.name.toLowerCase().includes(needle) && !fam.includes(needle)) return false
      }
      return true
    })
    const collator = new Intl.Collator(lang === 'ar' ? 'ar' : lang)
    return [...list].sort((a, b) => {
      if (sortBy === 'name') return collator.compare(a.name, b.name)
      if (sortBy === 'ageAsc') {
        const aa = learnerAge(a) ?? 999
        const bb = learnerAge(b) ?? 999
        return aa - bb || collator.compare(a.name, b.name)
      }
      if (sortBy === 'ageDesc') {
        const aa = learnerAge(a) ?? -1
        const bb = learnerAge(b) ?? -1
        return bb - aa || collator.compare(a.name, b.name)
      }
      if (sortBy === 'teacher') {
        const ta = a.teacher_id ? famName[a.teacher_id] ?? '' : 'zzz'
        const tb = b.teacher_id ? famName[b.teacher_id] ?? '' : 'zzz'
        return collator.compare(ta, tb) || collator.compare(a.name, b.name)
      }
      return 0
    })
  }, [learners, q, teacherFilter, ageFilter, sortBy, famName, lang])

  if (!profiles) return <Spinner />
  const teachers = profiles.filter((p) => p.role === 'teacher' || p.role === 'owner')
  const pendingT = teachers.filter((p) => p.status === 'pending')
  const pendingF = profiles.filter((p) => p.role === 'family' && p.status === 'pending')
  const activeT = teachers.filter((p) => p.status === 'active')

  return (
    <div className="min-h-screen bg-slate-50">
      <TopBar title={t('admin')} />
      <main className="mx-auto max-w-5xl space-y-4 px-4 py-5">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat label={t('teachers')} value={`${activeT.length}`} />
          <Stat label={t('families')} value={`${profiles.filter((p) => p.role === 'family').length}`} />
          <Stat label={t('allStudents')} value={`${learners.length}`} />
          <Stat label={`${t('sessionsCount')} · ${t('thisWeek')}`} value={`${weekSessions}`} />
        </div>
        <div className="flex gap-1">
          {(['teachers', 'students', 'tajweed'] as const).map((k) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              className={`rounded-full px-4 py-1.5 text-sm font-bold ${tab === k ? 'bg-indigo-600 text-white' : 'bg-white text-slate-600'}`}
            >
              {k === 'teachers' ? `${t('account')}${pendingT.length + pendingF.length ? ` (${pendingT.length + pendingF.length}🔔)` : ''}` : k === 'students' ? t('allStudents') : t('tajweedContent')}
            </button>
          ))}
        </div>

        {tab === 'teachers' && (
          <div className="space-y-4">
            {pendingT.length > 0 && (
              <Card className="border-amber-200 bg-amber-50">
                <h2 className="mb-2 font-extrabold">{t('pendingTeachers')}</h2>
                {pendingT.map((p) => (
                  <div key={p.id} className="flex flex-wrap items-center gap-2 border-t border-amber-100 py-2">
                    <div className="min-w-0 flex-1">
                      <b>{p.display_name}</b> <div className="truncate text-xs text-slate-500" dir="auto">@{p.username}</div>
                    </div>
                    <Btn variant="success" onClick={() => setStatus(p.id, 'active')}>
                      {t('approve')}
                    </Btn>
                    <Btn variant="danger" onClick={() => setStatus(p.id, 'rejected')}>
                      {t('reject')}
                    </Btn>
                    <Btn variant="soft" disabled={deletingId === p.id} onClick={() => deleteAccount(p)} className="!text-rose-700 hover:!bg-rose-50">
                      🗑️ {t('delete')}
                    </Btn>
                  </div>
                ))}
              </Card>
            )}
            {pendingF.length > 0 && (
              <Card className="border-sky-200 bg-sky-50">
                <h2 className="mb-2 font-extrabold">{t('pendingFamilies')}</h2>
                {pendingF.map((p) => (
                  <div key={p.id} className="flex flex-wrap items-center gap-2 border-t border-sky-100 py-2">
                    <div className="min-w-0 flex-1">
                      <b>{p.display_name}</b>
                      <div className="truncate text-xs text-slate-500" dir="auto">@{p.username}</div>
                      <div className="text-xs text-slate-500">
                        {t('requestedTeacher')}: {p.requested_teacher_id ? famName[p.requested_teacher_id] : '—'}
                      </div>
                    </div>
                    <Btn variant="success" onClick={() => setStatus(p.id, 'active')}>
                      {t('approve')}
                    </Btn>
                    <Btn variant="danger" onClick={() => setStatus(p.id, 'rejected')}>
                      {t('reject')}
                    </Btn>
                    <Btn variant="soft" disabled={deletingId === p.id} onClick={() => deleteAccount(p)} className="!text-rose-700 hover:!bg-rose-50">
                      🗑️ {t('delete')}
                    </Btn>
                  </div>
                ))}
              </Card>
            )}
            <Card>
              <h2 className="mb-2 font-extrabold">{t('teachers')}</h2>
              {teachers
                .filter((p) => p.status !== 'pending')
                .map((p) => (
                  <div key={p.id} className="flex flex-wrap items-center gap-2 border-t border-slate-100 py-2">
                    <div className="min-w-[14rem] flex-1">
                      <b>{p.display_name}</b> <span className="text-xs text-slate-500" dir="auto">@{p.username}</span>
                      {p.role === 'owner' && <span className="ms-2 rounded-full bg-indigo-100 px-2 text-xs text-indigo-700">owner</span>}
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        {learners.filter((l) => l.teacher_id === p.id && l.status === 'active').length} {t('myStudents')}
                        {p.status === 'active' && (
                          <>
                            · {t('code')}: <TeacherCode teacherId={p.id} compact />
                          </>
                        )}
                      </div>
                    </div>
                    <PasswordResetButton userId={p.id} name={p.display_name} />
                    {p.role !== 'owner' && (
                      <>
                        {p.status === 'active' ? (
                          <Btn variant="danger" onClick={() => setStatus(p.id, 'rejected')}>
                            {t('reject')}
                          </Btn>
                        ) : (
                          <Btn variant="success" onClick={() => setStatus(p.id, 'active')}>
                            {t('approve')}
                          </Btn>
                        )}
                        <Btn variant="soft" disabled={deletingId === p.id} onClick={() => deleteAccount(p)} className="!text-rose-700 hover:!bg-rose-50">
                          🗑️ {t('delete')}
                        </Btn>
                      </>
                    )}
                  </div>
                ))}
            </Card>
            <Card>
              <h2 className="mb-2 font-extrabold">{t('families')}</h2>
              {profiles
                .filter((p) => p.role === 'family' && p.status !== 'pending')
                .map((p) => (
                  <div key={p.id} className="flex flex-wrap items-center gap-2 border-t border-slate-100 py-2">
                    <div className="min-w-[14rem] flex-1">
                      <b>{p.display_name}</b> <span className="text-xs text-slate-500" dir="auto">@{p.username}</span>
                      <div className="text-xs text-slate-500">{learners.filter((l) => l.family_id === p.id).map((l) => l.name).join('، ') || '—'}</div>
                      {p.requested_teacher_id &&
                        learners
                          .filter((l) => l.family_id === p.id && l.teacher_id !== p.requested_teacher_id)
                          .map((l) => (
                            <div key={l.id} className="mt-1 flex flex-wrap items-center gap-2 rounded-xl bg-amber-50 px-2 py-1 text-xs text-amber-900">
                              ⚠️ {t('kidElsewhere', { kid: l.name, teacher: l.teacher_id ? famName[l.teacher_id] : t('noTeacher') })}
                              <button onClick={() => reassign(l.id, p.requested_teacher_id!)} className="rounded-lg bg-amber-500 px-2 py-1 font-bold text-white">
                                {t('moveKid', { teacher: famName[p.requested_teacher_id!] })}
                              </button>
                            </div>
                          ))}
                    </div>
                    <PasswordResetButton userId={p.id} name={p.display_name} />
                    <select
                      value={p.requested_teacher_id ?? ''}
                      onChange={(e) => setFamilyTeacher(p.id, e.target.value)}
                      className="rounded-xl border border-slate-200 bg-white px-2 py-1.5 text-sm"
                      title={t('teacherLabel')}
                    >
                      <option value="">—</option>
                      {activeT.map((tc) => (
                        <option key={tc.id} value={tc.id}>
                          {tc.display_name}
                        </option>
                      ))}
                    </select>
                    {p.status === 'active' ? (
                      <Btn variant="danger" onClick={() => setStatus(p.id, 'rejected')}>
                        {t('reject')}
                      </Btn>
                    ) : (
                      <Btn variant="success" onClick={() => setStatus(p.id, 'active')}>
                        {t('approve')}
                      </Btn>
                    )}
                    <Btn variant="soft" disabled={deletingId === p.id} onClick={() => deleteAccount(p)} className="!text-rose-700 hover:!bg-rose-50">
                      🗑️ {t('delete')}
                    </Btn>
                  </div>
                ))}
            </Card>
          </div>
        )}

        {tab === 'students' && (
          <Card className="space-y-3">
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={t('search')}
                className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm"
              />
              <select
                value={teacherFilter}
                onChange={(e) => setTeacherFilter(e.target.value)}
                aria-label={t('teacherLabel')}
                className="h-10 rounded-xl border border-slate-200 bg-white px-2.5 text-sm font-semibold"
              >
                <option value="all">{t('filterAllTeachers')}</option>
                <option value="none">{t('noTeacher')}</option>
                {activeT.map((tc) => (
                  <option key={tc.id} value={tc.id}>
                    {tc.display_name} ({learners.filter((l) => l.teacher_id === tc.id).length})
                  </option>
                ))}
              </select>
              <select
                value={ageFilter}
                onChange={(e) => setAgeFilter(e.target.value as 'all' | 'kid' | 'grown')}
                aria-label={t('age')}
                className="h-10 rounded-xl border border-slate-200 bg-white px-2.5 text-sm font-semibold"
              >
                <option value="all">{t('filterAllAges')}</option>
                <option value="kid">{t('filterKidsAge')}</option>
                <option value="grown">{t('filterGrownAge')}</option>
              </select>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as StudentSort)}
                aria-label={t('position')}
                className="h-10 rounded-xl border border-slate-200 bg-white px-2.5 text-sm font-semibold"
              >
                <option value="newest">{t('sortNewest')}</option>
                <option value="name">{t('sortName')}</option>
                <option value="ageAsc">{t('sortAgeAsc')}</option>
                <option value="ageDesc">{t('sortAgeDesc')}</option>
                <option value="teacher">{t('sortTeacher')}</option>
              </select>
            </div>
            <div className="text-xs font-bold text-slate-500">
              {t('showingCount', { n: filteredLearners.length, total: learners.length })}
            </div>
            {filteredLearners.length === 0 ? (
              <Empty>—</Empty>
            ) : (
              <div>
                {filteredLearners.map((l) => {
                  const age = learnerAge(l)
                  return (
                    <div key={l.id} className="flex flex-wrap items-center gap-2 border-t border-slate-100 py-2 first:border-0">
                      <Avatar id={learnerAvatar(l)} size={40} />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button onClick={() => nav(`/teacher/s/${l.id}`)} className="font-bold text-indigo-700 underline underline-offset-4">
                            {l.name}
                          </button>
                          {age != null && (
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600">
                              {t('ageYears', { n: age })}
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500">
                          {t('family')}: {famName[l.family_id]} {l.status === 'pending' && l.teacher_id && `· ${t('waitingTeacher')}`}
                        </div>
                      </div>
                      <select value={l.teacher_id ?? ''} onChange={(e) => reassign(l.id, e.target.value)} className="rounded-xl border border-slate-200 bg-white px-2 py-1.5 text-sm">
                        <option value="">{t('noTeacher')}</option>
                        {activeT.map((tc) => (
                          <option key={tc.id} value={tc.id}>
                            {tc.display_name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )
                })}
              </div>
            )}
          </Card>
        )}

        {tab === 'tajweed' && <TajweedEditor />}
      </main>
    </div>
  )
}

// ================= محرر محتوى التجويد =================
function TajweedEditor() {
  const { t, lang } = useI18n()
  const [lessons, setLessons] = useState<TajweedLesson[] | null>(null)
  const [questions, setQuestions] = useState<TajweedQuestion[]>([])
  const [editL, setEditL] = useState<Partial<TajweedLesson> | null>(null)
  const [editQ, setEditQ] = useState<Partial<TajweedQuestion> | null>(null)

  const load = async () => {
    const [l, q] = await Promise.all([supabase.from('tajweed_lessons').select('*').order('position'), supabase.from('tajweed_questions').select('*').order('created_at')])
    setLessons((l.data as TajweedLesson[]) ?? [])
    setQuestions((q.data as TajweedQuestion[]) ?? [])
  }
  useEffect(() => {
    load()
  }, [])

  const saveLesson = async () => {
    if (!editL?.title_ar) return
    const row = {
      position: Number(editL.position) || (lessons?.length ?? 0) + 1,
      title_ar: editL.title_ar,
      title_en: editL.title_en || editL.title_ar,
      summary_ar: editL.summary_ar || null,
      summary_en: editL.summary_en || null,
      verses: editL.verses || null
    }
    if (editL.id) await supabase.from('tajweed_lessons').update(row).eq('id', editL.id)
    else await supabase.from('tajweed_lessons').insert(row)
    setEditL(null)
    load()
  }
  const delLesson = async (id: string) => {
    if (!confirm(t('confirmDelete'))) return
    await supabase.from('tajweed_lessons').delete().eq('id', id)
    setEditL(null)
    load()
  }
  const saveQ = async () => {
    if (!editQ?.prompt || !editQ.lesson_id) return
    const raw = (Array.isArray(editQ.choices) ? editQ.choices : String(editQ.choices ?? '').split('\n')).map((c) => c.trim())
    const choices = raw.filter(Boolean)
    if (choices.length < 2) return
    const answerIdx = Math.max(0, choices.indexOf(raw[Number(editQ.answer) || 0] ?? ''))
    const row = {
      lesson_id: editQ.lesson_id,
      prompt: editQ.prompt,
      audio_url: editQ.audio_url || null,
      choices,
      answer: answerIdx,
      explain: editQ.explain || null
    }
    if (editQ.id) await supabase.from('tajweed_questions').update(row).eq('id', editQ.id)
    else await supabase.from('tajweed_questions').insert(row)
    setEditQ(null)
    load()
  }
  const delQ = async (id: string) => {
    if (!confirm(t('confirmDelete'))) return
    await supabase.from('tajweed_questions').delete().eq('id', id)
    setEditQ(null)
    load()
  }

  if (!lessons) return <Spinner />
  const defaultChoices = questions[0]?.choices ?? ['إظهار', 'إدغام بغنة', 'إدغام بغير غنة', 'إقلاب', 'إخفاء']
  const area = 'w-full rounded-xl border border-slate-200 p-2'

  return (
    <div className="space-y-3">
      <Btn onClick={() => setEditL({ position: lessons.length + 1 })}>+ {t('addLesson')}</Btn>
      {lessons.map((l) => {
        const qs = questions.filter((q) => q.lesson_id === l.id)
        return (
          <Card key={l.id}>
            <div className="flex items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-full bg-emerald-100 font-bold text-emerald-700">{l.position}</span>
              <b className="flex-1">{lessonTitle(l, lang)}</b>
              <span className="text-xs text-slate-500">
                {lessonAudio(l) ? '🔊 ' : ''}
                {lessonVerses(l).length} {t('verses')} · {qs.length} {t('questions')}
              </span>
              <Btn variant="ghost" onClick={() => setEditL(l)}>
                ✏️
              </Btn>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {qs.map((q) => (
                <button key={q.id} onClick={() => setEditQ({ ...q })} className="rounded-full bg-slate-100 px-3 py-1 font-quran text-sm">
                  {q.prompt}
                </button>
              ))}
              <button onClick={() => setEditQ({ lesson_id: l.id, choices: defaultChoices, answer: 0 })} className="rounded-full bg-indigo-50 px-3 py-1 text-sm text-indigo-700">
                + {t('addQuestion')}
              </button>
            </div>
          </Card>
        )
      })}

      <Modal open={!!editL} onClose={() => setEditL(null)} title={t('lesson')}>
        {editL && (
          <div className="space-y-3">
            <Field label={t('position')} type="number" value={editL.position ?? ''} onChange={(e) => setEditL({ ...editL, position: Number(e.target.value) })} />
            <Field label={t('titleAr')} value={editL.title_ar ?? ''} onChange={(e) => setEditL({ ...editL, title_ar: e.target.value })} />
            <Field label={t('titleEn')} value={editL.title_en ?? ''} onChange={(e) => setEditL({ ...editL, title_en: e.target.value })} dir="ltr" />
            <label className="block text-sm font-semibold">
              {t('summaryAr')}
              <textarea className={area} rows={3} value={editL.summary_ar ?? ''} onChange={(e) => setEditL({ ...editL, summary_ar: e.target.value })} />
            </label>
            <label className="block text-sm font-semibold">
              {t('summaryEn')}
              <textarea className={area} rows={2} dir="ltr" value={editL.summary_en ?? ''} onChange={(e) => setEditL({ ...editL, summary_en: e.target.value })} />
            </label>
            {editL.title_ar && lessonAudio({ title_ar: editL.title_ar }) ? (
              <p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">🔊 {t('versesFixed')}</p>
            ) : (
              <label className="block text-sm font-semibold">
                {t('verses')} <span className="font-normal text-slate-500">({t('versesHint')})</span>
                <textarea className={`${area} font-quran text-lg`} rows={6} dir="rtl" value={editL.verses ?? ''} onChange={(e) => setEditL({ ...editL, verses: e.target.value })} />
              </label>
            )}
            <div className="flex gap-2">
              <Btn className="flex-1" onClick={saveLesson}>
                {t('save')}
              </Btn>
              {editL.id && (
                <Btn variant="danger" onClick={() => delLesson(editL.id!)}>
                  {t('delete')}
                </Btn>
              )}
            </div>
          </div>
        )}
      </Modal>

      <Modal open={!!editQ} onClose={() => setEditQ(null)} title={t('addQuestion')}>
        {editQ && (
          <div className="space-y-3">
            <Field label={t('prompt')} value={editQ.prompt ?? ''} onChange={(e) => setEditQ({ ...editQ, prompt: e.target.value })} className="font-quran" />
            <Field label={t('audioUrl')} value={editQ.audio_url ?? ''} onChange={(e) => setEditQ({ ...editQ, audio_url: e.target.value })} dir="ltr" />
            <label className="block text-sm font-semibold">
              {t('choices')}
              <textarea
                className={area}
                rows={5}
                value={Array.isArray(editQ.choices) ? editQ.choices.join('\n') : String(editQ.choices ?? '')}
                onChange={(e) => setEditQ({ ...editQ, choices: e.target.value.split('\n') })}
              />
            </label>
            <label className="block text-sm font-semibold">
              {t('rightAnswer')}
              <select className={area} value={editQ.answer ?? 0} onChange={(e) => setEditQ({ ...editQ, answer: Number(e.target.value) })}>
                {(editQ.choices ?? []).map((c, i) =>
                  c.trim() ? (
                    <option key={i} value={i}>
                      {i + 1}. {c}
                    </option>
                  ) : null
                )}
              </select>
            </label>
            <Field label={t('explanation')} value={editQ.explain ?? ''} onChange={(e) => setEditQ({ ...editQ, explain: e.target.value })} />
            <div className="flex gap-2">
              <Btn className="flex-1" onClick={saveQ}>
                {t('save')}
              </Btn>
              {editQ.id && (
                <Btn variant="danger" onClick={() => delQ(editQ.id!)}>
                  {t('delete')}
                </Btn>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
