import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { useI18n } from '../lib/i18n'
import { Btn, Field, Modal } from './ui'

/** زرار «تغيير كلمة السر» لمستخدم تاني (المالك، أو المدرس للأسر بتاعته) */
export default function PasswordResetButton({ userId, name }: { userId: string; name: string }) {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const [pw, setPw] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)

  const save = async () => {
    setBusy(true)
    setMsg(null)
    const { data } = await supabase.auth.getSession()
    try {
      const r = await fetch('/api/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token ?? ''}` },
        body: JSON.stringify({ user_id: userId, password: pw })
      })
      const j = await r.json().catch(() => ({}))
      if (r.ok) {
        setMsg({ ok: true, text: `${t('passwordChanged')} — ${name}: ${pw}` })
        setPw('')
      } else setMsg({ ok: false, text: j.error === 'server_not_configured' ? t('needServerKey') : j.error || t('error') })
    } catch {
      setMsg({ ok: false, text: t('needServerKey') })
    }
    setBusy(false)
  }

  return (
    <>
      <Btn variant="ghost" className="!px-2 text-sm" onClick={() => { setOpen(true); setMsg(null) }} title={t('changePassword')}>
        🔑
      </Btn>
      <Modal open={open} onClose={() => setOpen(false)} title={`${t('changePassword')} · ${name}`}>
        <div className="space-y-3">
          <Field label={t('newPassword')} hint={t('passwordHint')} value={pw} onChange={(e) => setPw(e.target.value)} dir="ltr" minLength={6} />
          {msg && <p className={`rounded-xl p-2 text-sm ${msg.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-700'}`}>{msg.text}</p>}
          <Btn className="w-full" disabled={busy || pw.length < 6} onClick={save}>
            {t('save')}
          </Btn>
        </div>
      </Modal>
    </>
  )
}
