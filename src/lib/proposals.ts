import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabase'
import type { Appointment } from './classroom'

export type ProposalStatus = 'pending' | 'changes' | 'approved' | 'rejected'

export interface Proposal {
  id: string
  learner_id: string
  starts_at: string
  minutes: number
  kind: Appointment['kind']
  student_note: string | null
  status: ProposalStatus
  teacher_note: string | null
  suggested_at: string | null
  appointment_id: string | null
  created_at: string
  updated_at: string
}

export async function fetchProposals(learnerIds: string[]): Promise<{ ready: boolean; list: Proposal[] }> {
  if (!learnerIds.length) return { ready: true, list: [] }
  const since = new Date(Date.now() - 7 * 86_400_000).toISOString()
  const { data, error } = await supabase
    .from('appointment_proposals')
    .select('*')
    .in('learner_id', learnerIds)
    .or(`starts_at.gte.${since},status.in.(pending,changes)`)
    .order('starts_at')
    .limit(200)
  if (error) return { ready: !['PGRST205', '42P01'].includes(error.code), list: [] }
  return { ready: true, list: (data as Proposal[]) ?? [] }
}

/** متابعة اقتراحات المواعيد لحظياً (للمدرس وللطالب الكبير) */
export function useProposals(learnerIds: string[]) {
  const [ready, setReady] = useState(true)
  const [list, setList] = useState<Proposal[]>([])
  const key = learnerIds.join(',')

  const reload = useCallback(async () => {
    if (!key) {
      setList([])
      return
    }
    const res = await fetchProposals(key.split(','))
    setReady(res.ready)
    setList(res.list)
  }, [key])

  useEffect(() => {
    reload()
    if (!key) return
    const ch = supabase
      .channel(`murtaqi-props-${key.slice(0, 36)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'appointment_proposals' }, () => reload())
      .subscribe()
    const timer = setInterval(reload, 20000)
    return () => {
      clearInterval(timer)
      supabase.removeChannel(ch)
    }
  }, [key, reload])

  /** الطالب يقترح ميعاد جديد */
  const propose = async (
    learnerId: string,
    input: { starts_at: string; minutes: number; kind: Appointment['kind']; student_note: string | null }
  ) => {
    const { error } = await supabase.from('appointment_proposals').insert({
      learner_id: learnerId,
      starts_at: input.starts_at,
      minutes: input.minutes,
      kind: input.kind,
      student_note: input.student_note,
      status: 'pending'
    })
    if (!error) await reload()
    return error
  }

  /** الطالب يعدّل اقتراحه (بعد طلب تعديل من المدرس أو قبله) ويرجّعه pending */
  const resubmit = async (
    id: string,
    input: { starts_at: string; minutes: number; kind: Appointment['kind']; student_note: string | null }
  ) => {
    const { error } = await supabase
      .from('appointment_proposals')
      .update({
        starts_at: input.starts_at,
        minutes: input.minutes,
        kind: input.kind,
        student_note: input.student_note,
        status: 'pending',
        suggested_at: null,
        updated_at: new Date().toISOString()
      })
      .eq('id', id)
    if (!error) await reload()
    return error
  }

  const cancel = async (id: string) => {
    const { error } = await supabase.from('appointment_proposals').delete().eq('id', id)
    if (!error) await reload()
    return error
  }

  /** المدرس يوافق على الاقتراح → يتسجّل ميعاد رسمي في الكاليندر */
  const approve = async (p: Proposal) => {
    const { data, error: insErr } = await supabase
      .from('appointments')
      .insert({
        learner_id: p.learner_id,
        starts_at: p.starts_at,
        minutes: p.minutes,
        kind: p.kind,
        note: p.student_note
      })
      .select('id')
      .single()
    if (insErr) return insErr
    const { error } = await supabase
      .from('appointment_proposals')
      .update({
        status: 'approved',
        appointment_id: (data as { id: string } | null)?.id ?? null,
        updated_at: new Date().toISOString()
      })
      .eq('id', p.id)
    await reload()
    return error
  }

  /** المدرس يطلب تعديل (بملاحظة وميعاد مقترح اختياري) */
  const requestChanges = async (id: string, teacherNote: string | null, suggestedAt: string | null) => {
    const { error } = await supabase
      .from('appointment_proposals')
      .update({
        status: 'changes',
        teacher_note: teacherNote,
        suggested_at: suggestedAt,
        updated_at: new Date().toISOString()
      })
      .eq('id', id)
    if (!error) await reload()
    return error
  }

  /** المدرس يرفض الاقتراح */
  const reject = async (id: string, teacherNote: string | null) => {
    const { error } = await supabase
      .from('appointment_proposals')
      .update({
        status: 'rejected',
        teacher_note: teacherNote,
        updated_at: new Date().toISOString()
      })
      .eq('id', id)
    if (!error) await reload()
    return error
  }

  return { ready, list, reload, propose, resubmit, cancel, approve, requestChanges, reject }
}

export type Proposals = ReturnType<typeof useProposals>
