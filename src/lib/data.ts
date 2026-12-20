import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from './supabase'
import type { Learner, Note, Profile, Session, SurahStatus } from './types'
import { computeProgress, computeStats } from './progress'

export function useLearnerData(learnerId: string | undefined) {
  const [learner, setLearner] = useState<Learner | null>(null)
  const [sessions, setSessions] = useState<Session[]>([])
  const [statuses, setStatuses] = useState<SurahStatus[]>([])
  const [notes, setNotes] = useState<Note[]>([])
  const [teacher, setTeacher] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    if (!learnerId) return
    const [l, s, st, n] = await Promise.all([
      supabase.from('learners').select('*').eq('id', learnerId).maybeSingle(),
      supabase.from('sessions').select('*').eq('learner_id', learnerId).order('session_date', { ascending: false }).order('created_at', { ascending: false }),
      supabase.from('surah_status').select('*').eq('learner_id', learnerId),
      supabase.from('notes').select('*').eq('learner_id', learnerId).order('created_at', { ascending: false }).limit(100)
    ])
    if (l.error || !l.data) setError(l.error?.message ?? 'not found')
    setLearner((l.data as Learner) ?? null)
    setSessions((s.data as Session[]) ?? [])
    setStatuses((st.data as SurahStatus[]) ?? [])
    setNotes((n.data as Note[]) ?? [])
    if (l.data?.teacher_id) {
      const tp = await supabase.from('profiles').select('*').eq('id', l.data.teacher_id).maybeSingle()
      setTeacher((tp.data as Profile) ?? null)
    } else setTeacher(null)
    setLoading(false)
  }, [learnerId])

  useEffect(() => {
    setLoading(true)
    reload()
  }, [reload])

  const progress = useMemo(() => computeProgress(sessions, statuses), [sessions, statuses])
  const stats = useMemo(() => computeStats(sessions, progress), [sessions, progress])

  return { learner, setLearner, sessions, statuses, notes, teacher, progress, stats, loading, error, reload }
}

export async function fetchActiveTeachers() {
  const { data } = await supabase
    .from('profiles')
    .select('id, display_name, username, role, status')
    .in('role', ['teacher', 'owner'])
    .eq('status', 'active')
    .order('display_name')
  return (data as Profile[]) ?? []
}
