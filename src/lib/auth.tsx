import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from 'react'
import type { Session as AuthSession } from '@supabase/supabase-js'
import { supabase, isConfigured } from './supabase'
import { forgetPush } from './push'
import type { Profile } from './types'

export interface LoginError {
  error: string
  /** اسم مستخدم فاضي قريب من اللي اتكتب */
  suggestion?: string
}

interface AuthCtx {
  session: AuthSession | null
  profile: Profile | null
  loading: boolean
  /** دخول أي حد: اسم المستخدم + كلمة السر */
  signIn: (username: string, password: string) => Promise<LoginError | null>
  signUpTeacher: (username: string, password: string, displayName: string) => Promise<LoginError | null>
  /** ولي أمر جديد: محتاج كود المدرس كمان، وبيستنى الموافقة */
  signUpFamily: (username: string, password: string, displayName: string, teacherCode: string) => Promise<LoginError | null>
  signOut: () => Promise<void>
  refreshProfile: () => Promise<void>
}

const Ctx = createContext<AuthCtx>(null as unknown as AuthCtx)

async function callLogin(payload: Record<string, string>): Promise<LoginError | null> {
  try {
    const r = await fetch('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
    const j = await r.json().catch(() => ({}))
    if (!r.ok) return { error: j.error || 'server_error', suggestion: j.suggestion }
    const { error } = await supabase.auth.setSession({ access_token: j.access_token, refresh_token: j.refresh_token })
    return error ? { error: error.message } : null
  } catch {
    return { error: 'server_error' }
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)

  const loadProfile = useCallback(async (uid: string | undefined) => {
    if (!uid) {
      setProfile(null)
      return
    }
    for (let i = 0; i < 5; i++) {
      const { data } = await supabase.from('profiles').select('*').eq('id', uid).maybeSingle()
      if (data) {
        setProfile(data as Profile)
        return
      }
      await new Promise((r) => setTimeout(r, 400))
    }
    setProfile(null)
  }, [])

  useEffect(() => {
    if (!isConfigured) {
      setLoading(false)
      return
    }
    supabase.auth.getSession().then(async ({ data }) => {
      setSession(data.session)
      await loadProfile(data.session?.user.id)
      setLoading(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      setSession(s)
      setTimeout(() => loadProfile(s?.user.id), 0)
    })
    return () => sub.subscription.unsubscribe()
  }, [loadProfile])

  const signIn = (username: string, password: string) => callLogin({ username, password })
  const signUpTeacher = (username: string, password: string, displayName: string) =>
    callLogin({ action: 'teacher-signup', username, password, display_name: displayName })
  const signUpFamily = (username: string, password: string, displayName: string, teacherCode: string) =>
    callLogin({ action: 'family-signup', username, password, display_name: displayName, teacher_code: teacherCode })

  const signOut = async () => {
    try {
      sessionStorage.removeItem('murtaqi.parentUnlocked')
    } catch {}
    await forgetPush()
    await supabase.auth.signOut()
    setProfile(null)
  }

  return (
    <Ctx.Provider value={{ session, profile, loading, signIn, signUpTeacher, signUpFamily, signOut, refreshProfile: () => loadProfile(session?.user.id) }}>
      {children}
    </Ctx.Provider>
  )
}

export const useAuth = () => useContext(Ctx)

export const isTeacherish = (p: Profile | null) => !!p && (p.role === 'teacher' || p.role === 'owner') && p.status === 'active'
