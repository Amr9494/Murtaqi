// Vercel Serverless Function: الدخول والتسجيل
//  • دخول (مدرس أو مالك أو ولي أمر):  اسم المستخدم + كلمة السر
//  • حساب مدرس جديد:     action = 'teacher-signup'  (اسم + كلمة سر) ← المالك يوافق
//  • حساب ولي أمر جديد:  action = 'family-signup'   (اسم + كلمة سر + كود المدرس) ← المدرس أو المالك يوافق
import crypto from 'node:crypto'
import { clients, readBody, USERNAME_RE, normUsername } from './_shared.js'

const MAX_FAILS = 8
const LOCK_MINUTES = 5

const fail = (res, status, error) => res.status(status).json({ error })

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

  if (body.action === 'teacher-signup') return teacherSignup(res, c, { username, password, profile, displayName: body.display_name })
  if (body.action === 'family-signup') return familySignup(res, c, { username, password, profile, code: body.teacher_code })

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
  if (profile) return fail(res, 409, 'username_taken')
  if (password.length < 6) return fail(res, 400, 'password_short')
  return createAndEnter(res, c, 't', password, {
    username,
    display_name: String(displayName || '').trim() || username,
    role: 'teacher'
  })
}

async function familySignup(res, c, { username, password, profile, code }) {
  const { admin } = c
  const teacherCode = String(code || '').trim().toUpperCase()
  if (password.length < 6) return fail(res, 400, 'password_short')
  if (!teacherCode) return fail(res, 400, 'missing_code')

  // الاسم موجود: يا إما حد تاني واخده، يا إما أسرة قديمة بتحط كلمة سر لأول مرة
  let oldUser = null
  if (profile) {
    if (profile.role !== 'family') return fail(res, 409, 'username_taken')
    oldUser = await getUser(admin, profile.id)
    if (!oldUser?.email || oldUser.app_metadata?.has_password) return fail(res, 409, 'username_taken')
    if (isLocked(oldUser)) return fail(res, 429, 'too_many')
  }

  const { data: tc } = await admin.from('teacher_codes').select('teacher_id').eq('code', teacherCode).maybeSingle()
  const { data: teacher } = tc ? await admin.from('profiles').select('id, status').eq('id', tc.teacher_id).maybeSingle() : { data: null }
  const validCode = teacher?.status === 'active'

  if (oldUser) {
    if (!validCode || profile.requested_teacher_id !== teacher.id) {
      await countFail(admin, oldUser)
      return fail(res, 409, 'username_taken')
    }
    const { error } = await admin.auth.admin.updateUserById(oldUser.id, { password, app_metadata: { has_password: true, login_fails: null } })
    if (error) return fail(res, 400, error.message)
    return startSession(res, c, oldUser, password)
  }

  if (!validCode) return fail(res, 401, 'unknown_code')
  return createAndEnter(res, c, 'f', password, { username, display_name: username, role: 'family', teacher_id: teacher.id })
}

async function createAndEnter(res, c, prefix, password, user_metadata) {
  const { data, error } = await c.admin.auth.admin.createUser({
    email: `${prefix}-${crypto.randomUUID()}@users.murtaqi.app`,
    password,
    email_confirm: true,
    user_metadata,
    app_metadata: { has_password: true }
  })
  if (error) return fail(res, 400, error.message)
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
