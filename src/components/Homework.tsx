import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { useI18n } from '../lib/i18n'
import { surahName } from '../lib/quran'
import type { Homework, HomeworkData } from '../lib/homework'
import { Btn, ProgressBar, formatDate } from './ui'

/** كارت الواجب. للطفل: يدوس على السورة لما يراجعها. للمدرس: تقييم وتعديل */
export function HomeworkCard({
  hw,
  data,
  canTick,
  onChange,
  onGrade,
  onEdit
}: {
  hw: Homework
  data: HomeworkData
  canTick?: boolean
  onChange?: () => void
  onGrade?: () => void
  onEdit?: () => void
}) {
  const { t, lang } = useI18n()
  const [ticks, setTicks] = useState(() => new Set(data.ticks.filter((x) => x.kind === hw.kind).map((x) => x.surah)))
  const [err, setErr] = useState(false)
  const done = hw.surahs.filter((n) => ticks.has(n)).length
  const all = done === hw.surahs.length

  const toggle = async (n: number) => {
    const on = !ticks.has(n)
    const flip = (v: boolean) =>
      setTicks((o) => {
        const s = new Set(o)
        v ? s.add(n) : s.delete(n)
        return s
      })
    flip(on)
    setErr(false)
    const q = supabase.from('homework_ticks')
    const { error } = on
      ? await q.upsert({ learner_id: hw.learner_id, kind: hw.kind, surah: n })
      : await q.delete().eq('learner_id', hw.learner_id).eq('kind', hw.kind).eq('surah', n)
    if (error) {
      flip(!on)
      setErr(true)
    } else onChange?.()
  }

  return (
    <section className="space-y-3 rounded-3xl border-2 border-sky-200 bg-sky-50 p-4">
      <div className="flex items-start gap-3">
        <span className="text-3xl">{all ? '🎉' : '📌'}</span>
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-extrabold text-sky-900">
            {t(canTick ? 'hwMine' : 'hwNext')} · {hw.kind === 'new' ? t('newHifz') : t('review')}
          </h2>
          {hw.due_date && (
            <div className="text-sm font-semibold text-sky-700">
              {t('hwDue')}: {formatDate(hw.due_date, lang)}
            </div>
          )}
        </div>
        <b className="text-sky-900" dir="ltr">
          {done}/{hw.surahs.length}
        </b>
      </div>
      <ProgressBar value={(done / hw.surahs.length) * 100} color="#0ea5e9" bg="#fff" />
      {hw.note && <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">💬 {hw.note}</p>}
      {canTick && <p className="text-sm text-sky-800">{t(all ? 'hwAllDone' : 'hwTickHint')}</p>}
      <div className="flex max-h-60 flex-wrap gap-2 overflow-y-auto">
        {hw.surahs.map((n) => {
          const on = ticks.has(n)
          const cls = `rounded-xl px-3 py-2 text-sm font-bold transition ${on ? 'bg-emerald-500 text-white' : 'bg-white text-slate-700 shadow-sm'}`
          const label = `${on ? '✓ ' : ''}${surahName(n, lang)}${hw.ranges?.[n] ? ` (${hw.ranges[n].join('–')})` : ''}`
          return canTick ? (
            <button key={n} type="button" aria-pressed={on} onClick={() => toggle(n)} className={`${cls} active:scale-95`}>
              {label}
            </button>
          ) : (
            <span key={n} className={cls}>
              {label}
            </span>
          )
        })}
      </div>
      {err && <p className="text-sm text-rose-600">{t('error')}</p>}
      {onGrade && (
        <div className="flex gap-2">
          <Btn className="flex-1 !py-3" onClick={onGrade}>
            📝 {t('hwGrade')}
          </Btn>
          <Btn variant="soft" onClick={onEdit}>
            {t('edit')}
          </Btn>
        </div>
      )}
    </section>
  )
}
