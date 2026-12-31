import { createClient } from '@supabase/supabase-js'
import { demoFetch } from './demo'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const isConfigured = Boolean(url && key)

export const supabase = createClient(url || 'https://placeholder.supabase.co', key || 'placeholder', {
  auth: { persistSession: true, autoRefreshToken: true },
  // طلبات الطالب التجريبي بتترد من الذاكرة وما بتوصلش للسيرفر
  global: { fetch: async (input, init) => demoFetch(input, init) ?? fetch(input, init) }
})

let token = ''
supabase.auth.onAuthStateChange((_e, s) => {
  token = s?.access_token ?? ''
})
/** مسح بيكمّل حتى لو الصفحة بتتقفل في نفس اللحظة. filter = شروط PostgREST */
export const deleteOnExit = (table: string, filter: Record<string, string>) =>
  fetch(`${url}/rest/v1/${table}?${new URLSearchParams(filter)}`, { method: 'DELETE', keepalive: true, headers: { apikey: key ?? '', Authorization: `Bearer ${token}` } }).then(
    () => {},
    () => {}
  )

/** القناة لازم اسمها ما يتكررش: المكالمة ممكن تكون شغالة في مربع صغير وصفحة تانية بتسمع لنفس الجدول */
let channels = 0
export const channelId = () => ++channels
