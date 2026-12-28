import { useEffect, useRef, useState } from 'react'
import { useI18n } from '../lib/i18n'
import { SURAHS, surahName } from '../lib/quran'
import { isWhole, wholeSurah, type Item } from '../lib/book'
import { itemKey, loadSurah, recitationTargets, type AyahRow, type Target } from '../lib/mushaf'
import type { Kind } from '../lib/homework'
import type { Learner } from '../lib/types'
import { itemLabel, KIND_STYLE } from './Book'

const SIZE_KEY = 'murtaqi.mushafSize'
const SIZES = [20, 24, 28, 33, 39, 46]
const font = { fontFamily: "'KFGQPC Hafs'" }

function useSize() {
  const [size, setSize] = useState(() => {
    try {
      const x = Number(localStorage.getItem(SIZE_KEY))
      return SIZES.includes(x) ? x : 28
    } catch {
      return 28
    }
  })
  const resize = (d: number) => {
    const x = SIZES[Math.min(SIZES.length - 1, Math.max(0, SIZES.indexOf(size) + d))]
    setSize(x)
    try {
      localStorage.setItem(SIZE_KEY, String(x))
    } catch {
      // مش مهم: الحجم هيرجع للعادي المرة الجاية
    }
  }
  return [size, resize] as const
}

function SizeButtons({ size, resize }: { size: number; resize: (d: number) => void }) {
  const { t } = useI18n()
  return (
    <>
      <button type="button" aria-label={t('mushafSmaller')} disabled={size === SIZES[0]} onClick={() => resize(-1)} className="h-10 w-10 shrink-0 rounded-xl bg-slate-100 text-sm font-bold disabled:opacity-30">
        A−
      </button>
      <button type="button" aria-label={t('mushafBigger')} disabled={size === SIZES[SIZES.length - 1]} onClick={() => resize(1)} className="h-10 w-10 shrink-0 rounded-xl bg-slate-100 text-base font-bold disabled:opacity-30">
        A+
      </button>
    </>
  )
}

/** نص السورة نفسه، واقف على أول آية مطلوبة */
function SurahText({ at, size, onShown }: { at: Item; size: number; onShown?: (key: string) => void }) {
  const { t, lang } = useI18n()
  const [rows, setRows] = useState<{ n: number; list: AyahRow[] } | null>(null)
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading')
  const [retry, setRetry] = useState(0)
  const box = useRef<HTMLDivElement | null>(null)
  const { s: n, from } = at

  useEffect(() => {
    let live = true
    setState('loading')
    // الخط لازم يوصل قبل النص، عشان الآيات ما تظهرش بخط تاني ناقص علامات
    Promise.all([loadSurah(n), document.fonts.load("28px 'KFGQPC Hafs'", 'ٱللَّهِ')])
      .then(([list, faces]) => {
        if (!faces.length) throw new Error('font')
        if (live) {
          setRows({ n, list })
          setState('ok')
        }
      })
      .catch(() => live && setState('error'))
    return () => {
      live = false
    }
  }, [n, retry])

  const shown = state === 'ok' && rows && rows.n === n ? rows.list : null
  useEffect(() => {
    const el = box.current
    if (!shown || !el) return
    const a = el.querySelector<HTMLElement>(`[data-ayah="${from}"]`)
    el.scrollTop = from > 1 && a ? a.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop - 16 : 0
    onShown?.(itemKey(at))
  }, [shown, from, at.to])

  const pages: { page: number; ayahs: { no: number; text: string }[] }[] = []
  shown?.forEach(([page, text], i) => {
    if (pages[pages.length - 1]?.page !== page) pages.push({ page, ayahs: [] })
    pages[pages.length - 1].ayahs.push({ no: i + 1, text })
  })

  return (
    <div ref={box} data-mushaf={state} className="flex-1 overflow-y-auto bg-[#fffdf5] px-4 py-3">
      {state === 'error' && (
        <div className="space-y-3 pt-10 text-center">
          <p className="text-sm font-semibold text-rose-700">{t('mushafError')}</p>
          <button type="button" onClick={() => setRetry((x) => x + 1)} className="rounded-xl bg-slate-100 px-4 py-2 text-sm font-bold">
            {t('liveRetry')}
          </button>
        </div>
      )}
      {state === 'loading' && <p className="pt-10 text-center text-sm text-slate-500">{t('loading')}</p>}
      {shown && (
        <div dir="rtl" lang="ar" className="text-slate-900" style={{ ...font, fontSize: size, lineHeight: 2.1 }}>
          {at.s !== 1 && at.s !== 9 && <p className="text-center">{BASMALA}</p>}
          {pages.map((p) => (
            <div key={p.page}>
              <p className="text-justify">
                {p.ayahs.map((a) => (
                  <span key={a.no}>
                    <span data-ayah={a.no} className={!isWhole(at) && a.no >= at.from && a.no <= at.to ? 'bg-amber-100' : ''}>
                      {a.text}
                    </span>{' '}
                  </span>
                ))}
              </p>
              <div className="my-2 flex items-center gap-2 font-sans text-xs text-slate-400" style={{ lineHeight: 1.5 }} dir={lang === 'ar' ? 'rtl' : 'ltr'}>
                <span className="h-px flex-1 bg-slate-200" />
                {t('mushafPage', { n: p.page })}
                <span className="h-px flex-1 bg-slate-200" />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

/** اللي الطالب بيشوفه لما المدرس يشارك المصحف: نفس السورة ونفس الآيات المتعلّمة */
export function SharedMushaf({ at, onShown }: { at: Item; onShown: (key: string) => void }) {
  const { t, lang } = useI18n()
  const [size, resize] = useSize()
  return (
    <section aria-label={t('mushaf')} data-shared={itemKey(at)} className="flex h-full flex-col bg-white">
      <header className="flex items-center gap-1.5 border-b border-slate-100 p-1.5 ps-3">
        <b className="min-w-0 flex-1 truncate text-sm">📖 {itemLabel(at, lang)}</b>
        <SizeButtons size={size} resize={resize} />
      </header>
      <SurahText at={at} size={size} onShown={onShown} />
    </section>
  )
}

/** المصحف للمدرس جنب المكالمة. بيفتح على اللي الطالب هيسمّعه، والطالب ما بيشوفوش إلا لو المدرس شاركه */
export default function Mushaf({
  learner,
  first,
  canShare,
  shared,
  seen,
  onShare,
  onClose
}: {
  learner: Learner | null
  /** النوع اللي يفتح عليه */
  first: Kind
  /** فيه طالب متصل فعلاً */
  canShare: boolean
  shared: Item | null
  /** مفتاح آخر حاجة ظهرت عند الطالب */
  seen: string
  onShare: (at: Item | null) => void
  onClose: () => void
}) {
  const { t, lang } = useI18n()
  const [targets, setTargets] = useState<Target[]>([])
  const [at, setAt] = useState<Item | null>(null)
  const [size, resize] = useSize()
  const id = learner?.id

  useEffect(() => {
    let live = true
    setTargets([])
    setAt(null)
    if (!id) {
      setAt(wholeSurah(1))
      return
    }
    recitationTargets(id)
      .catch(() => [] as Target[])
      .then((list) => {
        if (!live) return
        setTargets(list)
        // لو المدرس اختار سورة قبل ما الواجب يوصل، نسيب اختياره
        setAt((o) => o ?? list.find((x) => x.kind === first) ?? list[0] ?? wholeSurah(1))
      })
    return () => {
      live = false
    }
  }, [id, first])

  const n = at?.s
  /** المشاركة بتمشي مع السورة اللي المدرس يفتحها. المراجعة تسميع من الحفظ، فبتوقف المشاركة */
  const open = (x: Item, kind?: Kind) => {
    setAt(x)
    if (shared) onShare(kind === 'review' ? null : x)
  }
  const arrived = !!shared && seen === itemKey(shared)

  return (
    <section aria-label={t('mushaf')} className="flex h-[62vh] min-h-[340px] flex-col overflow-hidden rounded-3xl bg-white shadow-lg ring-1 ring-slate-200 lg:h-[78vh]">
      <header className="space-y-2 border-b border-slate-100 p-3">
        <div className="flex items-center gap-1.5">
          <span aria-hidden>📖</span>
          <select
            aria-label={t('surahWord')}
            value={n ?? ''}
            onChange={(e) => open(wholeSurah(Number(e.target.value)))}
            className="h-10 min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-2 text-sm font-bold"
          >
            {SURAHS.map((s) => (
              <option key={s.n} value={s.n}>
                {s.n}. {surahName(s.n, lang)}
              </option>
            ))}
          </select>
          <SizeButtons size={size} resize={resize} />
          <button type="button" aria-label={t('close')} onClick={onClose} className="h-10 w-10 shrink-0 rounded-xl bg-slate-100 font-bold">
            ✕
          </button>
        </div>
        {targets.length > 0 && (
          <div className="flex gap-1.5 overflow-x-auto pb-0.5">
            {targets.map((x) => {
              const on = !!at && x.s === at.s && x.from === at.from && x.to === at.to
              return (
                <button
                  key={`${x.kind}${x.s}`}
                  type="button"
                  data-target={x.s}
                  aria-pressed={on}
                  onClick={() => open({ s: x.s, from: x.from, to: x.to }, x.kind)}
                  className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-bold ${on ? KIND_STYLE[x.kind].on : `border ${KIND_STYLE[x.kind].box} ${KIND_STYLE[x.kind].text}`}`}
                >
                  {KIND_STYLE[x.kind].icon} {itemLabel(x, lang)}
                </button>
              )
            })}
          </div>
        )}
        {at && (canShare || shared) && (
          <button
            type="button"
            data-share={shared ? (arrived ? 'seen' : 'sent') : 'off'}
            aria-pressed={!!shared}
            onClick={() => onShare(shared ? null : at)}
            className={`w-full rounded-xl px-3 py-2 text-sm font-extrabold active:scale-[.99] ${shared ? (arrived ? 'bg-emerald-600 text-white' : 'bg-amber-100 text-amber-900') : 'bg-indigo-600 text-white'}`}
          >
            {shared ? t(arrived ? 'mushafSeen' : 'mushafSending') : `📤 ${t('mushafShare', { name: learner?.name ?? '' })}`}
          </button>
        )}
      </header>

      {at ? <SurahText at={at} size={size} /> : <div className="flex-1" />}
      <footer className="flex items-center justify-between gap-2 border-t border-slate-100 px-3 py-1.5 text-[11px] text-slate-500">
        <span>{t('mushafSource')}</span>
        {n && (
          <a href={`https://quran.com/${n}`} target="_blank" rel="noopener noreferrer" className="shrink-0 font-bold text-indigo-600">
            Quran.com ↗
          </a>
        )}
      </footer>
    </section>
  )
}

/** نص الآية الأولى من الفاتحة من نفس الملف، من غير رقم الآية */
const BASMALA = 'بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ'
