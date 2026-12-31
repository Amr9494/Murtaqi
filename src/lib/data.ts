import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from './supabase'
import type { Learner, LearnerSticker, Note, Profile, Session, SurahStatus } from './types'
import { computeProgress, computeStats } from './progress'
import { fetchHomework, NO_HOMEWORK } from './homework'
import { fetchPlans, type SessionPlan } from './classroom'
import { fetchCalls, type CallRow } from './liveRoom'
import { withRanges } from './book'
import { earnedCerts } from './certificates'

export interface Rewards {
  /** false = الجداول لسه ما اتعملتش في Supabase (supabase/add-rewards.sql) */
  ready: boolean
  stickers: LearnerSticker[]
  wish: string | null
  certName: string | null
}
export const NO_REWARDS: Rewards = { ready: false, stickers: [], wish: null, certName: null }

export async function fetchRewards(learnerId: string): Promise<Rewards> {
  const [s, w, c] = await Promise.all([
    supabase.from('learner_stickers').select('*').eq('learner_id', learnerId).order('created_at', { ascending: false }),
    supabase.from('sticker_wishes').select('sticker').eq('learner_id', learnerId).maybeSingle(),
    supabase.from('certificate_names').select('name').eq('learner_id', learnerId).maybeSingle()
  ])
  return { ready: !s.error, stickers: (s.data as LearnerSticker[]) ?? [], wish: w.data?.sticker ?? null, certName: c.data?.name ?? null }
}

/** كل حلقات الطالب. Supabase بيرجّع 1000 صف بالكتير في المرة، وسنة مراجعات ممكن تعدّيهم */
export async function fetchAllSessions(learnerId: string): Promise<Session[]> {
  const size = 1000
  const all: Session[] = []
  for (let from = 0; ; from += size) {
    const { data, error } = await supabase
      .from('sessions')
      .select('*')
      .eq('learner_id', learnerId)
      .order('session_date', { ascending: false })
      .order('created_at', { ascending: false })
      .order('id')
      .range(from, from + size - 1)
    if (error) break
    all.push(...((data as Session[]) ?? []))
    if ((data?.length ?? 0) < size) break
  }
  return all
}

/** author_role للرسالة اللي المدرس كاتبها للطالب نفسه. الباقي لولي الأمر */
export const TO_STUDENT = 'teacher_to_student'

export function useLearnerData(learnerId: string | undefined) {
  const [learner, setLearner] = useState<Learner | null>(null)
  const [sessions, setSessions] = useState<Session[]>([])
  const [statuses, setStatuses] = useState<SurahStatus[]>([])
  const [notes, setNotes] = useState<Note[]>([])
  const [teacher, setTeacher] = useState<Profile | null>(null)
  const [rewards, setRewards] = useState<Rewards>(NO_REWARDS)
  const [homework, setHomework] = useState(NO_HOMEWORK)
  const [plans, setPlans] = useState<SessionPlan[]>([])
  const [calls, setCalls] = useState<CallRow[]>([])
  const [plansReady, setPlansReady] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    if (!learnerId) return
    const [l, s, st, n, r, hw, pl, cl] = await Promise.all([
      supabase.from('learners').select('*').eq('id', learnerId).maybeSingle(),
      fetchAllSessions(learnerId),
      supabase.from('surah_status').select('*').eq('learner_id', learnerId),
      supabase.from('notes').select('*').eq('learner_id', learnerId).order('created_at', { ascending: false }).limit(100),
      fetchRewards(learnerId),
      fetchHomework(learnerId),
      fetchPlans(learnerId),
      fetchCalls(learnerId)
    ])
    setCalls(cl)
    setRewards(r)
    setHomework({ ...hw, list: withRanges(hw.list, pl.list) })
    setPlans(pl.list)
    setPlansReady(pl.ready)
    if (l.error || !l.data) setError(l.error?.message ?? 'not found')
    setLearner((l.data as Learner) ?? null)
    setSessions(s)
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

  const certs = useMemo(() => earnedCerts(progress, statuses, sessions), [progress, statuses, sessions])

  return { calls, homework, rewards, certs, plans, plansReady, learner, setLearner, sessions, statuses, notes, teacher, progress, stats, loading, error, reload }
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
