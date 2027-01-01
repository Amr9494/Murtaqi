import { supabase } from './supabase'
import { surah, surahName } from './quran'
import { isWhole, withRanges, type Item } from './book'
import { ensureDayAppointment, fetchPlans, freshAssigned, savePlan, type SessionPlan } from './classroom'
import type { Session } from './types'

export type Kind = 'new' | 'review'
export interface Homework {
  learner_id: string
  kind: Kind
  surahs: number[]
  note: string | null
  due_date: string | null
  updated_at?: string
  /** آيات الجديد لكل سورة، من خطة الحلقة */
  ranges?: Record<number, [number, number]>
}
export interface HomeworkData {
  /** false = الجداول لسه ما اتعملتش في Supabase (supabase/add-homework.sql) */
  ready: boolean
  list: Homework[]
  ticks: { kind: Kind; surah: number }[]
}
export const NO_HOMEWORK: HomeworkData = { ready: false, list: [], ticks: [] }

export async function fetchHomework(learnerId: string): Promise<HomeworkData> {
  const [h, k] = await Promise.all([
    supabase.from('homework').select('*').eq('learner_id', learnerId),
    supabase.from('homework_ticks').select('kind, surah').eq('learner_id', learnerId)
  ])
  const list = ((h.data as Homework[]) ?? []).sort((a) => (a.kind === 'review' ? -1 : 1))
  return { ready: !h.error, list, ticks: (k.data as HomeworkData['ticks']) ?? [] }
}

/**
 * بعد تسجيل حلقة: السور اللي اتقيّمت بتتشال من الواجب، والباقي بيفضل للمرة الجاية.
 * بيقرا الواجب من القاعدة كل مرة، عشان تأكيد سورة ورا سورة ما يرجّعش اللي اتشال.
 */
export async function settleHomework(learnerId: string, saved: Pick<Session, 'kind' | 'surah' | 'to_ayah'>[]) {
  const [data, plans] = await Promise.all([fetchHomework(learnerId), fetchPlans(learnerId)])
  const before: Homework[] = []
  for (const hw of withRanges(data.list, plans.list)) {
    const done = new Set(saved.filter((s) => s.kind === hw.kind && s.to_ayah >= (hw.ranges?.[s.surah]?.[1] ?? surah(s.surah).ayahs)).map((s) => s.surah))
    const rest = hw.surahs.filter((n) => !done.has(n))
    if (rest.length === hw.surahs.length) continue
    const { error } = rest.length
      ? await supabase.from('homework').update({ surahs: rest }).eq('learner_id', learnerId).eq('kind', hw.kind)
      : await supabase.from('homework').delete().eq('learner_id', learnerId).eq('kind', hw.kind)
    if (error) return { error, before }
    before.push(hw)
    await supabase.from('homework_ticks').delete().eq('learner_id', learnerId).eq('kind', hw.kind).in('surah', [...done])
  }
  return { error: null, before }
}

/** تراجع عن تأكيد سورة: ترجع للواجب زي ما كانت */
export async function restoreHomework(before: Homework, n: number, direction: 'desc' | 'asc') {
  const { data, error } = await supabase.from('homework').select('*').eq('learner_id', before.learner_id).eq('kind', before.kind)
  if (error) return error
  const now = (data as Homework[])[0]
  const surahs = [...new Set([...(now?.surahs ?? []), n])].sort((a, b) => (direction === 'desc' ? b - a : a - b))
  const { learner_id, kind, note, due_date, updated_at } = now ?? before
  return (await supabase.from('homework').upsert({ learner_id, kind, surahs, note, due_date, updated_at })).error
}

/** كتابة واجب نوع واحد (جديد أو مراجعة) في حلقة. النوع التاني ما بيتلمسش */
export async function assign(
  learnerId: string,
  plan: SessionPlan,
  plansReady: boolean,
  kind: Kind,
  items: Item[],
  note: string | null,
  due: string | null,
  /** سور من نفس الواجب اتسمّعت خلاص: تفضل في الدفتر بدرجتها */
  heard: Item[] = [],
  /** ساعة اختيارية مع التاريخ؛ لو اتكتبت بتتثبّت في الكاليندر على طول */
  dueTime?: string | null
): Promise<{ error: unknown; plan: SessionPlan; keptTime?: string | null }> {
  const updated_at = new Date().toISOString()
  // من غير جدول الدفتر مفيش مكان للآيات غير الملاحظة
  const parts = plansReady || kind === 'review' ? [] : items.filter((i) => !isWhole(i)).map((i) => `${surahName(i.s, 'ar')} ${i.from}–${i.to}`)
  const hwNote = [...parts, note].filter(Boolean).join(' · ') || null
  const hw = items.length
    ? await supabase.from('homework').upsert({ learner_id: learnerId, kind, surahs: items.map((i) => i.s), note: hwNote, due_date: due, updated_at })
    : await supabase.from('homework').delete().eq('learner_id', learnerId).eq('kind', kind)
  if (hw.error) return { error: hw.error, plan }
  await supabase.from('homework_ticks').delete().eq('learner_id', learnerId).eq('kind', kind)
  const all = [...heard, ...items]
  const base = plansReady ? await freshAssigned(learnerId, plan.started_at, plan.assigned) : plan.assigned
  const assigned: SessionPlan['assigned'] = { ...base, [kind]: all.map((i) => i.s), notes: { ...base.notes, [kind]: note } }
  if (kind === 'new') assigned.ranges = Object.fromEntries(all.map((i) => [i.s, [i.from, i.to]]))
  const next = { ...plan, assigned }
  const appt = items.length && due ? await ensureDayAppointment(learnerId, due, kind, dueTime) : null
  return { error: plansReady ? await savePlan(learnerId, plan.started_at, assigned) : null, plan: next, keptTime: appt?.keptTime ?? null }
}
