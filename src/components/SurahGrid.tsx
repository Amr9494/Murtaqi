import { useMemo, useState, type ReactNode } from 'react'
import { useI18n } from '../lib/i18n'
import { surahsByJuz } from '../lib/quran'
import { Btn } from './ui'

/** اختيار سور كتير: جزء كامل بدوسة، أو سورة سورة، من أي عدد أجزاء */
export default function SurahGrid({
  direction,
  picked,
  onChange,
  locked,
  extra
}: {
  direction: 'desc' | 'asc'
  picked: Set<number>
  onChange: (next: Set<number>) => void
  /** سور ثابتة مش بتتغير من هنا */
  locked?: Set<number>
  extra?: ReactNode
}) {
  const { t, lang } = useI18n()
  const groups = useMemo(() => surahsByJuz(direction), [direction])
  const [juz, setJuz] = useState(groups[0].juz)
  const group = groups.find((g) => g.juz === juz) ?? groups[0]
  const free = group.surahs.filter((s) => !locked?.has(s.n))
  const allPicked = group.surahs.every((s) => picked.has(s.n))

  const set = (ns: number[], on: boolean) => {
    const next = new Set(picked)
    for (const n of ns) on ? next.add(n) : next.delete(n)
    onChange(next)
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
          <Btn type="button" variant={allPicked ? 'danger' : 'success'} className="flex-1" onClick={() => set(free.map((s) => s.n), !allPicked)}>
            {allPicked ? t('clearJuz', { n: juz }) : '✓ ' + t('selectJuz', { n: juz })}
          </Btn>
        )}
        {extra}
      </div>
      <div className="grid max-h-[52vh] grid-cols-4 gap-1.5 overflow-y-auto sm:grid-cols-6">
        {group.surahs.map((s) => {
          const on = picked.has(s.n)
          return (
            <button
              key={s.n}
              type="button"
              aria-pressed={on}
              disabled={locked?.has(s.n)}
              onClick={() => set([s.n], !on)}
              className={`rounded-xl border-2 px-0.5 py-2 text-xs font-bold transition disabled:opacity-60 ${
                on ? 'border-emerald-500 bg-emerald-50 text-emerald-800' : 'border-slate-200 bg-white text-slate-600'
              }`}
            >
              {on ? '✓ ' : ''}
              {lang === 'ar' ? s.ar : s.en}
            </button>
          )
        })}
      </div>
    </div>
  )
}
