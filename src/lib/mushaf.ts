import { surah } from './quran'
import { fetchHomework, type Kind } from './homework'
import { fetchPlans } from './classroom'
import { MARK_KINDS, type MarkKind } from './mushafMarks'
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

/**
 * مكان المدرس في المصحف. شاشة الطالب مقاسها مختلف والسطور بتتقسم بشكل تاني، فالمكان بيتحسب بالآية مش بالبكسل:
 * at = فين على الشاشة (0 فوق، 1 تحت)، وayah + part = الآية اللي عند النقطة دي وقد إيه فات منها
 */
export interface ScrollPos {
  ayah: number
  part: number
  at: number
}
export interface LiveMark {
  surah: number
  ayah: number
  wordIndex: number
  kind: MarkKind | null
}
/** اللي بيتبعت للطالب لحظيًا وقت المشاركة، من غير ما نعيد رسم الصفحة مع كل حركة */
export type BoardMsg = { type: 'mushaf-scroll'; pos: ScrollPos } | { type: 'mushaf-mark'; mark: LiveMark }

const unit = (x: unknown) => typeof x === 'number' && x >= 0 && x <= 1
export function parsePos(x: unknown): ScrollPos | null {
  const o = x as Partial<ScrollPos> | null
  return o && Number.isInteger(o.ayah) && unit(o.part) && unit(o.at) ? { ayah: o.ayah!, part: o.part!, at: o.at! } : null
}
export function parseMark(x: unknown): LiveMark | null {
  const o = x as Partial<LiveMark> | null
  if (!o || ![o.surah, o.ayah, o.wordIndex].every(Number.isInteger)) return null
  if (o.kind !== null && !MARK_KINDS.includes(o.kind as MarkKind)) return null
  return { surah: o.surah!, ayah: o.ayah!, wordIndex: o.wordIndex!, kind: o.kind! }
}

const round = (x: number) => Math.round(Math.max(0, Math.min(1, x)) * 1000) / 1000
/** مكان التمرير الحالي بدلالة الآيات */
export function readPos(el: HTMLElement): ScrollPos | null {
  const max = el.scrollHeight - el.clientHeight
  const at = max > 0 ? round(el.scrollTop / max) : 0
  const y = el.getBoundingClientRect().top + at * el.clientHeight
  const list = el.querySelectorAll<HTMLElement>('[data-ayah]')
  if (!list.length) return null
  // آخر آية بدأت عند النقطة دي أو قبلها (السور الطويلة فيها 286 آية، فبحث ثنائي)
  let lo = 0
  let hi = list.length - 1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (list[mid].getBoundingClientRect().top <= y) lo = mid
    else hi = mid - 1
  }
  const r = list[lo].getBoundingClientRect()
  return { ayah: Number(list[lo].dataset.ayah), part: round((y - r.top) / (r.height || 1)), at }
}
/** نفس المكان على الشاشة دي */
export function topOf(el: HTMLElement, p: ScrollPos): number | null {
  const max = el.scrollHeight - el.clientHeight
  if (p.at === 0) return 0
  if (p.at === 1) return max
  const a = el.querySelector<HTMLElement>(`[data-ayah="${p.ayah}"]`)
  if (!a) return null
  const r = a.getBoundingClientRect()
  const y = r.top - el.getBoundingClientRect().top + el.scrollTop + p.part * r.height
  return Math.max(0, Math.min(max, y - p.at * el.clientHeight))
}

export interface SurahRub {
  index: number
  from: number
  to: number
  /** أول 4–5 كلمات من الربع مباشرة من نص المصحف */
  preview: string
  hasMarker: boolean
}

const cleanAyah = (text: string) => {
  const nbsp = text.lastIndexOf('\u00a0')
  const body = nbsp >= 0 ? text.slice(0, nbsp) : text
  return body.replace(/^۞\s*/, '').trim()
}

/** استخراج أرباع السورة من علامات ۞ الموجودة في نص مصحف المدينة */
export async function loadSurahRubs(n: number): Promise<SurahRub[]> {
  const rows = await loadSurah(n)
  const starts: { ayah: number; hasMarker: boolean }[] = []
  rows.forEach(([, text], idx) => {
    const a = idx + 1
    const hasMarker = text.includes('\u06de')
    if (a === 1 || hasMarker) starts.push({ ayah: a, hasMarker })
  })
  return starts.map((st, i) => {
    const nextStart = starts[i + 1]?.ayah ?? rows.length + 1
    const from = st.ayah
    const to = nextStart - 1
    let words = cleanAyah(rows[from - 1][1]).split(/\s+/).filter(Boolean)
    // لو أول آية قصيرة جدًا (مثل: الٓمٓ)، نضيف أول كلمات الآية التالية للتوضيح
    if (words.length <= 2 && from < to) {
      words = [...words, ...cleanAyah(rows[from][1]).split(/\s+/).filter(Boolean)]
    }
    const preview = words.slice(0, 5).join(' ') + (words.length > 5 ? '…' : '')
    return { index: i + 1, from, to, preview, hasMarker: st.hasMarker }
  })
}
