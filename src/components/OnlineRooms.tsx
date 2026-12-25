import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useI18n } from '../lib/i18n'
import { addAssistant, fetchLinks, saveMyLink, setRoom, type Assistant } from '../lib/classroom'
import { Btn, Card } from './ui'

/** إعدادات لينك الـ Meet الثابت وإضافة المساعدين */
export function OnlinePanel({
  teacherId,
  assistants,
  ready,
  onReload
}: {
  teacherId: string
  assistants: Assistant[]
  ready: boolean
  onReload: () => void
}) {
  const { t } = useI18n()
  const [url, setUrl] = useState('')
  const [savedUrl, setSavedUrl] = useState(false)
  const [linkErr, setLinkErr] = useState<string | null>(null)
  const [uname, setUname] = useState('')
  const [asstErr, setAsstErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!ready) return
    fetchLinks([teacherId]).then((m) => setUrl(m[teacherId] ?? ''))
  }, [teacherId, ready])

  if (!ready) return null

  const saveLink = async () => {
    setBusy(true)
    setLinkErr(null)
    const clean = url.trim()
    const normalized = clean && !/^https?:\/\//i.test(clean) ? `https://${clean}` : clean
    const error = await saveMyLink(teacherId, normalized)
    setBusy(false)
    if (error) return setLinkErr(t('error'))
    setUrl(normalized)
    setSavedUrl(true)
    setTimeout(() => setSavedUrl(false), 2000)
  }

  const add = async () => {
    if (!uname.trim()) return
    setBusy(true)
    setAsstErr(null)
    const res = await addAssistant(uname.trim())
    setBusy(false)
    if (res.error) return setAsstErr(res.error === 'not_found' ? t('notFoundUser') : t('error'))
    setUname('')
    onReload()
  }

  const remove = async (assistantId: string) => {
    const { error } = await supabase.from('teacher_assistants').delete().eq('teacher_id', teacherId).eq('assistant_id', assistantId)
    if (error) return setAsstErr(t('notSaved'))
    onReload()
  }

  return (
    <details className="rounded-3xl bg-white p-4 shadow-sm">
      <summary className="cursor-pointer list-none font-extrabold text-slate-800">
        {t('onlineTitle')} {assistants.length > 0 && <span className="ms-1 rounded-full bg-indigo-100 px-2 py-0.5 text-xs text-indigo-800">{assistants.length}</span>}
      </summary>
      <div className="mt-4 space-y-4">
        <div className="space-y-1.5">
          <label className="block text-sm font-bold text-slate-700">{t('myMeetLink')}</label>
          <p className="text-xs text-slate-500">{t('meetHint')}</p>
          <div className="flex gap-2">
            <input
              type="url"
              dir="ltr"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && saveLink()}
              placeholder="https://meet.google.com/xxx-xxxx-xxx"
              className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <Btn disabled={busy} onClick={saveLink}>
              {savedUrl ? t('saved') : t('save')}
            </Btn>
          </div>
          {linkErr && <p className="text-xs text-rose-600">{linkErr}</p>}
          <p className="text-xs text-slate-400">💡 {t('breakoutTip')}</p>
        </div>

        <details open={assistants.length > 0} className="border-t border-slate-100 pt-3">
          <summary className="cursor-pointer list-none text-sm font-bold text-slate-700">
            👥 {t('assistants')} {assistants.length > 0 && <span className="ms-1 text-xs text-indigo-600">({assistants.length})</span>}
          </summary>
          <div className="mt-2 space-y-2">
            <p className="text-xs text-slate-500">{t('assistantHint')}</p>
            <div className="flex gap-2">
              <input
                value={uname}
                onChange={(e) => setUname(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && add()}
                placeholder={t('addAssistantPh')}
                className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <Btn variant="soft" disabled={busy || !uname.trim()} onClick={add}>
                {t('addAssistant')}
              </Btn>
            </div>
            {asstErr && <p className="text-xs text-rose-600">{asstErr}</p>}
            {assistants.length > 0 && (
              <div className="space-y-1.5">
                {assistants.map((a) => (
                  <Card key={a.id} className="flex items-center justify-between !bg-slate-50 !p-2.5 !shadow-none">
                    <div>
                      <div className="text-sm font-bold">{a.display_name}</div>
                      <div className="text-xs text-slate-500" dir="ltr">
                        @{a.username}
                      </div>
                    </div>
                    <button type="button" onClick={() => remove(a.id)} className="rounded-lg px-2 py-1 text-xs font-bold text-rose-600">
                      {t('removeAssistant')}
                    </button>
                  </Card>
                ))}
              </div>
            )}
          </div>
        </details>
      </div>
    </details>
  )
}

/** تبديل غرفة الطالب بسرعة بين المدرس والمساعد */
export function RoomToggle({
  learnerId,
  teacherId,
  assistants,
  currentHost,
  onChanged
}: {
  learnerId: string
  teacherId: string
  assistants: Assistant[]
  currentHost: string | undefined
  onChanged: () => void
}) {
  const { t } = useI18n()
  const [busy, setBusy] = useState(false)
  if (!assistants.length) return null
  const host = currentHost ?? teacherId

  const pick = async (nextHost: string) => {
    setBusy(true)
    const error = await setRoom(learnerId, nextHost === teacherId ? null : nextHost)
    setBusy(false)
    if (error) return alert(t('notSaved'))
    onChanged()
  }

  return (
    <div className="flex flex-wrap items-center gap-1 pt-1">
      <button
        type="button"
        disabled={busy}
        onClick={() => pick(teacherId)}
        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${host === teacherId ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600'}`}
      >
        {t('roomMe')}
      </button>
      {assistants.map((a) => (
        <button
          key={a.id}
          type="button"
          disabled={busy}
          onClick={() => pick(a.id)}
          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${host === a.id ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-600'}`}
        >
          {t('roomOf', { name: a.display_name })}
        </button>
      ))}
    </div>
  )
}
