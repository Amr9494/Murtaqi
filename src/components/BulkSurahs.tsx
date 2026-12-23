import { useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useI18n } from '../lib/i18n'
import { surahsByJuz } from '../lib/quran'
import { computeProgress } from '../lib/progress'
import type { Learner, Session, SurahStatus } from '../lib/types'
import { Btn } from './ui'

/** تعليم سور كتير كمحفوظة مرة واحدة: جزء كامل بدوسة، أو مجموعة سور من كذا جزء، وبعدين حفظ واحد */
export default function BulkSurahs({
  learner,
  sessions,
  statuses,
  onDone
}: {
  learner: Learner
  sessions: Session[]
  statuses: SurahStatus[]
  onDone: () => void
}) {
  const { t, lang } = useI18n()
  const groups = useMemo(() => surahsByJuz(learner.direction), [learner.direction])
  const marked = useMemo(() => new Set(statuses.filter((s) => s.status === 'memorized').map((s) => s.surah)), [statuses])
  // سور خلصت من الحلقات نفسها: محفوظة لوحدها ومش بتتشال من هنا
  const fromSessions = useMemo(
    () => new Set([...computeProgress(sessions, []).values()].filter((p) => p.memorized).map((p) => p.n)),
    [sessions]
  )
  const [juz, setJuz] = useState(groups[0].juz)
  const [picked, setPicked] = useState<Set<number>>(() => new Set([...marked, ...fromSessions]))
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState(false)

  const group = groups.find((g) => g.juz === juz) ?? groups[0]
  const free = group.surahs.filter((s) => !fromSessions.has(s.n))
  const allPicked = group.surahs.every((s) => picked.has(s.n))
  const added = [...picked].filter((n) => !marked.has(n) && !fromSessions.has(n))
  const removed = [...marked].filter((n) => !picked.has(n))

  const set = (ns: number[], on: boolean) =>
    setPicked((old) => {
      const next = new Set(old)
      for (const n of ns) on ? next.add(n) : next.delete(n)
      return next
    })

  const save = async () => {
    setBusy(true)
    setErr(false)
    const updated_at = new Date().toISOString()
    const results = await Promise.all([
      added.length ? supabase.from('surah_status').upsert(added.map((surah) => ({ learner_id: learner.id, surah, status: 'memorized', updated_at }))) : null,
      removed.length ? supabase.from('surah_status').delete().eq('learner_id', learner.id).in('surah', removed) : null
    ])
    setBusy(false)
    if (results.some((r) => r?.error)) return setErr(true)
    onDone()
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-500">{t('bulkHint')}</p>
      <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {groups.map((g) => {
          const n = g.surahs.filter((s) => picked.has(s.n)).length
          return (
            <button
              key={g.juz}
              type="button"
              onClick={() => setJuz(g.juz)}
              className={`shrink-0 rounded-xl px-3 py-1.5 text-sm font-bold ${g.juz === juz ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600'}`}
            >
              {t('juz')} {g.juz}
              <span className="block text-[11px] font-medium opacity-75" dir="ltr">
                {n}/{g.surahs.length}
              </span>
            </button>
          )
        })}
      </div>

      {free.length > 0 && (
        <Btn type="button" variant={allPicked ? 'danger' : 'success'} className="w-full" onClick={() => set(free.map((s) => s.n), !allPicked)}>
          {allPicked ? t('clearJuz', { n: juz }) : '✓ ' + t('selectJuz', { n: juz })}
        </Btn>
      )}

      <div className="grid max-h-[52vh] grid-cols-4 gap-1.5 overflow-y-auto sm:grid-cols-6">
        {group.surahs.map((s) => {
          const on = picked.has(s.n)
          return (
            <button
              key={s.n}
              type="button"
              aria-pressed={on}
              disabled={fromSessions.has(s.n)}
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

      {err && (
        <p role="alert" className="rounded-xl bg-rose-50 p-2 text-sm text-rose-700">
          {t('error')}
        </p>
      )}
      {removed.length > 0 && <p className="rounded-xl bg-amber-50 p-2 text-sm text-amber-800">{t('bulkRemoving', { n: removed.length })}</p>}
      <Btn type="button" className="w-full !py-3" disabled={busy || added.length + removed.length === 0} onClick={save}>
        {busy ? '...' : added.length ? t('bulkSave', { n: added.length }) : t('save')}
      </Btn>
    </div>
  )
}
