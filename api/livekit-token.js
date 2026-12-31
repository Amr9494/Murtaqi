// Vercel Serverless Function: إصدار توكن LiveKit آمن لغرفة الحلقة (صوت وفيديو جوه التطبيق)
// بيحتاج 3 متغيرات في Vercel Environment Variables:
//   LIVEKIT_URL        (مثلاً wss://your-app.livekit.cloud)
//   LIVEKIT_API_KEY
//   LIVEKIT_API_SECRET
import crypto from 'node:crypto'
import { clients, readBody } from './_shared.js'

const b64url = (v) => Buffer.from(typeof v === 'string' ? v : JSON.stringify(v)).toString('base64url')

function signLiveKitJwt(apiKey, apiSecret, { identity, name, room, metadata }) {
  const now = Math.floor(Date.now() / 1000)
  const header = { alg: 'HS256', typ: 'JWT' }
  const payload = {
    iss: apiKey,
    sub: identity,
    name,
    metadata,
    nbf: now - 10,
    exp: now + 4 * 3600,
    jti: crypto.randomUUID(),
    video: {
      room,
      roomJoin: true,
      canPublish: true,
      canSubscribe: true,
      canPublishData: true
    }
  }
  const body = `${b64url(header)}.${b64url(payload)}`
  const sig = crypto.createHmac('sha256', apiSecret).update(body).digest('base64url')
  return `${body}.${sig}`
}

/** نفس الشخص متصل بالغرفة دلوقتي؟ وعلى أنهي جهاز؟ أي عطل هنا ما يمنعش الدخول (undefined) */
async function whoIsIn(lkUrl, apiKey, apiSecret, room, identity) {
  const now = Math.floor(Date.now() / 1000)
  const head = `${b64url({ alg: 'HS256', typ: 'JWT' })}.${b64url({ iss: apiKey, nbf: now - 10, exp: now + 60, video: { room, roomAdmin: true } })}`
  const jwt = `${head}.${crypto.createHmac('sha256', apiSecret).update(head).digest('base64url')}`
  try {
    const r = await fetch(`${lkUrl.replace(/^ws/, 'http').replace(/\/$/, '')}/twirp/livekit.RoomService/GetParticipant`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${jwt}` },
      body: JSON.stringify({ room, identity }),
      signal: AbortSignal.timeout(2500)
    })
    if (r.status === 404) return null
    if (!r.ok) return undefined
    const p = await r.json()
    // خرج خلاص بس الخادم لسه ما شالوش
    if (p.state === 'DISCONNECTED' || p.state === 3) return null
    let device = ''
    try {
      device = JSON.parse(p.metadata || '{}').device || ''
    } catch {}
    return { device }
  } catch {
    return undefined
  }
}

export default async function handler(req, res) {
  const fail = (status, error) => res.status(status).json({ error })
  if (req.method !== 'POST') return fail(405, 'method_not_allowed')

  const lkUrl = (process.env.LIVEKIT_URL || '').trim()
  const lkKey = (process.env.LIVEKIT_API_KEY || '').trim()
  const lkSecret = (process.env.LIVEKIT_API_SECRET || '').trim()
  if (!lkUrl || !lkKey || !lkSecret) return fail(503, 'livekit_not_configured')

  const c = clients()
  if (!c) return fail(500, 'server_not_configured')
  const { admin } = c

  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '')
  if (!token) return fail(401, 'unauthorized')
  const { data: caller, error: callerErr } = await admin.auth.getUser(token)
  if (callerErr || !caller?.user) return fail(401, 'unauthorized')

  const body = readBody(req)
  const hostId = String(body.host_id || '').trim()
  const learnerId = body.learner_id ? String(body.learner_id).trim() : null
  if (!hostId) return fail(400, 'missing_host')

  const { data: me } = await admin.from('profiles').select('id, display_name, role, status').eq('id', caller.user.id).maybeSingle()
  if (!me || (me.role !== 'owner' && me.status !== 'active')) return fail(403, 'forbidden')

  const isTeacher = ['teacher', 'owner'].includes(me.role)
  let identity = `u:${me.id}`
  let displayName = me.display_name || 'User'
  let roleTag = isTeacher ? 'teacher' : 'student'

  if (isTeacher && !learnerId) {
    // المدرس أو المساعد داخل غرفته (أو غرفة المدرس اللي بيساعده)
    if (me.role !== 'owner' && me.id !== hostId) {
      const { data: rel } = await admin
        .from('teacher_assistants')
        .select('teacher_id')
        .or(`and(teacher_id.eq.${hostId},assistant_id.eq.${me.id}),and(teacher_id.eq.${me.id},assistant_id.eq.${hostId})`)
        .maybeSingle()
      if (!rel) return fail(403, 'forbidden')
    }
  } else {
    // الطالب/ولي الأمر: لازم الطفل يكون بتاع الأسرة دي، والمدرس يكون دخّله الغرفة فعلاً (status = 'in_room')
    if (!learnerId) return fail(400, 'missing_learner')
    const [{ data: learner }, { data: roomRow }] = await Promise.all([
      admin.from('learners').select('id, name, family_id, teacher_id, status').eq('id', learnerId).maybeSingle(),
      admin.from('learner_rooms').select('host_id, status').eq('learner_id', learnerId).maybeSingle()
    ])
    if (!learner || learner.status !== 'active') return fail(403, 'forbidden')
    if (me.role !== 'owner' && learner.family_id !== me.id) return fail(403, 'forbidden')
    if (!roomRow || roomRow.host_id !== hostId || roomRow.status !== 'in_room') return fail(403, 'not_admitted')
    identity = `l:${learner.id}`
    displayName = learner.name
    roleTag = 'student'
  }

  const room = `murtaqi-${hostId}`
  const device = typeof body.device === 'string' ? body.device.slice(0, 40) : ''
  // جهاز اتنقلت منه المكالمة بيسأل: لسه شغالة على الجهاز التاني؟
  if (body.check) {
    const p = await whoIsIn(lkUrl, lkKey, lkSecret, room, identity)
    return res.status(200).json({ present: p !== null })
  }
  // المكالمة شغالة من جهاز تاني: ما نخطفهاش إلا لو هو طلب
  if (device && !body.take) {
    const p = await whoIsIn(lkUrl, lkKey, lkSecret, room, identity)
    if (p && p.device !== device) return res.status(200).json({ elsewhere: true })
  }
  const jwt = signLiveKitJwt(lkKey, lkSecret, {
    identity,
    name: displayName,
    room,
    metadata: JSON.stringify({ role: roleTag, learnerId, device })
  })

  return res.status(200).json({ url: lkUrl, token: jwt, room })
}
