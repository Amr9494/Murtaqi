// Vercel Serverless Function: الدخول والتسجيل
//  • دخول (مدرس أو مالك أو ولي أمر):  اسم المستخدم + كلمة السر
//  • حساب مدرس جديد:     action = 'teacher-signup'  (اسم + كلمة سر) ← المالك يوافق
//  • حساب ولي أمر جديد:  action = 'family-signup'   (اسم + كلمة سر + كود المدرس) ← المدرس أو المالك يوافق
import crypto from 'node:crypto'
import { clients, readBody, USERNAME_RE, normUsername, cleanName, isFullName, normCode } from './_shared.js'

const MAX_FAILS = 8
const LOCK_MINUTES = 5

const fail = (res, status, error) => res.status(status).json({ error })

/** الاسم محجوز: بنقترح أقرب اسم فاضي (عبدالله ← عبدالله2) */
async function nameTaken(res, admin, username) {
  const options = Array.from({ length: 30 }, (_, i) => username.slice(0, 22) + (i + 2))
  const { data } = await admin.from('profiles').select('username').in('username', options)
  const used = new Set((data ?? []).map((p) => p.username))
  return res.status(409).json({ error: 'username_taken', suggestion: options.find((o) => !used.has(o)) })
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return fail(res, 405, 'method_not_allowed')
  const c = clients()
  if (!c) return fail(res, 500, 'server_not_configured')
  const { admin } = c

  const body = readBody(req)
  const username = normUsername(body.username)
  const password = String(body.password || body.code || '').trim()
  if (!USERNAME_RE.test(username)) return fail(res, 400, 'invalid_username')
  if (!password) return fail(res, 400, 'missing_password')

  const { data: profile, error: profileErr } = await admin
    .from('profiles')
    .select('id, role, requested_teacher_id')
    .eq('username', username)
    .maybeSingle()
  if (profileErr) return fail(res, 500, 'server_error')

  if (body.action === 'teacher-signup') return teacherSignup(res, c, { username, password, profile, displayName: cleanName(body.display_name) })
  if (body.action === 'family-signup') return familySignup(res, c, { username, password, profile, code: body.teacher_code, displayName: cleanName(body.display_name) })

  // ---------- دخول عادي ----------
  if (!profile) return fail(res, 401, 'bad_login')
  const user = await getUser(admin, profile.id)
  if (!user?.email) return fail(res, 401, 'bad_login')
  if (isLocked(user)) return fail(res, 429, 'too_many')
  // أسرة قديمة من أيام الدخول بالكود: لسه مالهاش كلمة سر
  if (profile.role === 'family' && !user.app_metadata?.has_password) return fail(res, 401, 'needs_password')
  return startSession(res, c, user, password)
}

async function teacherSignup(res, c, { username, password, profile, displayName }) {
  if (!isFullName(displayName)) return fail(res, 400, 'full_name')
  if (profile) return nameTaken(res, c.admin, username)
  if (password.length < 6) return fail(res, 400, 'password_short')
  return createAndEnter(res, c, 't', password, {
    username,
    display_name: displayName,
    role: 'teacher'
  })
}

async function familySignup(res, c, { username, password, profile, code, displayName }) {
  const { admin } = c
  if (!isFullName(displayName)) return fail(res, 400, 'full_name')
  const teacherCode = normCode(code)
  if (password.length < 6) return fail(res, 400, 'password_short')
  if (!teacherCode) return fail(res, 400, 'missing_code')

  // الاسم موجود: يا إما حد تاني واخده، يا إما أسرة قديمة بتحط كلمة سر لأول مرة
  let oldUser = null
  if (profile) {
    if (profile.role !== 'family') return nameTaken(res, admin, username)
    oldUser = await getUser(admin, profile.id)
    if (!oldUser?.email || oldUser.app_metadata?.has_password) return nameTaken(res, admin, username)
    if (isLocked(oldUser)) return fail(res, 429, 'too_many')
  }

  const { data: codes, error: codesErr } = await admin.from('teacher_codes').select('teacher_id, code')
  if (codesErr) return fail(res, 500, 'server_error')
  const tc = codes.find((r) => normCode(r.code) === teacherCode)
  const { data: teacher } = tc ? await admin.from('profiles').select('id, status').eq('id', tc.teacher_id).maybeSingle() : { data: null }
  const validCode = teacher?.status === 'active'

  if (oldUser) {
    if (!validCode || profile.requested_teacher_id !== teacher.id) {
      await countFail(admin, oldUser)
      return nameTaken(res, admin, username)
    }
    const { error } = await admin.auth.admin.updateUserById(oldUser.id, { password, app_metadata: { has_password: true, login_fails: null } })
    if (error) return fail(res, 400, error.message)
    await admin.from('profiles').update({ display_name: displayName }).eq('id', profile.id)
    return startSession(res, c, oldUser, password)
  }

  if (!validCode) return fail(res, 401, 'unknown_code')
  return createAndEnter(res, c, 'f', password, { username, display_name: displayName, role: 'family', teacher_id: teacher.id })
}

async function createAndEnter(res, c, prefix, password, user_metadata) {
  const { data, error } = await c.admin.auth.admin.createUser({
    email: `${prefix}-${crypto.randomUUID()}@users.murtaqi.app`,
    password,
    email_confirm: true,
    user_metadata,
    app_metadata: { has_password: true }
  })
  if (error) {
    // اتنين سجلوا نفس الاسم في نفس اللحظة: قاعدة البيانات بتقبل واحد بس
    const { data: taken } = await c.admin.from('profiles').select('id').eq('username', user_metadata.username).maybeSingle()
    return taken ? nameTaken(res, c.admin, user_metadata.username) : fail(res, 400, error.message)
  }
  return startSession(res, c, data.user, password)
}

async function startSession(res, { admin, anonClient }, user, password) {
  const { data, error } = await anonClient().auth.signInWithPassword({ email: user.email, password })
  if (error || !data.session) {
    if (error?.status === 429) return fail(res, 429, 'too_many')
    if (error?.code && error.code !== 'invalid_credentials') return fail(res, 500, 'server_error')
    await countFail(admin, user)
    return fail(res, 401, 'bad_login')
  }
  if (user.app_metadata?.login_fails) await admin.auth.admin.updateUserById(user.id, { app_metadata: { login_fails: null } })
  return res.status(200).json({ access_token: data.session.access_token, refresh_token: data.session.refresh_token })
}

// ---------- حد المحاولات: متسجل على الحساب نفسه، من غير جداول زيادة ----------
async function getUser(admin, id) {
  const { data } = await admin.auth.admin.getUserById(id)
  return data?.user ?? null
}

const isLocked = (user) => (user.app_metadata?.login_fails?.until ?? 0) > Date.now()

async function countFail(admin, user) {
  const n = (user.app_metadata?.login_fails?.n ?? 0) + 1
  const login_fails = n >= MAX_FAILS ? { n: 0, until: Date.now() + LOCK_MINUTES * 60000 } : { n, until: 0 }
  await admin.auth.admin.updateUserById(user.id, { app_metadata: { login_fails } })
}
