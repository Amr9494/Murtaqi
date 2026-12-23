import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { useI18n, type TKey } from '../lib/i18n'
import { Btn, Modal } from './ui'

// الرابط العام: ثابت عشان المشاركة تبعت الصح حتى لو التطبيق مفتوح من رابط Vercel داخلي
const PUBLIC_URL = 'https://murtaqi-three.vercel.app'

interface Info {
  code: string | null
  /** false = المدرس لسه ما كتبش كوده بنفسه */
  chosen: boolean
}

async function callApi(teacher_id: string, code?: string): Promise<Info & { error?: string }> {
  const { data } = await supabase.auth.getSession()
  try {
    const r = await fetch('/api/teacher-code', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token ?? ''}` },
      body: JSON.stringify({ teacher_id, code })
    })
    const j = await r.json()
    return r.ok ? j : { code: null, chosen: false, error: j.error || 'server_error' }
  } catch {
    return { code: null, chosen: false, error: 'server_error' }
  }
}

function CodeForm({ teacherId, initial, onSaved, onCancel }: { teacherId: string; initial: string; onSaved: (i: Info) => void; onCancel?: () => void }) {
  const { t } = useI18n()
  const [draft, setDraft] = useState(initial)
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const save = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setErr(null)
    const r = await callApi(teacherId, draft)
    setBusy(false)
    if (r.error) {
      const key = `err_${r.error}` as TKey
      const msg = t(key)
      return setErr(msg === key ? t('error') : msg)
    }
    onSaved(r)
  }

  return (
    <form onSubmit={save} className="space-y-2 text-slate-800">
      <div className="flex flex-wrap gap-2">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={t('codeExample')}
          aria-label={t('chooseCode')}
          dir="auto"
          maxLength={24}
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-lg font-bold outline-none focus:ring-2 focus:ring-indigo-300"
        />
        <Btn type="submit" variant="success" disabled={busy || draft.trim().length < 3}>
          {busy ? '...' : t('save')}
        </Btn>
        {onCancel && (
          <Btn type="button" variant="soft" onClick={onCancel}>
            {t('cancel')}
          </Btn>
        )}
      </div>
      {err && (
        <p role="alert" className="rounded-xl bg-rose-50 p-2 text-sm text-rose-700">
          {err}
        </p>
      )}
    </form>
  )
}

/** كود المدرس: بيكتبه بنفسه، وينسخه أو يشاركه، ويغيّره وقت ما يحب */
export default function TeacherCode({ teacherId, compact = false }: { teacherId: string; compact?: boolean }) {
  const { t } = useI18n()
  const [info, setInfo] = useState<Info | null>(null)
  const [failed, setFailed] = useState(false)
  const [editing, setEditing] = useState(false)
  const [copied, setCopied] = useState(false)

  const load = useCallback(async () => {
    setFailed(false)
    const r = await callApi(teacherId)
    if (r.error) setFailed(true)
    else setInfo(r)
  }, [teacherId])
  useEffect(() => {
    load()
  }, [load])

  const code = info?.chosen ? info.code : null
  const saved = (i: Info) => {
    setInfo(i)
    setEditing(false)
  }
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code!)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {}
  }
  const share = async () => {
    const text = t('shareMsg', { url: PUBLIC_URL, code: code! })
    if (navigator.share) {
      try {
        await navigator.share({ text })
        return
      } catch {}
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank')
  }

  if (compact)
    return (
      <span className="inline-flex items-center gap-1">
        <bdi className="rounded-lg bg-slate-100 px-2 py-0.5 font-bold">{code ?? (info ? t('codeNotChosen') : '—')}</bdi>
        <button onClick={() => setEditing(true)} className="text-sm" aria-label={t('changeCode')} title={t('changeCode')}>
          ✏️
        </button>
        <Modal open={editing} onClose={() => setEditing(false)} title={t('changeCode')}>
          <CodeForm teacherId={teacherId} initial={code ?? ''} onSaved={saved} />
        </Modal>
      </span>
    )

  return (
    <div className="rounded-2xl bg-gradient-to-l from-indigo-600 to-violet-600 p-4 text-white shadow">
      {failed ? (
        <div className="flex items-center gap-3">
          <span className="flex-1">{t('codeLoadFail')}</span>
          <Btn variant="soft" onClick={load}>
            🔄
          </Btn>
        </div>
      ) : !info ? (
        <div className="h-16" />
      ) : !code || editing ? (
        <div className="space-y-2">
          <div className="text-xl font-extrabold">✏️ {t('chooseCode')}</div>
          <p className="text-sm leading-6 opacity-90">{t(code ? 'changeCodeHint' : 'chooseCodeHint')}</p>
          <CodeForm teacherId={teacherId} initial={code ?? ''} onSaved={saved} onCancel={code ? () => setEditing(false) : undefined} />
        </div>
      ) : (
        <>
          <div className="text-sm opacity-80">{t('myCode')}</div>
          <div className="my-1 flex flex-wrap items-center gap-2">
            <bdi className="break-all text-4xl font-extrabold leading-normal">{code}</bdi>
            <div className="flex-1" />
            <Btn variant="soft" className="!py-1.5" onClick={copy}>
              {copied ? t('copied') : '📋 ' + t('copy')}
            </Btn>
            <Btn variant="soft" className="!py-1.5" onClick={share}>
              📤 {t('share')}
            </Btn>
            <button onClick={() => setEditing(true)} className="rounded-xl bg-white/15 px-3 py-1.5 text-sm">
              ✏️ {t('changeCode')}
            </button>
          </div>
          <p className="text-sm opacity-90">{t('codeShareHint')}</p>
        </>
      )}
    </div>
  )
}
