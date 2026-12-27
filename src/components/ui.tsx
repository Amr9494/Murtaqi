import { useGrown } from '../lib/age'
import { useEffect, useState, type ReactNode, type ButtonHTMLAttributes, type InputHTMLAttributes } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { LANGS, useI18n, APP_NAME, type Lang, localeOf } from '../lib/i18n'
import { useAuth, isTeacherish } from '../lib/auth'
import { NotifyButton } from './Reminders'

export function Btn({
  variant = 'primary',
  className = '',
  ...p
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'soft' | 'danger' | 'success' }) {
  const v = {
    primary: 'bg-indigo-600 text-white hover:bg-indigo-700 shadow-sm',
    success: 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm',
    danger: 'bg-rose-50 text-rose-700 hover:bg-rose-100',
    soft: 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100',
    ghost: 'bg-transparent text-slate-600 hover:bg-slate-100'
  }[variant]
  return (
    <button
      {...p}
      className={`rounded-xl px-4 py-2 font-semibold transition active:scale-[.97] disabled:opacity-50 disabled:pointer-events-none ${v} ${className}`}
    />
  )
}

export function Field({ label, hint, children, ...p }: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string; children?: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold text-slate-700">{label}</span>
      {children ?? (
        <input
          {...p}
          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
        />
      )}
      {hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
    </label>
  )
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-slate-100 bg-white p-4 shadow-sm ${className}`}>{children}</div>
}

export function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title?: string; children: ReactNode }) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 sm:items-center" onClick={onClose}>
      <div
        className="max-h-[92vh] w-full max-w-lg animate-pop overflow-y-auto rounded-t-3xl bg-white p-5 sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="text-lg font-bold">{title}</h3>
          <button onClick={onClose} className="grid h-8 w-8 place-items-center rounded-full bg-slate-100 text-slate-500" aria-label="close">
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

export const Spinner = () => {
  const { t } = useI18n()
  return (
    <div className="flex items-center justify-center gap-2 py-10 text-slate-500">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-indigo-300 border-t-indigo-600" />
      {t('loading')}
    </div>
  )
}

export function Stars({ n, size = 16 }: { n: number; size?: number }) {
  if (useGrown()) return null
  return (
    <span className="inline-flex" style={{ fontSize: size }} aria-label={`${n} stars`}>
      {[0, 1, 2].map((i) => (
        <span key={i} className={i < n ? '' : 'opacity-20 grayscale'}>
          ⭐
        </span>
      ))}
    </span>
  )
}

export function Logo({ size = 40 }: { size?: number }) {
  return <img src="/icon.svg" width={size} height={size} alt="" className="rounded-xl" />
}

// زرار تثبيت التطبيق على الموبايل
interface BIPEvent extends Event {
  prompt: () => Promise<void>
}
let deferred: BIPEvent | null = null
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    deferred = e as BIPEvent
    window.dispatchEvent(new Event('murtaqi-installable'))
  })
}

export function InstallButton({ compact = false }: { compact?: boolean }) {
  const { t } = useI18n()
  const [can, setCan] = useState(!!deferred)
  const [showIos, setShowIos] = useState(false)
  const standalone = typeof window !== 'undefined' && window.matchMedia('(display-mode: standalone)').matches
  const isIos = typeof navigator !== 'undefined' && /iphone|ipad|ipod/i.test(navigator.userAgent)

  useEffect(() => {
    const h = () => setCan(true)
    window.addEventListener('murtaqi-installable', h)
    return () => window.removeEventListener('murtaqi-installable', h)
  }, [])

  if (standalone || (!can && !isIos)) return null
  return (
    <>
      <Btn
        variant="soft"
        className={compact ? '!px-3 !py-1.5 text-sm' : ''}
        onClick={async () => {
          if (deferred) {
            await deferred.prompt()
            deferred = null
            setCan(false)
          } else setShowIos(true)
        }}
      >
        📲 {t('install')}
      </Btn>
      <Modal open={showIos} onClose={() => setShowIos(false)} title={t('install')}>
        <p className="leading-8">{t('iosInstall')}</p>
      </Modal>
    </>
  )
}

export function LangToggle({ light = false }: { light?: boolean }) {
  const { t, lang, setLang } = useI18n()
  return (
    <select
      aria-label={t('language')}
      value={lang}
      onChange={(e) => setLang(e.target.value as Lang)}
      className={`rounded-lg px-1.5 py-1 text-sm font-semibold ${light ? 'bg-white/15 text-white' : 'bg-slate-100 text-slate-700'}`}
    >
      {LANGS.map((l) => (
        <option key={l.id} value={l.id} className="bg-white text-slate-800">
          {l.label}
        </option>
      ))}
    </select>
  )
}

/** الشريط العلوي لصفحات الكبار (ولي الأمر/المدرس/الإدارة) */
export function TopBar({ title }: { title?: string }) {
  const { t, lang } = useI18n()
  const { profile, signOut } = useAuth()
  const nav = useNavigate()
  const loc = useLocation()
  const links: { to: string; label: string }[] = []
  if (profile?.role === 'owner') links.push({ to: '/admin', label: t('admin') })
  if (isTeacherish(profile)) links.push({ to: '/teacher', label: t('teaching') })
  if (profile) links.push({ to: '/family', label: t('myFamily') })

  return (
    <header className="sticky top-0 z-30 border-b border-slate-100 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center gap-2 px-4 py-2.5">
        <button onClick={() => nav('/')} className="flex items-center gap-2">
          <Logo size={34} />
          <span className="text-xl font-extrabold text-indigo-700">{APP_NAME[lang]}</span>
        </button>
        {title && <span className="hidden text-slate-400 sm:inline">/ {title}</span>}
        <div className="flex-1" />
        <NotifyButton />
        <InstallButton compact />
        <LangToggle />
        <button onClick={signOut} className="rounded-lg px-2 py-1 text-sm text-slate-500 hover:bg-slate-100">
          {t('logout')}
        </button>
      </div>
      {links.length > 1 && (
        <nav className="mx-auto flex max-w-5xl gap-1 overflow-x-auto px-4 pb-2">
          {links.map((l) => (
            <button
              key={l.to}
              onClick={() => nav(l.to)}
              className={`whitespace-nowrap rounded-full px-3 py-1 text-sm font-semibold ${
                loc.pathname.startsWith(l.to) ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600'
              }`}
            >
              {l.label}
            </button>
          ))}
        </nav>
      )}
    </header>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-2xl border-2 border-dashed border-slate-200 p-8 text-center text-slate-500">{children}</div>
}

export function ProgressBar({ value, color = '#6366f1', bg = '#e2e8f0', h = 8 }: { value: number; color?: string; bg?: string; h?: number }) {
  return (
    <div className="w-full overflow-hidden rounded-full" style={{ background: bg, height: h }}>
      <div className="h-full rounded-full transition-all" style={{ width: `${Math.max(0, Math.min(100, value))}%`, background: color }} />
    </div>
  )
}

export function formatDate(d: string, lang: Lang) {
  try {
    return new Date(d + (d.length === 10 ? 'T00:00:00' : '')).toLocaleDateString(localeOf(lang), {
      weekday: 'short',
      day: 'numeric',
      month: 'short'
    })
  } catch {
    return d
  }
}
