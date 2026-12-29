import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabase'
import { isTimeTbd, type Appointment } from './classroom'

// طلبات الحضور: المدرس بيختار حصص، والمساعد بيرد «هحضر» أو «مش هقدر» (supabase/add-helpers.sql)

export type HelpStatus = 'asked' | 'yes' | 'no'
export interface HelpRow {
  appointment_id: string
  helper_id: string
  status: HelpStatus
}

export async function fetchHelpRows(): Promise<{ state: 'ok' | 'setup' | 'offline'; rows: HelpRow[] }> {
  const { data, error } = await supabase.from('appointment_helpers').select('appointment_id, helper_id, status').order('asked_at', { ascending: false }).limit(1000)
  // الجدول مش موجود = الملف لسه ما اتشغّلش. أي خطأ تاني غالبًا النت
  if (error) return { state: ['PGRST205', '42P01'].includes(error.code) ? 'setup' : 'offline', rows: [] }
  return { state: 'ok', rows: (data as HelpRow[]) ?? [] }
}

export type Help = ReturnType<typeof useHelp>
export function useHelp(meId: string | undefined) {
  const [ready, setReady] = useState(true)
  const [rows, setRows] = useState<HelpRow[]>([])

  const reload = useCallback(async () => {
    if (!meId) return
    const res = await fetchHelpRows()
    if (res.state === 'offline') return
    setReady(res.state === 'ok')
    setRows(res.rows)
  }, [meId])

  useEffect(() => {
    if (!meId) return
    reload()
    const ch = supabase
      .channel(`murtaqi-help-${meId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'appointment_helpers' }, () => reload())
      .subscribe()
    const timer = setInterval(reload, 20000)
    return () => {
      clearInterval(timer)
      supabase.removeChannel(ch)
    }
  }, [meId, reload])

  /** طلب حضور. اللي وافق قبل كده موافقته بتفضل، واللي اعتذر بيتسأل من جديد */
  const ask = async (appointmentIds: string[], helperIds: string[]) => {
    const again = rows.filter((r) => r.status === 'no' && appointmentIds.includes(r.appointment_id) && helperIds.includes(r.helper_id))
    for (const h of new Set(again.map((r) => r.helper_id))) {
      const ids = again.filter((r) => r.helper_id === h).map((r) => r.appointment_id)
      const { error } = await supabase.from('appointment_helpers').delete().eq('helper_id', h).in('appointment_id', ids)
      if (error) return error
    }
    const { error } = await supabase.from('appointment_helpers').upsert(
      appointmentIds.flatMap((appointment_id) => helperIds.map((helper_id) => ({ appointment_id, helper_id }))),
      { onConflict: 'appointment_id,helper_id', ignoreDuplicates: true }
    )
    await reload()
    return error
  }

  const cancel = async (appointmentIds: string[], helperId: string) => {
    const { error } = await supabase.from('appointment_helpers').delete().eq('helper_id', helperId).in('appointment_id', appointmentIds)
    await reload()
    return error
  }

  const answer = async (appointmentIds: string[], status: 'yes' | 'no') => {
    const { error } = await supabase.from('appointment_helpers').update({ status }).eq('helper_id', meId!).in('appointment_id', appointmentIds)
    await reload()
    return error
  }

  /** المساعد يتطوّع بنفسه لحضور ميعاد في كاليندر متشارك معاه */
  const volunteer = async (appointmentIds: string[]) => {
    const existing = rows.filter((r) => r.helper_id === meId && appointmentIds.includes(r.appointment_id))
    const toUpdate = existing.map((r) => r.appointment_id)
    const toInsert = appointmentIds.filter((id) => !toUpdate.includes(id))
    let err: unknown = null
    if (toUpdate.length) {
      const { error } = await supabase.from('appointment_helpers').update({ status: 'yes' }).eq('helper_id', meId!).in('appointment_id', toUpdate)
      if (error) err = error
    }
    if (!err && toInsert.length) {
      const { error } = await supabase.from('appointment_helpers').insert(toInsert.map((appointment_id) => ({ appointment_id, helper_id: meId!, status: 'yes' })))
      if (error) err = error
    }
    await reload()
    return err
  }

  const unvolunteer = async (appointmentIds: string[]) => {
    const { error } = await supabase.from('appointment_helpers').delete().eq('helper_id', meId!).in('appointment_id', appointmentIds)
    await reload()
    return error
  }

  return { ready, rows, reload, ask, cancel, answer, volunteer, unvolunteer }
}

/** حصة = كل الطلاب اللي في نفس الساعة عند نفس المدرس، عشان المساعد يرد مرة واحدة */
export interface Slot {
  key: string
  starts_at: string
  minutes: number
  teacherId: string
  appts: Appointment[]
}
export function toSlots(list: Appointment[], teacherOf: (learnerId: string) => string | null | undefined): Slot[] {
  const m = new Map<string, Slot>()
  for (const a of list) {
    const teacherId = teacherOf(a.learner_id)
    if (!teacherId || isTimeTbd(a) || new Date(a.starts_at).getTime() + a.minutes * 60_000 < Date.now()) continue
    const key = `${teacherId}|${new Date(a.starts_at).getTime()}`
    const s = m.get(key)
    if (s) {
      s.appts.push(a)
      s.minutes = Math.max(s.minutes, a.minutes)
    } else m.set(key, { key, starts_at: a.starts_at, minutes: a.minutes, teacherId, appts: [a] })
  }
  return [...m.values()].sort((x, y) => +new Date(x.starts_at) - +new Date(y.starts_at))
}

/** رد المساعد على الحصة كلها. طالب اتضاف بعد الموافقة بيخليها «مستنية رد» تاني */
export function slotStatus(rows: HelpRow[], slot: Slot, helperId: string): HelpStatus | null {
  const mine = rows.filter((r) => r.helper_id === helperId && slot.appts.some((a) => a.id === r.appointment_id))
  if (!mine.length) return null
  if (mine.some((r) => r.status === 'asked')) return 'asked'
  return mine.some((r) => r.status === 'yes') ? 'yes' : 'no'
}
