import { supabase } from './supabase'
import type { Lang } from './i18n'

export const PUSH_CHANGED = 'murtaqi-push-changed'
/** blocked = المتصفح رفض خدمة الإشعارات (غالبًا إعداد Brave)، setup = ملف add-push.sql لسه ما اتشغّلش */
export type PushResult = 'ok' | 'denied' | 'dismissed' | 'timeout' | 'blocked' | 'setup' | 'error'

export const pushSupported = () => 'Notification' in window && 'serviceWorker' in navigator && 'PushManager' in window

async function call<T>(body: Record<string, unknown>): Promise<{ status: number; json: Partial<T> & { error?: string } }> {
  const { data } = await supabase.auth.getSession()
  try {
    const r = await fetch('/api/push', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token ?? ''}` },
      body: JSON.stringify(body)
    })
    return { status: r.status, json: await r.json().catch(() => ({})) }
  } catch {
    return { status: 0, json: {} }
  }
}

const bytes = (b64: string) => Uint8Array.from(atob(b64.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
const timeout = <T,>(p: Promise<T>, ms: number) =>
  Promise.race([p, new Promise<never>((_, no) => setTimeout(() => no(new Error('timeout')), ms))])

export async function currentSubscription() {
  if (!pushSupported()) return null
  const reg = await navigator.serviceWorker.getRegistration()
  return (await reg?.pushManager.getSubscription()) ?? null
}

/** تسجيل الجهاز ده للإشعارات. بيتنادى بعد موافقة المستخدم، وكل ما التطبيق يفتح عشان الاشتراك يفضل صالح */
export async function syncPush(lang: Lang): Promise<PushResult> {
  if (!pushSupported() || Notification.permission !== 'granted') return 'denied'
  let key: string
  try {
    const r = await fetch('/api/push')
    if (r.status === 503) return 'setup'
    key = (await r.json()).key
    if (!r.ok || !key) return 'error'
  } catch {
    return 'error'
  }
  let sub: PushSubscription | null
  try {
    const reg = await timeout(navigator.serviceWorker.ready, 10_000)
    const want = bytes(key)
    sub = await reg.pushManager.getSubscription()
    const have = sub?.options.applicationServerKey
    if (sub && have && String(new Uint8Array(have)) !== String(want)) {
      await sub.unsubscribe()
      sub = null
    }
    sub ??= await timeout(reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: want }), 15_000)
  } catch (e) {
    return e instanceof Error && e.message === 'timeout' ? 'timeout' : 'blocked'
  }
  const { endpoint, keys } = sub.toJSON()
  const r = await call({ action: 'subscribe', endpoint, keys, lang, tz: Intl.DateTimeFormat().resolvedOptions().timeZone })
  return r.status === 200 ? 'ok' : r.status === 503 ? 'setup' : 'error'
}

export async function enablePush(lang: Lang): Promise<PushResult> {
  // لازم أول حاجة بعد الضغطة، وإلا Safari بيرفض. ومهلة زمنية لأن بعض أجهزة أندرويد (مثل شاومي) تعلّق النافذة إذا كانت إشعارات النظام مغلقة
  let p: NotificationPermission
  try {
    p = await timeout(Notification.requestPermission(), 12_000)
  } catch {
    window.dispatchEvent(new Event(PUSH_CHANGED))
    return 'timeout'
  }
  const res = p === 'granted' ? await syncPush(lang) : p === 'denied' ? 'denied' : 'dismissed'
  window.dispatchEvent(new Event(PUSH_CHANGED))
  return res
}

/** قبل الخروج: إشعارات الحساب ده ما توصلش للي هيدخل بعده على نفس الجهاز */
export async function forgetPush() {
  try {
    const sub = await timeout(currentSubscription(), 2000)
    if (!sub) return
    await timeout(call({ action: 'unsubscribe', endpoint: sub.endpoint }), 4000)
    await sub.unsubscribe()
  } catch {}
}

export async function testPush() {
  const sub = await currentSubscription()
  if (!sub) return 0
  return (await call<{ sent: number }>({ action: 'test', endpoint: sub.endpoint })).json.sent ?? 0
}

export type SignalResult = 'sent' | 'off' | 'limited' | 'error'
/** ring: المدرس يرن على الطالب اللي استدعاه. nudge: الطالب المنتظر يذكّر المدرس */
export async function signal(action: 'ring' | 'nudge', learnerId: string): Promise<SignalResult> {
  const { status, json } = await call<{ sent: number; limited: boolean }>({ action, learner_id: learnerId })
  if (status !== 200) return 'error'
  return json.limited ? 'limited' : json.sent ? 'sent' : 'off'
}

export async function closeNotification(tag: string) {
  try {
    const reg = await navigator.serviceWorker?.getRegistration()
    for (const n of (await reg?.getNotifications({ tag })) ?? []) n.close()
  } catch {}
}
