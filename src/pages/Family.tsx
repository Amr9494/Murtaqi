import StudentStats from '../components/StudentStats'
import { GrownContext, isGrown, learnerAvatar } from '../lib/age'
import { HomeworkCard } from '../components/Homework'
import { NextSessionCard } from '../components/Calendar'
import { CertificateList } from '../components/Certificates'
import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useI18n, APP_NAME } from '../lib/i18n'
import { useAuth } from '../lib/auth'
import { useLearnerData } from '../lib/data'
import type { Learner } from '../lib/types'
import { currentRank } from '../lib/progress'
import { surahName } from '../lib/quran'
import Avatar from '../components/Avatar'
import LearnerEditor from '../components/LearnerEditor'
import { CallHistory, NotesThread, TeacherMessage } from '../components/Sessions'
import { Book } from '../components/Book'
import { SetupButton } from '../components/Setup'
import { Btn, Card, Empty, Field, LangToggle, Logo, Modal, ProgressBar, Spinner, TopBar } from '../components/ui'

const UNLOCK_KEY = 'murtaqi.parentUnlocked'
const isUnlocked = () => {
  try {
    return sessionStorage.getItem(UNLOCK_KEY) === '1'
  } catch {
    return false
  }
}

function useMyLearners() {
  const { profile } = useAuth()
  const [learners, setLearners] = useState<Learner[] | null>(null)
  const load = useCallback(async () => {
    if (!profile) return
    const { data } = await supabase.from('learners').select('*').eq('family_id', profile.id).order('created_at')
    setLearners((data as Learner[]) ?? [])
  }, [profile])
  useEffect(() => {
    load()
  }, [load])
  return { learners, reload: load }
}

function PinPrompt({ open, onClose, onOk }: { open: boolean; onClose: () => void; onOk: () => void }) {
  const { t } = useI18n()
  const { profile } = useAuth()
  const [pin, setPin] = useState('')
  const [bad, setBad] = useState(false)
  return (
    <Modal open={open} onClose={onClose} title={t('enterPin')}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (pin === profile?.parent_pin) {
            try {
              sessionStorage.setItem(UNLOCK_KEY, '1')
            } catch {}
            onOk()
          } else setBad(true)
        }}
        className="space-y-3"
      >
        <input
          autoFocus
          inputMode="numeric"
          type="password"
          value={pin}
          onChange={(e) => {
            setPin(e.target.value)
            setBad(false)
          }}
          className="w-full rounded-2xl border border-slate-200 py-3 text-center text-3xl tracking-[.5em]"
          dir="ltr"
        />
        {bad && <p className="text-center text-rose-600">{t('wrongPin')}</p>}
        <Btn type="submit" className="w-full">
          {t('login')}
        </Btn>
      </form>
    </Modal>
  )
}

// ================= مين هيقرأ النهارده؟ =================
export function WhoIsReading() {
  const { t, lang } = useI18n()
  const { profile, signOut } = useAuth()
  const nav = useNavigate()
  const { learners, reload } = useMyLearners()
  const [pinOpen, setPinOpen] = useState(false)
  const [adding, setAdding] = useState(false)
  const isAdult = profile?.role !== 'family'

  const goParent = () => {
    if (profile?.parent_pin && !isUnlocked()) setPinOpen(true)
    else nav('/family/parent')
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-sky-100 via-indigo-50 to-white">
      {isAdult ? (
        <TopBar />
      ) : (
        <div className="mx-auto flex max-w-3xl items-center gap-2 px-4 py-3">
          <Logo size={34} />
          <span className="text-xl font-extrabold text-indigo-700">{APP_NAME[lang]}</span>
          <div className="flex-1" />
          <SetupButton />
          <LangToggle />
          <button onClick={signOut} className="text-sm text-slate-500">
            {t('logout')}
          </button>
        </div>
      )}
      <main className="mx-auto max-w-3xl px-4 pb-16 pt-6">
        <h1 className="mb-8 text-center text-3xl font-extrabold text-slate-800">{t('whoIsReading')}</h1>
        {!learners ? (
          <Spinner />
        ) : (
          <div className="grid grid-cols-2 gap-5 sm:grid-cols-3">
            {learners.map((l) => (
              <button key={l.id} onClick={() => nav(`/kid/${l.id}`)} className="group flex flex-col items-center gap-2">
                <div className="rounded-full bg-white p-1.5 shadow-lg transition group-hover:scale-105 group-active:scale-95">
                  <Avatar id={learnerAvatar(l)} size={120} />
                </div>
                <span className="text-xl font-bold text-slate-800">{l.name}</span>
                {l.status === 'pending' && l.teacher_id && (
                  <span className="rounded-full bg-amber-100 px-2 text-xs text-amber-800">{t('waitingTeacher')}</span>
                )}
              </button>
            ))}
            <button onClick={() => setAdding(true)} className="group flex flex-col items-center gap-2">
              <div className="grid h-[132px] w-[132px] place-items-center rounded-full border-4 border-dashed border-indigo-200 text-5xl text-indigo-300 transition group-hover:scale-105">
                +
              </div>
              <span className="text-lg font-bold text-indigo-500">{t('addChild')}</span>
            </button>
            <button onClick={goParent} className="group flex flex-col items-center gap-2">
              <div className="grid h-[132px] w-[132px] place-items-center rounded-full bg-slate-800 text-5xl shadow-lg transition group-hover:scale-105">
                {profile?.parent_pin ? '🔒' : '👪'}
              </div>
              <span className="text-lg font-bold text-slate-600">{t('parent')}</span>
            </button>
          </div>
        )}
      </main>
      <PinPrompt open={pinOpen} onClose={() => setPinOpen(false)} onOk={() => nav('/family/parent')} />
      <Modal open={adding} onClose={() => setAdding(false)} title={t('addChild')}>
        <LearnerEditor
          onDone={() => {
            setAdding(false)
            reload()
          }}
        />
      </Modal>
    </div>
  )
}

// ================= صفحة ولي الأمر =================
export function ParentArea() {
  const { t } = useI18n()
  const { profile } = useAuth()
  const nav = useNavigate()
  const { learners, reload } = useMyLearners()
  const [adding, setAdding] = useState(false)
  const [settings, setSettings] = useState(false)

  useEffect(() => {
    if (profile?.parent_pin && !isUnlocked()) nav('/family', { replace: true })
  }, [profile, nav])

  return (
    <div className="min-h-screen bg-slate-50">
      <TopBar title={t('parentArea')} />
      <main className="mx-auto max-w-5xl space-y-4 px-4 py-5">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="flex-1 text-2xl font-extrabold">{t('parentArea')}</h1>
          <Btn variant="soft" onClick={() => nav('/family')}>
            ← {t('whoIsReading')}
          </Btn>
          <Btn variant="ghost" onClick={() => setSettings(true)}>
            ⚙️ {t('settings')}
          </Btn>
          <Btn onClick={() => setAdding(true)}>+ {t('addChild')}</Btn>
        </div>
        {!learners ? <Spinner /> : learners.length === 0 ? <Empty>{t('addChild')} 👶</Empty> : learners.map((l) => <ChildPanel key={l.id} id={l.id} onChanged={reload} />)}
      </main>
      <Modal open={adding} onClose={() => setAdding(false)} title={t('addChild')}>
        <LearnerEditor
          onDone={() => {
            setAdding(false)
            reload()
          }}
        />
      </Modal>
      <Modal open={settings} onClose={() => setSettings(false)} title={t('settings')}>
        <SettingsForm onDone={() => setSettings(false)} />
      </Modal>
    </div>
  )
}

function SettingsForm({ onDone }: { onDone: () => void }) {
  const { t } = useI18n()
  const { profile, refreshProfile } = useAuth()
  const [name, setName] = useState(profile?.display_name ?? '')
  const [pin, setPin] = useState(profile?.parent_pin ?? '')
  const save = async () => {
    if (!profile) return
    await supabase.from('profiles').update({ display_name: name.trim() || profile.display_name, parent_pin: pin.trim() || null }).eq('id', profile.id)
    await refreshProfile()
    onDone()
  }
  return (
    <div className="space-y-4">
      <Field label={t('displayName')} value={name} onChange={(e) => setName(e.target.value)} />
      <Field label={t('setPin')} hint={t('pinHint')} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" dir="ltr" />
      <Btn onClick={save} className="w-full">
        {t('save')}
      </Btn>
    </div>
  )
}

function ChildPanel({ id, onChanged }: { id: string; onChanged: () => void }) {
  const { t, lang } = useI18n()
  const nav = useNavigate()
  const d = useLearnerData(id)
  const [tab, setTab] = useState<'sessions' | 'stats' | 'certs' | 'notes'>('sessions')
  const [editing, setEditing] = useState(false)
  if (d.loading || !d.learner) return <Card><Spinner /></Card>
  const l = d.learner
  const rank = currentRank(d.sessions, d.homework.list)
  const lvlPct = ((d.stats.xp - d.stats.prevLevelXp) / (d.stats.nextLevelXp - d.stats.prevLevelXp)) * 100

  return (
    <GrownContext.Provider value={isGrown(l)}>
    <Card className="!p-0 overflow-hidden">
      <div className="flex flex-wrap items-center gap-3 bg-gradient-to-l from-indigo-50 to-white p-4">
        <Avatar id={learnerAvatar(l)} size={64} />
        <div className="min-w-0 flex-1 basis-40">
          <div className="text-xl font-extrabold">{l.name}</div>
          <div className="text-sm text-slate-500">
            {t('teacherLabel')}: {d.teacher?.display_name ?? '—'}
            {l.status === 'pending' && l.teacher_id && <span className="ms-2 rounded-full bg-amber-100 px-2 text-xs text-amber-800">{t('waitingTeacher')}</span>}
          </div>
          {rank && (
            <div className="text-sm text-indigo-700">
              📍 {t('myRank')}: {surahName(rank.surah.n, lang)} – {t('ayah')} {rank.ayah}
            </div>
          )}
        </div>
        <div className="flex gap-2 max-sm:w-full">
          <Btn variant="soft" className="max-sm:flex-1" onClick={() => nav(`/kid/${l.id}`)}>
            {t('openKid')}
          </Btn>
          <Btn variant="ghost" onClick={() => setEditing(true)}>
            ✏️
          </Btn>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 p-4 sm:grid-cols-4">
        {isGrown(l) ? <Stat label={t('sessionsCount')} value={`${d.stats.sessions}`} /> : <Stat label={t('level')} value={`${d.stats.level}`} sub={<ProgressBar value={lvlPct} h={5} />} />}
        <Stat label={t('surahsMemorized')} value={`${d.stats.memorized}`} />
        <Stat label={t('ayahsMemorized')} value={`${d.stats.ayahsMemorized}`} />
        <Stat label={t('avgScore')} value={d.stats.avg == null ? '—' : d.stats.avg.toFixed(1)} />
      </div>
      <div className="space-y-3 px-4 pb-4">
        <TeacherMessage notes={d.notes} to="parent" />
        <NextSessionCard learnerId={l.id} teacherId={l.teacher_id} />
        {d.homework.list.map((h) => (
          <HomeworkCard key={h.kind + h.surahs.join()} hw={h} data={d.homework} canTick onChange={d.reload} />
        ))}
      </div>
      <div className="no-scrollbar flex gap-1 overflow-x-auto px-4">
        {(['sessions', 'stats', 'certs', 'notes'] as const).map((k) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={`shrink-0 rounded-full px-3 py-1 text-sm font-bold ${tab === k ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600'}`}
          >
            {k === 'sessions' ? t('latest') : k === 'stats' ? '📈 ' + t('statistics') : k === 'certs' ? `📜 ${t('certificates')} (${d.certs.length})` : `${t('notes')} (${d.notes.length})`}
          </button>
        ))}
      </div>
      <div className="p-4">
        {tab === 'sessions' ? (
          <div className="space-y-3">
            <Book plans={d.plans} sessions={d.sessions} calls={d.calls} limit={4} />
            <CallHistory calls={d.calls} />
          </div>
        ) : tab === 'stats' ? (
          <StudentStats sessions={d.sessions} certs={d.certs} />
        ) : tab === 'certs' ? (
          <CertificateList certs={d.certs} learner={l} teacher={d.teacher?.display_name} certName={d.rewards.certName} canEdit onSaved={d.reload} />
        ) : <NotesThread learnerId={l.id} notes={d.notes} onChange={d.reload} />}
      </div>
      <Modal open={editing} onClose={() => setEditing(false)} title={t('editChild')}>
        <LearnerEditor
          learner={l}
          onDone={() => {
            setEditing(false)
            d.reload()
            onChanged()
          }}
        />
      </Modal>
    </Card>
    </GrownContext.Provider>
  )
}

export function Stat({ label, value, sub }: { label: string; value: string; sub?: React.ReactNode }) {
  return (
    <div className="rounded-2xl bg-slate-50 p-3 text-center">
      <div className="text-2xl font-extrabold text-slate-800">{value}</div>
      <div className="text-xs text-slate-500">{label}</div>
      {sub && <div className="mt-1">{sub}</div>}
    </div>
  )
}
