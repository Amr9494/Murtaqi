import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useI18n } from '../lib/i18n'
import { DEMO_ID } from '../lib/demo'
import { KID_TOUR_STEPS, STUDENT_TOUR_STEPS, TEACHER_TOUR_STEPS, TOUR_UI, type TourStep } from '../lib/tourSteps'

export type TourKind = 'teacher' | 'kid' | 'student'

const seenKey = (kind: TourKind) => `murtaqi.tourSeen.v2.${kind}`
const hasSeen = (kind: TourKind) => {
  try {
    return localStorage.getItem(seenKey(kind)) === '1'
  } catch {
    return true
  }
}
const markSeen = (kind: TourKind) => {
  try {
    localStorage.setItem(seenKey(kind), '1')
  } catch {}
}

const stepsFor = (kind: TourKind): TourStep[] =>
  kind === 'teacher' ? TEACHER_TOUR_STEPS : kind === 'kid' ? KID_TOUR_STEPS : STUDENT_TOUR_STEPS

/** بث إجراء لصفحة معينة (مثل فتح تبويب المصحف أو التقويم أو المراجعة) */
export function useTourAction(prefix: string, onAction: (sub: string) => void) {
  useEffect(() => {
    const handler = (e: Event) => {
      const val = (e as CustomEvent<string>).detail
      if (typeof val === 'string' && val.startsWith(`${prefix}:`)) {
        onAction(val.slice(prefix.length + 1))
      }
    }
    window.addEventListener('murtaqi:tour-action', handler)
    return () => window.removeEventListener('murtaqi:tour-action', handler)
  }, [prefix, onAction])
}

interface TourCtxValue {
  openMenu: (kind: TourKind, studentId?: string) => void
  promptIfNew: (kind: TourKind, studentId?: string) => void
}

const TourCtx = createContext<TourCtxValue>({
  openMenu: () => {},
  promptIfNew: () => {}
})

/**
 * مزوّد الجولة الشاملة على مستوى التطبيق (App.tsx):
 * - يستمر أثناء الانتقال بين الصفحات (/teacher ← /teacher/live ← /teacher/s/:id).
 * - يعرض رسالة ترحيب لأول مرة، وزر «🧭 جولة» يفتح فهرسًا كاملًا لكل النقاط في كل الصفحات.
 */
export function TourProvider({ children }: { children: ReactNode }) {
  const { lang } = useI18n()
  const nav = useNavigate()
  const loc = useLocation()

  const [kind, setKind] = useState<TourKind>('teacher')
  const [studentId, setStudentId] = useState<string>(DEMO_ID)
  const [askFirst, setAskFirst] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [stepIdx, setStepIdx] = useState<number | null>(null)
  const [rect, setRect] = useState<DOMRect | null>(null)

  const u = (k: keyof typeof TOUR_UI) => TOUR_UI[k][lang]
  const steps = stepsFor(kind)
  const cur = stepIdx !== null ? steps[stepIdx] : null

  const openMenu = useCallback((k: TourKind, sid?: string) => {
    setKind(k)
    if (sid) setStudentId(sid)
    setAskFirst(false)
    setStepIdx(null)
    setMenuOpen(true)
  }, [])

  const promptIfNew = useCallback((k: TourKind, sid?: string) => {
    if (hasSeen(k)) return
    setKind(k)
    if (sid) setStudentId(sid)
    setAskFirst(true)
  }, [])

  const measure = useCallback(() => {
    if (stepIdx === null) return setRect(null)
    const step = steps[stepIdx]
    if (!step?.target) return setRect(null)
    const el = document.querySelector<HTMLElement>(step.target)
    if (!el) return setRect(null)
    setRect(el.getBoundingClientRect())
  }, [stepIdx, steps])

  // عند تغيير الخطوة: انتقل للصفحة المطلوبة تلقائيًا، ثم بث الإجراء (مثل فتح تبويب)، ثم قِس موضع العنصر
  useEffect(() => {
    if (stepIdx === null) {
      setRect(null)
      return
    }
    const step = steps[stepIdx]
    if (!step) return

    if (step.route) {
      const targetRoute = step.route.replace(':studentId', studentId || DEMO_ID)
      if (loc.pathname !== targetRoute) {
        nav(targetRoute)
      }
    }

    const runActionAndMeasure = () => {
      if (step.action) {
        window.dispatchEvent(new CustomEvent('murtaqi:tour-action', { detail: step.action }))
      }
      setTimeout(() => {
        if (step.target) {
          const el = document.querySelector<HTMLElement>(step.target)
          el?.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' })
        }
        measure()
      }, 120)
    }

    const t1 = setTimeout(runActionAndMeasure, 160)
    const t2 = setTimeout(runActionAndMeasure, 520)
    const t3 = setTimeout(measure, 950)

    window.addEventListener('resize', measure)
    window.addEventListener('scroll', measure, true)
    return () => {
      clearTimeout(t1)
      clearTimeout(t2)
      clearTimeout(t3)
      window.removeEventListener('resize', measure)
      window.removeEventListener('scroll', measure, true)
    }
  }, [stepIdx, steps, studentId, loc.pathname, nav, measure])

  const startAt = (i: number) => {
    markSeen(kind)
    setAskFirst(false)
    setMenuOpen(false)
    setStepIdx(i)
  }

  const closeTour = () => {
    markSeen(kind)
    setStepIdx(null)
    // بعد انتهاء جولة المدرس، ارجع به لصفحته الرئيسية لو كان على الطالب التجريبي
    if (kind === 'teacher' && loc.pathname === `/teacher/s/${DEMO_ID}`) {
      nav('/teacher')
    }
  }

  const dismissPrompt = () => {
    markSeen(kind)
    setAskFirst(false)
  }

  // حساب موضع بطاقة الشرح
  const pad = 6
  const vw = typeof window !== 'undefined' ? window.innerWidth : 375
  const vh = typeof window !== 'undefined' ? window.innerHeight : 700
  const cardW = Math.min(360, vw - 24)
  let cardTop = Math.round(vh / 2 - 105)
  let cardLeft = Math.round((vw - cardW) / 2)
  if (rect) {
    const spaceBelow = vh - rect.bottom
    const placeBelow = spaceBelow >= 210 || rect.top < 210
    cardTop = placeBelow ? Math.min(vh - 205, Math.round(rect.bottom + pad + 10)) : Math.max(12, Math.round(rect.top - pad - 200))
    cardLeft = Math.max(12, Math.min(vw - cardW - 12, Math.round(rect.left + rect.width / 2 - cardW / 2)))
  }

  return (
    <TourCtx.Provider value={{ openMenu, promptIfNew }}>
      {children}

      {/* رسالة الترحيب لأول مرة */}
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

      {/* فهرس النقاط الكامل */}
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
            <p className="text-xs leading-5 text-slate-500">{u('menuSub')}</p>
            <button
              type="button"
              onClick={() => startAt(0)}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-indigo-600 py-3 text-sm font-extrabold text-white shadow-sm hover:bg-indigo-700 active:scale-[0.99]"
            >
              <span>▶️</span>
              <span>{u('startFull')}</span>
            </button>
            <div className="space-y-1.5 pt-1">
              {steps.map((s, i) => {
                const prevSec = i > 0 ? steps[i - 1].section?.[lang] : null
                const sec = s.section?.[lang]
                return (
                  <div key={s.id} className="space-y-1.5">
                    {sec && sec !== prevSec && (
                      <div className="pt-2 text-[11px] font-extrabold tracking-wide text-indigo-700">{sec}</div>
                    )}
                    <button
                      type="button"
                      onClick={() => startAt(i)}
                      className="flex w-full items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-start transition hover:border-indigo-300 hover:bg-indigo-50/60"
                    >
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white text-lg shadow-xs">{s.icon}</span>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-extrabold text-slate-900">{s.title[lang]}</div>
                        <div className="line-clamp-1 text-xs text-slate-500">{s.body[lang]}</div>
                      </div>
                    </button>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )}

      {/* طبقة التظليل والإطار المضيء أثناء الجولة */}
      {cur && stepIdx !== null && (
        <div className="fixed inset-0 z-50">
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

          <div
            style={{ top: cardTop, left: cardLeft, width: cardW }}
            className="fixed z-10 space-y-3 rounded-3xl border-2 border-amber-300 bg-white p-4 text-start text-slate-900 shadow-2xl transition-all duration-200"
          >
            <div className="flex items-start gap-2.5">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-amber-50 text-xl">{cur.icon}</span>
              <div className="min-w-0 flex-1">
                {cur.section && <div className="text-[11px] font-extrabold text-indigo-600">{cur.section[lang]}</div>}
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
    </TourCtx.Provider>
  )
}

/** زر «🧭 جولة» يوضع في الهيدر لفتح الفهرس الكامل أو عرض الترحيب لأول مرة */
export function TourButton({
  kind,
  studentId,
  autoPrompt = false,
  light = false
}: {
  kind: TourKind
  studentId?: string
  autoPrompt?: boolean
  light?: boolean
}) {
  const { lang } = useI18n()
  const { openMenu, promptIfNew } = useContext(TourCtx)

  useEffect(() => {
    if (!autoPrompt) return
    const timer = setTimeout(() => promptIfNew(kind, studentId), 650)
    return () => clearTimeout(timer)
  }, [autoPrompt, kind, studentId, promptIfNew])

  return (
    <button
      type="button"
      onClick={() => openMenu(kind, studentId)}
      className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-extrabold transition active:scale-95 ${
        light ? 'bg-white/20 text-white hover:bg-white/30 backdrop-blur' : 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200 hover:bg-indigo-100'
      }`}
    >
      <span>🧭</span>
      <span>{TOUR_UI.btn[lang]}</span>
    </button>
  )
}
