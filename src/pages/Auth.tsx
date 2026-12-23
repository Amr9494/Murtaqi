import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useI18n, APP_NAME, type TKey } from '../lib/i18n'
import { useAuth } from '../lib/auth'
import { isConfigured } from '../lib/supabase'
import { fetchActiveTeachers } from '../lib/data'
import type { Profile } from '../lib/types'
import { Btn, Field, InstallButton, LangToggle, Logo } from '../components/ui'
import Avatar from '../components/Avatar'
import { ExplorePanel } from '../components/Explore'
import Showcase from '../components/Showcase'

const PARADE = ['astronaut-1-2', 'hijab-5-1', 'football-2-3', 'dragon-2-0', 'owl-6-0', 'hero-0-4', 'robot-3-0', 'hijabHero-3-0', 'lion-4-0']

export default function AuthPage() {
  const { t, lang } = useI18n()
  const { signIn, signUpTeacher, signUpFamily } = useAuth()
  const nav = useNavigate()
  const [who, setWho] = useState<'teacher' | 'parent' | null>(null)
  const [isNew, setIsNew] = useState(false)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [teacherCode, setTeacherCode] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [suggestion, setSuggestion] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const go = (w: typeof who, signup = false) => {
    setWho(w)
    setIsNew(signup)
    setErr(null)
    setSuggestion(null)
    setPassword('')
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setErr(null)
    setSuggestion(null)
    setBusy(true)
    const r = !isNew
      ? await signIn(username, password)
      : who === 'teacher'
        ? await signUpTeacher(username, password, displayName)
        : await signUpFamily(username, password, displayName, teacherCode)
    setBusy(false)
    if (r) {
      const key = `err_${r.error}` as TKey
      const msg = t(key)
      setSuggestion(r.suggestion ?? null)
      return setErr(msg === key ? r.error : msg)
    }
    nav('/')
  }

  const title = who === 'teacher' ? t(isNew ? 'teacherSignup' : 'teacherLogin') : t(isNew ? 'parentSignup' : 'parentLogin')

  return (
    <div className="min-h-screen bg-gradient-to-b from-indigo-700 via-violet-700 to-fuchsia-600">
      <div className={`mx-auto flex max-w-md flex-col px-5 pb-10 pt-5 ${who ? '' : 'lg:max-w-5xl'}`}>
        <div className="flex justify-between">
          <LangToggle light />
          <InstallButton compact />
        </div>
        <div className={`grid gap-5 ${who ? '' : 'lg:mt-10 lg:grid-cols-2 lg:items-center lg:gap-12'}`}>
          <div>
            <div className="mt-4 flex items-center justify-center gap-4 text-white">
              <Logo size={64} />
              <div>
                <h1 className="pb-1 text-4xl font-extrabold leading-[1.35]">{APP_NAME[lang]}</h1>
                <p className="text-indigo-100">{t('tagline')}</p>
              </div>
            </div>
            {!who && (
              <>
                <p className="my-3 text-center font-semibold leading-7 text-white">{t('showTitle')}</p>
                <Showcase />
              </>
            )}
          </div>
          <div>
        {!who ? (
          <div className="space-y-3">
            {(
              [
                ['parent', '👪', t('imParent'), t('imParentSub')],
                ['teacher', '👨‍🏫', t('imTeacher'), t('imTeacherSub')]
              ] as const
            ).map(([w, icon, label, sub]) => (
              <button
                key={w}
                type="button"
                onClick={() => go(w)}
                className="flex w-full items-center gap-4 rounded-3xl bg-white p-5 text-start shadow-2xl transition active:scale-[.98]"
              >
                <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-indigo-50 text-4xl">{icon}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xl font-extrabold text-slate-800">{label}</span>
                  <span className="block text-sm text-slate-500">{sub}</span>
                </span>
                <span className="text-2xl text-indigo-400 ltr:rotate-180" aria-hidden>
                  ‹
                </span>
              </button>
            ))}
            <p className="px-2 text-center text-sm leading-6 text-indigo-100">{t('showJoin')}</p>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4 rounded-3xl bg-white p-5 shadow-2xl">
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => go(null)} className="rounded-xl bg-slate-100 px-3 py-1.5 text-sm font-semibold text-slate-600">
                {t('back')}
              </button>
              <h2 className="flex-1 text-center text-xl font-extrabold text-slate-800">{title}</h2>
              <span className="w-12 text-center text-2xl" aria-hidden>
                {who === 'teacher' ? '👨‍🏫' : '👪'}
              </span>
            </div>
            {!isConfigured && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">{t('notConfigured')}</p>}

            {isNew && (
              <Field
                label={t('fullName')}
                hint={t('fullNameHint')}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                autoComplete="name"
                maxLength={60}
                required
              />
            )}
            <Field
              label={t('username')}
              hint={isNew ? t('usernameHint') : undefined}
              value={username}
              onChange={(e) => setUsername(e.target.value.replace(/\s/g, '_'))}
              autoCapitalize="none"
              autoCorrect="off"
              autoComplete="username"
              required
            />
            <Field
              key={isNew ? 'new' : 'current'}
              label={t('password')}
              hint={isNew ? t('passwordHint') : undefined}
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={isNew ? 'new-password' : 'current-password'}
              dir="ltr"
              required
            />
            {isNew && who === 'parent' && (
              <Field
                label={t('teacherCode')}
                hint={t('codeHint')}
                value={teacherCode}
                onChange={(e) => setTeacherCode(e.target.value)}
                autoCapitalize="none"
                autoCorrect="off"
                autoComplete="off"
                spellCheck={false}
                dir="auto"
                required
              />
            )}
            {isNew && <p className="rounded-xl bg-indigo-50 p-3 text-sm leading-6 text-indigo-900">💡 {t(who === 'teacher' ? 'teacherSignupHint' : 'parentSignupHint')}</p>}
            {err && (
              <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm leading-6 text-rose-700">
                {err}
              </p>
            )}
            {suggestion && (
              <Btn
                type="button"
                variant="soft"
                className="w-full"
                onClick={() => {
                  setUsername(suggestion)
                  setSuggestion(null)
                  setErr(null)
                }}
              >
                {t('useName')} <bdi>{suggestion}</bdi>
              </Btn>
            )}
            <Btn type="submit" disabled={busy || !isConfigured} className="w-full !py-3 text-lg">
              {busy ? '...' : isNew ? t('createAccount') : t('enter')}
            </Btn>
            <Btn type="button" variant="soft" className="w-full" onClick={() => go(who, !isNew)}>
              {t(isNew ? 'haveAccount' : 'firstTime')}
            </Btn>
            {!isNew && <p className="text-center text-xs text-slate-500">{t(who === 'teacher' ? 'forgotTeacher' : 'forgotParent')}</p>}
          </form>
        )}

          </div>
        </div>

        <div className="no-scrollbar mt-6 flex justify-center -space-x-3 rtl:space-x-reverse">
          {PARADE.map((a, i) => (
            <div key={a} className="animate-float" style={{ animationDelay: `${i * 0.25}s` }}>
              <Avatar id={a} size={44} ring="#fff" />
            </div>
          ))}
        </div>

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
        {!isFamily && !rejected && (
          <div className="text-start">
            <ExplorePanel narrow />
          </div>
        )}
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
