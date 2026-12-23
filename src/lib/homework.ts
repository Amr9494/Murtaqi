import { supabase } from './supabase'
import { surah } from './quran'
import type { Session } from './types'

export type Kind = 'new' | 'review'
export interface Homework {
  learner_id: string
  kind: Kind
  surahs: number[]
  note: string | null
  due_date: string | null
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

/** بعد تسجيل حلقة: السور اللي اتقيّمت بتتشال من الواجب، والباقي بيفضل للمرة الجاية */
export async function settleHomework(learnerId: string, data: HomeworkData, saved: Pick<Session, 'kind' | 'surah' | 'to_ayah'>[]) {
  for (const hw of data.list) {
    const done = new Set(saved.filter((s) => s.kind === hw.kind && s.to_ayah >= surah(s.surah).ayahs).map((s) => s.surah))
    const rest = hw.surahs.filter((n) => !done.has(n))
    if (rest.length === hw.surahs.length) continue
    const { error } = rest.length
      ? await supabase.from('homework').update({ surahs: rest }).eq('learner_id', learnerId).eq('kind', hw.kind)
      : await supabase.from('homework').delete().eq('learner_id', learnerId).eq('kind', hw.kind)
    if (error) return error
    await supabase.from('homework_ticks').delete().eq('learner_id', learnerId).eq('kind', hw.kind).in('surah', [...done])
  }
  return null
}
