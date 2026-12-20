import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from 'react'
import type { Session as AuthSession } from '@supabase/supabase-js'
import { supabase, isConfigured } from './supabase'
import type { Profile } from './types'

interface AuthCtx {
  session: AuthSession | null
  profile: Profile | null
  loading: boolean
  /** دخول (أو تسجيل أسرة جديدة): اسم المستخدم + كود المدرس — والمدرس بيكتب كلمة السر بتاعته مكان الكود */
  signIn: (username: string, code: string) => Promise<string | null>
  signUpTeacher: (username: string, password: string, displayName: string) => Promise<string | null>
  signOut: () => Promise<void>
  refreshProfile: () => Promise<void>
}

const Ctx = createContext<AuthCtx>(null as unknown as AuthCtx)

async function callLogin(payload: Record<string, string>) {
  try {
    const r = await fetch('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
    const j = await r.json().catch(() => ({}))
    if (!r.ok) return j.error || 'server_error'
    const { error } = await supabase.auth.setSession({ access_token: j.access_token, refresh_token: j.refresh_token })
    return error ? error.message : null
  } catch {
    return 'server_error'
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

  const signIn = (username: string, code: string) => callLogin({ username, code })
  const signUpTeacher = (username: string, password: string, displayName: string) =>
    callLogin({ action: 'teacher-signup', username, code: password, display_name: displayName })

  const signOut = async () => {
    try {
      sessionStorage.removeItem('murtaqi.parentUnlocked')
    } catch {}
    await supabase.auth.signOut()
    setProfile(null)
  }

  return (
    <Ctx.Provider value={{ session, profile, loading, signIn, signUpTeacher, signOut, refreshProfile: () => loadProfile(session?.user.id) }}>
      {children}
    </Ctx.Provider>
  )
}

export const useAuth = () => useContext(Ctx)

export const isTeacherish = (p: Profile | null) => !!p && (p.role === 'teacher' || p.role === 'owner') && p.status === 'active'
