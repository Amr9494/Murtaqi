import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useI18n, APP_NAME, type TKey } from '../lib/i18n'
import { useAuth } from '../lib/auth'
import { isConfigured } from '../lib/supabase'
import { fetchActiveTeachers } from '../lib/data'
import type { Profile } from '../lib/types'
import { Btn, Field, InstallButton, LangToggle, Logo } from '../components/ui'
import Avatar from '../components/Avatar'

const PARADE = ['astronaut-1-2', 'hijab-5-1', 'football-2-3', 'dragon-2-0', 'owl-6-0', 'hero-0-4', 'robot-3-0', 'hijabHero-3-0', 'lion-4-0']

export default function AuthPage() {
  const { t, lang } = useI18n()
  const { signIn, signUpTeacher } = useAuth()
  const nav = useNavigate()
  const [mode, setMode] = useState<'login' | 'teacher'>('login')
  const [username, setUsername] = useState('')
  const [code, setCode] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [showCode, setShowCode] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setErr(null)
    setBusy(true)
    const r = mode === 'login' ? await signIn(username, code) : await signUpTeacher(username, code, displayName)
    setBusy(false)
    if (r) {
      const key = `err_${r}` as TKey
      const msg = t(key)
      return setErr(msg === key ? r : msg)
    }
    nav('/')
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-indigo-700 via-violet-700 to-fuchsia-600">
      <div className="mx-auto flex max-w-md flex-col px-5 pb-10 pt-5">
        <div className="flex justify-between">
          <LangToggle light />
          <InstallButton compact />
        </div>
        <div className="mt-6 text-center text-white">
          <div className="mx-auto w-fit rounded-3xl bg-white/10 p-2">
            <Logo size={72} />
          </div>
          <h1 className="mt-3 text-5xl font-extrabold">{APP_NAME[lang]}</h1>
          <p className="mt-1 text-lg text-indigo-100">{t('tagline')}</p>
        </div>

        <div className="no-scrollbar my-5 flex justify-center -space-x-3 rtl:space-x-reverse">
          {PARADE.map((a, i) => (
            <div key={a} className="animate-float" style={{ animationDelay: `${i * 0.25}s` }}>
              <Avatar id={a} size={44} ring="#fff" />
            </div>
          ))}
        </div>

        <form onSubmit={submit} className="space-y-4 rounded-3xl bg-white p-5 shadow-2xl">
          <h2 className="text-center text-xl font-extrabold text-slate-800">{mode === 'login' ? t('enter') : '👨‍🏫 ' + t('teacherSignup')}</h2>
          {!isConfigured && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">{t('notConfigured')}</p>}

          <Field
            label={t('username')}
            hint={t('usernameHint')}
            value={username}
            onChange={(e) => setUsername(e.target.value.replace(/\s/g, '_'))}
            autoCapitalize="none"
            autoCorrect="off"
            autoComplete="username"
            required
          />
          {mode === 'teacher' && <Field label={t('displayName')} value={displayName} onChange={(e) => setDisplayName(e.target.value)} required />}
          <div className="relative">
            <Field
              label={mode === 'login' ? t('teacherCode') : t('password')}
              hint={mode === 'login' ? t('codeHint') : t('passwordHint')}
              type={showCode ? 'text' : 'password'}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              dir="ltr"
              required
            />
            <button
              type="button"
              onClick={() => setShowCode((s) => !s)}
              className="absolute top-[34px] px-3 py-1 text-lg ltr:right-1 rtl:left-1"
              aria-label={showCode ? (lang === 'ar' ? 'إخفاء' : 'Hide') : lang === 'ar' ? 'إظهار' : 'Show'}
            >
              {showCode ? '🙈' : '👁️'}
            </button>
          </div>
          {mode === 'login' && <p className="rounded-xl bg-indigo-50 p-3 text-sm leading-6 text-indigo-900">💡 {t('loginHelp')}</p>}
          {mode === 'teacher' && <p className="text-xs text-slate-500">{t('teacherSignupHint')}</p>}
          {err && <p className="rounded-xl bg-rose-50 p-2 text-sm text-rose-700">{err}</p>}
          <Btn type="submit" disabled={busy || !isConfigured} className="w-full !py-3 text-lg">
            {busy ? '...' : mode === 'login' ? t('enter') : t('signup')}
          </Btn>
          <div className="text-center">
            <button
              type="button"
              onClick={() => {
                setMode(mode === 'login' ? 'teacher' : 'login')
                setErr(null)
                setCode('')
              }}
              className="text-sm text-indigo-600"
            >
              {mode === 'login' ? '👨‍🏫 ' + t('teacherSignup') : '← ' + t('backToLogin')}
            </button>
          </div>
        </form>

        <figure className="mt-6 text-center text-white/90">
          <blockquote className="font-quran text-lg leading-9">{t('hadith')}</blockquote>
          <figcaption className="mt-1 text-sm text-white/60">{t('hadithRef')}</figcaption>
        </figure>
      </div>
    </div>
  )
}

// ================= صفحة الانتظار (مدرس أو أسرة لسه ما اتقبلوش) =================
export function PendingPage() {
  const { t } = useI18n()
  const { profile, refreshProfile, signOut } = useAuth()
  const [teachers, setTeachers] = useState<Profile[]>([])
  const isFamily = profile?.role === 'family'
  const rejected = profile?.status === 'rejected'

  useEffect(() => {
    if (isFamily) fetchActiveTeachers().then(setTeachers)
  }, [isFamily])

  // نتأكد كل شوية لو اتقبل
  useEffect(() => {
    const id = setInterval(refreshProfile, 20000)
    return () => clearInterval(id)
  }, [refreshProfile])

  const teacherName = teachers.find((x) => x.id === profile?.requested_teacher_id)?.display_name ?? '…'

  return (
    <div className="grid min-h-screen place-items-center bg-indigo-50 p-6">
      <div className="w-full max-w-sm space-y-4 rounded-3xl bg-white p-6 text-center shadow">
        <div className="text-5xl">{rejected ? '🙏' : '⏳'}</div>
        <h1 className="text-xl font-bold">{t('pendingTitle')}</h1>
        <p className="leading-7 text-slate-600">
          {rejected ? t('rejectedBody') : isFamily ? t('pendingFamilyWait', { name: teacherName }) : t('pendingBody')}
        </p>
        <p className="text-sm text-slate-400">
          {t('username')}: <b dir="auto">{profile?.username}</b>
        </p>
        <div className="flex justify-center gap-2">
          <Btn variant="soft" onClick={refreshProfile}>
            {t('refresh')}
          </Btn>
          <Btn variant="ghost" onClick={signOut}>
            {t('logout')}
          </Btn>
        </div>
      </div>
    </div>
  )
}
