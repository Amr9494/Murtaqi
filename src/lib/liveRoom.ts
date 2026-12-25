import { supabase } from './supabase'

export type RoomStatus = 'waiting' | 'in_room'

export interface RoomRow {
  learner_id: string
  host_id: string
  status: RoomStatus
  updated_at: string
}

/** قراءة حالة الغرف لمجموعة طلاب */
export async function fetchLiveRooms(learnerIds: string[]): Promise<{ ready: boolean; rows: RoomRow[] }> {
  if (!learnerIds.length) return { ready: true, rows: [] }
  const { data, error } = await supabase
    .from('learner_rooms')
    .select('learner_id, host_id, status, updated_at')
    .in('learner_id', learnerIds)
    .order('updated_at')
  if (error) {
    // لو add-live-room.sql لسه ما اتشغّلش (عمود status مش موجود)، نرجّع ready=false
    return { ready: false, rows: [] }
  }
  return { ready: true, rows: (data as RoomRow[]) ?? [] }
}

/** الطالب يدخل قاعة الانتظار عند مدرسه */
export async function enterWaitingRoom(learnerId: string, teacherId: string) {
  // لو لسه فيه صف قديم، نحذفه الأول ونضيف صف waiting جديد
  await supabase.from('learner_rooms').delete().eq('learner_id', learnerId)
  const { error } = await supabase
    .from('learner_rooms')
    .insert({ learner_id: learnerId, host_id: teacherId, status: 'waiting', updated_at: new Date().toISOString() })
  return error
}

/** الطالب يخرج من قاعة الانتظار أو المكالمة (أو المدرس ينهي المكالمة مع الطالب) */
export async function leaveLiveRoom(learnerId: string) {
  const { error } = await supabase.from('learner_rooms').delete().eq('learner_id', learnerId)
  return error
}

/** المدرس أو المساعد يدخّل طالب لغرفته أو يبعته لغرفة المساعد */
export async function moveLearnerToRoom(learnerId: string, hostId: string, status: RoomStatus = 'in_room') {
  const { error } = await supabase
    .from('learner_rooms')
    .upsert({ learner_id: learnerId, host_id: hostId, status, updated_at: new Date().toISOString() })
  return error
}

/** طلب توكن LiveKit من سيرفر Vercel */
export async function requestLiveKitToken(hostId: string, learnerId?: string): Promise<{ url?: string; token?: string; error?: string }> {
  const { data } = await supabase.auth.getSession()
  const accessToken = data.session?.access_token
  if (!accessToken) return { error: 'unauthorized' }
  try {
    const res = await fetch('/api/livekit-token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({ host_id: hostId, learner_id: learnerId })
    })
    const json = await res.json().catch(() => ({}))
    if (!res.ok) return { error: json.error || 'server_error' }
    return { url: json.url, token: json.token }
  } catch {
    return { error: 'network_error' }
  }
}

/** نغمة خفيفة لما طالب جديد يدخل قاعة الانتظار */
export function playChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    const ctx = new AudioCtx()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(660, ctx.currentTime)
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.14)
    gain.gain.setValueAtTime(0.08, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 0.36)
  } catch {}
}
