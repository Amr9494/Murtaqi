import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth, isTeacherish } from '../lib/auth'
import { APP_NAME, useI18n, localeOf } from '../lib/i18n'
import { fetchHelpRows } from '../lib/helpers'
import { downloadIcs, fetchAppointments, fetchMyTeachers, isTimeTbd, stripTbd, type Appointment } from '../lib/classroom'

const SEEN_KEY = 'murtaqi.seenAppts'
const HELP_KEY = 'murtaqi.seenHelp'
const REMINDED_KEY = 'murtaqi.remindedAppts'

interface AlertItem {
  key: string
  kind: 'new' | 'reminder' | 'help'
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

    let learnerRows: { id: string; name: string; teacher_id?: string }[] = []
    const people = new Map<string, string>()
    if (isTeacher) {
      const myT = await fetchMyTeachers(profile.id)
      const teacherIds = [profile.id, ...myT.map((x) => x.id)]
      for (const x of myT) people.set(x.id, x.display_name)
      const { data } = await supabase.from('learners').select('id, name, teacher_id').in('teacher_id', teacherIds).eq('status', 'active')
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
    const locale = localeOf(lang, 'en-US')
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
            pushBrowserNotification(APP_NAME[lang], text, key)
          }
        }
      }
      writeJson(SEEN_KEY, nextSeen)
    }

    // طلبات الحضور: المساعد يعرف إن فيه طلب، والمدرس يعرف مين رد
    const declined = new Set<string>()
    if (isTeacher) {
      const { state, rows } = await fetchHelpRows()
      if (state === 'ok') {
        const byId = new Map(confirmed.map((a) => [a.id, a]))
        const ownerOf = new Map(learnerRows.map((l) => [l.id, l.teacher_id]))
        const first = localStorage.getItem(HELP_KEY) === null
        const seen = readJson<string[]>(HELP_KEY, [])
        const next: string[] = []
        const fresh = new Map<string, { a: Appointment; helper: string; status: string; owner: string; n: Set<string> }>()
        for (const r of rows) {
          const a = byId.get(r.appointment_id)
          if (!a) continue
          if (r.helper_id === profile.id && r.status === 'no') declined.add(a.id)
          // اللي يهمني: طلب جالي، أو رد على طلب مني
          if ((r.helper_id === profile.id) !== (r.status === 'asked')) continue
          const key = `${r.helper_id}:${r.status}:${a.id}:${a.starts_at}`
          next.push(key)
          if (first && r.status !== 'asked') continue
          if (seen.includes(key)) continue
          const owner = ownerOf.get(a.learner_id) ?? ''
          const g = `${r.helper_id}:${r.status}:${owner}`
          const f = fresh.get(g)
          if (f) {
            f.n.add(a.starts_at)
            if (a.starts_at < f.a.starts_at) f.a = a
          } else fresh.set(g, { a, helper: r.helper_id, status: r.status, owner, n: new Set([a.starts_at]) })
        }
        const missing = [...fresh.values()].filter((f) => f.status !== 'asked').map((f) => f.helper)
        if (missing.length) {
          const { data } = await supabase.from('profiles').select('id, display_name').in('id', missing)
          for (const x of (data as { id: string; display_name: string }[]) ?? []) people.set(x.id, x.display_name)
        }
        for (const [g, f] of fresh) {
          const at = new Date(f.a.starts_at).toLocaleString(locale, { weekday: 'long', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
          const text = t(f.status === 'asked' ? 'helpNotifAsk' : f.status === 'yes' ? 'helpNotifYes' : 'helpNotifNo', {
            name: people.get(f.status === 'asked' ? f.owner : f.helper) ?? '',
            when: f.n.size > 1 ? t('helpNotifMany', { when: at, n: f.n.size - 1 }) : at
          })
          const key = `help:${g}:${f.a.id}:${f.a.starts_at}:${f.n.size}`
          found.push({ key, kind: 'help', text, appt: f.a, studentName: '' })
          pushBrowserNotification(APP_NAME[lang], text, key)
        }
        writeJson(HELP_KEY, next)
      }
    }

    // 2) تذكير قبل الحلقة بـ 30 دقيقة (للمدرس وولي الأمر)
    const reminded = readJson<Record<string, number>>(REMINDED_KEY, {})
    let remindedChanged = false
    for (const a of confirmed) {
      if (declined.has(a.id)) continue // اعتذر عنها، فمش محتاج تذكير
      const msLeft = new Date(a.starts_at).getTime() - now
      if (msLeft > 0 && msLeft <= 30 * 60_000) {
        const rKey = `${a.id}:${a.starts_at}`
        if (!reminded[rKey]) {
          const mins = Math.max(1, Math.ceil(msLeft / 60_000))
          const name = nameOf.get(a.learner_id) ?? ''
          const time = new Date(a.starts_at).toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' })
          const text = t('notifReminder', { m: mins, name, time })
          found.push({ key: `rem:${rKey}`, kind: 'reminder', text, appt: a, studentName: name })
          pushBrowserNotification(`${t('calNext')} · ${APP_NAME[lang]}`, text, `rem:${rKey}`)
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
          {al.kind !== 'help' && <button
            type="button"
            onClick={() => downloadIcs(`${t('kindMixed')} ${al.studentName}`, al.appt.starts_at, al.appt.minutes, stripTbd(al.appt.note) || null)}
            className="rounded-xl bg-white px-2.5 py-1 text-xs font-bold text-indigo-700 shadow-sm ring-1 ring-indigo-200"
          >
            {t('calExport')}
          </button>}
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
