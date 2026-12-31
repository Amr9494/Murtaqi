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

/** القناة لازم اسمها ما يتكررش: المكالمة ممكن تكون شغالة في مربع صغير وصفحة تانية بتسمع لنفس الجدول */
let channels = 0
export const channelId = () => ++channels
