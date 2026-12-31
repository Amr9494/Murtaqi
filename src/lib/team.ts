import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { channelId, supabase } from './supabase'
import { fetchAssistants, fetchMyTeachers } from './classroom'
import { playSoftAck } from './liveRoom'
import type { Learner } from './types'

/** زميل: مساعد عندي، أو مدرس أنا بساعده */
export interface Teammate {
  id: string
  display_name: string
  my_assistant: boolean
  /** فاتح غرفته دلوقتي */
  live: boolean
  busy: number
  learners: string[]
}
export interface StaffMessage {
  id: string
  sender_id: string
  recipient_id: string
  body: string
  created_at: string
  read_at: string | null
}
export type Team = ReturnType<typeof useTeam>

/** المساعد يقدر يسمّع لطلاب المدرس اللي بيساعده بس، فالطالب يتبعت لمدرسه أو لمساعد مدرسه */
export const canSendTo = (l: Learner, m: Teammate, meId: string) => l.teacher_id === m.id || (l.teacher_id === meId && m.my_assistant)

/**
 * الزملاء وحالتهم والشات.
 * ready=false: ملف supabase/add-team-room.sql لسه ما اتشغّلش، فالأسماء بتظهر من غير حالة ولا شات.
 */
export function useTeam(meId: string | undefined, room?: { open: boolean; learners: string[]; /** المكالمة على جهاز تاني، وهو اللي بيبلّغ عن الغرفة */ away?: boolean }) {
  const [ready, setReady] = useState(true)
  const [members, setMembers] = useState<Teammate[]>([])
  const [messages, setMessages] = useState<StaffMessage[]>([])
  const [toast, setToast] = useState<StaffMessage | null>(null)
  const known = useRef<Set<string> | null>(null)
  const open = !!room?.open
  const away = useRef(false)
  away.current = !!room?.away
  const inside = room?.learners.join() ?? ''

  const refresh = useCallback(async () => {
    if (!meId) return
    const [st, ms] = await Promise.all([
      supabase.rpc('team_status'),
      supabase.from('staff_messages').select('*').order('created_at', { ascending: false }).limit(200)
    ])
    if (st.error) {
      // PGRST202 = الدالة مش موجودة. أي خطأ تاني (النت مثلاً) نسيب آخر حالة ونجرّب بعد شوية
      if (st.error.code !== 'PGRST202') return
      const [a, b] = await Promise.all([fetchAssistants(meId), fetchMyTeachers(meId)])
      const all = new Map([...b, ...a.list].map((x) => [x.id, x]))
      setReady(false)
      setMembers([...all.values()].map((x) => ({ id: x.id, display_name: x.display_name, my_assistant: a.list.some((y) => y.id === x.id), live: false, busy: 0, learners: [] })))
      return
    }
    setReady(true)
    setMembers((st.data as Teammate[]) ?? [])
    if (ms.error) return
    const list = ((ms.data as StaffMessage[]) ?? []).reverse()
    setMessages(list)
    const fresh = known.current && list.filter((m) => m.recipient_id === meId && !m.read_at && !known.current!.has(m.id))
    known.current = new Set(list.map((m) => m.id))
    if (fresh?.length) {
      setToast(fresh[fresh.length - 1])
      playSoftAck()
    }
  }, [meId])

  useEffect(() => {
    if (!meId) return
    refresh()
    const ch = supabase
      .channel(`murtaqi-staff-${meId}-${channelId()}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'staff_messages', filter: `recipient_id=eq.${meId}` }, () => refresh())
      .subscribe()
    const timer = setInterval(refresh, open ? 5000 : 15000)
    return () => {
      clearInterval(timer)
      supabase.removeChannel(ch)
    }
  }, [meId, open, refresh])

  // «غرفتي مفتوحة»: تأكيد كل 15 ثانية، ولو الصفحة اتقفلت فجأة بيختفي بعد 45 ثانية
  useEffect(() => {
    if (!open || !ready) return
    const ping = () => supabase.rpc('live_ping', { p_open: true, p_learners: inside ? inside.split(',') : [] }).then(() => {})
    ping()
    const timer = setInterval(ping, 15000)
    return () => clearInterval(timer)
  }, [open, ready, inside])
  useEffect(() => {
    if (!open || !ready) return
    return () => {
      if (!away.current) supabase.rpc('live_ping', { p_open: false, p_learners: [] }).then(() => {})
    }
  }, [open, ready])

  const send = async (to: string, body: string) => {
    const { error } = await supabase.from('staff_messages').insert({ recipient_id: to, body: body.trim() })
    if (!error) await refresh()
    return error
  }
  const markRead = useCallback(
    async (from: string) => {
      const now = new Date().toISOString()
      setMessages((o) => o.map((m) => (m.sender_id === from && !m.read_at ? { ...m, read_at: now } : m)))
      await supabase.from('staff_messages').update({ read_at: now }).eq('sender_id', from).eq('recipient_id', meId!).is('read_at', null)
    },
    [meId]
  )
  const unread = useMemo(() => {
    const m: Record<string, number> = {}
    for (const x of messages) if (x.recipient_id === meId && !x.read_at) m[x.sender_id] = (m[x.sender_id] ?? 0) + 1
    return m
  }, [messages, meId])

  return { ready, members, messages, unread, toast, clearToast: () => setToast(null), send, markRead, refresh }
}
