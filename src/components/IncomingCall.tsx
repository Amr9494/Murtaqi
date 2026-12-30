import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { APP_NAME, useI18n } from '../lib/i18n'
import { fetchLiveRooms, isStale, playAttentionBell, type RoomRow } from '../lib/liveRoom'

interface ActiveCall {
  learnerId: string
  learnerName: string
  hostId: string
  hostName: string
  updatedAt: string
}

/**
 * تنبيه استدعاء فوري للطالب / ولي الأمر في أي مكان جوه التطبيق:
 * لو المدرس استدعى الطالب للغرفة (status = 'in_room') يظهر كارت واضح بزرار «ادخل الحلقة دلوقتي»
 * يدخّله الغرفة بضغطة واحدة سواء كان فاتح التطبيق أو لسه فاتحه دلوقتي.
 */
export function IncomingCall() {
  const { profile } = useAuth()
  const { t, lang } = useI18n()
  const nav = useNavigate()
  const loc = useLocation()

  const [learners, setLearners] = useState<{ id: string; name: string }[]>([])
  const [calls, setCalls] = useState<ActiveCall[]>([])
  const [dismissed, setDismissed] = useState<Record<string, string>>({})
  const hostCache = useRef<Map<string, string>>(new Map())
  const rangRef = useRef<Set<string>>(new Set())

  const isFamily = profile?.role === 'family'

  useEffect(() => {
    if (!profile || !isFamily) {
      setLearners([])
      setCalls([])
      return
    }
    let live = true
    supabase
      .from('learners')
      .select('id, name')
      .eq('family_id', profile.id)
      .eq('status', 'active')
      .then(({ data }) => {
        if (live) setLearners((data as { id: string; name: string }[]) ?? [])
      })
    return () => {
      live = false
    }
  }, [profile, isFamily])

  const check = useCallback(async () => {
    if (!learners.length) return
    const ids = learners.map((l) => l.id)
    const nameMap = new Map(learners.map((l) => [l.id, l.name]))
    const res = await fetchLiveRooms(ids)
    if (!res.ready) return

    const active = res.rows.filter((r: RoomRow) => r.status === 'in_room' && !isStale(r))
    if (!active.length) {
      setCalls([])
      return
    }

    const missingHosts = [...new Set(active.map((r) => r.host_id).filter((h) => !hostCache.current.has(h)))]
    if (missingHosts.length) {
      const { data } = await supabase.from('profiles').select('id, display_name').in('id', missingHosts)
      for (const p of (data as { id: string; display_name: string }[]) ?? []) {
        hostCache.current.set(p.id, p.display_name)
      }
    }

    const next: ActiveCall[] = active.map((r) => ({
      learnerId: r.learner_id,
      learnerName: nameMap.get(r.learner_id) ?? '',
      hostId: r.host_id,
      hostName: hostCache.current.get(r.host_id) ?? '',
      updatedAt: r.updated_at
    }))
    setCalls(next)
  }, [learners])

  useEffect(() => {
    if (!learners.length) return
    void check()
    const ch = supabase
      .channel(`murtaqi-family-calls-${profile?.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'learner_rooms' }, () => {
        void check()
      })
      .subscribe()
    const timer = setInterval(() => void check(), 8000)
    const onVisible = () => {
      if (document.visibilityState === 'visible') void check()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
      void supabase.removeChannel(ch)
    }
  }, [learners, profile?.id, check])

  const visible = calls.filter((c) => loc.pathname !== `/kid/${c.learnerId}/live` && dismissed[c.learnerId] !== c.updatedAt)

  // رنّة + إشعار متصفح مرة واحدة لكل استدعاء جديد
  useEffect(() => {
    for (const c of visible) {
      const key = `${c.learnerId}:${c.updatedAt}`
      if (rangRef.current.has(key)) continue
      rangRef.current.add(key)
      playAttentionBell()
      try {
        navigator.vibrate?.([200, 100, 200])
      } catch {}
      if (typeof window !== 'undefined' && document.hidden && 'Notification' in window && Notification.permission === 'granted') {
        try {
          const n = new Notification(APP_NAME[lang], {
            body: t('liveCallWaiting', { teacher: c.hostName || t('teacherLabel'), name: c.learnerName }),
            tag: `call-${c.learnerId}`,
            icon: '/pwa-192.png'
          })
          n.onclick = () => {
            window.focus()
            nav(`/kid/${c.learnerId}/live`)
            n.close()
          }
        } catch {}
      }
    }
  }, [visible, t, lang, nav])

  if (!visible.length) return null

  return (
    <div className="fixed inset-x-0 top-3 z-50 mx-auto max-w-md space-y-2 px-3">
      {visible.map((c) => (
        <div
          key={c.learnerId}
          role="alert"
          className="relative overflow-hidden rounded-3xl border-2 border-emerald-400 bg-gradient-to-br from-emerald-600 to-teal-700 p-4 text-white shadow-2xl"
        >
          <button
            type="button"
            aria-label={t('close')}
            onClick={() => setDismissed((d) => ({ ...d, [c.learnerId]: c.updatedAt }))}
            className="absolute end-3 top-3 grid h-7 w-7 place-items-center rounded-full bg-white/20 text-xs font-bold text-white hover:bg-white/30"
          >
            ✕
          </button>
          <div className="flex items-center gap-3 pe-6">
            <div className="grid h-12 w-12 shrink-0 animate-bounce place-items-center rounded-2xl bg-white/20 text-2xl">
              📞
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-emerald-100">{t('liveCallTitle')}</div>
              <div className="text-base font-extrabold leading-snug">
                {learners.length > 1
                  ? t('liveCallWaiting', { teacher: c.hostName || t('teacherLabel'), name: c.learnerName })
                  : t('liveCallWaitingOne', { teacher: c.hostName || t('teacherLabel') })}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => nav(`/kid/${c.learnerId}/live`)}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-white py-3 text-base font-extrabold text-emerald-800 shadow-md transition hover:bg-emerald-50 active:scale-[0.98]"
          >
            <span>🎥</span>
            <span>{t('liveCallJoinNow')}</span>
          </button>
        </div>
      ))}
    </div>
  )
}
