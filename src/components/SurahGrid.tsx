import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useI18n } from '../lib/i18n'
import { surahsByJuz, surahName } from '../lib/quran'
import { Btn } from './ui'

/** اختيار سور كتير: جزء كامل بدوسة، أو سورة سورة، أو بالسحب على السور مرة واحدة */
export default function SurahGrid({
  direction,
  picked,
  onChange,
  locked,
  extra,
  start
}: {
  direction: 'desc' | 'asc'
  picked: Set<number>
  onChange: (next: Set<number>) => void
  /** سور ثابتة مش بتتغير من هنا */
  locked?: Set<number>
  extra?: ReactNode
  /** يفتح على جزء السورة دي */
  start?: number
}) {
  const { t, lang } = useI18n()
  const groups = useMemo(() => surahsByJuz(direction), [direction])
  const [juz, setJuz] = useState(() => groups.find((g) => g.surahs.some((s) => s.n === start))?.juz ?? groups[0].juz)
  const group = groups.find((g) => g.juz === juz) ?? groups[0]
  const free = group.surahs.filter((s) => !locked?.has(s.n))
  const allPicked = group.surahs.every((s) => picked.has(s.n))

  const pickedRef = useRef(picked)
  pickedRef.current = picked
  const drag = useRef<{ on: boolean; seen: Set<number> } | null>(null)
  const skipClick = useRef(false)
  // باللمس: السحب بالعرض بيحدد، والسحب لفوق وتحت بينزّل الصفحة عادي (touch-pan-y)
  const touch = useRef<{ n: number; x: number } | null>(null)

  const apply = (ns: number[], on: boolean) => {
    const next = new Set(pickedRef.current)
    let changed = false
    for (const n of ns) {
      if (locked?.has(n)) continue
      if (on ? !next.has(n) : next.has(n)) {
        on ? next.add(n) : next.delete(n)
        changed = true
      }
    }
    if (changed) {
      pickedRef.current = next
      onChange(next)
    }
  }

  useEffect(() => {
    const stop = () => {
      touch.current = null
      if (!drag.current) return
      drag.current = null
      // منع الـ click اللي بييجي بعد pointerup من قلب آخر سورة
      setTimeout(() => {
        skipClick.current = false
      }, 0)
    }
    window.addEventListener('pointerup', stop)
    window.addEventListener('pointercancel', stop)
    return () => {
      window.removeEventListener('pointerup', stop)
      window.removeEventListener('pointercancel', stop)
    }
  }, [])

  const onPointerDown = (n: number, e: React.PointerEvent) => {
    if (locked?.has(n) || e.button > 0) return
    if (e.pointerType === 'touch') {
      touch.current = { n, x: e.clientX }
      return
    }
    e.preventDefault()
    begin(n)
  }

  const begin = (n: number) => {
    const on = !pickedRef.current.has(n)
    drag.current = { on, seen: new Set([n]) }
    skipClick.current = true
    apply([n], on)
  }

  const onPointerMove = (e: React.PointerEvent) => {
    if (touch.current && Math.abs(e.clientX - touch.current.x) > 10) {
      begin(touch.current.n)
      touch.current = null
    }
    if (!drag.current) return
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-surah]')
    const n = el ? Number(el.dataset.surah) : NaN
    if (!n || drag.current.seen.has(n)) return
    drag.current.seen.add(n)
    apply([n], drag.current.on)
  }

  return (
    <div className="space-y-3">
      <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {groups.map((g) => (
          <button
            key={g.juz}
            type="button"
            onClick={() => setJuz(g.juz)}
            className={`shrink-0 rounded-xl px-3 py-1.5 text-sm font-bold ${g.juz === juz ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600'}`}
          >
            {t('juz')} {g.juz}
            <span className="block text-[11px] font-medium opacity-75" dir="ltr">
              {g.surahs.filter((s) => picked.has(s.n)).length}/{g.surahs.length}
            </span>
          </button>
        ))}
      </div>
      <div className="flex gap-2">
        {free.length > 0 && (
          <Btn type="button" variant={allPicked ? 'danger' : 'success'} className="flex-1" onClick={() => apply(free.map((s) => s.n), !allPicked)}>
            {allPicked ? t('clearJuz', { n: juz }) : '✓ ' + t('selectJuz', { n: juz })}
          </Btn>
        )}
        {extra}
      </div>
      <p className="text-xs text-slate-500">{t('dragHint')}</p>
      <div onPointerMove={onPointerMove} className="grid touch-pan-y select-none grid-cols-4 gap-1.5 sm:grid-cols-6">
        {group.surahs.map((s) => {
          const on = picked.has(s.n)
          return (
            <button
              key={s.n}
              type="button"
              data-surah={s.n}
              aria-pressed={on}
              disabled={locked?.has(s.n)}
              onPointerDown={(e) => onPointerDown(s.n, e)}
              onClick={() => {
                if (skipClick.current) return
                apply([s.n], !on)
              }}
              className={`rounded-xl border-2 px-0.5 py-2 text-xs font-bold transition disabled:opacity-60 ${
                on ? 'border-emerald-500 bg-emerald-50 text-emerald-800' : 'border-slate-200 bg-white text-slate-600'
              }`}
            >
              {on ? '✓ ' : ''}
              {surahName(s.n, lang)}
            </button>
          )
        })}
      </div>
    </div>
  )
}
