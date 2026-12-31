import type { ReactNode } from 'react'
import { Navigate, Route, Routes, useParams } from 'react-router-dom'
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

/** مدرس لسه مستني الموافقة: يتفرج على الطالب التجريبي بس */
function DemoOnly({ children }: { children: ReactNode }) {
  const { id } = useParams()
  return isDemo(id) ? children : <PendingPage />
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
    <>
      <Reminders />
      <IncomingCall />
      <SetupGuide />
      <SetupBanner />
      <Routes>
        <Route path="/" element={<Navigate to={home} replace />} />
        <Route path="/family" element={<WhoIsReading />} />
        <Route path="/family/parent" element={<ParentArea />} />
        <Route path="/kid/:id" element={<KidHome />} />
        <Route path="/kid/:id/live" element={<StudentClassroom />} />
        <Route path="/kid/:id/tajweed/:lessonId" element={<LessonPage />} />
        {isTeacherish(profile) && <Route path="/teacher/tuhfa" element={<TuhfaLibrary />} />}
        {isTeacherish(profile) && <Route path="/teacher/live" element={<TeacherClassroom />} />}
        {isTeacherish(profile) && <Route path="/teacher" element={<TeacherHome />} />}
        {isTeacherish(profile) && <Route path="/teacher/s/:id" element={<TeacherStudent />} />}
        {profile.role === 'owner' && <Route path="/admin" element={<AdminHome />} />}
        <Route path="*" element={<Navigate to={home} replace />} />
      </Routes>
    </>
  )
}
