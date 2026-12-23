// أدوات مشتركة للـ API (الملفات اللي بتبدأ بـ _ مش بتبقى endpoints في Vercel)
import { createClient } from '@supabase/supabase-js'

export function clients() {
  const url = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL
  const anon = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !anon || !service) return null
  const opts = { auth: { persistSession: false, autoRefreshToken: false } }
  return { admin: createClient(url, service, opts), anonClient: () => createClient(url, anon, opts) }
}

export function readBody(req) {
  if (!req.body) return {}
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body)
    } catch {
      return {}
    }
  }
  return req.body
}

// اسم المستخدم: حروف عربي أو إنجليزي وأرقام و _ . -  من 3 لـ 24
export const USERNAME_RE = /^[\p{L}\p{N}_.-]{3,24}$/u
// الاسم الثنائي: «عبد الله» أو «أبو أحمد» بيتحسبوا كلمة واحدة، فلازم اسم كمان بعدهم
export const cleanName = (s) => String(s || '').trim().replace(/\s+/g, ' ').slice(0, 60)
export const isFullName = (s) =>
  s.replace(/(^|\s)(عبد|أبو|ابو|أم|ام|آل|ال)\s+/g, '$1$2').split(' ').filter((w) => w.length >= 2).length >= 2
export const normUsername = (u) => String(u || '').trim().toLowerCase().replace(/\s+/g, '_')

// كود المدرس بيكتبه بنفسه، فبنقارن من غير ما نفرّق بين أ/ا وة/ه وى/ي والتشكيل والمسافات وحالة الحروف
export const cleanCode = (s) => String(s || '').trim().replace(/\s+/g, ' ')
export const normCode = (s) =>
  String(s || '')
    .normalize('NFKC')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
    .replace(/[^\p{L}\p{N}]/gu, '')
    .toUpperCase()
