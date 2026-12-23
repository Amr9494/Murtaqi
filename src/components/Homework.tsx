import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { useI18n } from '../lib/i18n'
import { surahName } from '../lib/quran'
import type { Homework, HomeworkData, Kind } from '../lib/homework'
import type { Learner } from '../lib/types'
import SurahGrid from './SurahGrid'
import { Btn, Field, ProgressBar, formatDate } from './ui'

/** المدرس يحدد واجب المرة الجاية */
export function HomeworkForm({ learner, data, memorized, initialKind, onDone }: { learner: Learner; data: HomeworkData; memorized: number[]; initialKind: Kind; onDone: () => void }) {
  const { t } = useI18n()
  const load = (k: Kind) => data.list.find((h) => h.kind === k)
  const [kind, setKind] = useState<Kind>(initialKind)
  const [picked, setPicked] = useState<Set<number>>(() => new Set(load(initialKind)?.surahs))
  const [note, setNote] = useState(load(initialKind)?.note ?? '')
  const [due, setDue] = useState(load(initialKind)?.due_date ?? '')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState(false)
  const current = load(kind)

  const pickKind = (k: Kind) => {
    setKind(k)
    setPicked(new Set(load(k)?.surahs))
    setNote(load(k)?.note ?? '')
    setDue(load(k)?.due_date ?? '')
  }
  const finish = (error: unknown) => {
    setBusy(false)
    if (error) return setErr(true)
    onDone()
  }
  const save = async () => {
    setBusy(true)
    setErr(false)
    const { error } = await supabase
      .from('homework')
      .upsert({ learner_id: learner.id, kind, surahs: [...picked], note: note.trim() || null, due_date: due || null, updated_at: new Date().toISOString() })
    // علامة قديمة على سورة اتشالت من الواجب
    const gone = data.ticks.filter((x) => x.kind === kind && !picked.has(x.surah)).map((x) => x.surah)
    if (!error && gone.length) await supabase.from('homework_ticks').delete().eq('learner_id', learner.id).eq('kind', kind).in('surah', gone)
    finish(error)
  }
  const remove = async () => {
    if (!confirm(t('confirmDelete'))) return
    setBusy(true)
    const { error } = await supabase.from('homework').delete().eq('learner_id', learner.id).eq('kind', kind)
    if (!error) await supabase.from('homework_ticks').delete().eq('learner_id', learner.id).eq('kind', kind)
    finish(error)
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2">
        {(['review', 'new'] as const).map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={kind === k}
            onClick={() => pickKind(k)}
            className={`rounded-2xl py-3 font-bold ${kind === k ? (k === 'new' ? 'bg-emerald-600 text-white' : 'bg-sky-600 text-white') : 'bg-slate-100 text-slate-600'}`}
          >
            {k === 'new' ? '🌱 ' + t('newHifz') : '🔁 ' + t('review')}
          </button>
        ))}
      </div>
      <SurahGrid
        key={kind}
        direction={learner.direction}
        picked={picked}
        onChange={setPicked}
        extra={
          kind === 'review' &&
          memorized.length > 0 && (
            <Btn type="button" variant="soft" className="flex-1" onClick={() => setPicked(new Set(memorized))}>
              🏆 {t('allMemorized', { n: memorized.length })}
            </Btn>
          )
        }
      />
      <Field label={t('hwNote')} value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} />
      <Field label={t('hwDue')} type="date" value={due} onChange={(e) => setDue(e.target.value)} />
      {err && <p className="text-sm text-rose-600">{t('error')}</p>}
      <div className="flex gap-2">
        <Btn className="flex-1 !py-3" disabled={busy || !picked.size} onClick={save}>
          📌 {t('hwSave', { n: picked.size })}
        </Btn>
        {current && (
          <Btn variant="danger" disabled={busy} onClick={remove}>
            {t('delete')}
          </Btn>
        )}
      </div>
    </div>
  )
}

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
          const label = `${on ? '✓ ' : ''}${surahName(n, lang)}`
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
