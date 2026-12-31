// Vercel Serverless Function: إشعارات والتطبيق مقفول (Web Push)
// محتاج supabase/add-push.sql بس. مفاتيح الإشعارات بتتعمل لوحدها أول مرة وتتحفظ في push_config.
import webpush from 'web-push'
import { clients, readBody } from './_shared.js'

const SITE = 'https://murtaqi1.vercel.app'
const LOCALE = { ar: 'ar-EG', en: 'en-GB', fi: 'fi-FI' }
const TEXT = {
  ar: {
    call: ['📞 الحلقة بدأت', (v) => `${v.who} ينتظر ${v.name} الآن. اضغط هنا للدخول.`],
    nudge: ['🔔 طالب ينتظرك', (v) => `${v.name} جاهز للحلقة وينتظرك. اضغط هنا لفتح الغرفة.`],
    rem: ['⏰ اقترب موعد الحلقة', (v) => `حلقة ${v.name} الساعة ${v.time}، بعد ${v.m} دقيقة.`],
    test: ['✅ الإشعارات تعمل', () => 'ستصلك تنبيهات الحلقات حتى والتطبيق مغلق.']
  },
  en: {
    call: ['📞 Your session has started', (v) => `${v.who} is waiting for ${v.name} now. Tap to join.`],
    nudge: ['🔔 A student is waiting', (v) => `${v.name} is ready and waiting for you. Tap to open the room.`],
    rem: ['⏰ Session coming up', (v) => `${v.name}’s session is at ${v.time}, in ${v.m} min.`],
    test: ['✅ Notifications work', () => 'You will get session alerts even when the app is closed.']
  },
  fi: {
    call: ['📞 Tunti on alkanut', (v) => `${v.who} odottaa nyt. Oppilas: ${v.name}. Liity painamalla tästä.`],
    nudge: ['🔔 Oppilas odottaa', (v) => `Oppilas on valmis ja odottaa sinua: ${v.name}. Avaa huone painamalla tästä.`],
    rem: ['⏰ Tunti alkaa pian', (v) => `Oppilas: ${v.name}. Tunti alkaa klo ${v.time}, ${v.m} min kuluttua.`],
    test: ['✅ Ilmoitukset toimivat', () => 'Saat tunti-ilmoitukset, vaikka sovellus olisi suljettu.']
  }
}

// بنبعت لخدمات الإشعارات المعروفة بس (جوجل، موزيلا، آبل، مايكروسوفت)
const PUSH_HOST = /^(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)$/
const okEndpoint = (e) => {
  try {
    const u = new URL(e)
    return u.protocol === 'https:' && !u.port && e.length <= 1000 && PUSH_HOST.test(u.hostname)
  } catch {
    return false
  }
}

async function keys(admin) {
  const read = () => admin.from('push_config').select('public_key, private_key').eq('id', 1).maybeSingle()
  let { data, error } = await read()
  if (error) return null
  if (!data) {
    const k = webpush.generateVAPIDKeys()
    // لو طلبين وصلوا مع بعض، الأول بس هو اللي بيتحفظ
    await admin.from('push_config').upsert({ id: 1, public_key: k.publicKey, private_key: k.privateKey }, { onConflict: 'id', ignoreDuplicates: true })
    ;({ data } = await read())
  }
  return data
}

/** true لو المفتاح ده أول مرة يتبعت */
async function once(admin, key) {
  const { data } = await admin.from('push_sent').upsert({ key }, { onConflict: 'key', ignoreDuplicates: true }).select('key')
  return Boolean(data?.length)
}

/** بيرجع عدد الأجهزة اللي الإشعار اتقبل ليها */
async function sendTo(admin, vapid, userIds, kind, vars, { url, tag, ttl, endpoint }) {
  const ids = [...new Set(userIds.filter(Boolean))]
  if (!ids.length) return 0
  let q = admin.from('push_subscriptions').select('endpoint, p256dh, auth, lang, tz').in('user_id', ids)
  if (endpoint) q = q.eq('endpoint', endpoint)
  const { data: subs } = await q
  const results = await Promise.all(
    (subs ?? []).map(async (s) => {
      const [title, body] = TEXT[s.lang][kind]
      let time = ''
      if (vars.at) {
        const o = { hour: 'numeric', minute: '2-digit' }
        try {
          time = new Date(vars.at).toLocaleTimeString(LOCALE[s.lang], { ...o, timeZone: s.tz })
        } catch {
          time = new Date(vars.at).toLocaleTimeString(LOCALE[s.lang], { ...o, timeZone: 'UTC' })
        }
      }
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify({ title, body: body({ ...vars, time }), url, tag, kind, lang: s.lang }),
          { TTL: ttl, urgency: 'high', timeout: 8000, vapidDetails: { subject: SITE, publicKey: vapid.public_key, privateKey: vapid.private_key } }
        )
        return 1
      } catch (e) {
        // الجهاز لغى الإشعارات أو مسح التطبيق
        if (e.statusCode === 404 || e.statusCode === 410) await admin.from('push_subscriptions').delete().eq('endpoint', s.endpoint)
        else console.error('push failed', e.statusCode || e.message)
        return 0
      }
    })
  )
  return results.reduce((a, b) => a + b, 0)
}

/** تذكيرات الحلقات القريبة. مفتوح من غير دخول لأنه ما بيبعتش غير المستحق، ومرة واحدة بس لكل ميعاد */
async function sendDue(admin, vapid) {
  const now = Date.now()
  const { data: list } = await admin
    .from('appointments')
    .select('id, learner_id, starts_at, note')
    .gt('starts_at', new Date(now).toISOString())
    .lte('starts_at', new Date(now + 30 * 60_000).toISOString())
  const due = (list ?? []).filter((a) => !a.note?.startsWith('⏰'))
  if (!due.length) return
  const [{ data: learners }, { data: helpers }] = await Promise.all([
    admin.from('learners').select('id, name, family_id, teacher_id, status').in('id', due.map((a) => a.learner_id)),
    admin.from('appointment_helpers').select('appointment_id, helper_id').eq('status', 'yes').in('appointment_id', due.map((a) => a.id))
  ])
  const byId = new Map((learners ?? []).map((l) => [l.id, l]))
  await Promise.all(
    due.map(async (a) => {
      if (!(await once(admin, `rem:${a.id}:${Math.floor(new Date(a.starts_at).getTime() / 1000)}`))) return
      const l = byId.get(a.learner_id)
      if (!l || l.status !== 'active') return
      const left = new Date(a.starts_at).getTime() - now
      const vars = { name: l.name, at: a.starts_at, m: Math.max(1, Math.ceil(left / 60_000)) }
      // نفس tag التذكير اللي جوه التطبيق، عشان لو الاتنين اشتغلوا يظهر واحد بس
      const opts = { tag: `rem:${a.id}:${a.starts_at}`, ttl: Math.max(60, Math.floor(left / 1000)) }
      const staff = [l.teacher_id, ...(helpers ?? []).filter((h) => h.appointment_id === a.id).map((h) => h.helper_id)].filter((x) => x !== l.family_id)
      await Promise.all([
        sendTo(admin, vapid, [l.family_id], 'rem', vars, { ...opts, url: `/kid/${l.id}` }),
        sendTo(admin, vapid, staff, 'rem', vars, { ...opts, url: '/teacher/live' })
      ])
    })
  )
  await admin.from('push_sent').delete().lt('sent_at', new Date(now - 7 * 86400_000).toISOString())
}

export default async function handler(req, res) {
  const fail = (status, error) => res.status(status).json({ error })
  res.setHeader('Cache-Control', 'no-store')
  const c = clients()
  if (!c) return fail(500, 'server_not_configured')
  const { admin } = c
  const vapid = await keys(admin)
  if (!vapid) return fail(503, 'push_setup')

  if (req.method === 'GET') {
    if (req.query?.due) {
      await sendDue(admin, vapid)
      return res.status(200).json({ ok: true })
    }
    return res.status(200).json({ key: vapid.public_key })
  }
  if (req.method !== 'POST') return fail(405, 'method_not_allowed')

  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '')
  if (!token) return fail(401, 'unauthorized')
  const { data: caller, error: callerErr } = await admin.auth.getUser(token)
  if (callerErr || !caller?.user) return fail(401, 'unauthorized')
  const { data: me } = await admin.from('profiles').select('id, display_name, role, status').eq('id', caller.user.id).maybeSingle()
  if (!me) return fail(403, 'forbidden')

  const body = readBody(req)
  const endpoint = String(body.endpoint || '')

  if (body.action === 'unsubscribe') {
    await admin.from('push_subscriptions').delete().eq('endpoint', endpoint).eq('user_id', me.id)
    return res.status(200).json({ ok: true })
  }
  if (me.role !== 'owner' && me.status !== 'active') return fail(403, 'forbidden')

  if (body.action === 'subscribe') {
    const { p256dh, auth } = body.keys || {}
    if (!okEndpoint(endpoint) || typeof p256dh !== 'string' || typeof auth !== 'string' || p256dh.length > 200 || auth.length > 100) return fail(400, 'bad_subscription')
    // الجهاز لآخر حد دخل منه
    const { error } = await admin.from('push_subscriptions').upsert({
      endpoint, user_id: me.id, p256dh, auth,
      lang: TEXT[body.lang] ? body.lang : 'ar',
      tz: String(body.tz || 'UTC').slice(0, 60),
      updated_at: new Date().toISOString()
    })
    return error ? fail(500, 'server_error') : res.status(200).json({ ok: true })
  }

  if (body.action === 'test') {
    const sent = await sendTo(admin, vapid, [me.id], 'test', {}, { url: '/', tag: 'test', ttl: 60, endpoint })
    return res.status(200).json({ sent })
  }

  const learnerId = String(body.learner_id || '')
  if (!/^[0-9a-f-]{36}$/i.test(learnerId)) return fail(400, 'missing_learner')
  const [{ data: l }, { data: room }] = await Promise.all([
    admin.from('learners').select('id, name, family_id, teacher_id, status').eq('id', learnerId).maybeSingle(),
    admin.from('learner_rooms').select('host_id, status').eq('learner_id', learnerId).maybeSingle()
  ])
  if (!l || l.status !== 'active' || !room) return fail(403, 'forbidden')

  // المدرس استدعى الطالب لغرفته: يرن على أجهزة الأسرة
  if (body.action === 'ring') {
    if (!['teacher', 'owner'].includes(me.role) || room.host_id !== me.id || room.status !== 'in_room') return fail(403, 'forbidden')
    if (!(await once(admin, `call:${l.id}:${Math.floor(Date.now() / 10_000)}`))) return res.status(200).json({ limited: true })
    const sent = await sendTo(admin, vapid, [l.family_id], 'call', { who: me.display_name, name: l.name }, { url: `/kid/${l.id}/live`, tag: `call-${l.id}`, ttl: 60 })
    return res.status(200).json({ sent })
  }

  // الطالب في قاعة الانتظار: يذكّر المدرس
  if (body.action === 'nudge') {
    if (l.family_id !== me.id || room.status !== 'waiting') return fail(403, 'forbidden')
    if (!(await once(admin, `nudge:${l.id}:${Math.floor(Date.now() / 60_000)}`))) return res.status(200).json({ limited: true })
    const sent = await sendTo(admin, vapid, [room.host_id], 'nudge', { name: l.name }, { url: '/teacher/live', tag: `nudge-${l.id}`, ttl: 600 })
    return res.status(200).json({ sent })
  }
  return fail(400, 'bad_action')
}
