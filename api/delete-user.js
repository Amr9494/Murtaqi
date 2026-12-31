// Vercel Serverless Function: المالك فقط يحذف حساب مدرس أو أسرة نهائيًا من Auth و profiles
// محتاجة متغيّر SUPABASE_SERVICE_ROLE_KEY في Vercel (سرّي — لا يُوضع في الواجهة أبدًا)
import { createClient } from '@supabase/supabase-js'

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method_not_allowed' })

  const url = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !serviceKey) return res.status(500).json({ error: 'server_not_configured' })

  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '')
  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {}
  const { user_id } = body
  if (!token || !user_id) return res.status(400).json({ error: 'bad_request' })

  const admin = createClient(url, serviceKey, { auth: { persistSession: false } })

  const { data: caller, error: callerErr } = await admin.auth.getUser(token)
  if (callerErr || !caller?.user) return res.status(401).json({ error: 'unauthorized' })

  const [{ data: me }, { data: target }] = await Promise.all([
    admin.from('profiles').select('id, role, status').eq('id', caller.user.id).maybeSingle(),
    admin.from('profiles').select('id, role').eq('id', user_id).maybeSingle()
  ])
  if (!me || me.role !== 'owner' || me.status !== 'active') return res.status(403).json({ error: 'forbidden' })
  if (!target) return res.status(404).json({ error: 'not_found' })
  if (target.role === 'owner' || target.id === me.id) return res.status(403).json({ error: 'cannot_delete_owner' })

  const { error } = await admin.auth.admin.deleteUser(user_id)
  if (error) return res.status(400).json({ error: error.message })

  return res.status(200).json({ ok: true })
}
