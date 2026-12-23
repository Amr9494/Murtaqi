import { useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useI18n } from '../lib/i18n'
import { computeProgress } from '../lib/progress'
import type { Learner, Session, SurahStatus } from '../lib/types'
import SurahGrid from './SurahGrid'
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
  const { t } = useI18n()
  const marked = useMemo(() => new Set(statuses.filter((s) => s.status === 'memorized').map((s) => s.surah)), [statuses])
  // سور خلصت من الحلقات نفسها: محفوظة لوحدها ومش بتتشال من هنا
  const fromSessions = useMemo(
    () => new Set([...computeProgress(sessions, []).values()].filter((p) => p.memorized).map((p) => p.n)),
    [sessions]
  )
  const [picked, setPicked] = useState<Set<number>>(() => new Set([...marked, ...fromSessions]))
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState(false)

  const added = [...picked].filter((n) => !marked.has(n) && !fromSessions.has(n))
  const removed = [...marked].filter((n) => !picked.has(n))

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
      <SurahGrid direction={learner.direction} picked={picked} onChange={setPicked} locked={fromSessions} />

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
