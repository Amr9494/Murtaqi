// الجهاز والمتصفح: عشان خطوات التثبيت والإشعارات والميكروفون تطلع على قد اللي في إيد المستخدم
export type OS = 'ios' | 'android' | 'windows' | 'mac' | 'other'
export type Browser = 'chrome' | 'edge' | 'brave' | 'samsung' | 'firefox' | 'opera' | 'safari' | 'inapp'

export function detectDevice(ua = navigator.userAgent, touch = navigator.maxTouchPoints, brave = 'brave' in navigator): { os: OS; browser: Browser } {
  // الآيباد بيقول عن نفسه إنه ماك
  const os: OS = /iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && touch > 1)
    ? 'ios'
    : /android/i.test(ua)
      ? 'android'
      : /windows/i.test(ua)
        ? 'windows'
        : /macintosh/i.test(ua)
          ? 'mac'
          : 'other'
  const browser: Browser = /FBAN|FBAV|Instagram|; wv\)/i.test(ua)
    ? 'inapp'
    : brave
      ? 'brave'
      : /Edg(A|iOS)?\//.test(ua)
        ? 'edge'
        : /SamsungBrowser/i.test(ua)
          ? 'samsung'
          : /OPR\/|OPT\//.test(ua)
            ? 'opera'
            : /Firefox\/|FxiOS/.test(ua)
              ? 'firefox'
              : /Chrome\/|CriOS/.test(ua)
                ? 'chrome'
                : 'safari'
  return { os, browser }
}

export const BROWSER_NAME: Record<Browser, string> = {
  chrome: 'Chrome',
  edge: 'Edge',
  brave: 'Brave',
  samsung: 'Samsung Internet',
  firefox: 'Firefox',
  opera: 'Opera',
  safari: 'Safari',
  inapp: ''
}
export const OS_NAME: Record<OS, string> = { ios: 'iPhone / iPad', android: 'Android', windows: 'Windows', mac: 'Mac', other: '' }

export const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true

// ===== التثبيت =====
interface BIPEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}
const INSTALLED = 'murtaqi.installed'
const CHANGED = 'murtaqi-install-changed'
let deferred: BIPEvent | null = null
const mark = (on: boolean) => {
  try {
    if (on) localStorage.setItem(INSTALLED, '1')
    else localStorage.removeItem(INSTALLED)
  } catch {}
  window.dispatchEvent(new Event(CHANGED))
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    deferred = e as BIPEvent
    mark(false) // المتصفح بيعرض التثبيت = مش متثبّت (أو اتمسح)
  })
  window.addEventListener('appinstalled', () => {
    deferred = null
    mark(true)
  })
}

export const canPromptInstall = () => deferred !== null
/** متثبّت على الجهاز ده، حتى لو الصفحة مفتوحة من المتصفح */
export const isInstalled = () => {
  try {
    return isStandalone() || localStorage.getItem(INSTALLED) === '1'
  } catch {
    return isStandalone()
  }
}
export async function promptInstall() {
  const e = deferred
  if (!e) return
  deferred = null // المتصفح بيسمح بيه مرة واحدة
  await e.prompt()
  if ((await e.userChoice).outcome === 'accepted') mark(true)
  else window.dispatchEvent(new Event(CHANGED))
}
export function onInstallChange(fn: () => void) {
  window.addEventListener(CHANGED, fn)
  return () => window.removeEventListener(CHANGED, fn)
}

// ===== الميكروفون =====
const MIC = 'murtaqi.mic'
export const savedMic = () => {
  try {
    return localStorage.getItem(MIC) || undefined
  } catch {
    return undefined
  }
}
export const saveMic = (id: string) => {
  try {
    localStorage.setItem(MIC, id)
  } catch {}
}
export type MicProblem = 'denied' | 'busy' | 'none'
/** العطل من الميكروفون أو إذنه، مش من الاتصال */
export const deviceError = (e: unknown) =>
  ['NotAllowedError', 'SecurityError', 'NotFoundError', 'OverconstrainedError', 'NotReadableError', 'AbortError', 'TypeError'].includes((e as { name?: string } | null)?.name ?? '')
export const micProblem = (e: unknown): MicProblem => {
  const n = (e as { name?: string } | null)?.name
  return n === 'NotAllowedError' || n === 'SecurityError' ? 'denied' : n === 'NotFoundError' || n === 'OverconstrainedError' ? 'none' : 'busy'
}
