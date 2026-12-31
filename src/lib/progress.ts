import { SURAHS, surah } from './quran'
import type { Session, SurahStatus } from './types'

export interface SurahProgress {
  n: number
  covered: number // عدد الآيات اللي اتسمّعت (جديد)
  percent: number
  memorized: boolean
  started: boolean
  stumbles: number // مجموع الأخطاء في السورة (جديد + مراجعة)
  sessions: number
  lastReview: string | null
  lastTouched: string | null
}

/** دمج نطاقات الآيات وحساب عدد الآيات المغطّاة */
function coveredAyahs(ranges: [number, number][], max: number) {
  const sorted = ranges.map(([a, b]) => [Math.max(1, a), Math.min(max, b)] as [number, number]).sort((x, y) => x[0] - y[0])
  let total = 0
  let curS = -1
  let curE = -1
  for (const [s, e] of sorted) {
    if (s > curE + 1) {
      if (curE >= curS && curS > 0) total += curE - curS + 1
      curS = s
      curE = e
    } else curE = Math.max(curE, e)
  }
  if (curS > 0 && curE >= curS) total += curE - curS + 1
  return total
}

export function computeProgress(sessions: Session[], statuses: SurahStatus[]): Map<number, SurahProgress> {
  const map = new Map<number, SurahProgress>()
  const bySurah = new Map<number, Session[]>()
  for (const s of sessions) {
    if (!bySurah.has(s.surah)) bySurah.set(s.surah, [])
    bySurah.get(s.surah)!.push(s)
  }
  const statusMap = new Map(statuses.map((s) => [s.surah, s.status]))

  for (const info of SURAHS) {
    const list = bySurah.get(info.n) ?? []
    const news = list.filter((s) => s.kind === 'new' && (s.score ?? 10) >= 5)
    const covered = coveredAyahs(news.map((s) => [s.from_ayah, s.to_ayah]), info.ayahs)
    const st = statusMap.get(info.n)
    const memorized = st === 'memorized' || covered >= info.ayahs
    const reviews = list.filter((s) => s.kind === 'review').map((s) => s.session_date).sort()
    const touched = list.map((s) => s.session_date).sort()
    map.set(info.n, {
      n: info.n,
      covered: memorized ? info.ayahs : covered,
      percent: memorized ? 100 : Math.round((covered / info.ayahs) * 100),
      memorized,
      started: list.length > 0 || !!st,
      stumbles: list.reduce((a, s) => a + s.mistakes + s.tajweed_mistakes, 0),
      sessions: list.length,
      lastReview: reviews[reviews.length - 1] ?? null,
      lastTouched: touched[touched.length - 1] ?? null
    })
  }
  return map
}

export const starsFor = (score: number | null) => (score == null ? 0 : score >= 9 ? 3 : score >= 7 ? 2 : score >= 5 ? 1 : 0)

export const daysSince = (date: string | null) => {
  if (!date) return null
  const d = new Date(date + 'T00:00:00')
  const now = new Date()
  now.setHours(0, 0, 0, 0)
  return Math.max(0, Math.round((now.getTime() - d.getTime()) / 86400000))
}

/** قوة الحفظ من 0 لـ 100: بتقل مع الأيام من غير مراجعة ومع الأخطاء الأخيرة */
export function memoryStrength(p: SurahProgress, sessions: Session[]) {
  const days = daysSince(p.lastReview ?? p.lastTouched) ?? 30
  const recent = sessions
    .filter((s) => s.surah === p.n)
    .sort((a, b) => b.session_date.localeCompare(a.session_date))
    .slice(0, 3)
  const recentMistakes = recent.reduce((a, s) => a + s.mistakes, 0)
  return Math.max(5, Math.min(100, 100 - days * 4 - recentMistakes * 6))
}

export interface Badge {
  id: string
  icon: string
  ar: string
  en: string
  earned: boolean
}

/** الحلقة اللي فيها كذا سورة بتتسجل صف لكل سورة، وكلهم بنفس وقت التسجيل */
export const sessionKey = (s: Session) => `${s.created_at}|${s.kind}|${s.session_date}`
export function groupSessions(sessions: Session[]): Session[][] {
  const map = new Map<string, Session[]>()
  for (const s of sessions) {
    const k = sessionKey(s)
    if (map.has(k)) map.get(k)!.push(s)
    else map.set(k, [s])
  }
  return [...map.values()]
}

/** درجة الحلقة = متوسط درجات سورها */
export function groupScore(g: Session[]) {
  const n = g.filter((s) => s.score != null)
  return n.length ? Math.round(n.reduce((a, s) => a + s.score!, 0) / n.length) : null
}

/** آخر يوم سمّع فيه كل طالب: متوسط كل سور اليوم، مش سورة واحدة منهم */
export interface LastDay {
  date: string
  surah: number
  /** كام سورة تانية في نفس اليوم */
  more: number
  score: number | null
}
/** rows مترتبة من الأحدث */
export function lastDays(rows: Session[]): Record<string, LastDay> {
  const days: Record<string, Session[]> = {}
  for (const x of rows) {
    const d = (days[x.learner_id] ??= [])
    if (!d.length || d[0].session_date === x.session_date) d.push(x)
  }
  return Object.fromEntries(
    Object.entries(days).map(([id, g]) => {
      const main = g.find((x) => x.kind === 'new') ?? g[0]
      return [id, { date: main.session_date, surah: main.surah, more: new Set(g.map((x) => x.surah)).size - 1, score: groupScore(g) }]
    })
  )
}

export function computeStats(all: Session[], progress: Map<number, SurahProgress>) {
  const sessions = groupSessions(all).map((g) => ({ ...g[0], score: groupScore(g) }))
  const memorizedList = [...progress.values()].filter((p) => p.memorized)
  const ayahsMemorized = [...progress.values()].reduce((a, p) => a + p.covered, 0)
  const stars = sessions.reduce((a, s) => a + starsFor(s.score), 0)
  const xp = stars * 10 + memorizedList.length * 50 + ayahsMemorized
  const level = Math.floor(Math.sqrt(xp / 40)) + 1
  const nextLevelXp = Math.pow(level, 2) * 40
  const prevLevelXp = Math.pow(level - 1, 2) * 40
  const scored = sessions.filter((s) => s.score != null)
  const avg = scored.length ? scored.reduce((a, s) => a + (s.score ?? 0), 0) / scored.length : null

  // أطول سلسلة أيام متتالية فيها حلقات
  const days = [...new Set(sessions.map((s) => s.session_date))].sort()
  let streak = 0
  let best = 0
  let prev: number | null = null
  for (const d of days) {
    const t = new Date(d + 'T00:00:00').getTime() / 86400000
    streak = prev != null && Math.round(t - prev) === 1 ? streak + 1 : 1
    best = Math.max(best, streak)
    prev = t
  }

  const juz30 = SURAHS.filter((s) => s.juz === 30).every((s) => progress.get(s.n)?.memorized)
  const reviews = sessions.filter((s) => s.kind === 'review').length

  const badges: Badge[] = [
    { id: 'first', icon: '🌱', ar: 'أول حلقة', en: 'First session', earned: sessions.length > 0 },
    { id: 'firstSurah', icon: '📗', ar: 'أول سورة', en: 'First surah', earned: memorizedList.length >= 1 },
    { id: 'five', icon: '🖐️', ar: '5 سور', en: '5 surahs', earned: memorizedList.length >= 5 },
    { id: 'perfect', icon: '💯', ar: 'درجة كاملة', en: 'Perfect score', earned: sessions.some((s) => s.score === 10) },
    { id: 'streak', icon: '🔥', ar: '3 أيام متتالية', en: '3-day streak', earned: best >= 3 },
    { id: 'reviewer', icon: '🔁', ar: 'بطل المراجعة', en: 'Review hero', earned: reviews >= 10 },
    { id: 'hundred', icon: '💎', ar: '100 آية', en: '100 ayahs', earned: ayahsMemorized >= 100 },
    { id: 'juz30', icon: '👑', ar: 'جزء عمّ كامل', en: 'Juz Amma', earned: juz30 }
  ]

  return { sessions: sessions.length, memorized: memorizedList.length, ayahsMemorized, stars, xp, level, nextLevelXp, prevLevelXp, avg, bestStreak: best, badges }
}

/** «منزلتك عند آخر آية تقرؤها»: آخر سورة وآية وصل لها في الحفظ الجديد */
export function currentRank(sessions: Session[], homework?: { kind: 'new' | 'review'; surahs: number[]; ranges?: Record<number, [number, number]> }[]) {
  const hw = homework?.find((h) => h.kind === 'new' && h.surahs.length > 0)
  if (hw) {
    const s = surah(hw.surahs[0])
    const r = hw.ranges?.[s.n]
    const ayah = r ? (r[0] === r[1] ? String(r[0]) : `${r[0]}–${r[1]}`) : `1–${s.ayahs}`
    return { surah: s, ayah }
  }
  const news = sessions
    .filter((s) => s.kind === 'new')
    .sort((a, b) => b.session_date.localeCompare(a.session_date) || b.created_at.localeCompare(a.created_at))
  if (!news.length) return null
  const s = news[0]
  return { surah: surah(s.surah), ayah: String(s.to_ayah) }
}
