// Vercel Serverless Function: المدرس يختار كود الدعوة بتاعه بنفسه (والمالك يقدر يغيّر كود أي مدرس)
//  • من غير code: يرجّع الكود الحالي، وهل المدرس اختاره بنفسه ولا لسه
//  • بـ code: يحفظ الكود الجديد
import { clients, readBody, cleanCode, normCode } from './_shared.js'

export default async function handler(req, res) {
  const fail = (status, error) => res.status(status).json({ error })
  if (req.method !== 'POST') return fail(405, 'method_not_allowed')
  const c = clients()
  if (!c) return fail(500, 'server_not_configured')
  const { admin } = c

  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '')
  if (!token) return fail(401, 'unauthorized')
  const { data: caller, error: callerErr } = await admin.auth.getUser(token)
  if (callerErr || !caller?.user) return fail(401, 'unauthorized')

  const body = readBody(req)
  const teacherId = String(body.teacher_id || caller.user.id)
  const [{ data: me }, { data: target }] = await Promise.all([
    admin.from('profiles').select('id, role, status').eq('id', caller.user.id).maybeSingle(),
    admin.from('profiles').select('id, role, status').eq('id', teacherId).maybeSingle()
  ])
  const teacherish = (p) => p?.status === 'active' && ['teacher', 'owner'].includes(p.role)
  if (!teacherish(me) || !teacherish(target) || (me.role !== 'owner' && me.id !== target.id)) return fail(403, 'forbidden')

  const { data: rows, error: rowsErr } = await admin.from('teacher_codes').select('teacher_id, code')
  if (rowsErr) return fail(500, 'server_error')

  if (body.code === undefined) {
    const { data: u } = await admin.auth.admin.getUserById(teacherId)
    return res.status(200).json({ code: rows.find((r) => r.teacher_id === teacherId)?.code ?? null, chosen: !!u?.user?.app_metadata?.code_chosen })
  }

  const code = cleanCode(body.code)
  const key = normCode(code)
  if (key.length < 3 || code.length > 24) return fail(400, 'code_short')
  if (rows.some((r) => r.teacher_id !== teacherId && normCode(r.code) === key)) return fail(409, 'code_taken')

  const { error } = await admin.from('teacher_codes').upsert({ teacher_id: teacherId, code, updated_at: new Date().toISOString() }, { onConflict: 'teacher_id' })
  if (error) return fail(error.code === '23505' ? 409 : 500, error.code === '23505' ? 'code_taken' : 'server_error')
  await admin.auth.admin.updateUserById(teacherId, { app_metadata: { code_chosen: true } })
  return res.status(200).json({ code, chosen: true })
}
