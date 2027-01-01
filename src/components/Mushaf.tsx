import { Fragment, useCallback, useEffect, useRef, useState } from 'react'
import { useI18n } from '../lib/i18n'
import { SURAHS, surah, surahName } from '../lib/quran'
import { isWhole, wholeSurah, type Item } from '../lib/book'
import { itemKey, loadSurah, readPos, topOf, type BoardMsg, type LiveMark, type ScrollPos, loadSurahRubs, recitationTargets, type AyahRow, type SurahRub, type Target } from '../lib/mushaf'
import {
  clearWordMark,
  fetchAllMarks,
  fetchSurahMarks,
  MARK_KINDS,
  MARK_STYLE,
  setWordMark,
  splitAyahWords,
  wordKey,
  type MarkKind,
  type MushafMark
} from '../lib/mushafMarks'
import { channelId, supabase } from '../lib/supabase'
import { isDemo } from '../lib/demo'
import type { Kind } from '../lib/homework'
import type { Learner } from '../lib/types'
import { itemLabel, KIND_STYLE } from './Book'

const SIZE_KEY = 'murtaqi.mushafSize'
const SIZES = [20, 24, 28, 33, 39, 46]
const font = { fontFamily: "'KFGQPC Hafs'" }

type Tool = MarkKind | 'erase'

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

/** شريط انتقال سريع لرقم آية أو ربع معيّن داخل السورة */
function SurahJumpBar({ at, onJump }: { at: Item; onJump: (x: Item) => void }) {
  const { t } = useI18n()
  const [rubs, setRubs] = useState<SurahRub[]>([])
  const [ayahInput, setAyahInput] = useState(String(at.from))
  const max = surah(at.s).ayahs

  useEffect(() => {
    setAyahInput(String(at.from))
  }, [at.s, at.from])

  useEffect(() => {
    let live = true
    setRubs([])
    loadSurahRubs(at.s)
      .then((list) => live && setRubs(list))
      .catch(() => live && setRubs([]))
    return () => {
      live = false
    }
  }, [at.s])

  const activeRub = rubs.find((r) => at.from === r.from && at.to === r.to)?.index ?? ''

  const jumpAyah = (raw: string) => {
    setAyahInput(raw)
    const v = Number(raw)
    if (!Number.isInteger(v) || v < 1 || v > max) return
    onJump(v === 1 ? wholeSurah(at.s) : { s: at.s, from: v, to: v })
  }

  return (
    <div className="flex items-center gap-1.5">
      <label className="flex shrink-0 items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-bold text-slate-600">
        <span>{t('mushafJumpAyah')}</span>
        <input
          type="number"
          inputMode="numeric"
          min={1}
          max={max}
          value={ayahInput}
          onFocus={(e) => e.target.select()}
          onChange={(e) => jumpAyah(e.target.value)}
          className="h-7 w-14 rounded-lg border border-slate-200 bg-white text-center text-sm font-extrabold text-slate-900"
        />
        <span className="text-[11px] text-slate-400" dir="ltr">
          /{max}
        </span>
      </label>
      {rubs.length > 1 && (
        <select
          aria-label={t('mushafJumpRub')}
          value={activeRub}
          onChange={(e) => {
            const r = rubs.find((x) => x.index === Number(e.target.value))
            if (r) onJump({ s: at.s, from: r.from, to: r.to })
          }}
          className="h-9 min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-2 text-xs font-bold text-slate-800"
        >
          <option value="">۞ {t('mushafJumpRub')}</option>
          {rubs.map((r) => (
            <option key={r.index} value={r.index}>
              {r.hasMarker ? '۞ ' : ''}
              {r.preview} ({r.from}–{r.to})
            </option>
          ))}
        </select>
      )}
    </div>
  )
}

/** تحميل ومزامنة علامات الكلمات لسورة واحدة لحظيًا */
function useSurahMarks(
  learnerId: string | undefined,
  surah: number | undefined,
  onMutate?: () => void,
  live?: LiveMark[]
) {
  const [marks, setMarks] = useState<Map<string, MarkKind>>(() => new Map())
  const [ready, setReady] = useState(true)

  const reload = useCallback(async () => {
    if (!learnerId || !surah) {
      setMarks(new Map())
      return
    }
    const res = await fetchSurahMarks(learnerId, surah)
    setMarks(res.marks)
    setReady(res.ready)
  }, [learnerId, surah])

  useEffect(() => {
    void reload()
  }, [reload])

  // تطبيق أي تظليل واصل فوريًا عبر المكالمة بدون انتظار قاعدة البيانات، بالترتيب ومن غير ما يضيع منه حاجة
  const applied = useRef(0)
  useEffect(() => {
    const fresh = (live ?? []).slice(applied.current).filter((x) => x.surah === surah)
    applied.current = live?.length ?? 0
    if (!fresh.length) return
    setMarks((old) => {
      const m = new Map(old)
      for (const x of fresh) {
        if (x.kind) m.set(wordKey(x.ayah, x.wordIndex), x.kind)
        else m.delete(wordKey(x.ayah, x.wordIndex))
      }
      return m
    })
  }, [live, surah])

  useEffect(() => {
    if (!learnerId || !surah || isDemo(learnerId)) return
    const ch = supabase
      .channel(`mushaf-marks-${learnerId}-${surah}-${channelId()}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'mushaf_marks', filter: `learner_id=eq.${learnerId}` }, () => {
        void reload()
      })
      .subscribe()
    return () => {
      void supabase.removeChannel(ch)
    }
  }, [learnerId, surah, reload])

  const paintWord = async (ayah: number, wordIndex: number, nextKind: MarkKind | null) => {
    if (!learnerId || !surah || !ready) return
    const key = wordKey(ayah, wordIndex)
    const prev = marks.get(key) ?? null
    if (prev === nextKind) return

    setMarks((old) => {
      const m = new Map(old)
      if (nextKind) m.set(key, nextKind)
      else m.delete(key)
      return m
    })

    const err = nextKind ? await setWordMark(learnerId, surah, ayah, wordIndex, nextKind) : await clearWordMark(learnerId, surah, ayah, wordIndex)
    if (err) {
      setMarks((old) => {
        const m = new Map(old)
        if (prev) m.set(key, prev)
        else m.delete(key)
        return m
      })
    } else {
      onMutate?.()
    }
  }

  return { marks, ready, paintWord }
}

/** شريط أقلام التلوين للمدرس: مغلق افتراضيًا عشان التمرير يكون حر، ويُفعَّل بزر واضح عند الحاجة */
function HighlighterBar({ tool, onTool, ready }: { tool: Tool | null; onTool: (t: Tool | null) => void; ready: boolean }) {
  const { t } = useI18n()
  if (!ready) {
    return <p className="rounded-xl bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900">{t('markSetup')}</p>
  }
  if (!tool) {
    return (
      <button
        type="button"
        onClick={() => onTool('hifz')}
        className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-extrabold text-slate-700 hover:bg-slate-100 active:scale-95"
      >
        <span>🖍️</span>
        <span>{t('markToggleOn')}</span>
      </button>
    )
  }
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {MARK_KINDS.map((k) => {
        const s = MARK_STYLE[k]
        const on = tool === k
        return (
          <button
            key={k}
            type="button"
            aria-pressed={on}
            onClick={() => onTool(k)}
            className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-extrabold transition active:scale-95 ${on ? s.pillOn : s.pill}`}
          >
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: on ? '#fff' : s.dot }} />
            <span>{t(s.key)}</span>
          </button>
        )
      })}
      <button
        type="button"
        aria-pressed={tool === 'erase'}
        onClick={() => onTool('erase')}
        className={`flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-extrabold transition active:scale-95 ${
          tool === 'erase' ? 'border-slate-800 bg-slate-800 text-white' : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
        }`}
      >
        <span>🧹</span>
        <span>{t('markErase')}</span>
      </button>
      <button
        type="button"
        onClick={() => onTool(null)}
        className="ms-auto flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-1 text-xs font-extrabold text-white hover:bg-emerald-700 active:scale-95"
      >
        <span>✓</span>
        <span>{t('markToggleOff')}</span>
      </button>
    </div>
  )
}

/** دليل الألوان الصغير للطالب */
function MarksLegend() {
  const { t } = useI18n()
  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 bg-slate-50/80 px-3 py-1.5 text-[11px] font-bold text-slate-600">
      {MARK_KINDS.map((k) => (
        <span key={k} className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: MARK_STYLE[k].dot }} />
          {t(MARK_STYLE[k].key)}
        </span>
      ))}
    </div>
  )
}

/** نص السورة نفسه، واقف على أول آية مطلوبة، مع دعم تلوين كلمة بكلمة وبالسحب (ماوس ولمس) */
function SurahText({
  at,
  size,
  marks,
  activeTool,
  onPaintWord,
  onScrollPos,
  followPos,
  focus,
  target,
  onShown
}: {
  at: Item
  size: number
  marks?: Map<string, MarkKind>
  activeTool?: Tool | null
  onPaintWord?: (ayah: number, wordIndex: number, kind: MarkKind | null) => void
  /** إبلاغ الأب بموضع التمرير لحظيًا */
  onScrollPos?: (pos: ScrollPos) => void
  /** عند الطالب: التمرير التلقائي لمتابعة تمرير المدرس */
  followPos?: ScrollPos | null
  /** عند الطالب: آخر كلمة علّم عليها المدرس، لازم تبقى ظاهرة */
  focus?: LiveMark | null
  /** تظليل اختاره من القائمة: نروح لمكانه ونبيّنه */
  target?: MarkEntry | null
  onShown?: (key: string) => void
}) {
  const { t, lang } = useI18n()
  const [rows, setRows] = useState<{ n: number; list: AyahRow[] } | null>(null)
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading')
  const [retry, setRetry] = useState(0)
  const box = useRef<HTMLDivElement | null>(null)
  const drag = useRef<{ kind: MarkKind | null; seen: Set<string> } | null>(null)
  const lastEmitAt = useRef<number>(0)
  const trailTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const { s: n, from } = at

  useEffect(() => {
    const end = () => {
      drag.current = null
    }
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
    return () => {
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
      if (trailTimer.current) clearTimeout(trailTimer.current)
    }
  }, [])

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

  // حركة ناعمة بإيدينا: scrollTo الناعمة بتبدأ من الأول مع كل رسالة، وعلى بعض الموبايلات الشاشة بتفضل واقفة
  const glide = useRef({ to: 0, raf: 0 })
  const glideTo = (to: number) => {
    const el = box.current
    if (!el) return
    const g = glide.current
    g.to = to
    if (g.raf) return
    let pos = el.scrollTop
    let last = performance.now()
    const step = (now: number) => {
      const left = g.to - pos
      if (Math.abs(left) < 1) {
        el.scrollTop = g.to
        g.raf = 0
        return
      }
      pos += left * (1 - Math.exp(-Math.max(0, now - last) / 90))
      last = now
      el.scrollTop = pos
      g.raf = requestAnimationFrame(step)
    }
    g.raf = requestAnimationFrame(step)
  }
  const stopGlide = () => {
    cancelAnimationFrame(glide.current.raf)
    glide.current.raf = 0
  }
  useEffect(() => stopGlide, [])

  const posKey = followPos ? `${followPos.ayah}:${followPos.part}:${followPos.at}` : ''
  useEffect(() => {
    const to = shown && box.current && followPos ? topOf(box.current, followPos) : null
    if (to !== null) glideTo(to)
  }, [shown, posKey, size])

  // الكلمة ممكن تكون في آخر شاشة المدرس الكبيرة ومش باينة على موبايل الطالب
  useEffect(() => {
    const el = box.current
    if (!shown || !el || !focus || focus.surah !== n) return
    const node = el.querySelector(`[data-w="${wordKey(focus.ayah, focus.wordIndex)}"]`) ?? el.querySelector(`[data-ayah="${focus.ayah}"]`)
    if (!node) return
    const r = node.getBoundingClientRect()
    const b = el.getBoundingClientRect()
    const off = (glide.current.raf ? glide.current.to : el.scrollTop) - el.scrollTop
    if (r.top - off >= b.top + 8 && r.bottom - off <= b.bottom - 8) return
    glideTo(Math.max(0, Math.min(el.scrollHeight - el.clientHeight, el.scrollTop + r.top - b.top - el.clientHeight / 2)))
  }, [focus])

  const targetKey = target?.surah === n ? `${target.ayah}:${target.words[0]}` : ''
  useEffect(() => {
    const el = box.current
    const node = shown && targetKey ? el?.querySelector(`[data-w="${targetKey}"]`) : null
    if (!el || !node) return
    const top = node.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop
    glideTo(Math.max(0, Math.min(el.scrollHeight - el.clientHeight, top - el.clientHeight / 3)))
  }, [shown, targetKey, target, size])

  const pages: { page: number; ayahs: { no: number; text: string }[] }[] = []
  shown?.forEach(([page, text], i) => {
    if (pages[pages.length - 1]?.page !== page) pages.push({ page, ayahs: [] })
    pages[pages.length - 1].ayahs.push({ no: i + 1, text })
  })

  const interactive = Boolean(activeTool && onPaintWord)
  const hasAnyMarks = Boolean(marks && marks.size > 0)
  // عند الطالب الكلمات مفصولة من الأول، عشان أول علامة نعرف مكانها
  const following = followPos !== undefined

  const emitScroll = () => {
    const pos = box.current && readPos(box.current)
    if (pos) onScrollPos?.(pos)
  }
  // أول ما المشاركة تبدأ أو الخط يتغيّر: الطالب يروح لنفس المكان من غير ما يستنى المدرس يحرّك
  const emits = !!onScrollPos
  useEffect(() => {
    if (emits && shown) emitScroll()
  }, [emits, shown, from, at.to, size])

  // لف الموبايل أو ظهور شريط الأقلام بيغيّر مقاس الصفحة، فالمكان لازم يتظبط تاني
  const onResize = useRef(() => {})
  onResize.current = () => {
    if (emits) return emitScroll()
    const to = box.current && followPos ? topOf(box.current, followPos) : null
    if (to !== null) glideTo(to)
  }
  const live = emits || following
  useEffect(() => {
    if (!live || !shown || !box.current) return
    let first = true // أول نداء بييجي لوحده من غير تغيير
    const ro = new ResizeObserver(() => {
      if (!first) onResize.current()
      first = false
    })
    ro.observe(box.current)
    return () => ro.disconnect()
  }, [live, shown])

  const handleScroll = () => {
    if (!onScrollPos) return
    const now = Date.now()
    if (now - lastEmitAt.current >= 100) {
      lastEmitAt.current = now
      emitScroll()
    }
    if (trailTimer.current) clearTimeout(trailTimer.current)
    trailTimer.current = setTimeout(() => {
      lastEmitAt.current = Date.now()
      emitScroll()
    }, 120)
  }

  const startStroke = (e: React.PointerEvent, ayah: number, wi: number) => {
    if (!activeTool || !onPaintWord) return
    if (e.pointerType === 'mouse' && e.button !== 0) return
    e.preventDefault()
    const key = wordKey(ayah, wi)
    const cur = marks?.get(key) ?? null
    const kind: MarkKind | null = activeTool === 'erase' || cur === activeTool ? null : activeTool
    drag.current = { kind, seen: new Set([key]) }
    onPaintWord(ayah, wi, kind)
  }

  const moveStroke = (e: React.PointerEvent) => {
    const d = drag.current
    if (!d || !onPaintWord) return
    const hit = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-w]')
    const key = hit?.dataset.w
    if (!key || d.seen.has(key)) return
    d.seen.add(key)
    const [a, wi] = key.split(':').map(Number)
    if (Number.isInteger(a) && Number.isInteger(wi)) onPaintWord(a, wi, d.kind)
  }

  return (
    <div
      ref={box}
      data-mushaf={state}
      onScroll={onScrollPos ? handleScroll : undefined}
      onPointerDown={followPos || target ? stopGlide : undefined}
      onWheel={followPos || target ? stopGlide : undefined}
      onPointerMove={interactive ? moveStroke : undefined}
      className={`min-h-0 flex-1 overflow-y-auto bg-[#fffdf5] px-4 py-3 ${interactive ? 'select-none' : ''}`}
    >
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
                {p.ayahs.map((a) => {
                  const inRange = !isWhole(at) && a.no >= at.from && a.no <= at.to
                  if (!interactive && !hasAnyMarks && !following) {
                    return (
                      <span key={a.no}>
                        <span data-ayah={a.no} className={inRange ? 'bg-amber-100' : ''}>
                          {a.text}
                        </span>{' '}
                      </span>
                    )
                  }
                  const { words, end } = splitAyahWords(a.text)
                  return (
                    <span key={a.no}>
                      <span data-ayah={a.no} className={inRange ? 'bg-amber-100' : ''}>
                        {words.map((w, wi) => {
                          const key = wordKey(a.no, wi)
                          const mk = marks?.get(key)
                          const picked = target?.surah === n && target.ayah === a.no && target.words.includes(wi)
                          return (
                            <span key={wi}>
                              <span
                                data-w={key}
                                onPointerDown={interactive ? (e) => startStroke(e, a.no, wi) : undefined}
                                className={`-mx-0.5 rounded-md px-0.5 transition-colors ${mk ? MARK_STYLE[mk].word : ''} ${picked ? 'outline outline-[3px] outline-offset-2 outline-indigo-600' : ''} ${
                                  interactive ? 'cursor-pointer touch-none hover:bg-slate-200/70' : ''
                                }`}
                              >
                                {w}
                              </span>
                              {wi < words.length - 1 ? ' ' : ''}
                            </span>
                          )
                        })}
                        {end}
                      </span>{' '}
                    </span>
                  )
                })}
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

/** اللي الطالب بيشوفه لما المدرس يشارك المصحف: نفس السورة ونفس الآيات والكلمات المتعلّمة لحظيًا */
export function SharedMushaf({
  at,
  learnerId,
  followPos,
  live,
  onShown
}: {
  at: Item
  learnerId?: string
  followPos?: ScrollPos | null
  live?: LiveMark[]
  onShown: (key: string) => void
}) {
  const { t, lang } = useI18n()
  const [size, resize] = useSize()
  const { marks } = useSurahMarks(learnerId, at.s, undefined, live)
  return (
    <section aria-label={t('mushaf')} data-shared={itemKey(at)} className="flex h-full min-h-0 flex-col bg-white">
      <header className="flex items-center gap-1.5 border-b border-slate-100 p-1.5 ps-3">
        <b className="min-w-0 flex-1 truncate text-sm">📖 {itemLabel(at, lang)}</b>
        <SizeButtons size={size} resize={resize} />
      </header>
      <MarksLegend />
      <SurahText at={at} size={size} marks={marks} followPos={followPos} focus={live?.[live.length - 1]} onShown={onShown} />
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
  onLive,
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
  /** حركة أو علامة تتبعت للطالب فورًا */
  onLive?: (m: BoardMsg) => void
  onClose: () => void
}) {
  const { t, lang } = useI18n()
  const [targets, setTargets] = useState<Target[]>([])
  const [at, setAt] = useState<Item | null>(null)
  const [size, resize] = useSize()
  const [tool, setTool] = useState<Tool | null>(null)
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
  const { marks, ready: marksReady, paintWord } = useSurahMarks(id, n)

  /** المشاركة بتمشي مع السورة اللي المدرس يفتحها. المراجعة تسميع من الحفظ، فبتوقف المشاركة */
  const open = (x: Item, kind?: Kind) => {
    setAt(x)
    if (shared) onShare(kind === 'review' ? null : x)
  }
  const arrived = !!shared && seen === itemKey(shared)

  return (
    <section aria-label={t('mushaf')} className="flex h-[62vh] min-h-[340px] flex-col overflow-hidden rounded-3xl bg-white shadow-lg ring-1 ring-slate-200 md:landscape:h-[78dvh] lg:h-[78dvh]">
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
        {at && <SurahJumpBar at={at} onJump={(x) => open(x)} />}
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
        {id && <HighlighterBar tool={tool} onTool={setTool} ready={marksReady} />}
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

      {at ? (
        <SurahText
          at={at}
          size={size}
          marks={marks}
          activeTool={id && marksReady ? tool : null}
          onPaintWord={
            id && marksReady
              ? (a, wi, k) => {
                  void paintWord(a, wi, k)
                  if (shared && n) onLive?.({ type: 'mushaf-mark', mark: { surah: n, ayah: a, wordIndex: wi, kind: k } })
                }
              : undefined
          }
          onScrollPos={shared && onLive ? (pos) => onLive({ type: 'mushaf-scroll', pos }) : undefined}
        />
      ) : (
        <div className="flex-1" />
      )}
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

/** كلمات متظللة ورا بعض بنفس اللون = تظليل واحد */
interface MarkEntry {
  surah: number
  ayah: number
  words: number[]
  kind: MarkKind
}
function toEntries(list: MushafMark[]): MarkEntry[] {
  const out: MarkEntry[] = []
  for (const m of list) {
    const last = out[out.length - 1]
    if (last && last.surah === m.surah && last.ayah === m.ayah && last.kind === m.kind && last.words[last.words.length - 1] === m.word_index - 1) last.words.push(m.word_index)
    else out.push({ surah: m.surah, ayah: m.ayah, words: [m.word_index], kind: m.kind })
  }
  return out
}
const entryKey = (e: MarkEntry) => `${e.surah}:${e.ayah}:${e.words[0]}`

/** كل التظليلات تحت بعض، والضغطة بتودّي لمكانها في المصحف */
function MarkList({ entries, picked, onPick }: { entries: MarkEntry[]; picked: MarkEntry | null; onPick: (e: MarkEntry) => void }) {
  const { t, lang } = useI18n()
  const [texts, setTexts] = useState<Record<number, AyahRow[]>>({})
  const need = [...new Set(entries.map((e) => e.surah))].join()
  useEffect(() => {
    let live = true
    for (const n of need.split(',').filter(Boolean).map(Number)) {
      loadSurah(n)
        .then((rows) => live && setTexts((o) => ({ ...o, [n]: rows })))
        .catch(() => {}) // من غير النص بيفضل رقم الآية، والضغطة شغالة
    }
    return () => {
      live = false
    }
  }, [need])
  const on = useRef<HTMLButtonElement | null>(null)
  const key = picked ? entryKey(picked) : ''
  useEffect(() => {
    const el = on.current
    const box = el?.parentElement
    if (el && box) box.scrollTop = el.offsetTop - box.clientHeight / 2
  }, [key])
  return (
    <div data-mark-list className="relative min-h-0 flex-1 space-y-1 overflow-y-auto p-2">
      {entries.map((e, i) => {
        const row = texts[e.surah]?.[e.ayah - 1]
        const words = row ? splitAyahWords(row[1]).words : []
        const active = entryKey(e) === key
        return (
          <Fragment key={entryKey(e)}>
            {entries[i - 1]?.surah !== e.surah && <div className="px-1 pt-2 text-xs font-extrabold text-slate-500">{surahName(e.surah, lang)}</div>}
            <button
              ref={active ? on : undefined}
              type="button"
              aria-pressed={active}
              onClick={() => onPick(e)}
              className={`flex w-full items-center gap-2 rounded-xl px-2 py-1.5 text-start ${active ? 'bg-indigo-50 ring-2 ring-indigo-500' : 'bg-slate-50 hover:bg-slate-100'}`}
            >
              <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: MARK_STYLE[e.kind].dot }} />
              <span className="min-w-0 flex-1">
                <span dir="rtl" lang="ar" className="block truncate text-slate-900" style={{ ...font, fontSize: 21, lineHeight: 1.9 }}>
                  {e.words.map((w) => words[w] ?? '').join(' ')}
                </span>
                <span className="block text-[11px] font-semibold text-slate-500">
                  {t('ayah')} {e.ayah} · {t(MARK_STYLE[e.kind].key)}
                </span>
              </span>
            </button>
          </Fragment>
        )
      })}
    </div>
  )
}

/** المصحف كامل وعليه تظليلات الطالب، وجنبه قائمتها (للمدرس بالتعديل، وللطالب للمراجعة) */
export function LearnerMushafMarks({ learnerId, canEdit = false, start = 1 }: { learnerId: string; canEdit?: boolean; /** السورة اللي يفتح عليها لو مفيش تظليل */ start?: number }) {
  const { t, lang } = useI18n()
  const [entries, setEntries] = useState<MarkEntry[]>([])
  const [ready, setReady] = useState(true)
  const [loading, setLoading] = useState(true)
  const [at, setAt] = useState<Item>(() => wholeSurah(start))
  const [picked, setPicked] = useState<MarkEntry | null>(null)
  /** على الموبايل القائمة بتفتح فوق المصحف */
  const [listOpen, setListOpen] = useState(false)
  const [size, resize] = useSize()
  const [tool, setTool] = useState<Tool | null>(null)

  const pick = (e: MarkEntry) => {
    setPicked({ ...e })
    setListOpen(false)
    setAt((o) => (o.s === e.surah && isWhole(o) ? o : wholeSurah(e.surah)))
  }
  const go = (x: Item) => {
    setPicked(null)
    setAt(x)
  }

  const load = useCallback(
    async (first: boolean) => {
      const res = await fetchAllMarks(learnerId)
      const list = toEntries(res.list)
      setReady(res.ready)
      setEntries(list)
      setLoading(false)
      if (first && list[0]) pick(list[0])
      else if (!first) setPicked((o) => (o && list.some((e) => entryKey(e) === entryKey(o)) ? o : null))
    },
    [learnerId]
  )
  useEffect(() => {
    setLoading(true)
    void load(true)
  }, [load])

  const { marks, ready: surahReady, paintWord } = useSurahMarks(learnerId, at.s, () => void load(false))

  // عند الطالب: المصحف يملا الشاشة على طول، وزراير «التالي» تبان فوق شريط التنقل
  const box = useRef<HTMLElement | null>(null)
  useEffect(() => {
    if (!loading && !canEdit) box.current?.scrollIntoView({ block: 'start' })
  }, [loading, canEdit])

  if (loading) return <p className="py-6 text-center text-sm text-slate-400">{t('loading')}</p>

  const i = picked ? entries.findIndex((e) => entryKey(e) === entryKey(picked)) : -1
  const step = (d: number) => pick(entries[(Math.max(i, d > 0 ? -1 : 0) + d + entries.length) % entries.length])
  const list = entries.length > 0 && <MarkList entries={entries} picked={picked} onPick={pick} />

  return (
    <div className="space-y-3">
      {!ready && <p className="rounded-2xl bg-amber-50 p-4 text-sm font-semibold text-amber-900">{t('markSetup')}</p>}
      <section aria-label={t('mushaf')} data-my-mushaf ref={box} className="flex h-[78vh] scroll-mt-12 min-h-[400px] overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-slate-200">
        <div className="relative flex min-w-0 flex-1 flex-col">
          <header className="space-y-2 border-b border-slate-100 p-3">
            <div className="flex items-center gap-1.5">
              <select
                aria-label={t('surahWord')}
                value={at.s}
                onChange={(e) => go(wholeSurah(Number(e.target.value)))}
                className="h-10 min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-2 text-sm font-bold"
              >
                {SURAHS.map((s) => (
                  <option key={s.n} value={s.n}>
                    {s.n}. {surahName(s.n, lang)}
                    {entries.some((e) => e.surah === s.n) ? ' ●' : ''}
                  </option>
                ))}
              </select>
              <SizeButtons size={size} resize={resize} />
            </div>
            <SurahJumpBar at={at} onJump={go} />
            {canEdit ? (
              <>
                <HighlighterBar tool={tool} onTool={setTool} ready={surahReady} />
                <p className="text-[11px] text-slate-500">{t('markHint')}</p>
              </>
            ) : null}
          </header>
          {!canEdit && <MarksLegend />}
          <SurahText
            at={at}
            size={size}
            marks={marks}
            target={picked}
            activeTool={canEdit && surahReady ? tool : null}
            onPaintWord={canEdit && surahReady ? (a, wi, k) => void paintWord(a, wi, k) : undefined}
          />
          {entries.length > 0 ? (
            <div data-stepper className="flex items-center gap-1.5 border-t border-slate-100 p-2">
              <button type="button" onClick={() => step(-1)} className="h-10 rounded-xl bg-slate-100 px-3 text-sm font-bold">
                {t('markPrev')}
              </button>
              <button type="button" aria-expanded={listOpen} onClick={() => setListOpen(!listOpen)} className="h-10 min-w-0 flex-1 truncate rounded-xl bg-indigo-50 px-2 text-sm font-extrabold text-indigo-800 md:pointer-events-none">
                {i >= 0 ? t('markOf', { i: i + 1, n: entries.length }) : t('markAll', { n: entries.length })}
              </button>
              <button type="button" onClick={() => step(1)} className="h-10 rounded-xl bg-indigo-600 px-3 text-sm font-bold text-white">
                {t('markNext')}
              </button>
            </div>
          ) : (
            <p className="border-t border-slate-100 px-3 py-2 text-center text-xs text-slate-500">{t('mushafMarksEmpty')}</p>
          )}
          <footer className="flex items-center justify-between gap-2 border-t border-slate-100 px-3 py-1.5 text-[11px] text-slate-500">
            <span>{t('mushafSource')}</span>
            <a href={`https://quran.com/${at.s}`} target="_blank" rel="noopener noreferrer" className="shrink-0 font-bold text-indigo-600">
              Quran.com ↗
            </a>
          </footer>
          {listOpen && list && (
            <div className="absolute inset-0 z-10 flex flex-col bg-white md:hidden">
              <div className="flex items-center justify-between border-b border-slate-100 p-3">
                <b>{t('markAll', { n: entries.length })}</b>
                <button type="button" aria-label={t('close')} onClick={() => setListOpen(false)} className="h-9 w-9 rounded-full bg-slate-100 font-bold">
                  ✕
                </button>
              </div>
              {list}
            </div>
          )}
        </div>
        {list && (
          <aside className="hidden w-56 shrink-0 flex-col border-s border-slate-100 md:flex">
            <b className="border-b border-slate-100 p-3 text-sm">{t('markAll', { n: entries.length })}</b>
            {list}
          </aside>
        )}
      </section>
    </div>
  )
}

/** نص الآية الأولى من الفاتحة من نفس الملف، من غير رقم الآية */
const BASMALA = 'بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ'
