import { supabase } from './supabase'
import type { Kind } from './homework'

// جداول supabase/add-classroom.sql. كل حاجة هنا بتشتغل حتى لو الملف لسه ما اتشغّلش (ready = false)

export interface Appointment {
  id: string
  learner_id: string
  teacher_id: string | null
  starts_at: string
  minutes: number
  kind: 'mixed' | 'new' | 'review' | 'tajweed'
  note: string | null
}

export interface TajweedHomework {
  learner_id: string
  lesson_id: string
  note: string | null
  due_date: string | null
}

export interface TajweedCheck {
  learner_id: string
  lesson_id: string
  checked_at: string
}

export interface SessionPlan {
  learner_id: string
  started_at: string
  assigned: {
    new?: number[]
    review?: number[]
    tajweed?: string[]
    note?: string | null
    /** آيات الجديد لكل سورة [من، لـ] */
    ranges?: Record<number, [number, number]>
    notes?: { new?: string | null; review?: string | null }
    /** المدرس ختم الحلقة */
    done?: boolean
  }
}

// ---------------- المواعيد ----------------
/** علامة في أول الملاحظة معناها الميعاد اتضاف تلقائي من الواجب ولسه الساعة ما اتحددتش */
export const TIME_TBD = '⏰'
export const isTimeTbd = (a: Pick<Appointment, 'note'>) => Boolean(a.note?.startsWith(TIME_TBD))
export const stripTbd = (note: string | null | undefined) => (note ?? '').replace(/^⏰\s*/, '').trim()

export async function fetchAppointments(learnerIds: string[], fromIso: string, toIso: string) {
  if (!learnerIds.length) return { ready: true, list: [] as Appointment[] }
  const { data, error } = await supabase
    .from('appointments')
    .select('*')
    .in('learner_id', learnerIds)
    .gte('starts_at', fromIso)
    .lt('starts_at', toIso)
    .order('starts_at')
  return { ready: !error, list: (data as Appointment[]) ?? [] }
}

/**
 * لو المدرس حدّد تاريخ واجب (dueDate)، بنضيف ميعاد مبدئي في اليوم ده على الكاليندر
 * عشان المدرس يظبط الساعة بس. لو فيه ميعاد أصلاً في نفس اليوم ما بنكررش.
 */
export async function ensureDayAppointment(
  learnerId: string,
  dueDate: string,
  kind: Appointment['kind'],
  time?: string | null
): Promise<{ keptTime: string } | null> {
  if (!dueDate || dueDate.length !== 10) return null
  const cleanTime = time?.trim() || ''
  const hasTime = /^\d{2}:\d{2}$/.test(cleanTime)
  const dayStart = new Date(`${dueDate}T00:00:00`)
  const dayEnd = new Date(dayStart.getFullYear(), dayStart.getMonth(), dayStart.getDate() + 1)
  const { data, error } = await supabase
    .from('appointments')
    .select('id, kind, note, starts_at')
    .eq('learner_id', learnerId)
    .gte('starts_at', dayStart.toISOString())
    .lt('starts_at', dayEnd.toISOString())
    .limit(1)
  if (error) return null
  const existing = (data as { id: string; kind: Appointment['kind']; note: string | null; starts_at: string }[] | null)?.[0]
  if (existing) {
    const patch: Record<string, unknown> = {}
    if (existing.kind !== kind && existing.kind !== 'mixed') patch.kind = 'mixed'
    const tbd = isTimeTbd(existing)
    if (hasTime && tbd) {
      patch.starts_at = new Date(`${dueDate}T${cleanTime}:00`).toISOString()
      patch.note = stripTbd(existing.note) || null
    }
    if (Object.keys(patch).length) await supabase.from('appointments').update(patch).eq('id', existing.id)
    if (hasTime && !tbd) {
      const dt = new Date(existing.starts_at)
      const existingTime = `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`
      if (existingTime !== cleanTime) return { keptTime: existingTime }
    }
    return null
  }
  const starts_at = new Date(`${dueDate}T${hasTime ? cleanTime : '09:00'}:00`).toISOString()
  await supabase.from('appointments').insert({
    learner_id: learnerId,
    starts_at,
    minutes: 30,
    kind,
    note: hasTime ? null : TIME_TBD
  })
  return null
}

/** ملف .ics لتقويم الموبايل/الأوتلوك مع تذكير قبل الحلقة بـ 30 دقيقة */
export function downloadIcs(title: string, startsAt: string, minutes: number, description?: string | null) {
  const fmt = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z')
  const start = new Date(startsAt)
  const end = new Date(start.getTime() + minutes * 60_000)
  const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;')
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Murtaqi//Schedule//EN',
    'BEGIN:VEVENT',
    `UID:${start.getTime()}@murtaqi`,
    `DTSTAMP:${fmt(new Date())}`,
    `DTSTART:${fmt(start)}`,
    `DTEND:${fmt(end)}`,
    `SUMMARY:${esc(title)}`,
    ...(description ? [`DESCRIPTION:${esc(description)}`] : []),
    'BEGIN:VALARM',
    'TRIGGER:-PT30M',
    'ACTION:DISPLAY',
    `DESCRIPTION:${esc(title)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR'
  ]
  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'murtaqi-session.ics'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** أقرب ميعاد جاي للطالب (أو اللي شغّال دلوقتي) */
export async function fetchNextAppointment(learnerId: string): Promise<Appointment | null> {
  const since = new Date(Date.now() - 3 * 3600_000).toISOString()
  const { data } = await supabase.from('appointments').select('*').eq('learner_id', learnerId).gte('starts_at', since).order('starts_at').limit(10)
  const list = ((data as Appointment[]) ?? []).filter((a) => {
    if (isTimeTbd(a)) return new Date(a.starts_at).toDateString() >= new Date().toDateString() || new Date(a.starts_at).getTime() + 86400_000 > Date.now()
    return new Date(a.starts_at).getTime() + a.minutes * 60_000 > Date.now()
  })
  return list[0] ?? null
}

// ---------------- المساعدين ----------------
export interface Assistant {
  id: string
  display_name: string
  username: string
}

export async function fetchAssistants(teacherId: string): Promise<{ ready: boolean; list: Assistant[] }> {
  const { data, error } = await supabase.from('teacher_assistants').select('assistant_id').eq('teacher_id', teacherId)
  if (error) return { ready: false, list: [] }
  const ids = ((data as { assistant_id: string }[]) ?? []).map((r) => r.assistant_id)
  if (!ids.length) return { ready: true, list: [] }
  const p = await supabase.from('profiles').select('id, display_name, username').in('id', ids).order('display_name')
  return { ready: true, list: (p.data as Assistant[]) ?? [] }
}

/** المدرسين اللي أنا مساعد عندهم */
export async function fetchMyTeachers(meId: string): Promise<Assistant[]> {
  const { data, error } = await supabase.from('teacher_assistants').select('teacher_id').eq('assistant_id', meId)
  if (error) return []
  const ids = ((data as { teacher_id: string }[]) ?? []).map((r) => r.teacher_id)
  if (!ids.length) return []
  const p = await supabase.from('profiles').select('id, display_name, username').in('id', ids).order('display_name')
  return (p.data as Assistant[]) ?? []
}

export async function addAssistant(username: string) {
  const { data, error } = await supabase.rpc('add_assistant', { p_username: username })
  return { name: (data as string | null) ?? null, error: error ? (error.message.includes('not_found') ? 'not_found' : 'error') : null }
}

// ---------------- التجويد ----------------
export async function fetchTajweedExtras(learnerId: string) {
  const [h, c] = await Promise.all([
    supabase.from('tajweed_homework').select('*').eq('learner_id', learnerId).order('created_at'),
    supabase.from('tajweed_checks').select('*').eq('learner_id', learnerId)
  ])
  return { ready: !h.error && !c.error, homework: (h.data as TajweedHomework[]) ?? [], checks: (c.data as TajweedCheck[]) ?? [] }
}
export type TajweedExtras = Awaited<ReturnType<typeof fetchTajweedExtras>>
export const NO_TAJWEED_EXTRAS: TajweedExtras = { ready: false, homework: [], checks: [] }

export async function setTajweedCheck(learnerId: string, lessonId: string, on: boolean) {
  const q = supabase.from('tajweed_checks')
  if (!on) return (await q.delete().eq('learner_id', learnerId).eq('lesson_id', lessonId)).error
  const { error } = await q.upsert({ learner_id: learnerId, lesson_id: lessonId, checked_at: new Date().toISOString() })
  // الدرس اتسمّع، فيتشال من الواجب
  if (!error) await supabase.from('tajweed_homework').delete().eq('learner_id', learnerId).eq('lesson_id', lessonId)
  return error
}

export interface TajweedRange {
  from: number
  to: number
}

const TJ_RANGE_RE = /^\[v:(\d+)-(\d+)\]\s*/

/** استخراج نطاق الأبيات (إن وُجد) والملاحظة النصية من حقل note في واجب التجويد */
export function parseTajweedNote(raw: string | null | undefined): { range: TajweedRange | null; note: string } {
  if (!raw) return { range: null, note: '' }
  const m = raw.match(TJ_RANGE_RE)
  if (!m) return { range: null, note: raw }
  const from = Math.max(1, Number(m[1]))
  const to = Math.max(from, Number(m[2]))
  return { range: { from, to }, note: raw.slice(m[0].length) }
}

/** دمج نطاق الأبيات الاختياري مع الملاحظة النصية للحفظ في tajweed_homework.note */
export function formatTajweedNote(range: TajweedRange | null | undefined, note: string | null | undefined): string | null {
  const clean = (note ?? '').replace(TJ_RANGE_RE, '').trim()
  const prefix = range ? `[v:${range.from}-${range.to}]` : ''
  if (prefix && clean) return `${prefix}\n${clean}`
  return prefix || clean || null
}

/** تسمية نطاق الأبيات للعرض (فارغة إذا كان الباب كاملًا) */
export function tajweedRangeLabel(range: TajweedRange | null | undefined, total: number, lang: 'ar' | 'en' | 'fi'): string {
  if (!range || (range.from <= 1 && range.to >= total)) return ''
  if (range.from === range.to) {
    return lang === 'ar' ? `البيت ${range.from}` : lang === 'fi' ? `Säe ${range.from}` : `Verse ${range.from}`
  }
  return lang === 'ar'
    ? `الأبيات ${range.from}–${range.to}`
    : lang === 'fi'
      ? `Säkeet ${range.from}–${range.to}`
      : `Verses ${range.from}–${range.to}`
}

export async function setTajweedHomework(
  learnerId: string,
  lessonIds: string[],
  note: string | null,
  due: string | null,
  ranges?: Record<string, TajweedRange | null>
) {
  const old = await supabase.from('tajweed_homework').select('lesson_id').eq('learner_id', learnerId)
  if (old.error) return old.error
  const gone = ((old.data as { lesson_id: string }[]) ?? []).map((r) => r.lesson_id).filter((id) => !lessonIds.includes(id))
  if (gone.length) {
    const del = await supabase.from('tajweed_homework').delete().eq('learner_id', learnerId).in('lesson_id', gone)
    if (del.error) return del.error
  }
  if (!lessonIds.length) return null
  const { error } = await supabase.from('tajweed_homework').upsert(
    lessonIds.map((lesson_id) => ({
      learner_id: learnerId,
      lesson_id,
      note: formatTajweedNote(ranges?.[lesson_id], note),
      due_date: due
    }))
  )
  if (!error && due) await ensureDayAppointment(learnerId, due, 'tajweed')
  return error
}

// ---------------- ملخص الحلقة ----------------
export async function fetchPlans(learnerId: string): Promise<{ ready: boolean; list: SessionPlan[] }> {
  const { data, error } = await supabase.from('session_plans').select('*').eq('learner_id', learnerId).order('started_at', { ascending: false }).limit(500)
  return { ready: !error, list: (data as SessionPlan[]) ?? [] }
}

/** المدرس والمساعد ممكن يكتبوا في نفس الحلقة: نبني على آخر نسخة محفوظة مش على اللي كانت مفتوحة عندنا */
export async function freshAssigned(learnerId: string, startedAt: string, fallback: SessionPlan['assigned']) {
  const { data } = await supabase.from('session_plans').select('assigned').eq('learner_id', learnerId).eq('started_at', startedAt).maybeSingle()
  return (data as { assigned: SessionPlan['assigned'] } | null)?.assigned ?? fallback
}

export async function savePlan(learnerId: string, startedAt: string, assigned: SessionPlan['assigned']) {
  return (await supabase.from('session_plans').upsert({ learner_id: learnerId, started_at: startedAt, assigned })).error
}

export const kindLabel = (k: Kind | Appointment['kind']) => k
