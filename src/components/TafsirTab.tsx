import { useCallback, useEffect, useState } from 'react'
import { useI18n } from '../lib/i18n'
import { surahName } from '../lib/quran'
import type { useLearnerData } from '../lib/data'
import { openTafsirGame, syncTafsirProgress, TAFSIR_SURAHS, type TafsirProgress } from '../lib/tafsir'
import { Btn, Empty, Spinner } from './ui'

export default function TafsirTab({ d }: { d: ReturnType<typeof useLearnerData> }) {
  const { t, lang } = useI18n()
  const learner = d.learner!
  const [prog, setProg] = useState<TafsirProgress | null>(null)

  const memorized = TAFSIR_SURAHS.filter((n) => d.progress.get(n)?.memorized)

  const load = useCallback(async () => {
    const res = await syncTafsirProgress(learner.id)
    setProg(res)
  }, [learner.id])

  useEffect(() => {
    void load()
    const onShow = () => void load()
    window.addEventListener('pageshow', onShow)
    window.addEventListener('focus', onShow)
    return () => {
      window.removeEventListener('pageshow', onShow)
      window.removeEventListener('focus', onShow)
    }
  }, [load])

  if (!prog) return <Spinner />

  if (memorized.length === 0) {
    return (
      <div className="space-y-3">
        <Empty>
          <div className="space-y-2 py-2">
            <div className="text-4xl">💡</div>
            <div className="text-base font-extrabold text-slate-800">{t('tafsirEmptyTitle')}</div>
            <p className="text-sm text-slate-500">{t('tafsirEmptyDesc')}</p>
          </div>
        </Empty>
      </div>
    )
  }

  const doneCount = memorized.filter((n) => n in prog.best).length
  const allNineDone = TAFSIR_SURAHS.every((n) => n in prog.best)

  return (
    <div className="space-y-4">
      {/* ملخص نقاط التفسير وفتح الخريطة */}
      <div className="rounded-3xl bg-gradient-to-br from-amber-400 via-amber-500 to-orange-500 p-5 text-white shadow-md">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold text-amber-100">{t('tafsir')}</div>
            <h2 className="text-2xl font-extrabold">💡 {t('tafsirHeroTitle')}</h2>
            <p className="mt-1 text-sm text-amber-50">{t('tafsirHeroDesc')}</p>
          </div>
          <div className="flex gap-2">
            <div className="rounded-2xl bg-white/20 px-3.5 py-2 text-center backdrop-blur">
              <div className="text-xl font-extrabold">{prog.totalPoints}</div>
              <div className="text-[11px] font-bold text-amber-100">{t('tafsirPoints')}</div>
            </div>
            <div className="rounded-2xl bg-white/20 px-3.5 py-2 text-center backdrop-blur">
              <div className="text-xl font-extrabold" dir="ltr">
                {doneCount}/{memorized.length}
              </div>
              <div className="text-[11px] font-bold text-amber-100">{t('tafsirDone')}</div>
            </div>
          </div>
        </div>
        <Btn
          onClick={() => openTafsirGame(learner, memorized, lang)}
          className="mt-4 w-full !bg-white !py-3 !text-amber-900 hover:!bg-amber-50"
        >
          🗺️ {t('tafsirOpenMap')}
        </Btn>
      </div>

      {/* السور المحفوظة المتاحة في التفسير */}
      <div className="grid gap-2.5 sm:grid-cols-2">
        {memorized.map((n) => {
          const score = prog.best[n]
          const done = score !== undefined
          return (
            <button
              key={n}
              type="button"
              onClick={() => openTafsirGame(learner, memorized, lang, n)}
              className={`flex items-center gap-3 rounded-2xl border p-3.5 text-start shadow-sm transition active:scale-[0.99] ${
                done ? 'border-emerald-200 bg-emerald-50/60 hover:bg-emerald-50' : 'border-slate-200 bg-white hover:bg-amber-50/40'
              }`}
            >
              <div
                className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl text-2xl font-extrabold ${
                  done ? 'bg-emerald-500 text-white' : 'bg-amber-100 text-amber-800'
                }`}
              >
                {done ? '✓' : '💡'}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-base font-extrabold text-slate-900">{surahName(n, lang)}</span>
                  {done && (
                    <span className="shrink-0 rounded-full bg-emerald-600 px-2 py-0.5 text-xs font-extrabold text-white" dir="ltr">
                      {score}/100
                    </span>
                  )}
                </div>
                <div className={`mt-0.5 text-xs font-bold ${done ? 'text-emerald-700' : 'text-amber-700'}`}>
                  {done ? `✅ ${t('tafsirSurahDone')}` : `🎮 ${t('tafsirSurahPlay')}`}
                </div>
              </div>
            </button>
          )
        })}
      </div>

      {/* الاختبار الشامل بعد إتمام السور التسع */}
      {(allNineDone || prog.exam !== null) && (
        <button
          type="button"
          onClick={() => openTafsirGame(learner, memorized, lang)}
          className="flex w-full items-center gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50 p-4 text-start shadow-sm transition hover:bg-amber-100/70"
        >
          <span className="text-3xl">🏅</span>
          <div className="min-w-0 flex-1">
            <div className="text-base font-extrabold text-amber-950">{t('tafsirExamTitle')}</div>
            <div className="text-xs font-bold text-amber-800">
              {prog.exam !== null ? `⭐ ${prog.exam}/200` : t('tafsirExamReady')}
            </div>
          </div>
          <span className="text-sm font-extrabold text-amber-900">←</span>
        </button>
      )}
    </div>
  )
}
