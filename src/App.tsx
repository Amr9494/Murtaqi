import { useEffect, useState, type ReactNode } from 'react'
import { Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useAuth, isTeacherish } from './lib/auth'
import { Spinner } from './components/ui'
import AuthPage, { PendingPage } from './pages/Auth'
import { WhoIsReading, ParentArea } from './pages/Family'
import KidHome from './pages/Kid'
import { LessonPage } from './pages/Tajweed'
import { TeacherHome, TeacherStudent } from './pages/Teacher'
import AdminHome from './pages/Admin'
import { TuhfaLibrary } from './components/Explore'
import { Reminders } from './components/Reminders'
import { IncomingCall } from './components/IncomingCall'
import { SetupBanner, SetupGuide } from './components/Setup'
import { StudentClassroom, TeacherClassroom } from './pages/Classroom'
import { isDemo } from './lib/demo'
import { TourProvider } from './components/Tour'

/** مدرس لسه مستني الموافقة: يتفرج على الطالب التجريبي بس */
function DemoOnly({ children }: { children: ReactNode }) {
  const { id } = useParams()
  return isDemo(id) ? children : <PendingPage />
}

/** غرفة المدرس بره الصفحات: المكالمة تفضل شغالة في مربع صغير وهو بيتنقل في الموقع */
function TeacherLive() {
  const nav = useNavigate()
  const here = useLocation().pathname === '/teacher/live'
  const [open, setOpen] = useState(here)
  useEffect(() => {
    if (here) setOpen(true)
  }, [here])
  if (!here && !open) return null
  return <TeacherClassroom mini={!here} onClose={() => setOpen(false)} onExpand={() => nav('/teacher/live')} />
}

/** استقبال نقرة الإشعار من Service Worker والانتقال دون إعادة تحميل الصفحة (وعدم قطع مكالمة الطالب) */
function PushNav() {
  const nav = useNavigate()
  const loc = useLocation()
  useEffect(() => {
    const sw = navigator.serviceWorker
    if (!sw) return
    const onMsg = (e: MessageEvent) => {
      const data = e.data as { type?: string; to?: string } | null
      if (data?.type !== 'murtaqi-navigate' || typeof data.to !== 'string' || !data.to.startsWith('/')) return
      if (/^\/kid\/[^/]+\/live$/.test(loc.pathname)) return
      nav(data.to)
    }
    sw.addEventListener('message', onMsg)
    return () => sw.removeEventListener('message', onMsg)
  }, [nav, loc.pathname])
  return null
}

export default function App() {
  const { session, profile, loading } = useAuth()

  if (loading) return <Spinner />
  if (!session) {
    return (
      <>
        <SetupGuide />
        <SetupBanner />
        <Routes>
          <Route path="*" element={<AuthPage />} />
        </Routes>
      </>
    )
  }
  if (!profile) return <Spinner />
  if (profile.role !== 'owner' && profile.status !== 'active') {
    if (profile.role !== 'teacher' || profile.status !== 'pending') return <PendingPage />
    return (
      <Routes>
        <Route path="/teacher/tuhfa" element={<TuhfaLibrary />} />
        <Route path="/teacher/s/:id" element={<DemoOnly><TeacherStudent /></DemoOnly>} />
        <Route path="/kid/:id" element={<DemoOnly><KidHome /></DemoOnly>} />
        <Route path="/kid/:id/tajweed/:lessonId" element={<DemoOnly><LessonPage /></DemoOnly>} />
        <Route path="*" element={<PendingPage />} />
      </Routes>
    )
  }

  const home = profile.role === 'owner' ? '/admin' : isTeacherish(profile) ? '/teacher' : '/family'

  return (
    <TourProvider>
      <PushNav />
      <Reminders />
      <IncomingCall />
      <SetupGuide />
      <SetupBanner />
      {isTeacherish(profile) && <TeacherLive />}
      <Routes>
        <Route path="/" element={<Navigate to={home} replace />} />
        <Route path="/family" element={<WhoIsReading />} />
        <Route path="/family/parent" element={<ParentArea />} />
        <Route path="/kid/:id" element={<KidHome />} />
        <Route path="/kid/:id/live" element={<StudentClassroom />} />
        <Route path="/kid/:id/tajweed/:lessonId" element={<LessonPage />} />
        {isTeacherish(profile) && <Route path="/teacher/tuhfa" element={<TuhfaLibrary />} />}
        {isTeacherish(profile) && <Route path="/teacher/live" element={null} />}
        {isTeacherish(profile) && <Route path="/teacher" element={<TeacherHome />} />}
        {isTeacherish(profile) && <Route path="/teacher/s/:id" element={<TeacherStudent />} />}
        {profile.role === 'owner' && <Route path="/admin" element={<AdminHome />} />}
        <Route path="*" element={<Navigate to={home} replace />} />
      </Routes>
    </TourProvider>
  )
}
