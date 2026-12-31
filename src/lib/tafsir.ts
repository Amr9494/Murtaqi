import { supabase } from './supabase'
import { isChosen, isGrown } from './age'
import { isDemo } from './demo'
import type { Lang } from './i18n'
import type { Learner } from './types'

/** السور المتاحة حالياً في لعبة التفسير (من الناس إلى قريش) */
export const TAFSIR_SURAHS = [114, 113, 112, 111, 110, 109, 108, 107, 106] as const

export interface TafsirProgress {
  /** أعلى درجة لكل سورة مكتملة (من 100) */
  best: Record<number, number>
  /** أعلى درجة في الاختبار الشامل (من 200) أو null لو لسه ما اتلعبش */
  exam: number | null
  /** مجموع النقاط */
  totalPoints: number
  /** هل جدول nour_progress جاهز في Supabase */
  ready: boolean
}

const prefix = (learnerId: string) => `nour.${learnerId}.`

function readLocal<T>(learnerId: string, key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(prefix(learnerId) + key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

function writeLocal(learnerId: string, key: string, value: unknown) {
  try {
    localStorage.setItem(prefix(learnerId) + key, JSON.stringify(value))
  } catch {}
}

/** قراءة تقدم التفسير ومزامنة النقاط بين المتصفح وSupabase بدون فقدان أي نقطة */
export async function syncTafsirProgress(learnerId: string): Promise<TafsirProgress> {
  const localBestRaw = readLocal<Record<string, number>>(learnerId, 'best', {})
  const best: Record<number, number> = {}
  for (const [k, v] of Object.entries(localBestRaw)) {
    const n = Number(k)
    if (TAFSIR_SURAHS.includes(n as (typeof TAFSIR_SURAHS)[number]) && typeof v === 'number') {
      best[n] = Math.max(0, Math.min(100, Math.round(v)))
    }
  }
  const localExamRaw = readLocal<number | null>(learnerId, 'exam', null)
  let exam: number | null = typeof localExamRaw === 'number' ? Math.max(0, Math.min(200, Math.round(localExamRaw))) : null

  let ready = true
  if (!isDemo(learnerId)) {
    const { data, error } = await supabase.from('nour_progress').select('stage, best').eq('learner_id', learnerId)
    if (error) {
      ready = false
    } else {
      const remoteBest: Record<string, number> = {}
      for (const row of (data as { stage: string; best: number }[]) ?? []) {
        remoteBest[row.stage] = row.best
        if (row.stage === 'exam') {
          exam = Math.max(exam ?? 0, row.best)
        } else {
          const n = Number(row.stage)
          if (TAFSIR_SURAHS.includes(n as (typeof TAFSIR_SURAHS)[number])) {
            best[n] = Math.max(best[n] ?? 0, row.best)
          }
        }
      }

      // لو المتصفح فيه نقاط أعلى من Supabase، نرفعها فورًا
      const toUpsert: { learner_id: string; stage: string; best: number; updated_at: string }[] = []
      const now = new Date().toISOString()
      for (const [k, v] of Object.entries(best)) {
        if (remoteBest[k] === undefined || v > remoteBest[k]) {
          toUpsert.push({ learner_id: learnerId, stage: k, best: v, updated_at: now })
        }
      }
      if (exam !== null && (remoteBest.exam === undefined || exam > remoteBest.exam)) {
        toUpsert.push({ learner_id: learnerId, stage: 'exam', best: exam, updated_at: now })
      }
      if (toUpsert.length) {
        await supabase.from('nour_progress').upsert(toUpsert, { onConflict: 'learner_id,stage' })
      }

      // نحدّث النسخة المحلية عشان اللعبة تقرأ أعلى نقاط لو الطالب فتح من جهاز تاني
      writeLocal(learnerId, 'best', best)
      if (exam !== null) writeLocal(learnerId, 'exam', exam)
    }
  }

  const totalPoints = Object.values(best).reduce((a, b) => a + b, 0) + (exam ?? 0)
  return { best, exam, totalPoints, ready }
}

/** تجهيز بيانات الطالب في localStorage وفتح صفحة لعبة التفسير */
export function openTafsirGame(learner: Learner, memorizedSurahs: number[], lang: Lang, surah?: number) {
  writeLocal(learner.id, 'ctx', {
    memorized: memorizedSurahs,
    avatar: isGrown(learner) && !isChosen(learner.avatar) ? 'gFalcon-6-0' : learner.avatar,
    grown: isGrown(learner),
    lang: lang === 'ar' ? 'ar' : 'en', // الفنلندية تفتح بالإنجليزية
    back: `/kid/${learner.id}?tab=tafsir`,
    name: learner.name
  })
  const params = new URLSearchParams({ learner: learner.id })
  if (surah) params.set('surah', String(surah))
  window.location.assign(`/nour/index.html?${params.toString()}`)
}
