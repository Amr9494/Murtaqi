import { surah } from './quran'
import { fetchHomework, type Kind } from './homework'
import { fetchPlans } from './classroom'
import { localDay, planItems, planOf, wholeSurah, type Item } from './book'

/** [رقم الصفحة في مصحف المدينة، نص الآية وفي آخره رقمها] */
export type AyahRow = [page: number, text: string]

const cache = new Map<number, AyahRow[]>()
export async function loadSurah(n: number): Promise<AyahRow[]> {
  const have = cache.get(n)
  if (have) return have
  const res = await fetch(`/quran/${n}.json`)
  if (!res.ok) throw new Error(`surah ${n}: ${res.status}`)
  const rows = (await res.json()) as AyahRow[]
  // سورة ناقصة ما تتعرضش أبداً
  if (rows.length !== surah(n).ayahs) throw new Error(`surah ${n}: ${rows.length} ayahs`)
  cache.set(n, rows)
  return rows
}

export interface Target extends Item {
  kind: Kind
}

/** اللي الطالب هيسمّعه النهارده. لو واجب المرة الجاية اتكتب خلاص، نرجع للواجب اللي قبله */
export async function recitationTargets(learnerId: string): Promise<Target[]> {
  const [hw, plans] = await Promise.all([fetchHomework(learnerId), fetchPlans(learnerId)])
  const today = localDay()
  const of = (kind: Kind): Item[] => {
    const mine = plans.list.filter((p) => p.assigned[kind]?.length)
    if (mine[0] && localDay(mine[0].started_at) === today) return mine[1] ? planItems(mine[1], kind) : []
    const row = hw.list.find((h) => h.kind === kind)
    if (row && !planOf(row, plans.list)) return row.surahs.map(wholeSurah)
    return mine[0] ? planItems(mine[0], kind) : []
  }
  return (['new', 'review'] as const).flatMap((kind) => of(kind).map((i) => ({ ...i, kind })))
}

export type { Item } from './book'
export const itemKey = (x: Item) => `${x.s}:${x.from}-${x.to}`

/** رسالة المشاركة جاية من جهاز تاني، فبنتأكد إنها سورة وآيات حقيقية */
export function parseItem(x: unknown): Item | null {
  const o = x as Partial<Item> | null
  if (!o || ![o.s, o.from, o.to].every(Number.isInteger)) return null
  const { s, from, to } = o as Item
  return s >= 1 && s <= 114 && from >= 1 && to >= from ? { s, from, to } : null
}
