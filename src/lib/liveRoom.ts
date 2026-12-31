import { deleteOnExit, supabase } from './supabase'

export type RoomStatus = 'waiting' | 'in_room'

export interface RoomRow {
  learner_id: string
  host_id: string
  status: RoomStatus
  updated_at: string
}

/** صف قديم من حلقة سابقة (الطالب قفل الصفحة من غير «إنهاء») ما يتحسبش دخول */
export const isStale = (r: RoomRow) => Date.now() - new Date(r.updated_at).getTime() > 3 * 3600_000

/** قراءة حالة الغرف لمجموعة طلاب */
export async function fetchLiveRooms(learnerIds: string[]): Promise<{ ready: boolean; rows: RoomRow[] }> {
  if (!learnerIds.length) return { ready: true, rows: [] }
  const { data, error } = await supabase
    .from('learner_rooms')
    .select('*')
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

/** الطالب قفل الموبايل أو ساب الصفحة وهو مستني: الطلب يتشال فورًا. لو المدرس دخّله خلاص ما يتأثرش */
export const dropWaiting = (learnerId: string, teacherId: string) =>
  deleteOnExit('learner_rooms', { learner_id: `eq.${learnerId}`, host_id: `eq.${teacherId}`, status: 'eq.waiting' })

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

/** الطالب لسه قاعد في قاعة الانتظار. لو الملف add-call-log.sql لسه ما اتشغّلش، مفيش حاجة بتحصل */
export const pingWaiting = (learnerId: string) => supabase.rpc('wait_ping', { p_learner: learnerId }).then(() => {})

/** شيل طلبات الدخول اللي أصحابها قفلوا الصفحة ومشيوا */
export const sweepWaiting = () => supabase.rpc('wait_sweep').then(() => {})

/** المدرس والطالب مع بعض في المكالمة دلوقتي. بترجع الثواني من أولها، أو null لو السجل لسه ما اتفعّلش */
export async function tickCall(learnerId: string): Promise<number | null> {
  const { data, error } = await supabase.rpc('call_tick', { p_learner: learnerId })
  return error || typeof data !== 'number' ? null : data
}

export interface CallRow {
  id: string
  started_at: string
  last_at: string
}
export const callSeconds = (c: CallRow) => Math.round((new Date(c.last_at).getTime() - new Date(c.started_at).getTime()) / 1000)

export const callMinutes = (c: CallRow) => Math.max(1, Math.round(callSeconds(c) / 60))

/** العربية: 5 دقائق، 15 دقيقة */
export const minutesKey = (n: number) => (n >= 3 && n <= 10 ? 'callMinutesFew' : 'callMinutes')

/** مدد المكالمات اللي فاتت. أقل من دقيقة = دخول وخروج، مش حلقة */
export async function fetchCalls(learnerId: string): Promise<CallRow[]> {
  const { data } = await supabase.from('call_log').select('id, started_at, last_at').eq('learner_id', learnerId).order('started_at', { ascending: false }).limit(500)
  return ((data as CallRow[]) ?? []).filter((c) => callSeconds(c) >= 60)
}

/** رقم عشوائي ثابت للجهاز، عشان نعرف المكالمة شغالة على أنهي جهاز */
function deviceId() {
  try {
    const k = 'murtaqi.device'
    let x = localStorage.getItem(k)
    if (!x) localStorage.setItem(k, (x = crypto.randomUUID()))
    return x
  } catch {
    return ''
  }
}

interface TokenReply {
  url?: string
  token?: string
  error?: string
  /** نفس الحساب في المكالمة دي من جهاز تاني */
  elsewhere?: boolean
  present?: boolean
}
/** طلب توكن LiveKit من سيرفر Vercel. take = انقل المكالمة هنا، check = هي لسه شغالة على الجهاز التاني؟ */
export async function requestLiveKitToken(hostId: string, learnerId?: string, opt: { take?: boolean; check?: boolean } = {}): Promise<TokenReply> {
  const { data } = await supabase.auth.getSession()
  const accessToken = data.session?.access_token
  if (!accessToken) return { error: 'unauthorized' }
  try {
    const res = await fetch('/api/livekit-token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({ host_id: hostId, learner_id: learnerId, device: deviceId(), ...opt })
    })
    const json = await res.json().catch(() => ({}))
    if (!res.ok) return { error: json.error || 'server_error' }
    return json as TokenReply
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

/** صوت تنبيه واضح وملفت (نغمتين) لما المدرس يدوس زرار «نبّه الطالب» وقت الغلط */
export function playAttentionBell() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    const ctx = new AudioCtx()
    const now = ctx.currentTime
    ;[
      { t: 0, f: 880 },
      { t: 0.18, f: 1174.66 }
    ].forEach(({ t, f }) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(f, now + t)
      gain.gain.setValueAtTime(0.001, now + t)
      gain.gain.exponentialRampToValueAtTime(0.32, now + t + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.001, now + t + 0.45)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(now + t)
      osc.stop(now + t + 0.46)
    })
  } catch {}
}

/** نقرة خفيفة للمدرس تأكد إن التنبيه اتبعت */
export function playSoftAck() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    const ctx = new AudioCtx()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(740, ctx.currentTime)
    gain.gain.setValueAtTime(0.06, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 0.13)
  } catch {}
}
