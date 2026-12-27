import { useEffect, useState } from 'react'
import { useI18n } from '../lib/i18n'
import { addAssistant } from '../lib/classroom'
import { fetchActiveTeachers } from '../lib/data'
import type { Profile } from '../lib/types'

/** إضافة مساعد من قايمة المدرسين المتوافق عليهم */
export default function AddMate({ meId, have, onAdded }: { meId: string; have: string[]; onAdded: () => void }) {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const [list, setList] = useState<Profile[] | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [err, setErr] = useState(false)

  useEffect(() => {
    if (open) fetchActiveTeachers().then(setList)
  }, [open])

  const add = async (p: Profile) => {
    setBusy(p.id)
    setErr(false)
    const res = await addAssistant(p.username)
    setBusy(null)
    if (res.error) return setErr(true)
    setOpen(false)
    onAdded()
  }

  const options = (list ?? []).filter((p) => p.id !== meId && !have.includes(p.id))
  return (
    <div className="space-y-2">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="w-full rounded-xl border-2 border-dashed border-indigo-200 py-2 text-sm font-bold text-indigo-700">
        ＋ {t('mateAdd')}
      </button>
      {open && (
        <div className="space-y-1.5 rounded-xl bg-slate-50 p-2">
          <p className="px-1 text-xs leading-5 text-slate-600">{t('mateHint')}</p>
          {list && !options.length && <p className="px-1 text-sm font-semibold text-amber-800">{t('mateNone')}</p>}
          {options.map((p) => (
            <div key={p.id} className="flex items-center gap-2 rounded-lg bg-white px-3 py-2">
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-bold">{p.display_name}</div>
                <div className="truncate text-xs text-slate-500" dir="ltr">
                  @{p.username}
                </div>
              </div>
              <button type="button" disabled={!!busy} onClick={() => add(p)} className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white disabled:opacity-50">
                {t('addAssistant')}
              </button>
            </div>
          ))}
          {err && <p className="px-1 text-xs font-semibold text-rose-600">{t('notSaved')}</p>}
        </div>
      )}
    </div>
  )
}
