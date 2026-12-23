import { groupSessions } from './progress'
import type { Session } from './types'

/** حلقة واحدة (ممكن فيها كذا سورة) */
export interface Point {
  id: string
  date: string
  kind: 'new' | 'review'
  score: number | null
  mistakes: number
  newAyahs: number
  surahs: number[]
}

export const toDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const parseDay = (s: string) => new Date(s + 'T00:00:00')
export const daysBetween = (a: string, b: string) => Math.round((parseDay(b).getTime() - parseDay(a).getTime()) / 86400000)
export const addDays = (s: string, n: number) => {
  const d = parseDay(s)
  d.setDate(d.getDate() + n)
  return toDay(d)
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null)

/** من الأقدم للأحدث */
export function toPoints(sessions: Session[]): Point[] {
  return groupSessions(sessions)
    .map((g) => ({
      id: g[0].id,
      at: g[0].created_at,
      date: g[0].session_date,
      kind: g[0].kind,
      score: mean(g.filter((s) => s.score != null).map((s) => s.score!)),
      mistakes: g.reduce((a, s) => a + s.mistakes + s.tajweed_mistakes, 0),
      newAyahs: g[0].kind === 'new' ? g.reduce((a, s) => a + s.to_ayah - s.from_ayah + 1, 0) : 0,
      surahs: g.map((s) => s.surah)
    }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.at.localeCompare(b.at))
}

export const avgScore = (ps: Point[]) => mean(ps.filter((p) => p.score != null).map((p) => p.score!))

/** المستوى العام عند كل حلقة: متوسط آخر 5 حلقات */
export function trendLine(ps: Point[]) {
  const s = ps.filter((p) => p.score != null)
  return s.map((p, i) => ({ date: p.date, value: mean(s.slice(Math.max(0, i - 4), i + 1).map((x) => x.score!))! }))
}

export interface Shift {
  date: string
  from: number
  to: number
}
export interface Insights {
  /** متوسط أول نص الفترة وآخر نص */
  halves: { first: number; last: number } | null
  drop: Shift | null
  rise: Shift | null
  gap: { from: string; to: string; days: number } | null
}

export function insights(ps: Point[]): Insights {
  const s = ps.filter((p) => p.score != null)
  let halves: Insights['halves'] = null
  if (s.length >= 4) {
    const m = Math.floor(s.length / 2)
    halves = { first: avgScore(s.slice(0, m))!, last: avgScore(s.slice(-m))! }
  }
  // أكبر تغيّر: متوسط 3 حلقات قبل قصاد 3 حلقات بعد
  let drop: Shift | null = null
  let rise: Shift | null = null
  for (let i = 3; i + 3 <= s.length; i++) {
    const from = avgScore(s.slice(i - 3, i))!
    const to = avgScore(s.slice(i, i + 3))!
    const d = to - from
    if (d <= -1.5 && (!drop || d < drop.to - drop.from)) drop = { date: s[i].date, from, to }
    if (d >= 1.5 && (!rise || d > rise.to - rise.from)) rise = { date: s[i].date, from, to }
  }
  let gap: Insights['gap'] = null
  for (let i = 1; i < ps.length; i++) {
    const days = daysBetween(ps[i - 1].date, ps[i].date)
    if (days > 14 && (!gap || days > gap.days)) gap = { from: ps[i - 1].date, to: ps[i].date, days }
  }
  return { halves, drop, rise, gap }
}

export interface Bucket {
  start: string
  points: Point[]
}
/** أسابيع للفترة القصيرة، وشهور للطويلة */
export function buckets(ps: Point[], from: string, to: string): { unit: 'week' | 'month'; list: Bucket[] } {
  const unit = daysBetween(from, to) <= 70 ? 'week' : 'month'
  const list: Bucket[] = []
  let cur = unit === 'week' ? from : from.slice(0, 8) + '01'
  while (cur <= to) {
    let next: string
    if (unit === 'week') next = addDays(cur, 7)
    else {
      const d = parseDay(cur)
      next = toDay(new Date(d.getFullYear(), d.getMonth() + 1, 1))
    }
    list.push({ start: cur, points: ps.filter((p) => p.date >= cur && p.date < next) })
    cur = next
  }
  return { unit, list }
}

/** السور اللي فيها أكتر أخطاء في الفترة */
export function weakSurahs(sessions: Session[], top = 3) {
  const m = new Map<number, number>()
  for (const s of sessions) m.set(s.surah, (m.get(s.surah) ?? 0) + s.mistakes + s.tajweed_mistakes)
  return [...m].filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).slice(0, top)
}
