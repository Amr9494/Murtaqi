import { useCallback, useEffect, useState } from 'react'
import { useI18n } from '../lib/i18n'
import { TOUR_UI, type TourStep } from '../lib/tourSteps'

const seenKey = (id: string) => `murtaqi.tourSeen.${id}`

function hasSeen(id: string) {
  try {
    return localStorage.getItem(seenKey(id)) === '1'
  } catch {
    return true
  }
}

function markSeen(id: string) {
  try {
    localStorage.setItem(seenKey(id), '1')
  } catch {}
}

/**
 * مكوّن الجولة التفاعلية:
 * - عند أول دخول للمستخدم الجديد، يعرض رسالة ترحيبية تسأله إن كان يرغب في أخذ الجولة.
 * - زر «🧭 جولة» متاح دائمًا في أعلى الصفحة، وعند الضغط عليه يفتح قائمة بكل النقاط
 *   ليختار إما «ابدأ الجولة كاملة» أو ينتقل مباشرةً لأي نقطة بعينها.
 */
export function GuidedTour({
  tourId,
  steps,
  autoPrompt = true,
  light = false
}: {
  tourId: string
  steps: TourStep[]
  /** عرض رسالة الترحيب تلقائيًا أول مرة يدخل المستخدم هذه الصفحة */
  autoPrompt?: boolean
  /** ألوان الزر فوق خلفية داكنة */
  light?: boolean
}) {
  const { lang } = useI18n()
  const [askFirst, setAskFirst] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [stepIdx, setStepIdx] = useState<number | null>(null)
  const [rect, setRect] = useState<DOMRect | null>(null)

  const u = (k: keyof typeof TOUR_UI) => TOUR_UI[k][lang]

  useEffect(() => {
    if (!autoPrompt || hasSeen(tourId)) return
    const timer = setTimeout(() => setAskFirst(true), 600)
    return () => clearTimeout(timer)
  }, [tourId, autoPrompt])

  const measure = useCallback(() => {
    if (stepIdx === null) return setRect(null)
    const step = steps[stepIdx]
    if (!step?.target) return setRect(null)
    const el = document.querySelector<HTMLElement>(step.target)
    if (!el) return setRect(null)
    setRect(el.getBoundingClientRect())
  }, [stepIdx, steps])

  useEffect(() => {
    if (stepIdx === null) {
      setRect(null)
      return
    }
    const step = steps[stepIdx]
    step?.before?.()
    const t1 = setTimeout(() => {
      if (step?.target) {
        const el = document.querySelector<HTMLElement>(step.target)
        el?.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' })
      }
      measure()
    }, 80)
    const t2 = setTimeout(measure, 360)
    window.addEventListener('resize', measure)
    window.addEventListener('scroll', measure, true)
    return () => {
      clearTimeout(t1)
      clearTimeout(t2)
      window.removeEventListener('resize', measure)
      window.removeEventListener('scroll', measure, true)
    }
  }, [stepIdx, steps, measure])

  const startAt = (i: number) => {
    markSeen(tourId)
    setAskFirst(false)
    setMenuOpen(false)
    setStepIdx(i)
  }

  const closeTour = () => {
    markSeen(tourId)
    setStepIdx(null)
  }

  const dismissPrompt = () => {
    markSeen(tourId)
    setAskFirst(false)
  }

  const cur = stepIdx !== null ? steps[stepIdx] : null

  // حساب موضع بطاقة الشرح فوق أو تحت العنصر المظلّل
  const pad = 6
  const vw = typeof window !== 'undefined' ? window.innerWidth : 375
  const vh = typeof window !== 'undefined' ? window.innerHeight : 700
  const cardW = Math.min(340, vw - 24)
  let cardTop = Math.round(vh / 2 - 90)
  let cardLeft = Math.round((vw - cardW) / 2)
  if (rect) {
    const spaceBelow = vh - rect.bottom
    const placeBelow = spaceBelow >= 190 || rect.top < 190
    cardTop = placeBelow ? Math.min(vh - 185, Math.round(rect.bottom + pad + 10)) : Math.max(12, Math.round(rect.top - pad - 180))
    cardLeft = Math.max(12, Math.min(vw - cardW - 12, Math.round(rect.left + rect.width / 2 - cardW / 2)))
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setAskFirst(false)
          setMenuOpen(true)
        }}
        className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-extrabold transition active:scale-95 ${
          light ? 'bg-white/20 text-white hover:bg-white/30 backdrop-blur' : 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200 hover:bg-indigo-100'
        }`}
      >
        <span>🧭</span>
        <span>{u('btn')}</span>
      </button>

      {/* رسالة الترحيب أول مرة يدخل مستخدم جديد */}
      {askFirst && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm space-y-3 rounded-3xl bg-white p-5 text-center text-slate-900 shadow-2xl">
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-indigo-50 text-3xl">🧭</div>
            <h2 className="text-lg font-extrabold">{u('welcomeTitle')}</h2>
            <p className="text-sm leading-6 text-slate-600">{u('welcomeBody')}</p>
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => startAt(0)}
                className="flex-1 rounded-2xl bg-indigo-600 py-2.5 text-sm font-extrabold text-white hover:bg-indigo-700 active:scale-95"
              >
                ▶️ {u('startFull')}
              </button>
              <button
                type="button"
                onClick={dismissPrompt}
                className="rounded-2xl bg-slate-100 px-4 py-2.5 text-sm font-bold text-slate-600 hover:bg-slate-200"
              >
                {u('later')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* قائمة النقاط عند الضغط على زر «🧭 جولة» */}
      {menuOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-3 sm:items-center" onClick={() => setMenuOpen(false)}>
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[85vh] w-full max-w-md space-y-3 overflow-y-auto rounded-3xl bg-white p-5 text-start text-slate-900 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-extrabold">🧭 {u('menuTitle')}</h2>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                className="grid h-8 w-8 place-items-center rounded-full bg-slate-100 text-sm font-bold text-slate-600 hover:bg-slate-200"
              >
                ✕
              </button>
            </div>
            <p className="text-xs text-slate-500">{u('menuSub')}</p>
            <button
              type="button"
              onClick={() => startAt(0)}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-indigo-600 py-3 text-sm font-extrabold text-white shadow-sm hover:bg-indigo-700 active:scale-[0.99]"
            >
              <span>▶️</span>
              <span>{u('startFull')}</span>
            </button>
            <div className="space-y-1.5 pt-1">
              {steps.map((s, i) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => startAt(i)}
                  className="flex w-full items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-start transition hover:border-indigo-300 hover:bg-indigo-50/60"
                >
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white text-lg shadow-xs">{s.icon}</span>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-extrabold text-slate-900">{s.title[lang]}</div>
                    <div className="line-clamp-1 text-xs text-slate-500">{s.body[lang]}</div>
                  </div>
                  <span className="text-xs font-bold text-indigo-600" dir="ltr">
                    {i + 1}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* طبقة التظليل والإطار المضيء (Spotlight) أثناء الجولة */}
      {cur && stepIdx !== null && (
        <div className="fixed inset-0 z-50">
          {/* خلفية النقر للإغلاق */}
          <div className="fixed inset-0" onClick={closeTour} />
          {rect ? (
            <div
              className="pointer-events-none fixed rounded-2xl ring-4 ring-amber-400 transition-all duration-200"
              style={{
                top: Math.max(2, rect.top - pad),
                left: Math.max(2, rect.left - pad),
                width: rect.width + pad * 2,
                height: rect.height + pad * 2,
                boxShadow: '0 0 0 9999px rgba(15, 23, 42, 0.58)'
              }}
            />
          ) : (
            <div className="pointer-events-none fixed inset-0 bg-slate-950/60" />
          )}

          {/* بطاقة الشرح العائمة */}
          <div
            style={{ top: cardTop, left: cardLeft, width: cardW }}
            className="fixed z-10 space-y-3 rounded-3xl border-2 border-amber-300 bg-white p-4 text-start text-slate-900 shadow-2xl transition-all duration-200"
          >
            <div className="flex items-start gap-2.5">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-amber-50 text-xl">{cur.icon}</span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-extrabold text-slate-900">{cur.title[lang]}</h3>
                  <button type="button" onClick={closeTour} className="text-xs font-bold text-slate-400 hover:text-slate-700">
                    ✕
                  </button>
                </div>
                <p className="mt-1 text-xs leading-5 text-slate-600">{cur.body[lang]}</p>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
              <div className="flex items-center gap-2">
                <span className="text-xs font-extrabold text-slate-400" dir="ltr">
                  {stepIdx + 1} / {steps.length}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setStepIdx(null)
                    setMenuOpen(true)
                  }}
                  className="text-xs font-bold text-indigo-600 hover:underline"
                >
                  {u('topics')}
                </button>
              </div>
              <div className="flex items-center gap-1.5">
                {stepIdx > 0 && (
                  <button
                    type="button"
                    onClick={() => setStepIdx(stepIdx - 1)}
                    className="rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-200"
                  >
                    {u('prev')}
                  </button>
                )}
                {stepIdx < steps.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setStepIdx(stepIdx + 1)}
                    className="rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-extrabold text-white hover:bg-indigo-700"
                  >
                    {u('next')}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={closeTour}
                    className="rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-extrabold text-white hover:bg-emerald-700"
                  >
                    {u('done')}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
