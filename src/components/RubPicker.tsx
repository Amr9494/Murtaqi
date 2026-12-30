import { useEffect, useState } from 'react'
import { useI18n } from '../lib/i18n'
import { loadSurahRubs, type SurahRub } from '../lib/mushaf'

const MODE_KEY = 'murtaqi.pickMode'
export type PickMode = 'ayahs' | 'rubs'

export function usePickMode() {
  const [mode, setModeState] = useState<PickMode>(() => {
    try {
      return localStorage.getItem(MODE_KEY) === 'rubs' ? 'rubs' : 'ayahs'
    } catch {
      return 'ayahs'
    }
  })
  const setMode = (m: PickMode) => {
    setModeState(m)
    try {
      localStorage.setItem(MODE_KEY, m)
    } catch {}
  }
  return [mode, setMode] as const
}

export function PickModeToggle({ mode, onChange }: { mode: PickMode; onChange: (m: PickMode) => void }) {
  const { t } = useI18n()
  return (
    <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 text-xs font-extrabold">
      {(['ayahs', 'rubs'] as const).map((m) => (
        <button
          key={m}
          type="button"
          aria-pressed={mode === m}
          onClick={() => onChange(m)}
          className={`rounded-lg py-1.5 transition ${mode === m ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
        >
          {m === 'ayahs' ? `🔢 ${t('pickByAyahs')}` : `۞ ${t('pickByRubs')}`}
        </button>
      ))}
    </div>
  )
}

/** اختيار مقدار الحفظ بالأرباع (مع عرض أول كلمات كل ربع ونطاق آياته) */
export function RubPicker({
  surahNum,
  from,
  to,
  onChange
}: {
  surahNum: number
  from: number
  to: number
  onChange: (from: number, to: number) => void
}) {
  const { t } = useI18n()
  const [rubs, setRubs] = useState<SurahRub[] | null>(null)
  const [err, setErr] = useState(false)

  useEffect(() => {
    let live = true
    setRubs(null)
    setErr(false)
    loadSurahRubs(surahNum)
      .then((list) => live && setRubs(list))
      .catch(() => live && setErr(true))
    return () => {
      live = false
    }
  }, [surahNum])

  if (err) return <p className="py-2 text-center text-xs text-rose-600">{t('mushafError')}</p>
  if (!rubs) return <p className="py-2 text-center text-xs text-slate-400">{t('loading')}</p>

  const nextAfterSelection = rubs.find((r) => r.from === to + 1)

  return (
    <div className="space-y-1.5">
      {rubs.length === 1 && <p className="text-[11px] text-slate-500">{t('rubShortSurah')}</p>}
      <div className="max-h-52 space-y-1 overflow-y-auto pe-0.5">
        {rubs.map((r) => {
          const selected = from <= r.from && to >= r.to
          return (
            <button
              key={r.index}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(r.from, r.to)}
              className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-start transition ${
                selected ? 'border-emerald-500 bg-emerald-50 text-emerald-950 ring-1 ring-emerald-300' : 'border-slate-200 bg-slate-50/60 hover:bg-slate-100/80'
              }`}
            >
              <span className="min-w-0 flex-1 truncate font-quran text-base leading-relaxed" dir="rtl" lang="ar">
                {r.hasMarker ? '۞ ' : ''}
                {r.preview}
              </span>
              <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${selected ? 'bg-emerald-600 text-white' : 'bg-white text-slate-600'}`} dir="ltr">
                {r.from}–{r.to}
              </span>
            </button>
          )
        })}
      </div>
      {nextAfterSelection && (
        <button
          type="button"
          onClick={() => onChange(from, nextAfterSelection.to)}
          className="w-full rounded-xl border border-emerald-200 bg-emerald-50/60 py-1.5 text-xs font-extrabold text-emerald-800 hover:bg-emerald-100"
        >
          {t('rubAddNext')} ({nextAfterSelection.from}–{nextAfterSelection.to})
        </button>
      )}
    </div>
  )
}
