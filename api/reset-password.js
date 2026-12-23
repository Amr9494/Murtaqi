// Vercel Serverless Function: المالك يغيّر كلمة سر أي حد، والمدرس يغيّر كلمة سر الأسر بتاعته بس
// محتاجة متغيّر SUPABASE_SERVICE_ROLE_KEY في Vercel (سرّي — ما يتحطش في الواجهة أبداً)
import { createClient } from '@supabase/supabase-js'

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method_not_allowed' })

  const url = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !serviceKey) return res.status(500).json({ error: 'server_not_configured' })

  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '')
  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {}
  const { user_id, password } = body
  if (!token || !user_id || !password || String(password).trim().length < 6) return res.status(400).json({ error: 'bad_request' })

  const admin = createClient(url, serviceKey, { auth: { persistSession: false } })

  // مين اللي بيطلب؟
  const { data: caller, error: callerErr } = await admin.auth.getUser(token)
  if (callerErr || !caller?.user) return res.status(401).json({ error: 'unauthorized' })

  const [{ data: me }, { data: target }] = await Promise.all([
    admin.from('profiles').select('id, role, status').eq('id', caller.user.id).maybeSingle(),
    admin.from('profiles').select('id, role, requested_teacher_id').eq('id', user_id).maybeSingle()
  ])
  if (!me || !target || me.status !== 'active') return res.status(403).json({ error: 'forbidden' })

  const myFamily = me.role === 'teacher' && target.role === 'family' && target.requested_teacher_id === me.id
  if (me.role !== 'owner' && !myFamily) return res.status(403).json({ error: 'forbidden' })
  if (target.role === 'owner' && target.id !== me.id) return res.status(403).json({ error: 'forbidden' })

  const { error } = await admin.auth.admin.updateUserById(user_id, {
    password: String(password).trim(),
    app_metadata: { has_password: true, login_fails: null }
  })
  if (error) return res.status(400).json({ error: error.message })
  return res.status(200).json({ ok: true })
}
