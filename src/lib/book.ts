// دفتر الحلقات: كل حلقة بتاريخها فيها واجب جديد وواجب مراجعة، ودرجة كل واجب بتتكتب عند تاريخه لما يتسمّع في الحلقة اللي بعدها.
// الواجبات بتتخزن في session_plans، والدرجات هي صفوف sessions نفسها (مفيش نسخة تانية منها).
import { SURAHS, surah } from './quran'
import type { Homework, Kind } from './homework'
import type { SessionPlan } from './classroom'
import type { SurahProgress } from './progress'
import type { Learner, Session } from './types'

export interface Item {
  s: number
  from: number
  to: number
}
export const KINDS: Kind[] = ['new', 'review']
export const PASS = 5 // أقل درجة تتحسب حفظ (زي computeProgress)

export const ms = (iso: string) => new Date(iso).getTime()
export const localDay = (d: Date | string = new Date()) => {
  const x = new Date(d)
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
}
export const isWhole = (i: Item) => i.from <= 1 && i.to >= surah(i.s).ayahs
export const wholeSurah = (s: number): Item => ({ s, from: 1, to: surah(s).ayahs })

export function planItems(p: SessionPlan, kind: Kind): Item[] {
  return (p.assigned[kind] ?? []).map((s) => {
    const r = kind === 'new' ? p.assigned.ranges?.[s] : undefined
    return r ? { s, from: r[0], to: r[1] } : wholeSurah(s)
  })
}
export const planNote = (p: SessionPlan, kind: Kind) => p.assigned.notes?.[kind] ?? (p.assigned.notes ? null : p.assigned.note ?? null)

/** آخر حلقة اتكتب فيها واجب من النوع ده (الخطط مترتبة من الأحدث) */
const latest = (plans: SessionPlan[], kind: Kind) => plans.find((p) => p.assigned[kind]?.length)

/** الواجب الحالي في جدول homework سور بس، والآيات بتيجي من خطة الحلقة اللي اتكتب فيها */
export function planOf(hw: Homework, plans: SessionPlan[]) {
  const p = latest(plans, hw.kind)
  return p && hw.surahs.every((n) => p.assigned[hw.kind]!.includes(n)) ? p : undefined
}
export function withRanges(list: Homework[], plans: SessionPlan[]): Homework[] {
  return list.map((hw) => {
    const p = hw.kind === 'new' ? planOf(hw, plans) : undefined
    return p?.assigned.ranges ? { ...hw, ranges: p.assigned.ranges } : hw
  })
}

export interface BookLine extends Item {
  result: Session | null
}
export interface BookEntry {
  at: string
  day: string
  plan: SessionPlan | null
  lines: Record<Kind, BookLine[]>
  /** اتسمّع في الحلقة دي ومكانش واجب */
  extra: Record<Kind, Session[]>
  /** الواجب ده لسه هو اللي عليه (مفيش واجب بعده من نفس النوع) */
  open: Record<Kind, boolean>
  /** وقت الحلقة اللي كان المفروض يتسمّع فيها (الحلقة اللي بعدها) */
  heardAt: Record<Kind, string | null>
}

/** نتيجة كل واجب = تسميع نفس السورة بعد الحلقة دي ولحد الحلقة اللي اتكتب فيها الواجب اللي بعده */
export function buildBook(plans: SessionPlan[], sessions: Session[]): BookEntry[] {
  const sorted = [...plans].sort((a, b) => ms(b.started_at) - ms(a.started_at))
  const idx = new Map<string, Session[]>()
  for (const s of sessions) {
    const k = `${s.kind}:${s.surah}`
    idx.has(k) ? idx.get(k)!.push(s) : idx.set(k, [s])
  }
  const used = new Set<string>()
  const entries = new Map<number, BookEntry>()
  const blank = (at: string, day: string, plan: SessionPlan | null): BookEntry => ({ at, day, plan, lines: { new: [], review: [] }, extra: { new: [], review: [] }, open: { new: false, review: false }, heardAt: { new: null, review: null } })
  for (const p of sorted) entries.set(ms(p.started_at), blank(p.started_at, localDay(p.started_at), p))
  for (const kind of KINDS) {
    let nextAt = Infinity
    let nextIso: string | null = null
    for (const p of sorted) {
      const items = planItems(p, kind)
      if (!items.length) continue
      const at = ms(p.started_at)
      const e = entries.get(at)!
      e.open[kind] = nextAt === Infinity
      e.heardAt[kind] = nextIso
      e.lines[kind] = items.map((i) => {
        const found = (idx.get(`${kind}:${i.s}`) ?? []).filter((s) => ms(s.created_at) > at && ms(s.created_at) <= nextAt && s.from_ayah <= i.to && s.to_ayah >= i.from)
        const result = found.sort((a, b) => ms(b.created_at) - ms(a.created_at))[0] ?? null
        if (result) used.add(result.id)
        return { ...i, result }
      })
      nextAt = at
      nextIso = p.started_at
    }
  }
  for (const s of sessions) {
    if (used.has(s.id)) continue
    const at = ms(s.created_at)
    if (!entries.has(at)) entries.set(at, blank(s.created_at, s.session_date, null))
    entries.get(at)!.extra[s.kind].push(s)
  }
  return [...entries.values()]
    .filter((e) => KINDS.some((k) => e.lines[k].length || e.extra[k].length))
    .sort((a, b) => b.day.localeCompare(a.day) || ms(b.at) - ms(a.at))
}

const orderOf = (direction: Learner['direction']) => (direction === 'desc' ? [...SURAHS].reverse() : SURAHS)

/** الجديد بيكمّل من المكان اللي الطالب واقف فيه: نفس السورة من بعد آخر آية، ولما تخلص السورة اللي بعدها */
export function nextNew(learner: Learner, sessions: Session[], progress: Map<number, SurahProgress>): Item {
  const order = orderOf(learner.direction)
  const pos = (n: number) => order.findIndex((s) => s.n === n)
  const news = sessions.filter((s) => s.kind === 'new')
  const last = news.sort((a, b) => b.session_date.localeCompare(a.session_date) || ms(b.created_at) - ms(a.created_at) || pos(b.surah) - pos(a.surah) || b.to_ayah - a.to_ayah)[0]
  const isMem = (n: number) => !!progress.get(n)?.memorized
  const len = last ? last.to_ayah - last.from_ayah + 1 : 0
  const chunk = (n: number, from: number): Item => {
    const total = surah(n).ayahs
    const partial = last && !(last.from_ayah <= 1 && last.to_ayah >= surah(last.surah).ayahs)
    const size = partial ? len : total <= 10 ? total : 5
    return { s: n, from, to: Math.min(total, from + size - 1) }
  }
  if (last && (last.score ?? 10) < PASS) return { s: last.surah, from: last.from_ayah, to: last.to_ayah }
  if (last && last.to_ayah < surah(last.surah).ayahs && !isMem(last.surah)) return chunk(last.surah, last.to_ayah + 1)
  let i = last ? pos(last.surah) + 1 : Math.max(0, order.findIndex((s) => isMem(s.n)))
  while (i < order.length && isMem(order[i].n)) i++
  const target = order[i] ?? order.find((s) => !isMem(s.n)) ?? order[0]
  const reached = Math.max(0, ...news.filter((s) => s.surah === target.n && (s.score ?? 10) >= PASS).map((s) => s.to_ayah))
  return chunk(target.n, reached < target.ayahs ? reached + 1 : 1)
}
