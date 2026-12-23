import { SURAHS } from './quran'
import type { SurahProgress } from './progress'
import type { Session, SurahStatus } from './types'

export interface Cert {
  id: string // s114 أو j30
  kind: 'surah' | 'juz'
  n: number
  date: string // YYYY-MM-DD
}

// بداية كل جزء: [السورة، الآية]
const JUZ_START: [number, number][] = [
  [1, 1], [2, 142], [2, 253], [3, 93], [4, 24], [4, 148], [5, 82], [6, 111], [7, 88], [8, 41],
  [9, 93], [11, 6], [12, 53], [15, 1], [17, 1], [18, 75], [21, 1], [23, 1], [25, 21], [27, 56],
  [29, 46], [33, 31], [36, 28], [39, 32], [41, 47], [46, 1], [51, 31], [58, 1], [67, 1], [78, 1]
]

/** كل السور اللي ليها آيات في الجزء (حتى لو بدأت في الجزء اللي قبله) */
export function surahsInJuz(juz: number) {
  const first = JUZ_START[juz - 1][0]
  const next = JUZ_START[juz]
  const last = !next ? 114 : next[1] === 1 ? next[0] - 1 : next[0]
  return SURAHS.filter((s) => s.n >= first && s.n <= last)
}

/** الشهادات بتتحسب لوحدها من السور المحفوظة: واحدة لكل سورة وواحدة لكل جزء كامل. الأحدث الأول */
export function earnedCerts(progress: Map<number, SurahProgress>, statuses: SurahStatus[], sessions: Session[]): Cert[] {
  const today = new Date().toISOString().slice(0, 10)
  const dates = new Map<number, string>()
  for (const p of progress.values()) {
    if (!p.memorized) continue
    const st = statuses.find((s) => s.surah === p.n && s.status === 'memorized')
    const last = sessions.filter((s) => s.surah === p.n && s.kind === 'new').map((s) => s.session_date).sort().pop()
    dates.set(p.n, st?.updated_at?.slice(0, 10) ?? last ?? today)
  }
  const certs: Cert[] = [...dates].map(([n, date]) => ({ id: `s${n}`, kind: 'surah', n, date }))
  for (let j = 1; j <= 30; j++) {
    const ds = surahsInJuz(j).map((s) => dates.get(s.n))
    if (ds.every(Boolean)) certs.push({ id: `j${j}`, kind: 'juz', n: j, date: (ds as string[]).sort().pop()! })
  }
  return certs.sort((a, b) => b.date.localeCompare(a.date) || (a.kind === b.kind ? b.n - a.n : a.kind === 'juz' ? -1 : 1))
}
