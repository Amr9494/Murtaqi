import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth, isTeacherish } from '../lib/auth'
import { useI18n } from '../lib/i18n'
import { downloadIcs, fetchAppointments, fetchMyTeachers, isTimeTbd, stripTbd, type Appointment } from '../lib/classroom'

const SEEN_KEY = 'murtaqi.seenAppts'
const REMINDED_KEY = 'murtaqi.remindedAppts'

interface AlertItem {
  key: string
  kind: 'new' | 'reminder'
  text: string
  appt: Appointment
  studentName: string
}

function readJson<T>(k: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(k)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}
function writeJson(k: string, v: unknown) {
  try {
    localStorage.setItem(k, JSON.stringify(v))
  } catch {}
}

/** إرسال تنبيه للمتصفح / PWA لو المستخدم مفعّل التنبيهات */
async function pushBrowserNotification(title: string, body: string, tag: string) {
  if (typeof window === 'undefined' || !('Notification' in window) || Notification.permission !== 'granted') return
  try {
    const reg = await navigator.serviceWorker?.ready
    if (reg?.showNotification) {
      await reg.showNotification(title, { body, tag, icon: '/pwa-192.png', badge: '/pwa-192.png' })
      return
    }
  } catch {}
  try {
    new Notification(title, { body, tag, icon: '/pwa-192.png' })
  } catch {}
}

/**
 * محرك التنبيهات والتذكير قبل الحلقة بـ 30 دقيقة:
 * - لولي الأمر: ينبّه لما المدرس يحدد أو يغيّر ميعاد حلقة في الكاليندر.
 * - للمدرس وولي الأمر: ينبّه قبل الحلقة بـ 30 دقيقة.
 */
export function Reminders() {
  const { profile } = useAuth()
  const { t, lang } = useI18n()
  const [alerts, setAlerts] = useState<AlertItem[]>([])

  const check = useCallback(async () => {
    if (!profile) return
    const isTeacher = isTeacherish(profile)
    const isFamily = profile.role === 'family'
    if (!isTeacher && !isFamily) return

    let learnerRows: { id: string; name: string }[] = []
    if (isTeacher) {
      const myT = await fetchMyTeachers(profile.id)
      const teacherIds = [profile.id, ...myT.map((x) => x.id)]
      const { data } = await supabase.from('learners').select('id, name').in('teacher_id', teacherIds).eq('status', 'active')
      learnerRows = (data as { id: string; name: string }[]) ?? []
    } else {
      const { data } = await supabase.from('learners').select('id, name').eq('family_id', profile.id)
      learnerRows = (data as { id: string; name: string }[]) ?? []
    }
    if (!learnerRows.length) return

    const nameOf = new Map(learnerRows.map((l) => [l.id, l.name]))
    const now = Date.now()
    const fromIso = new Date(now - 5 * 60_000).toISOString()
    const toIso = new Date(now + 30 * 86400_000).toISOString()
    const { ready, list } = await fetchAppointments(
      learnerRows.map((l) => l.id),
      fromIso,
      toIso
    )
    if (!ready) return

    const confirmed = list.filter((a) => !isTimeTbd(a))
    const locale = lang === 'ar' ? 'ar-EG' : 'en-US'
    const found: AlertItem[] = []

    // 1) تنبيه لولي الأمر عند تحديد أو تعديل ميعاد جديد
    if (isFamily) {
      const rawSeen = localStorage.getItem(SEEN_KEY)
      const seen = readJson<Record<string, string>>(SEEN_KEY, {})
      const nextSeen: Record<string, string> = {}
      for (const a of confirmed) nextSeen[a.id] = a.starts_at
      if (rawSeen !== null) {
        for (const a of confirmed) {
          if (seen[a.id] !== a.starts_at && new Date(a.starts_at).getTime() > now) {
            const name = nameOf.get(a.learner_id) ?? ''
            const when = new Date(a.starts_at).toLocaleString(locale, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
            const text = t('notifNewTime', { name, when })
            const key = `new:${a.id}:${a.starts_at}`
            found.push({ key, kind: 'new', text, appt: a, studentName: name })
            pushBrowserNotification(lang === 'ar' ? 'مُرْتَقٍ' : 'Murtaqi', text, key)
          }
        }
      }
      writeJson(SEEN_KEY, nextSeen)
    }

    // 2) تذكير قبل الحلقة بـ 30 دقيقة (للمدرس وولي الأمر)
    const reminded = readJson<Record<string, number>>(REMINDED_KEY, {})
    let remindedChanged = false
    for (const a of confirmed) {
      const msLeft = new Date(a.starts_at).getTime() - now
      if (msLeft > 0 && msLeft <= 30 * 60_000) {
        const rKey = `${a.id}:${a.starts_at}`
        if (!reminded[rKey]) {
          const mins = Math.max(1, Math.ceil(msLeft / 60_000))
          const name = nameOf.get(a.learner_id) ?? ''
          const time = new Date(a.starts_at).toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' })
          const text = t('notifReminder', { m: mins, name, time })
          found.push({ key: `rem:${rKey}`, kind: 'reminder', text, appt: a, studentName: name })
          pushBrowserNotification(lang === 'ar' ? 'تذكير بالحلقة · مُرْتَقٍ' : 'Session Reminder · Murtaqi', text, `rem:${rKey}`)
          reminded[rKey] = now
          remindedChanged = true
        }
      }
    }
    if (remindedChanged) {
      // تنظيف التذكيرات القديمة (أكتر من يومين)
      const cleaned = Object.fromEntries(Object.entries(reminded).filter(([, ts]) => now - ts < 2 * 86400_000))
      writeJson(REMINDED_KEY, cleaned)
    }

    if (found.length) {
      setAlerts((prev) => {
        const keys = new Set(prev.map((x) => x.key))
        return [...prev, ...found.filter((x) => !keys.has(x.key))]
      })
    }
  }, [profile, lang, t])

  useEffect(() => {
    check()
    const id = setInterval(check, 60_000)
    const onFocus = () => check()
    window.addEventListener('focus', onFocus)
    return () => {
      clearInterval(id)
      window.removeEventListener('focus', onFocus)
    }
  }, [check])

  if (!alerts.length) return null

  return (
    <div className="fixed inset-x-0 top-14 z-40 mx-auto max-w-xl space-y-2 px-3">
      {alerts.map((al) => (
        <div
          key={al.key}
          className={`flex flex-wrap items-center gap-2 rounded-2xl border-2 p-3 shadow-lg ${
            al.kind === 'reminder' ? 'border-amber-300 bg-amber-50 text-amber-950' : 'border-indigo-300 bg-indigo-50 text-indigo-950'
          }`}
        >
          <div className="min-w-0 flex-1 text-sm font-extrabold">{al.text}</div>
          <button
            type="button"
            onClick={() => downloadIcs(`${lang === 'ar' ? 'حلقة' : 'Session'} ${al.studentName}`, al.appt.starts_at, al.appt.minutes, stripTbd(al.appt.note) || null)}
            className="rounded-xl bg-white px-2.5 py-1 text-xs font-bold text-indigo-700 shadow-sm ring-1 ring-indigo-200"
          >
            {t('calExport')}
          </button>
          <button
            type="button"
            onClick={() => setAlerts((o) => o.filter((x) => x.key !== al.key))}
            className="grid h-7 w-7 place-items-center rounded-full bg-white/80 text-xs font-bold text-slate-600"
            aria-label={t('close')}
          >
            ✕
          </button>
        </div>
      ))}
    </div>
  )
}

/** زرار تفعيل تنبيهات المتصفح / PWA في الشريط العلوي */
export function NotifyButton() {
  const { t } = useI18n()
  const supported = typeof window !== 'undefined' && 'Notification' in window
  const [perm, setPerm] = useState<NotificationPermission>(() => (supported ? Notification.permission : 'denied'))

  if (!supported || perm === 'denied') return null

  const ask = async () => {
    if (perm === 'granted') return
    try {
      const res = await Notification.requestPermission()
      setPerm(res)
    } catch {}
  }

  return (
    <button
      type="button"
      onClick={ask}
      title={t(perm === 'granted' ? 'notifOn' : 'notifEnable')}
      className={`rounded-lg px-2 py-1 text-sm font-semibold ${
        perm === 'granted' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800 hover:bg-amber-100'
      }`}
    >
      {perm === 'granted' ? '🔔' : `🔔 ${t('notifEnable')}`}
    </button>
  )
}
