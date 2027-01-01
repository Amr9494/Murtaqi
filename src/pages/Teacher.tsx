import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useI18n, listSep } from '../lib/i18n'
import { useAuth } from '../lib/auth'
import { useLearnerData } from '../lib/data'
import type { Learner, Profile, Session } from '../lib/types'
import { currentRank, lastDays, starsFor, type LastDay } from '../lib/progress'
import { surahName, surahsByJuz } from '../lib/quran'
import { GrownContext, isGrown, learnerAge, learnerAvatar } from '../lib/age'
import Avatar from '../components/Avatar'
import { CallHistory, NotesThread, SessionForm, SessionList, SurahSheet } from '../components/Sessions'
import { Btn, Card, Empty, Modal, Spinner, Stars, TopBar, formatDate } from '../components/ui'
import { Stat } from './Family'
import { StickerAlbum, StickerPicker, giveSticker } from '../components/Stickers'
import { CertificateList } from '../components/Certificates'
import { HomeworkCard } from '../components/Homework'
import type { Homework, Kind } from '../lib/homework'
import StudentStats from '../components/StudentStats'
import TajweedReport from '../components/TajweedReport'
import BulkSurahs from '../components/BulkSurahs'
import { DemoBar, ExplorePanel } from '../components/Explore'
import { isDemo } from '../lib/demo'
import TeacherCode from '../components/TeacherCode'
import PasswordResetButton from '../components/PasswordReset'
import LiveSession from '../components/LiveSession'
import TeamChat from '../components/TeamChat'
import { useTeam } from '../lib/team'
import { Book, EditHomework } from '../components/Book'
import { TourButton, useTourAction } from '../components/Tour'

const LearnerMushafMarks = lazy(() => import('../components/Mushaf').then((m) => ({ default: m.LearnerMushafMarks })))
import { TeacherCalendar } from '../components/Calendar'
import { fetchMyTeachers, type Assistant } from '../lib/classroom'
import { HelpInbox } from '../components/Helpers'
import { useHelp } from '../lib/helpers'

// ================= الصفحة الرئيسية للمدرس =================
export function TeacherHome() {
  const { t, lang } = useI18n()
  const { profile } = useAuth()
  const nav = useNavigate()
  const [view, setView] = useState<'students' | 'calendar'>('students')
  const [learners, setLearners] = useState<Learner[] | null>(null)
  const [last, setLast] = useState<Record<string, LastDay>>({})
  const [families, setFamilies] = useState<Record<string, string>>({})
  const [q, setQ] = useState('')
  const [recordFor, setRecordFor] = useState<Learner | null>(null)
  const [famRequests, setFamRequests] = useState<Profile[]>([])
  const [assisting, setAssisting] = useState<Assistant[]>([])

  const team = useTeam(profile?.id)
  const help = useHelp(profile?.id)
  const [chatWith, setChatWith] = useState<string | null>(null)

  useTourAction('teacher-home', (sub) => {
    if (sub === 'calendar' || sub === 'students') setView(sub)
  })

  const load = useCallback(async () => {
    if (!profile) return
    const [fr, myT] = await Promise.all([
      supabase.from('profiles').select('*').eq('requested_teacher_id', profile.id).eq('role', 'family').eq('status', 'pending').order('created_at'),
      fetchMyTeachers(profile.id)
    ])
    setFamRequests((fr.data as Profile[]) ?? [])
    setAssisting(myT)

    const teacherIds = [profile.id, ...myT.map((x) => x.id)]
    const { data } = await supabase.from('learners').select('*').in('teacher_id', teacherIds).order('name')
    const ls = (data as Learner[]) ?? []
    setLearners(ls)
    if (ls.length) {
      const ids = ls.map((l) => l.id)
      const [s, f] = await Promise.all([
        supabase.from('sessions').select('*').in('learner_id', ids).order('session_date', { ascending: false }).order('created_at', { ascending: false }).limit(1000),
        supabase.from('profiles').select('id, display_name').in('id', [...new Set(ls.map((l) => l.family_id))])
      ])
      setLast(lastDays((s.data as Session[]) ?? []))
      setFamilies(Object.fromEntries(((f.data as Profile[]) ?? []).map((p) => [p.id, p.display_name])))
    }
  }, [profile])

  useEffect(() => {
    load()
  }, [load])

  const respondFamily = async (id: string, accept: boolean) => {
    await supabase.rpc('approve_family', { p_family: id, p_accept: accept })
    load()
  }

  const respond = async (id: string, accept: boolean) => {
    await supabase.rpc('teacher_respond', { p_learner: id, p_accept: accept })
    load()
  }

  const pending = learners?.filter((l) => l.status === 'pending' && l.teacher_id === profile?.id) ?? []
  const allActive = learners?.filter((l) => l.status === 'active') ?? []
  const active = allActive.filter((l) => l.name.includes(q) || (families[l.family_id] ?? '').includes(q))

  return (
    <div className="min-h-screen bg-slate-50">
      <TopBar title={t('teaching')} extra={<TourButton kind="teacher" studentId={allActive[0]?.id} autoPrompt />} />
      <main className="mx-auto max-w-5xl space-y-5 px-4 py-5">
        {profile && (
          <div data-tour="t-code">
            <TeacherCode teacherId={profile.id} />
          </div>
        )}
        {profile && (
          <div data-tour="t-live">
            <Btn className="w-full !py-3 text-base" onClick={() => nav('/teacher/live')}>
              {t('liveOpenBtn')}
            </Btn>
          </div>
        )}
        {assisting.length > 0 && (
          <div className="rounded-2xl bg-teal-50 px-4 py-2 text-sm font-bold text-teal-900">
            👥 {t('assistingFor', { names: assisting.map((x) => x.display_name).join(listSep(lang)) })}
          </div>
        )}

        {profile && <HelpInbox help={help} learners={allActive} teachers={assisting} meId={profile.id} />}

        <div className="grid grid-cols-2 gap-1 rounded-2xl bg-white p-1 shadow-sm">
          {(['students', 'calendar'] as const).map((k) => (
            <button
              key={k}
              type="button"
              data-tour={k === 'students' ? 't-students' : 't-cal'}
              onClick={() => setView(k)}
              className={`rounded-xl py-2.5 text-sm font-extrabold transition ${view === k ? 'bg-indigo-600 text-white shadow' : 'text-slate-600'}`}
            >
              {k === 'students' ? `👥 ${t('studentsTab')} (${allActive.length})` : `📅 ${t('calTab')}`}
            </button>
          ))}
        </div>

        {view === 'calendar' && profile ? (
          <TeacherCalendar
            learners={allActive}
            onOpenStudent={(id) => nav(`/teacher/s/${id}`)}
            meId={profile.id}
            help={help}
            mates={team.members.filter((m) => m.my_assistant)}
            sharedWithMe={assisting}
            onMates={team.refresh}
          />
        ) : (
          <>
            {famRequests.length > 0 && (
              <Card className="border-sky-200 bg-sky-50">
                <h2 className="mb-3 font-extrabold text-sky-900">
                  👪 {t('familyRequests')} ({famRequests.length})
                </h2>
                <div className="space-y-2">
                  {famRequests.map((f) => (
                    <div key={f.id} className="flex flex-wrap items-center gap-2 rounded-2xl bg-white p-3">
                      <div className="min-w-0 flex-1">
                        <div className="font-bold">{f.display_name}</div>
                        <div className="truncate text-xs text-slate-500">
                          {t('username')}: <span dir="auto">{f.username}</span>
                        </div>
                      </div>
                      <Btn variant="success" onClick={() => respondFamily(f.id, true)}>
                        {t('accept')}
                      </Btn>
                      <Btn variant="danger" onClick={() => respondFamily(f.id, false)}>
                        {t('reject')}
                      </Btn>
                    </div>
                  ))}
                </div>
              </Card>
            )}

            {pending.length > 0 && (
              <Card className="border-amber-200 bg-amber-50">
                <h2 className="mb-3 font-extrabold text-amber-900">
                  🔔 {t('requests')} ({pending.length})
                </h2>
                <div className="space-y-2">
                  {pending.map((l) => (
                    <div key={l.id} className="flex items-center gap-3 rounded-2xl bg-white p-2">
                      <Avatar id={learnerAvatar(l)} size={44} />
                      <div className="flex-1">
                        <div className="font-bold">{l.name}</div>
                        <div className="text-xs text-slate-500">
                          {t('family')}: {families[l.family_id] ?? '—'}
                        </div>
                      </div>
                      <Btn variant="success" onClick={() => respond(l.id, true)}>
                        {t('accept')}
                      </Btn>
                      <Btn variant="danger" onClick={() => respond(l.id, false)}>
                        {t('reject')}
                      </Btn>
                    </div>
                  ))}
                </div>
              </Card>
            )}

            <div className="flex items-center gap-2">
              <h1 className="flex-1 text-2xl font-extrabold">
                {t('myStudents')} <span className="text-slate-400">({active.length})</span>
              </h1>
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('search')} className="w-40 rounded-xl border border-slate-200 px-3 py-2" />
            </div>

            {!learners ? (
              <Spinner />
            ) : active.length === 0 && !q ? (
              <Empty>{t('noStudents')}</Empty>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {active.map((l) => {
                  const s = last[l.id]
                  return (
                    <Card key={l.id} className="space-y-1.5 !p-3">
                      <div className="flex items-center gap-3">
                        <button onClick={() => nav(`/teacher/s/${l.id}`)} className="flex min-w-0 flex-1 items-center gap-3 text-start">
                          <Avatar id={learnerAvatar(l)} size={52} />
                          <div className="min-w-0">
                            <div className="truncate font-bold">{l.name}</div>
                            {s ? (
                              <>
                                <div data-last-day className="text-xs leading-5 text-slate-500">
                                  {formatDate(s.date, lang)} · {surahName(s.surah, lang)}
                                  {s.more > 0 && <> <bdi dir="ltr">(+{s.more})</bdi></>}
                                </div>
                                {s.score != null && (
                                  <div data-last-score className="flex items-center gap-1.5 text-xs text-slate-500">
                                    <Stars n={starsFor(s.score)} size={14} /> <b dir="ltr">{s.score}/10</b>
                                  </div>
                                )}
                              </>
                            ) : (
                              <div className="text-xs text-slate-400">{t('noSessions')}</div>
                            )}
                          </div>
                        </button>
                        <Btn className="!px-3" onClick={() => setRecordFor(l)} title={t('addSession')}>
                          ＋
                        </Btn>
                      </div>
                    </Card>
                  )
                })}
              </div>
            )}
            {learners && !q && <ExplorePanel steps={active.length === 0} />}
          </>
        )}
      </main>
      {profile && <TeamChat team={team} meId={profile.id} openWith={chatWith} onOpen={setChatWith} />}
      <Modal open={!!recordFor} onClose={() => { setRecordFor(null); load() }} title={`${t('lsStart')} · ${recordFor?.name ?? ''}`}>
        {recordFor && (
          <LiveSession
            learner={recordFor}
            onDone={() => {
              setRecordFor(null)
              load()
            }}
          />
        )}
      </Modal>
    </div>
  )
}

// ================= صفحة طالب واحد =================
export function TeacherStudent() {
  const { id } = useParams()
  const { t, lang } = useI18n()
  const { profile } = useAuth()
  const nav = useNavigate()
  const d = useLearnerData(id)
  const [tab, setTab] = useState<'journey' | 'mushaf' | 'stats' | 'sessions' | 'tajweed' | 'rewards' | 'notes'>('journey')
  const [gift, setGift] = useState<string | null>(null)
  const [giftBusy, setGiftBusy] = useState(false)
  const [form, setForm] = useState<Partial<Session> | null>(null)
  const [live, setLive] = useState<Kind | null>(null)
  const [fullLog, setFullLog] = useState(false)
  const [openSurah, setOpenSurah] = useState<number | null>(null)
  const [bulk, setBulk] = useState(false)
  const [hwEdit, setHwEdit] = useState<Homework | null>(null)
  const [family, setFamily] = useState<Profile | null>(null)

  useTourAction('teacher-student', (sub) => {
    if ((['journey', 'mushaf', 'stats', 'sessions', 'tajweed', 'rewards', 'notes'] as const).includes(sub as typeof tab)) {
      setTab(sub as typeof tab)
    }
  })

  useEffect(() => {
    if (d.learner)
      supabase
        .from('profiles')
        .select('*')
        .eq('id', d.learner.family_id)
        .maybeSingle()
        .then(({ data }) => setFamily((data as Profile) ?? null))
  }, [d.learner?.family_id])

  if (d.loading) return <Spinner />
  if (!d.learner) return <Empty>{t('error')}</Empty>
  const l = d.learner
  const rank = currentRank(d.sessions, d.homework.list)

  const toggleMemorized = async (n: number, memorized: boolean) => {
    if (memorized) await supabase.from('surah_status').delete().eq('learner_id', l.id).eq('surah', n)
    else await supabase.from('surah_status').upsert({ learner_id: l.id, surah: n, status: 'memorized', updated_at: new Date().toISOString() })
    d.reload()
  }

  const grown = isGrown(l)
  const rewards = grown ? { ...d.rewards, ready: false } : d.rewards

  return (
    <GrownContext.Provider value={grown}>
    <div className="min-h-screen bg-slate-50">
      <TopBar title={l.name} extra={<TourButton kind="teacher" studentId={l.id} />} />
      <main className="mx-auto max-w-4xl space-y-4 px-4 py-5">
        <button onClick={() => nav('/teacher')} className="text-sm text-indigo-600">
          ← {t('myStudents')}
        </button>
        {isDemo(l.id) && <DemoBar grown={grown} onReset={d.reload} />}
        <Card className="flex flex-wrap items-center gap-3">
          <Avatar id={learnerAvatar(l)} size={72} />
          <div className="min-w-0 flex-1">
            <div className="text-2xl font-extrabold">
              {l.name} {learnerAge(l) != null && <span className="text-sm font-semibold text-slate-500">({t('ageYears', { n: learnerAge(l)! })})</span>}
            </div>
            <div className="flex items-center gap-1 text-sm text-slate-500">
              {t('family')}: {family?.display_name}
              {family?.role === 'family' && !isDemo(l.id) && (profile?.role === 'owner' || family.requested_teacher_id === profile?.id) && (
                <PasswordResetButton userId={family.id} name={family.display_name} />
              )}
            </div>
            {rank && (
              <div className="text-sm text-indigo-700">
                📍 {surahName(rank.surah.n, lang)} – {t('ayah')} {rank.ayah}
              </div>
            )}
          </div>
          <div className="flex w-full flex-wrap gap-2 sm:w-auto">
            <Btn data-tour="ts-start" onClick={() => setLive('new')} className="flex-1 !py-3">
              ▶️ {t('lsStart')}
            </Btn>
            <Btn data-tour="ts-live" variant="soft" onClick={() => nav('/teacher/live')} className="!py-3 text-sm">
              🎥 {t('liveRoomTitle')}
            </Btn>
            <Btn variant="soft" onClick={() => setForm({})} className="!py-3 text-sm">
              ＋ {t('lsFree')}
            </Btn>
          </div>
        </Card>

        {d.homework.list.map((h) => (
          <HomeworkCard key={h.kind + h.surahs.join() + d.homework.ticks.length} hw={h} data={d.homework} onGrade={() => setLive(h.kind)} onEdit={() => setHwEdit(h)} />
        ))}
        {d.homework.ready ? (
          d.homework.list.length === 0 && (
            <Btn variant="soft" className="w-full !py-3" onClick={() => setLive('new')}>
              📌 {t('hwSet')}
            </Btn>
          )
        ) : (
          <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">{t('hwSetup')}</p>
        )}

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat label={t('surahsMemorized')} value={`${d.stats.memorized}`} />
          <Stat label={t('ayahsMemorized')} value={`${d.stats.ayahsMemorized}`} />
          <Stat label={t('avgScore')} value={d.stats.avg == null ? '—' : d.stats.avg.toFixed(1)} />
          <Stat label={t('sessionsCount')} value={`${d.stats.sessions}`} />
        </div>

        <div className="no-scrollbar flex gap-1 overflow-x-auto">
          {(['journey', 'mushaf', 'stats', 'sessions', 'tajweed', 'rewards', 'notes'] as const).map((k) => (
            <button
              key={k}
              data-tour={`ts-tab-${k}`}
              onClick={() => setTab(k)}
              className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-bold ${tab === k ? 'bg-indigo-600 text-white' : 'bg-white text-slate-600'}`}
            >
              {k === 'journey' ? '📚 ' + t('surahsTab') : k === 'mushaf' ? '📖 ' + t('mushaf') : k === 'stats' ? '📈 ' + t('statistics') : k === 'sessions' ? '📒 ' + t('bkBook') : k === 'tajweed' ? '🎧 ' + t('tajweed') : k === 'rewards' ? (grown ? '📜 ' + t('certificates') : '🎁 ' + t('rewardsAdult')) : `${t('notes')} (${d.notes.length})`}
            </button>
          ))}
        </div>

        {tab === 'journey' && (
          <>
            <Btn data-tour="ts-bulk" variant="success" className="w-full !py-3" onClick={() => setBulk(true)}>
              🏆 {t('bulkButton')}
            </Btn>
            <TeacherSurahs learner={l} progress={d.progress} onSurah={setOpenSurah} />
          </>
        )}
        {tab === 'mushaf' && (
          <Suspense fallback={<Spinner />}>
            <LearnerMushafMarks learnerId={l.id} canEdit />
          </Suspense>
        )}
        {tab === 'sessions' && (
          <button type="button" onClick={() => setFullLog(!fullLog)} className="text-sm font-bold text-indigo-600">
            {fullLog ? `← ${t('bkBook')}` : `${t('bkAllLog')} (${t('edit')}) ‹`}
          </button>
        )}
        {tab === 'sessions' && !fullLog && <CallHistory calls={d.calls} />}
        {tab === 'sessions' && !fullLog && <Book plans={d.plans} sessions={d.sessions} calls={d.calls} edit={{ learnerId: l.id, onSaved: d.reload }} />}
        {tab === 'sessions' && fullLog && (
          <SessionList
            sessions={d.sessions}
            plans={d.plans}
            onEdit={(s) => setForm(s)}
            onDeleteMany={async (ids) => {
              await supabase.from('sessions').delete().in('id', ids)
              d.reload()
            }}
          />
        )}
        {tab === 'stats' && <StudentStats sessions={d.sessions} certs={d.certs} />}
        {tab === 'tajweed' && <TajweedReport learnerId={l.id} rewards={rewards} onChange={d.reload} />}
        {tab === 'rewards' && (
          <div className="space-y-4">
            <h2 className="text-lg font-extrabold">📜 {t('certificates')}</h2>
            <CertificateList certs={d.certs} learner={l} teacher={d.teacher?.display_name} certName={d.rewards.certName} canEdit onSaved={d.reload} />
            {!grown && <h2 className="pt-2 text-lg font-extrabold">🎁 {t('stickers')}</h2>}
            {grown ? null : d.rewards.ready ? (
              <>
                <Card className="space-y-3">
                  <StickerPicker
                    rewards={d.rewards}
                    value={gift}
                    onChange={setGift}
                    givingWish={giftBusy}
                    onGiveWish={async () => {
                      if (!d.rewards.wish) return
                      setGiftBusy(true)
                      const error = await giveSticker(l.id, d.rewards.wish, d.rewards.wish)
                      setGiftBusy(false)
                      if (error) return alert(t('error'))
                      setGift(null)
                      d.reload()
                    }}
                  />
                  <Btn
                    className="w-full"
                    disabled={!gift || giftBusy}
                    onClick={async () => {
                      setGiftBusy(true)
                      const error = await giveSticker(l.id, gift!, d.rewards.wish)
                      setGiftBusy(false)
                      if (error) return alert(t('error'))
                      setGift(null)
                      d.reload()
                    }}
                  >
                    🎁 {t('stickerGiveNow')}
                  </Btn>
                </Card>
                <StickerAlbum learnerId={l.id} rewards={d.rewards} onChange={d.reload} />
              </>
            ) : (
              <Empty>{t('rewardsSetup')}</Empty>
            )}
          </div>
        )}
        {tab === 'notes' && <NotesThread learnerId={l.id} notes={d.notes} onChange={d.reload} />}
      </main>

      <Modal
        open={!!live}
        onClose={() => {
          setLive(null)
          d.reload()
        }}
        title={`${t('lsStart')} · ${l.name}`}
      >
        {live && (
          <LiveSession
            learner={l}
            initialTab={live}
            onDone={() => {
              setLive(null)
              d.reload()
            }}
          />
        )}
      </Modal>
      <Modal open={!!form} onClose={() => setForm(null)} title={form?.id ? t('editSession') : t('addSession')}>
        {form && (
          <SessionForm
            learner={l}
            initial={form}
            onDone={() => {
              setForm(null)
              d.reload()
            }}
          />
        )}
      </Modal>
      <Modal open={!!hwEdit} onClose={() => setHwEdit(null)} title={`${t('hwNext')} · ${l.name}`}>
        {hwEdit && (
          <EditHomework
            learner={l}
            hw={hwEdit}
            plans={d.plans}
            plansReady={d.plansReady}
            sessions={d.sessions}
            progress={d.progress}
            onDone={() => {
              setHwEdit(null)
              d.reload()
            }}
          />
        )}
      </Modal>
      <Modal open={bulk} onClose={() => setBulk(false)} title={`${t('bulkTitle')} · ${l.name}`}>
        <BulkSurahs
          learner={l}
          sessions={d.sessions}
          statuses={d.statuses}
          onDone={() => {
            setBulk(false)
            d.reload()
          }}
        />
      </Modal>
      <SurahSheet
        n={openSurah}
        progress={d.progress}
        sessions={d.sessions}
        onClose={() => setOpenSurah(null)}
        teacherActions={(n, p) => (
          <div className="flex gap-2">
            <Btn
              className="flex-1"
              onClick={() => {
                setOpenSurah(null)
                setForm({ surah: n, from_ayah: 1, to_ayah: undefined, kind: p.memorized ? 'review' : 'new' })
              }}
            >
              ＋ {t('addSession')}
            </Btn>
            <Btn variant={p.memorized ? 'danger' : 'success'} onClick={() => toggleMemorized(n, p.memorized)}>
              {p.memorized ? t('unmarkMemorized') : '🏆 ' + t('markMemorized')}
            </Btn>
          </div>
        )}
      />
    </div>
    </GrownContext.Provider>
  )
}

/** عرض مدمج للسور مقسمة بالأجزاء لصفحة المعلّم (بدلاً من خريطة رحلة الطفل) */
function TeacherSurahs({
  learner,
  progress,
  onSurah
}: {
  learner: Learner
  progress: ReturnType<typeof useLearnerData>['progress']
  onSurah: (n: number) => void
}) {
  const { t, lang } = useI18n()
  const groups = surahsByJuz(learner.direction)
  const [juz, setJuz] = useState(() => (groups.find((g) => g.surahs.some((s) => !progress.get(s.n)?.memorized)) ?? groups[0]).juz)
  const done = (g: (typeof groups)[number]) => g.surahs.filter((s) => progress.get(s.n)?.memorized).length
  const group = groups.find((g) => g.juz === juz) ?? groups[0]

  return (
    <div className="space-y-3">
      <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
        {groups.map((g) => {
          const d = done(g)
          const all = d === g.surahs.length
          return (
            <button
              key={g.juz}
              type="button"
              aria-pressed={g.juz === juz}
              onClick={() => setJuz(g.juz)}
              className={`shrink-0 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                g.juz === juz
                  ? 'border-indigo-600 bg-indigo-600 text-white'
                  : all
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border-slate-200 bg-white text-slate-600'
              }`}
            >
              <span>
                {t('juz')} {g.juz}
              </span>
              <span className="ms-1.5 opacity-80" dir="ltr">
                {d}/{g.surahs.length}
              </span>
            </button>
          )
        })}
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {group.surahs.map((s) => {
          const p = progress.get(s.n)
          const mem = Boolean(p?.memorized)
          const started = Boolean(p?.started)
          return (
            <button
              key={s.n}
              type="button"
              onClick={() => onSurah(s.n)}
              className={`flex items-center justify-between gap-2 rounded-2xl border px-3 py-2.5 text-start transition active:scale-[0.98] ${
                mem
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
                  : started
                    ? 'border-amber-200 bg-amber-50/70 text-slate-900'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
              }`}
            >
              <span className="min-w-0 truncate text-sm font-extrabold">{surahName(s.n, lang)}</span>
              <span className="shrink-0 text-xs font-bold" dir="ltr">
                {mem ? '✓' : started ? `${p!.covered}/${s.ayahs}` : `${s.ayahs}`}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

