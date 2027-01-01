import { Component, lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { channelId, supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { useI18n } from '../lib/i18n'
import { useLearnerData } from '../lib/data'
import { fetchMyTeachers } from '../lib/classroom'
import { canSendTo, useTeam, type Teammate } from '../lib/team'
import AddMate from '../components/AddMate'
import TeamChat from '../components/TeamChat'
import { dropWaiting, enterWaitingRoom, fetchLiveRooms, isStale, leaveLiveRoom, moveLearnerToRoom, pingWaiting, playChime, sweepWaiting, tickCall, type RoomRow } from '../lib/liveRoom'
import { itemKey, type BoardMsg, type Item, type LiveMark, type ScrollPos } from '../lib/mushaf'
import { closeNotification, signal, type SignalResult } from '../lib/push'
import type { Learner } from '../lib/types'
import { learnerAvatar } from '../lib/age'
import Avatar from '../components/Avatar'
import VideoCall from '../components/VideoCall'
import LiveSession from '../components/LiveSession'
import { HomeworkCard } from '../components/Homework'
import { Btn, Card, Empty, Modal, Spinner, TopBar } from '../components/ui'
import { TourButton } from '../components/Tour'

const Mushaf = lazy(() => import('../components/Mushaf'))
const SharedMushaf = lazy(() => import('../components/Mushaf').then((m) => ({ default: m.SharedMushaf })))

/** أي عطل في المصحف يفضل جواه، والمكالمة تكمّل عادي */
class Guard extends Component<{ onClose: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? <MushafFailed onClose={this.props.onClose} /> : this.props.children
  }
}
function MushafFailed({ onClose }: { onClose: () => void }) {
  const { t } = useI18n()
  return (
    <Card className="flex items-center gap-3 !p-3 text-sm font-semibold text-rose-700">
      <span className="flex-1">{t('mushafError')}</span>
      <Btn variant="soft" onClick={onClose}>
        {t('close')}
      </Btn>
    </Card>
  )
}

/** المدرس استدعى الطالب ولسه ما دخلش: يرن على أجهزته 3 مرات، وبعدها بزرار */
function Ringer({ learnerId }: { learnerId: string }) {
  const { t } = useI18n()
  const [res, setRes] = useState<SignalResult | null>(null)
  const ring = useCallback(async () => {
    const r = await signal('ring', learnerId)
    if (r !== 'limited') setRes(r)
  }, [learnerId])
  useEffect(() => {
    // أول رنة بعد لحظات: لو التطبيق مفتوح عنده هيدخل لوحده من غير إشعار
    const timers = [3000, 23000, 43000].map((ms) => setTimeout(ring, ms))
    return () => timers.forEach(clearTimeout)
  }, [ring])
  return (
    <div data-ringer className="flex w-full flex-wrap items-center gap-2 text-xs font-semibold text-amber-900">
      <span className="min-w-0 flex-1">{res && t(res === 'sent' ? 'ringSent' : res === 'off' ? 'ringOff' : 'ringError')}</span>
      <Btn variant="soft" className="!px-3 !py-1.5 text-xs" onClick={ring}>
        📞 {t('ringAgain')}
      </Btn>
    </div>
  )
}

/** من إمتى كل طالب متصل بالمكالمة، وتسجيل المدة في السجل كل نص دقيقة */
function useCallTime(ids: string) {
  const [since, setSince] = useState<Record<string, number>>({})
  const seen = useRef<Record<string, { from: number; last: number }>>({})
  useEffect(() => {
    if (!ids) return
    const list = ids.split(',')
    let live = true
    const beat = () => {
      for (const id of list) {
        const now = Date.now()
        const o = seen.current[id]
        // نفس مهلة قاعدة البيانات: قطع أقل من 3 دقايق ما يبدأش العد من الأول
        const mine = o && now - o.last < 180_000 ? { from: o.from, last: now } : { from: now, last: now }
        seen.current[id] = mine
        setSince((x) => (x[id] === mine.from ? x : { ...x, [id]: mine.from }))
        tickCall(id).then((secs) => {
          if (secs === null || !live) return
          const from = Date.now() - secs * 1000
          if (Math.abs(from - mine.from) < 2500) return
          seen.current[id] = { from, last: Date.now() }
          setSince((x) => ({ ...x, [id]: from }))
        })
      }
    }
    beat()
    const timer = setInterval(beat, 30_000)
    return () => {
      live = false
      clearInterval(timer)
      for (const id of list) {
        if (seen.current[id]) seen.current[id].last = Date.now()
        void tickCall(id)
      }
    }
  }, [ids])
  return since
}

/** الطالب في قاعة الانتظار: إشعار للمدرس حتى لو التطبيق مقفول عنده */
function NudgeButton({ learnerId }: { learnerId: string }) {
  const { t } = useI18n()
  const [res, setRes] = useState<SignalResult | 'busy' | null>(null)
  const nudge = async () => {
    setRes('busy')
    setRes(await signal('nudge', learnerId))
  }
  useEffect(() => {
    if (!res || res === 'busy') return
    const timer = setTimeout(() => setRes(null), res === 'sent' || res === 'limited' ? 60_000 : 8000)
    return () => clearTimeout(timer)
  }, [res])
  return (
    <div className="space-y-2">
      <Btn disabled={res !== null} onClick={nudge}>
        🔔 {t('nudgeTeacher')}
      </Btn>
      {res && res !== 'busy' && <p className="text-sm font-semibold text-slate-600">{t(res === 'sent' || res === 'limited' ? 'nudgeSent' : res === 'off' ? 'nudgeOff' : 'ringError')}</p>}
    </div>
  )
}

// ================= غرفة الحلقة للمدرس والمساعد (/teacher/live) =================
/** mini: المدرس في صفحة تانية، فمفيش ظاهر غير مربع المكالمة. الصفحة كلها فاضلة في مكانها عشان المكالمة ما تتقطعش */
export function TeacherClassroom({ mini = false, onClose, onExpand }: { mini?: boolean; onClose: () => void; onExpand: () => void }) {
  const { t } = useI18n()
  const { profile } = useAuth()
  const nav = useNavigate()

  const [learners, setLearners] = useState<Learner[] | null>(null)
  const [chatWith, setChatWith] = useState<string | null>(null)
  const [mushaf, setMushaf] = useState(false)
  /** اللي الطالب شايفه من المصحف، ولمين */
  const [share, setShare] = useState<{ to: string; at: Item } | null>(null)
  const live = useRef<((m: BoardMsg) => void) | null>(null)
  const [seen, setSeen] = useState('')
  const [roomsReady, setRoomsReady] = useState(true)
  const [allRooms, setRooms] = useState<RoomRow[]>([])
  const [loaded, setLoaded] = useState(false)
  const [grading, setGrading] = useState<Learner | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const prevWaitingIds = useRef<Set<string> | null>(null)
  /** الطلاب المتصلين بالمكالمة فعلاً، مش بس المدرس سمح لهم */
  const [online, setOnline] = useState<Set<string>>(new Set())
  const onlineRef = useRef(online)
  onlineRef.current = online

  const loadBase = useCallback(async () => {
    if (!profile) return
    const myT = await fetchMyTeachers(profile.id)
    const teacherIds = [profile.id, ...myT.map((x) => x.id)]
    const { data } = await supabase.from('learners').select('*').in('teacher_id', teacherIds).eq('status', 'active').order('name')
    setLearners((data as Learner[]) ?? [])
  }, [profile])

  useEffect(() => {
    loadBase()
  }, [loadBase])

  /** نفس الحساب بيكلّم الطالب من جهاز تاني */
  const [moved, setMoved] = useState(false)

  const learnerIds = useMemo(() => (learners ?? []).map((l) => l.id), [learners])
  const learnerMap = useMemo(() => new Map((learners ?? []).map((l) => [l.id, l])), [learners])
  const inside = useMemo(() => [...online].sort(), [online])
  const since = useCallTime(inside.join())
  const team = useTeam(profile?.id, { open: Boolean(profile) && !moved, away: moved, learners: inside })
  const teamMap = useMemo(() => new Map(team.members.map((m) => [m.id, m])), [team.members])

  const refreshRooms = useCallback(async () => {
    if (!learnerIds.length) return
    const res = await fetchLiveRooms(learnerIds)
    setRoomsReady(res.ready)
    setRooms(res.rows)
    setLoaded(true)
    // نغمة لطيفة لو طالب جديد دخل قاعة الانتظار
    const waitingNow = new Set(res.rows.filter((r) => r.status === 'waiting').map((r) => r.learner_id))
    if (prevWaitingIds.current !== null) {
      for (const id of waitingNow) {
        if (!prevWaitingIds.current.has(id)) {
          playChime()
          break
        }
      }
    }
    prevWaitingIds.current = waitingNow
  }, [learnerIds])

  useEffect(() => {
    if (!learnerIds.length) return
    refreshRooms()
    const ch = supabase
      .channel(`murtaqi-teacher-rooms-${channelId()}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'learner_rooms' }, () => refreshRooms())
      .subscribe()
    const timer = setInterval(refreshRooms, 5000)
    sweepWaiting()
    const sweep = setInterval(sweepWaiting, 20_000)
    return () => {
      clearInterval(timer)
      clearInterval(sweep)
      supabase.removeChannel(ch)
    }
  }, [learnerIds, refreshRooms])

  const onPeers = (ids: string[]) => {
    const next = new Set(ids.filter((x) => x.startsWith('l:')).map((x) => x.slice(2)))
    if ([...next].some((x) => !onlineRef.current.has(x))) playChime()
    setOnline(next)
  }

  const hasAdmitted = Boolean(profile && allRooms.some((r) => r.status === 'in_room' && r.host_id === profile.id && (online.has(r.learner_id) || !isStale(r))))
  useEffect(() => {
    if (!hasAdmitted && online.size > 0) setOnline(new Set())
  }, [hasAdmitted, online.size])

  const callOn = hasAdmitted || online.size > 0
  const alone = online.size === 0
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  // المربع الصغير بيختفي لما الحلقة تخلص، أو لو المدرس لوحده 5 دقايق (عشان دقايق المكالمات)
  useEffect(() => {
    if (!mini || (!loaded && learnerIds.length)) return
    if (!callOn) return closeRef.current()
    if (!alone) return
    const timer = setTimeout(() => closeRef.current(), 5 * 60_000)
    return () => clearTimeout(timer)
  }, [mini, loaded, learnerIds.length, callOn, alone])

  if (!profile || !learners) return mini ? null : <Spinner />

  const leave = () => {
    onClose()
    nav('/teacher')
  }
  const rooms = allRooms.filter((r) => online.has(r.learner_id) || !isStale(r))
  // اللي مستنيني أنا الأول، وبعدين اللي مستنيين المدرس اللي بساعده
  const waiting = rooms
    .filter((r) => r.status === 'waiting' && (r.host_id === profile.id || r.host_id === learnerMap.get(r.learner_id)?.teacher_id))
    .sort((a, b) => Number(b.host_id === profile.id) - Number(a.host_id === profile.id))
  const inMyRoom = rooms.filter((r) => r.status === 'in_room' && r.host_id === profile.id)
  const withAssistants = rooms.filter((r) => r.host_id !== profile.id && !waiting.includes(r))
  const activeIds = new Set(rooms.map((r) => r.learner_id))
  const idleLearners = learners.filter((l) => !activeIds.has(l.id))
  const inCall = inMyRoom.filter((r) => online.has(r.learner_id))
  const invited = inMyRoom.filter((r) => !online.has(r.learner_id))
  const currentRow = inCall[0] ?? invited[0]
  const currentStudent = currentRow ? learnerMap.get(currentRow.learner_id) ?? null : null
  // المشاركة لطالب بعينه: لو دخل غيره أو المصحف اتقفل بتقف لوحدها
  const shared = mushaf && share && share.to === currentStudent?.id ? share.at : null
  const closeMushaf = () => {
    setMushaf(false)
    setShare(null)
  }
  const invitedNames = invited.map((r) => learnerMap.get(r.learner_id)?.name).filter(Boolean).join('، ')

  const admit = async (learnerId: string, hostId: string, status: 'in_room' | 'waiting' = 'in_room') => {
    setBusyId(learnerId)
    if (await moveLearnerToRoom(learnerId, hostId, status)) alert(t('notSaved'))
    await refreshRooms()
    setBusyId(null)
  }

  /** لو معاه طالب، الجديد يستنى في قاعة انتظاره بدل ما يدخل عليهم فجأة */
  const sendTo = (l: Learner, m: Teammate) => admit(l.id, m.id, m.busy > 0 ? 'waiting' : 'in_room')
  const targets = (l: Learner) => team.members.filter((m) => canSendTo(l, m, profile.id))
  const canSend = (m: Teammate) => !team.ready || m.live
  const statusOf = (m: Teammate) => {
    if (!team.ready) return ''
    if (!m.live) return `⚪ ${t('teamOff')}`
    if (!m.busy) return `🟢 ${t('teamFree')}`
    const names = m.learners.map((x) => learnerMap.get(x)?.name).filter(Boolean).join('، ')
    return `🟡 ${names ? t('teamWith', { name: names }) : t('teamBusy')}`
  }

  const removeMate = async (m: Teammate) => {
    if (!confirm(t('mateRemove', { name: m.display_name }))) return
    const { error } = await supabase.from('teacher_assistants').delete().eq('teacher_id', profile.id).eq('assistant_id', m.id)
    if (error) return alert(t('notSaved'))
    team.refresh()
  }

  const endWith = async (learnerId: string) => {
    setBusyId(learnerId)
    if (await leaveLiveRoom(learnerId)) alert(t('notSaved'))
    if (grading?.id === learnerId) setGrading(null)
    await refreshRooms()
    setBusyId(null)
  }

  return (
    <div className={mini ? '' : 'min-h-screen bg-slate-50 pb-24'}>
      {!mini && <TopBar title={t('liveRoomTitle')} extra={<TourButton kind="teacher" />} />}
      <main className={mini ? '' : 'mx-auto max-w-6xl space-y-4 px-4 py-4'}>
        <div className={mini ? 'hidden' : 'flex flex-wrap items-center justify-between gap-2'}>
          <button onClick={() => nav('/teacher')} className="text-start text-sm font-bold text-indigo-600">
            ← {t('myStudents')}
            {inMyRoom.length > 0 && !moved && <span className="ms-1 font-semibold text-emerald-700">({t('callStaysOn')})</span>}
          </button>
          <div className="flex items-center gap-2 text-xs font-bold text-slate-600">
            <span className="rounded-full bg-amber-100 px-2.5 py-1 text-amber-900">⏳ {t('liveWaiting')}: {waiting.length}</span>
            <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-emerald-900">🎙️ {t('liveInRoom')}: {inCall.length}</span>
          </div>
        </div>

        {!roomsReady && !mini && <p className="rounded-2xl bg-amber-50 p-3 text-sm font-semibold text-amber-900">{t('liveSqlSetup')}</p>}

        <div className={mini ? '' : `grid gap-4 ${mushaf ? '' : 'lg:grid-cols-[1fr_340px]'}`}>
          {/* العمود الرئيسي: المكالمة */}
          <div className={mini ? '' : 'min-w-0 space-y-3'}>
            {/* المكالمة بتفتح بس لما يكون فيه طالب في الغرفة، عشان ما تستهلكش دقايق في الانتظار */}
            <div data-tour="tl-call" className={mushaf && !mini ? 'grid items-start gap-3 md:landscape:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:grid-cols-2' : ''}>
            {inMyRoom.length > 0 ? (
            <VideoCall
              compact={mushaf}
              hostId={profile.id}
              canAlert
              onPeers={onPeers}
              onMoved={setMoved}
              since={(currentStudent && inCall.length && since[currentStudent.id]) || null}
              mini={mini}
              onExpand={onExpand}
              share={shared}
              live={live}
              onShareSeen={setSeen}
              emptyLabel={invitedNames ? t('liveInvited', { name: invitedNames }) : waiting.length ? t('liveAdmitPrompt') : t('liveRoomEmpty')}
              banner={
                currentStudent && (
                  <span className={`rounded-full px-2.5 py-0.5 font-bold ${inCall.length ? 'bg-indigo-500/30 text-indigo-100' : 'bg-amber-400/25 text-amber-100'}`}>
                    {inCall.length ? `👤 ${currentStudent.name}` : `⏳ ${t('liveInvited', { name: currentStudent.name })}`}
                  </span>
                )
              }
              extraControls={
                <>
                  <button
                    type="button"
                    aria-pressed={mushaf}
                    onClick={() => (mushaf ? closeMushaf() : setMushaf(true))}
                    className={`flex items-center gap-1 font-extrabold active:scale-95 ${mushaf ? 'h-9 rounded-xl bg-white px-2.5 text-xs text-slate-900' : 'h-11 rounded-2xl bg-emerald-600 px-3.5 text-sm text-white hover:bg-emerald-500'}`}
                  >
                    <span>📖</span>
                    <span>{t('mushaf')}</span>
                  </button>
                {currentStudent && (
                  <>
                    <button
                      type="button"
                      onClick={() => setGrading(currentStudent)}
                      className={`flex items-center gap-1 bg-indigo-600 font-extrabold text-white hover:bg-indigo-500 active:scale-95 ${mushaf ? 'h-9 rounded-xl px-2.5 text-xs' : 'h-11 rounded-2xl px-3.5 text-sm'}`}
                    >
                      <span>📝</span>
                      <span>{t('liveGradeNow')}</span>
                    </button>
                    {targets(currentStudent).map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        disabled={busyId === currentStudent.id || !canSend(a)}
                        title={statusOf(a)}
                        onClick={() => sendTo(currentStudent, a)}
                        className={`flex items-center gap-1 bg-teal-600 font-extrabold text-white hover:bg-teal-500 active:scale-95 disabled:opacity-50 ${mushaf ? 'h-9 rounded-xl px-2.5 text-xs' : 'h-11 rounded-2xl px-3.5 text-sm'}`}
                      >
                        <span>🔄</span>
                        <span>{t('liveSendTo', { name: a.display_name })}</span>
                      </button>
                    ))}
                  </>
                )}
                </>
              }
              onLeave={leave}
            />
            ) : mini ? null : (
              <div className={`relative flex flex-col overflow-hidden rounded-3xl bg-slate-900 text-white shadow-lg ${mushaf ? 'md:landscape:h-[78dvh] md:landscape:min-h-[320px] lg:h-[78dvh] lg:min-h-[340px]' : 'min-h-[320px] sm:min-h-[380px]'}`}>
                <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-950/60 px-4 py-2.5 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-slate-400" />
                    <span className="font-bold text-slate-200">{t('liveStandbyTitle')}</span>
                  </div>
                </div>
                <div className="flex flex-1 flex-col items-center justify-center gap-2 px-6 py-10 text-center text-slate-300">
                  <div className="text-4xl">🎥</div>
                  <div className="text-base font-extrabold text-white">{waiting.length ? t('liveAdmitPrompt') : t('liveRoomEmpty')}</div>
                  <p className="max-w-sm text-xs leading-5 text-slate-400">{t('liveStandbyDesc')}</p>
                </div>
                <div className={`flex flex-wrap items-center justify-center bg-slate-950/75 ${mushaf ? 'gap-1.5 px-2 py-2' : 'gap-2 px-3 py-3'}`}>
                  <button
                    type="button"
                    aria-pressed={mushaf}
                    onClick={() => (mushaf ? closeMushaf() : setMushaf(true))}
                    className={`flex items-center gap-1 font-extrabold active:scale-95 ${mushaf ? 'h-9 rounded-xl bg-white px-2.5 text-xs text-slate-900' : 'h-11 rounded-2xl bg-emerald-600 px-3.5 text-sm text-white hover:bg-emerald-500'}`}
                  >
                    <span>📖</span>
                    <span>{t('mushaf')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={leave}
                    className={`flex items-center gap-1 bg-rose-600 font-extrabold text-white hover:bg-rose-700 active:scale-95 ${mushaf ? 'h-9 rounded-xl px-2.5 text-xs' : 'h-11 rounded-2xl px-4 text-sm'}`}
                  >
                    <span>🚪</span>
                    <span>{t('liveLeave')}</span>
                  </button>
                </div>
              </div>
            )}
            {mushaf && (
              <div className={mini ? 'hidden' : 'min-w-0'}>
              <Guard onClose={closeMushaf}>
                <Suspense fallback={<Spinner />}>
                  <Mushaf learner={currentStudent} first={currentStudent && currentStudent.teacher_id !== profile.id ? 'review' : 'new'} canShare={inCall.length > 0}
                    shared={shared}
                    seen={seen}
                    onShare={(at) => {
                      setSeen('')
                      setShare(at && currentStudent ? { to: currentStudent.id, at } : null)
                    }}
                    onLive={(m) => live.current?.(m)}
                    onClose={closeMushaf}
                  />
                </Suspense>
              </Guard>
              </div>
            )}
            </div>

            {/* طلاب في غرفتك حالياً مع أزرار تحكم سريعة */}
            {inMyRoom.length > 0 && !mini && !moved && (
              <Card className="space-y-2 !p-3">
                {inCall.length > 0 && <div className="text-xs font-extrabold text-emerald-700">🎙️ {t('liveInMyRoom')}</div>}
                {inMyRoom.map((r) => {
                  const l = learnerMap.get(r.learner_id)
                  if (!l) return null
                  const here = online.has(l.id)
                  return (
                    <div key={l.id} data-room={l.id} className={`flex flex-wrap items-center gap-2 rounded-2xl p-2.5 ${here ? 'bg-emerald-50/70' : 'bg-amber-50'}`}>
                      <Avatar id={learnerAvatar(l)} size={38} />
                      <div className="min-w-0 flex-1">
                        <div className="font-extrabold">{l.name}</div>
                        <div className={`text-xs font-semibold ${here ? 'text-emerald-700' : 'text-amber-800'}`}>{here ? `🟢 ${t('liveHere')}` : `⏳ ${t('liveNotHere')}`}</div>
                      </div>
                      <Btn variant="soft" className="!px-3 !py-1.5 text-xs" onClick={() => setGrading(l)}>
                        📝 {t('liveGradeNow')}
                      </Btn>
                      {targets(l).map((a) => (
                        <Btn key={a.id} variant="soft" className="!bg-teal-50 !px-3 !py-1.5 text-xs !text-teal-800" disabled={busyId === l.id || !canSend(a)} onClick={() => sendTo(l, a)}>
                          🔄 {a.display_name}
                        </Btn>
                      ))}
                      <Btn variant="danger" className="!px-3 !py-1.5 text-xs" disabled={busyId === l.id} onClick={() => endWith(l.id)}>
                        {t(here ? 'liveEndForStudent' : 'liveCancelInvite')}
                      </Btn>
                      {!here && <Ringer key={r.updated_at} learnerId={l.id} />}
                    </div>
                  )
                })}
              </Card>
            )}
          </div>

          {/* العمود الجانبي: قاعة الانتظار + غرفة المساعد + باقي الطلاب */}
          {!mini && <div className="space-y-3">
            <div data-tour="tl-team">
            <Card className="space-y-2 !p-3">
                <h2 className="font-extrabold text-slate-800">👥 {t('teamTitle')}</h2>
                {!team.members.length && <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-600">{t('mateEmpty')}</p>}
                {!team.ready && <p className="rounded-xl bg-amber-50 p-2 text-xs text-amber-900">{t('teamSetup')}</p>}
                {team.members.map((m) => (
                  <div key={m.id} data-mate={m.id} className="space-y-1.5 rounded-xl bg-slate-50 p-2.5">
                    <div className="flex items-center gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-extrabold">{m.display_name}</div>
                        {team.ready && <div className="text-xs text-slate-600">{statusOf(m)}</div>}
                      </div>
                      {team.ready && (
                        <button type="button" onClick={() => setChatWith(m.id)} className="relative rounded-xl bg-white px-3 py-1.5 text-sm font-bold text-slate-700 ring-1 ring-slate-200">
                          💬 {t('chatTitle')}
                          {!!team.unread[m.id] && <span className="ms-1 rounded-full bg-rose-600 px-1.5 text-xs text-white">{team.unread[m.id]}</span>}
                        </button>
                      )}
                      {m.my_assistant && (
                        <button type="button" onClick={() => removeMate(m)} aria-label={`${t('removeAssistant')} ${m.display_name}`} title={t('removeAssistant')} className="px-1 font-bold text-slate-400 hover:text-rose-600">
                          ✕
                        </button>
                      )}
                    </div>
                    {currentStudent && inMyRoom.length > 0 && canSendTo(currentStudent, m, profile.id) && (
                      <Btn className="w-full !bg-teal-600 !py-1.5 text-sm !text-white" disabled={busyId === currentStudent.id || !canSend(m)} onClick={() => sendTo(currentStudent, m)}>
                        🔄 {t(m.busy > 0 ? 'teamSendQueue' : 'teamSend', { name: currentStudent.name })}
                      </Btn>
                    )}
                  </div>
                ))}
                <AddMate meId={profile.id} have={team.members.filter((m) => m.my_assistant).map((m) => m.id)} onAdded={team.refresh} />
            </Card>
            </div>
            <div data-tour="tl-wait">
            <Card className="space-y-2.5 !p-3">
              <div className="flex items-center justify-between">
                <h2 className="font-extrabold text-amber-900">⏳ {t('liveWaiting')} ({waiting.length})</h2>
              </div>
              {waiting.length === 0 ? (
                <p className="rounded-xl bg-slate-50 p-3 text-center text-xs text-slate-500">{t('liveNoWaiting')}</p>
              ) : (
                <div className="space-y-2">
                  {waiting.map((r) => {
                    const l = learnerMap.get(r.learner_id)
                    if (!l) return null
                    return (
                      <div key={l.id} className="space-y-2 rounded-2xl border border-amber-200 bg-amber-50/70 p-2.5">
                        <div className="flex items-center gap-2.5">
                          <Avatar id={learnerAvatar(l)} size={40} />
                          <div className="min-w-0 flex-1">
                            <div className="truncate font-extrabold">{l.name}</div>
                            <div className="text-[11px] text-amber-800">{r.host_id === profile.id || !teamMap.has(r.host_id) ? t('liveWaitingStatus') : t('teamWaitingFor', { name: teamMap.get(r.host_id)!.display_name })}</div>
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          <Btn variant="success" className="flex-1 !py-1.5 text-xs" disabled={busyId === l.id} onClick={() => admit(l.id, profile.id)}>
                            ▶ {t('liveAdmitMe')}
                          </Btn>
                          {targets(l).filter((a) => a.id !== r.host_id).map((a) => (
                            <Btn key={a.id} variant="soft" className="!bg-teal-50 !px-2.5 !py-1.5 text-xs !text-teal-800" disabled={busyId === l.id || !canSend(a)} onClick={() => sendTo(l, a)}>
                              🔄 {a.display_name}
                            </Btn>
                          ))}
                          <Btn variant="danger" className="!px-2.5 !py-1.5 text-xs" disabled={busyId === l.id} onClick={() => endWith(l.id)}>
                            {t('waitNotNow')}
                          </Btn>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </Card>
            </div>

            {withAssistants.length > 0 && (
              <Card className="space-y-2 !p-3">
                <h2 className="font-extrabold text-teal-900">👥 {t('liveWithAssistants')} ({withAssistants.length})</h2>
                {withAssistants.map((r) => {
                  const l = learnerMap.get(r.learner_id)
                  const host = teamMap.get(r.host_id)
                  const there = host?.learners.includes(r.learner_id)
                  if (!l) return null
                  return (
                    <div key={l.id} className="flex items-center gap-2 rounded-xl bg-teal-50/70 p-2">
                      <Avatar id={learnerAvatar(l)} size={34} />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-bold">{l.name}</div>
                        <div className="truncate text-[11px] text-teal-800">{host ? t('roomOf', { name: host.display_name }) : t('withAssistant')}</div>
                        {team.ready && <div className={`text-[11px] font-semibold ${there ? 'text-emerald-700' : 'text-amber-800'}`}>{there ? `🟢 ${t('liveHere')}` : r.status === 'waiting' ? `⏳ ${t('teamQueued')}` : `⏳ ${t('teamMoving')}`}</div>}
                      </div>
                      <Btn variant="soft" className="!px-2 !py-1 text-xs" disabled={busyId === l.id} onClick={() => admit(l.id, profile.id)}>
                        ↩ {t('roomMe')}
                      </Btn>
                      <button type="button" onClick={() => endWith(l.id)} className="px-1.5 text-xs font-bold text-rose-600">
                        ✕
                      </button>
                    </div>
                  )
                })}
              </Card>
            )}

            {idleLearners.length > 0 && (
              <details className="rounded-2xl border border-slate-100 bg-white p-3 shadow-sm">
                <summary className="cursor-pointer list-none text-sm font-extrabold text-slate-700">
                  📋 {t('liveOtherStudents')} ({idleLearners.length})
                </summary>
                <div className="mt-2 max-h-60 space-y-1.5 overflow-y-auto">
                  {idleLearners.map((l) => (
                    <div key={l.id} className="flex items-center gap-2 rounded-xl bg-slate-50 p-2">
                      <Avatar id={learnerAvatar(l)} size={32} />
                      <span className="min-w-0 flex-1 truncate text-sm font-bold">{l.name}</span>
                      <Btn variant="soft" className="!px-2.5 !py-1 text-xs" disabled={busyId === l.id} onClick={() => admit(l.id, profile.id)}>
                        📞 {t('liveInvite')}
                      </Btn>
                    </div>
                  ))}
                </div>
              </details>
            )}
          </div>}
        </div>
      </main>

      {/* التسميع وتسجيل الدرجات من غير ما تقفل المكالمة */}
      <Modal open={!!grading && !mini} onClose={() => setGrading(null)} title={`📝 ${t('lsStart')} · ${grading?.name ?? ''}`}>
        {grading && <LiveSession learner={grading} initialTab={grading.teacher_id === profile.id ? 'new' : 'review'} onDone={() => setGrading(null)} />}
      </Modal>
      {!mini && <TeamChat team={team} meId={profile.id} openWith={chatWith} onOpen={setChatWith} />}
    </div>
  )
}

// ================= غرفة الحلقة للطالب (/kid/:id/live) =================
export function StudentClassroom() {
  const { id } = useParams()
  const { t } = useI18n()
  const nav = useNavigate()
  const d = useLearnerData(id)

  const [room, setRoom] = useState<RoomRow | null>(null)
  const [hostName, setHostName] = useState<string>('')
  const [joinedOnce, setJoinedOnce] = useState(false)
  const [ended, setEnded] = useState(false)
  const [setupErr, setSetupErr] = useState(false)
  /** المدرس قال «ليس الآن» */
  const [declined, setDeclined] = useState(false)
  /** كان ليا طلب دخول، وآخر مرة الصفحة كانت صاحية */
  const wait = useRef({ had: false, awake: Date.now(), pinged: 0, leaving: false, away: false, gone: Promise.resolve() })
  const enteredRef = useRef(false)
  const [board, setBoard] = useState<Item | null>(null)
  const [boardReady, setBoardReady] = useState<string | null>(null)
  const [boardScroll, setBoardScroll] = useState<ScrollPos | null>(null)
  const [boardMarks, setBoardMarks] = useState<LiveMark[]>([])
  const inRoomWith = room?.status === 'in_room' ? room.host_id : null
  useEffect(() => {
    setBoard(null)
    setBoardScroll(null)
    setBoardMarks([])
  }, [inRoomWith])

  const l = d.learner
  useEffect(() => {
    if (id && inRoomWith) void closeNotification(`call-${id}`)
  }, [id, inRoomWith])

  const fetchMyRoom = useCallback(async () => {
    if (!id) return
    const res = await fetchLiveRooms([id])
    if (!res.ready) {
      setSetupErr(true)
      return
    }
    const row = res.rows[0] ?? null
    const w = wait.current
    if (w.leaving) return
    // الطلب وصل بعد ما الشاشة اتقفلت
    if (document.hidden && row?.status === 'waiting') return dropRef.current()
    if (w.away) return
    const asleep = Date.now() - w.awake > 60_000
    w.awake = Date.now()
    if (!row && !joinedOnce && w.had) {
      w.had = false
      // الموبايل كان مقفول فالطلب اتشال لوحده: نرجّعه. غير كده يبقى المدرس هو اللي شاله
      if (asleep) return void askRef.current()
      setDeclined(true)
    }
    if (row?.status === 'waiting') {
      w.had = true
      setDeclined(false)
      if (Date.now() - w.pinged > 20_000) {
        w.pinged = Date.now()
        void pingWaiting(id)
      }
    }
    setRoom(row)
    if (row?.status === 'in_room') {
      w.had = false
      setJoinedOnce(true)
      setEnded(false)
    } else if (!row && joinedOnce) {
      setEnded(true)
    }
  }, [id, joinedOnce])

  const askRef = useRef(async () => {})
  const askIn = async () => {
    if (!l?.teacher_id) return
    setDeclined(false)
    if (await enterWaitingRoom(l.id, l.teacher_id)) setSetupErr(true)
    else await fetchMyRoom()
  }
  askRef.current = askIn

  // قفل الموبايل أو راح لتطبيق تاني أو ساب الصفحة: الطلب يتشال من عند المدرس في لحظتها، ويرجع لما يرجع
  const dropRef = useRef(() => {})
  dropRef.current = () => {
    // اللي في طابور المساعد بيفضل مكانه: الأسرة ما تقدرش ترجّعه هناك
    if (!l?.teacher_id || (room && room.host_id !== l.teacher_id)) return
    const w = wait.current
    w.away = true
    w.had = false
    w.gone = dropWaiting(l.id, l.teacher_id)
  }
  const backRef = useRef(async () => {})
  backRef.current = async () => {
    const w = wait.current
    if (!w.away) return
    await w.gone
    const res = l && (await fetchLiveRooms([l.id]))
    if (document.hidden || w.leaving) return
    w.away = false
    w.awake = Date.now()
    if (res?.ready && !res.rows[0]) await askIn()
    else await fetchMyRoom()
  }
  useEffect(() => {
    const flip = () => {
      if (!document.hidden) void backRef.current()
      else if (wait.current.had) dropRef.current()
    }
    const close = () => {
      if (wait.current.had) dropRef.current()
    }
    // iOS بيرجّع الصفحة من الذاكرة من غير ما يفتحها من جديد
    const show = () => void backRef.current()
    document.addEventListener('visibilitychange', flip)
    window.addEventListener('pagehide', close)
    window.addEventListener('pageshow', show)
    return () => {
      document.removeEventListener('visibilitychange', flip)
      window.removeEventListener('pagehide', close)
      window.removeEventListener('pageshow', show)
      if (!wait.current.leaving) close()
    }
  }, [])

  // الدخول التلقائي لقاعة الانتظار أول ما الطالب يفتح الصفحة
  useEffect(() => {
    if (!l || !l.teacher_id || enteredRef.current) return
    enteredRef.current = true
    ;(async () => {
      const res = await fetchLiveRooms([l.id])
      if (!res.ready) return setSetupErr(true)
      const existing = res.rows[0] && !isStale(res.rows[0]) ? res.rows[0] : null
      if (existing) {
        setRoom(existing)
        wait.current.had = existing.status === 'waiting'
        if (existing.status === 'in_room') setJoinedOnce(true)
      } else {
        const err = await enterWaitingRoom(l.id, l.teacher_id!)
        if (err) setSetupErr(true)
        else await fetchMyRoom()
      }
    })()
  }, [l, fetchMyRoom])

  // الاستماع اللحظي لنقل الغرفة (من انتظار -> المدرس -> المساعد)
  useEffect(() => {
    if (!id) return
    const ch = supabase
      .channel(`murtaqi-student-room-${id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'learner_rooms', filter: `learner_id=eq.${id}` }, () => fetchMyRoom())
      .subscribe()
    const timer = setInterval(fetchMyRoom, 4000)
    return () => {
      clearInterval(timer)
      supabase.removeChannel(ch)
    }
  }, [id, fetchMyRoom])

  // اسم المدرس أو المساعد اللي الطالب معاه حالياً
  useEffect(() => {
    if (!room?.host_id) return
    if (d.teacher && room.host_id === d.teacher.id) {
      setHostName(d.teacher.display_name)
      return
    }
    supabase
      .from('profiles')
      .select('display_name')
      .eq('id', room.host_id)
      .maybeSingle()
      .then(({ data }) => setHostName((data as { display_name?: string } | null)?.display_name ?? ''))
  }, [room?.host_id, d.teacher])

  const exit = async () => {
    wait.current.leaving = true
    if (l) await leaveLiveRoom(l.id)
    nav(`/kid/${id}`)
  }

  if (d.loading) return <Spinner />
  if (!l) return <Empty>{t('error')}</Empty>

  const withAssistant = Boolean(room && l.teacher_id && room.host_id !== l.teacher_id)

  return (
    <div className="min-h-screen bg-slate-50 pb-10">
      <header className="bg-indigo-700 px-4 py-3 text-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Avatar id={learnerAvatar(l)} size={40} />
            <div>
              <div className="font-extrabold">{l.name}</div>
              <div className="text-xs text-indigo-200">{t('liveRoomTitle')}</div>
            </div>
          </div>
          <button type="button" onClick={exit} className="rounded-xl bg-white/15 px-3 py-1.5 text-sm font-bold hover:bg-white/25">
            🚪 {t('liveLeave')}
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-4 px-4 pt-5">
        {setupErr ? (
          <Card className="space-y-3 text-center">
            <div className="text-4xl">⚙️</div>
            <p className="text-sm text-amber-800">{t('liveSqlSetup')}</p>
            <Btn variant="soft" onClick={exit}>
              ↩ {t('back')}
            </Btn>
          </Card>
        ) : ended ? (
          <Card className="space-y-3 py-8 text-center">
            <div className="text-5xl">🎉</div>
            <h2 className="text-xl font-extrabold text-emerald-800">{t('liveEndedTitle')}</h2>
            <p className="text-sm text-slate-600">{t('liveEndedDesc')}</p>
            <div className="flex flex-wrap justify-center gap-2">
              <Btn onClick={() => nav(`/kid/${id}?tab=review`)}>{t('mushafReview')}</Btn>
              <Btn variant="soft" onClick={() => nav(`/kid/${id}`)}>
                ↩ {t('back')}
              </Btn>
            </div>
          </Card>
        ) : declined ? (
          <Card className="space-y-3 py-8 text-center">
            <h2 className="text-xl font-extrabold text-indigo-950">{t('waitBusyTitle')}</h2>
            <p className="mx-auto max-w-md text-sm leading-6 text-slate-600">{t('waitBusyDesc')}</p>
            <div className="flex flex-wrap justify-center gap-2">
              <Btn onClick={askIn}>{t('waitAskAgain')}</Btn>
              <Btn variant="soft" onClick={exit}>
                ↩ {t('back')}
              </Btn>
            </div>
          </Card>
        ) : room?.status === 'in_room' ? (
          <div className="space-y-3">
            {withAssistant && (
              <div className="rounded-2xl bg-teal-50 px-4 py-2.5 text-center text-sm font-extrabold text-teal-900">
                🔄 {t('liveWithHost', { name: hostName || t('withAssistant') })}
              </div>
            )}
            <VideoCall
              key={room.host_id}
              hostId={room.host_id}
              learnerId={l.id}
              emptyLabel={t('liveWaitingTeacherJoin')}
              onShared={(at) => {
                setBoardReady(null)
                setBoardScroll(null)
                setBoardMarks([])
                setBoard(at)
              }}
              onSharedScroll={setBoardScroll}
              onSharedMark={(m) => setBoardMarks((o) => [...o, m])}
              boardReady={board ? boardReady : null}
              board={
                board && (
                  <Guard key={itemKey(board)} onClose={() => setBoard(null)}>
                    <Suspense fallback={<Spinner />}>
                      <SharedMushaf at={board} learnerId={l.id} followPos={boardScroll} live={boardMarks} onShown={setBoardReady} />
                    </Suspense>
                  </Guard>
                )
              }
              banner={
                <span className={`rounded-full px-2.5 py-0.5 font-bold ${withAssistant ? 'bg-teal-500/30 text-teal-100' : 'bg-indigo-500/30 text-indigo-100'}`}>
                  {withAssistant ? `👥 ${hostName || t('withAssistant')}` : `👨‍🏫 ${hostName || t('teacherLabel')}`}
                </span>
              }
              onLeave={exit}
            />
          </div>
        ) : (
          <div className="space-y-4">
            <Card className="space-y-3 py-8 text-center">
              <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-indigo-50 text-4xl animate-pulse">
                ⏳
              </div>
              <h2 className="text-xl font-extrabold text-indigo-950">{t('liveWaitingTitle', { name: l.name })}</h2>
              <p className="mx-auto max-w-md text-sm leading-6 text-slate-600">{withAssistant ? t('teamKidQueue', { name: hostName || t('withAssistant') }) : t('liveWaitingDesc')}</p>
              <NudgeButton learnerId={l.id} />
              <Btn variant="danger" onClick={exit}>
                {t('waitCancel')}
              </Btn>
            </Card>
            {d.homework.list.map((h) => (
              <HomeworkCard key={h.kind + h.surahs.join()} hw={h} data={d.homework} canTick onChange={d.reload} />
            ))}
          </div>
        )}
      </main>
    </div>
  )
}
