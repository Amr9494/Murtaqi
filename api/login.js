// Vercel Serverless Function: الدخول والتسجيل
//  • أسرة:  اسم المستخدم + كود المدرس  (لو الاسم جديد بيتعمل الحساب ويستنى موافقة المدرس)
//  • مدرس/مالك:  اسم المستخدم + كلمة السر بتاعته
//  • تسجيل مدرس جديد: action = 'teacher-signup'
import crypto from 'node:crypto'
import { clients, readBody, USERNAME_RE, normUsername } from './_shared.js'

const fail = (res, status, error) => res.status(status).json({ error })

export default async function handler(req, res) {
  if (req.method !== 'POST') return fail(res, 405, 'method_not_allowed')
  const c = clients()
  if (!c) return fail(res, 500, 'server_not_configured')
  const { admin, anonClient } = c

  const body = readBody(req)
  const username = normUsername(body.username)
  const code = String(body.code || '').trim()
  if (!USERNAME_RE.test(username)) return fail(res, 400, 'invalid_username')
  if (!code) return fail(res, 400, 'missing_code')

  const { data: profile } = await admin.from('profiles').select('id, role, requested_teacher_id').eq('username', username).maybeSingle()

  // ---------- تسجيل مدرس جديد ----------
  if (body.action === 'teacher-signup') {
    if (profile) return fail(res, 409, 'username_taken')
    if (code.length < 6) return fail(res, 400, 'password_short')
    const { error } = await admin.auth.admin.createUser({
      email: `t-${crypto.randomUUID()}@users.murtaqi.app`,
      password: code,
      email_confirm: true,
      user_metadata: { username, display_name: String(body.display_name || '').trim() || username, role: 'teacher' }
    })
    if (error) return fail(res, 400, error.message)
    return passwordLogin(res, admin, anonClient, username, code)
  }

  // ---------- مدرس أو مالك: كلمة سر عادية ----------
  if (profile && (profile.role === 'teacher' || profile.role === 'owner')) {
    return passwordLogin(res, admin, anonClient, username, code)
  }

  // ---------- أسرة: لازم الكود يبقى كود مدرس شغّال ----------
  const { data: tc } = await admin.from('teacher_codes').select('teacher_id').eq('code', code.toUpperCase()).maybeSingle()
  if (!tc) return fail(res, 401, profile ? 'wrong_code' : 'unknown_code')
  const { data: teacher } = await admin.from('profiles').select('id, status').eq('id', tc.teacher_id).maybeSingle()
  if (!teacher || teacher.status !== 'active') return fail(res, 401, 'unknown_code')

  let userId = profile?.id
  if (profile) {
    // الأسرة موجودة: الكود لازم يبقى كود المدرس بتاعها
    if (profile.requested_teacher_id !== teacher.id) return fail(res, 401, 'wrong_code')
  } else {
    // أسرة جديدة
    const { data, error } = await admin.auth.admin.createUser({
      email: `f-${crypto.randomUUID()}@users.murtaqi.app`,
      email_confirm: true,
      user_metadata: { username, display_name: username, role: 'family', teacher_id: teacher.id }
    })
    if (error) return fail(res, 400, error.message)
    userId = data.user.id
  }

  // نعمل session من غير كلمة سر (رابط دخول بيتولّد ويتستخدم هنا على السيرفر، مش بيتبعت إيميل)
  const { data: u } = await admin.auth.admin.getUserById(userId)
  const email = u?.user?.email
  if (!email) return fail(res, 500, 'user_missing')
  const { data: link, error: linkErr } = await admin.auth.admin.generateLink({ type: 'magiclink', email })
  if (linkErr) return fail(res, 500, linkErr.message)
  const { data: v, error: vErr } = await anonClient().auth.verifyOtp({ token_hash: link.properties.hashed_token, type: 'email' })
  if (vErr || !v.session) return fail(res, 500, vErr?.message || 'session_failed')
  return res.status(200).json({ access_token: v.session.access_token, refresh_token: v.session.refresh_token, created: !profile })
}

async function passwordLogin(res, admin, anonClient, username, password) {
  const { data: p } = await admin.from('profiles').select('id').eq('username', username).maybeSingle()
  if (!p) return fail(res, 401, 'bad_login')
  const { data: u } = await admin.auth.admin.getUserById(p.id)
  const email = u?.user?.email
  if (!email) return fail(res, 401, 'bad_login')
  const { data, error } = await anonClient().auth.signInWithPassword({ email, password })
  if (error || !data.session) return fail(res, 401, 'bad_login')
  return res.status(200).json({ access_token: data.session.access_token, refresh_token: data.session.refresh_token })
}
