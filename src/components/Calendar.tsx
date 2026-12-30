import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { APP_NAME, useI18n, type Lang, localeOf } from '../lib/i18n'
import type { Learner } from '../lib/types'
import { downloadIcs, fetchAppointments, fetchNextAppointment, isTimeTbd, stripTbd, type Appointment } from '../lib/classroom'
import type { Help } from '../lib/helpers'
import { AskHelp, HelpBadges, HelpForAppointment, ShareCalendar, type Mate } from './Helpers'
import { useProposals } from '../lib/proposals'
import { TeacherProposals } from './StudentCalendar'
import { Btn, Card, Empty, Field, Modal, Spinner } from './ui'

type CalView = 'month' | 'week' | 'schedule'

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate())
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
const localDateStr = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const localTimeStr = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`

/** بداية الأسبوع: السبت للعربي، والأحد للإنجليزي، والاتنين للفنلندي */
function startOfWeek(d: Date, lang: Lang) {
  const s = startOfDay(d)
  const weekStartDow = { ar: 6, en: 0, fi: 1 }[lang]
  const diff = (s.getDay() - weekStartDow + 7) % 7
  return addDays(s, -diff)
}

function formatTime(iso: string, lang: Lang) {
  return new Date(iso).toLocaleTimeString(localeOf(lang, 'en-US'), { hour: 'numeric', minute: '2-digit' })
}
function formatEndTime(iso: string, minutes: number, lang: Lang) {
  const end = new Date(new Date(iso).getTime() + minutes * 60_000)
  return end.toLocaleTimeString(localeOf(lang, 'en-US'), { hour: 'numeric', minute: '2-digit' })
}
function formatDayLabel(d: Date, lang: Lang, todayStr: string, tmrStr: string, tToday: string, tTmr: string) {
  const s = localDateStr(d)
  if (s === todayStr) return tToday
  if (s === tmrStr) return tTmr
  return d.toLocaleDateString(localeOf(lang, 'en-US'), { weekday: 'short', day: 'numeric', month: 'short' })
}

const KIND_ICON: Record<Appointment['kind'], string> = { mixed: '📖', new: '🌱', review: '🔁', tajweed: '🎧' }
const KIND_CHIP: Record<Appointment['kind'], string> = {
  mixed: 'bg-indigo-100 text-indigo-900 border-indigo-300',
  new: 'bg-emerald-100 text-emerald-900 border-emerald-300',
  review: 'bg-sky-100 text-sky-900 border-sky-300',
  tajweed: 'bg-teal-100 text-teal-900 border-teal-300'
}
const KIND_BLOCK: Record<Appointment['kind'], string> = {
  mixed: 'bg-indigo-600 text-white border-indigo-700',
  new: 'bg-emerald-600 text-white border-emerald-700',
  review: 'bg-sky-600 text-white border-sky-700',
  tajweed: 'bg-teal-600 text-white border-teal-700'
}

const DAY_START = 6
const END_HOUR = 23
const HOUR_H = 56 // px لكل ساعة في عرض الأسبوع

/** المواعيد المتداخلة جنب بعض بدل ما واحد يغطي التاني */
function lanes(items: Appointment[]) {
  const out = new Map<string, { lane: number; of: number }>()
  let group: { id: string; lane: number }[] = []
  let ends: number[] = []
  const flush = () => {
    for (const g of group) out.set(g.id, { lane: g.lane, of: ends.length })
    group = []
    ends = []
  }
  for (const a of [...items].sort((x, y) => x.starts_at.localeCompare(y.starts_at))) {
    const s = new Date(a.starts_at).getTime()
    if (ends.length && ends.every((e) => e <= s)) flush()
    let lane = ends.findIndex((e) => e <= s)
    if (lane < 0) lane = ends.length
    ends[lane] = s + Math.max(a.minutes, 26) * 60_000
    group.push({ id: a.id, lane })
  }
  flush()
  return out
}

/** كاليندر المواعيد للمدرس (شهر + أسبوع بالساعات + جدول، بشكل Outlook) */
export function TeacherCalendar({
  learners,
  onOpenStudent,
  meId,
  help,
  mates,
  sharedWithMe = [],
  onMates
}: {
  learners: Learner[]
  onOpenStudent: (id: string) => void
  meId: string
  help: Help
  /** المساعدين بتوعي (اللي مشارك معاهم كاليندري) */
  mates: Mate[]
  /** المدرسين اللي مشاركين كاليندرهم معايا */
  sharedWithMe?: Mate[]
  onMates: () => void
}) {
  const { t, lang } = useI18n()
  const [mode, setMode] = useState<CalView>('month')
  const [calFilter, setCalFilter] = useState<string>(() => (learners.some((l) => l.teacher_id === meId) ? meId : sharedWithMe[0]?.id ?? meId))
  const [cursor, setCursor] = useState(() => startOfDay(new Date()))
  const [selectedDay, setSelectedDay] = useState(() => localDateStr(new Date()))
  const [ready, setReady] = useState(true)
  const [list, setList] = useState<Appointment[] | null>(null)
  const [editing, setEditing] = useState<Appointment | null>(null)
  const [adding, setAdding] = useState(false)
  const [asking, setAsking] = useState(false)
  const [sharing, setSharing] = useState(false)
  const [joinBusy, setJoinBusy] = useState<string | null>(null)
  /** حد أكّد إنه هيحضر الميعاد ده */
  const covered = useMemo(() => new Set(help.rows.filter((r) => r.status === 'yes').map((r) => r.appointment_id)), [help.rows])
  const weekScrollRef = useRef<HTMLDivElement | null>(null)

  // حقول النموذج
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [date, setDate] = useState(() => localDateStr(new Date()))
  const [time, setTime] = useState('16:00')
  const [minutes, setMinutes] = useState(30)
  const [kind, setKind] = useState<Appointment['kind']>('mixed')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  const visibleLearners = useMemo(
    () => (calFilter === 'all' ? learners : learners.filter((l) => l.teacher_id === calFilter)),
    [learners, calFilter]
  )
  const learnerMap = useMemo(() => new Map(learners.map((l) => [l.id, l])), [learners])
  const learnerIds = useMemo(() => visibleLearners.map((l) => l.id), [visibleLearners])
  const proposals = useProposals(learnerIds)

  // نطاق التاريخ اللي هنحمّله حسب العرض الحالي
  const range = useMemo(() => {
    if (mode === 'month') {
      const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1)
      const from = startOfWeek(first, lang)
      return { from, to: addDays(from, 42) }
    }
    if (mode === 'week') {
      const from = startOfWeek(cursor, lang)
      return { from, to: addDays(from, 7) }
    }
    const from = startOfDay(cursor)
    return { from, to: addDays(from, 30) }
  }, [mode, cursor, lang])

  const load = useCallback(async () => {
    const res = await fetchAppointments(learnerIds, range.from.toISOString(), range.to.toISOString())
    setReady(res.ready)
    setList(res.list)
  }, [learnerIds, range])

  useEffect(() => {
    load()
  }, [load])

  // لما نفتح عرض الأسبوع، ننزل أوتوماتيك للساعة 2 الظهر
  useEffect(() => {
    if (mode === 'week' && weekScrollRef.current) {
      weekScrollRef.current.scrollTop = (14 - DAY_START) * HOUR_H
    }
  }, [mode])

  const openAdd = (defaultDate?: Date, defaultHour?: number) => {
    setEditing(null)
    setPicked(new Set(learners.length === 1 ? [learners[0].id] : []))
    setDate(localDateStr(defaultDate ?? new Date()))
    setTime(defaultHour != null ? `${String(defaultHour).padStart(2, '0')}:00` : '16:00')
    setMinutes(30)
    setKind('mixed')
    setNote('')
    setAdding(true)
  }

  const openEdit = (a: Appointment) => {
    const d = new Date(a.starts_at)
    setEditing(a)
    setPicked(new Set([a.learner_id]))
    setDate(localDateStr(d))
    setTime(isTimeTbd(a) ? '16:00' : localTimeStr(d))
    setMinutes(a.minutes)
    setKind(a.kind)
    setNote(stripTbd(a.note))
    setAdding(true)
  }

  const save = async () => {
    if (!date || !time || !picked.size) return
    setBusy(true)
    const starts_at = new Date(`${date}T${time}:00`).toISOString()
    const { error } = editing
      ? await supabase.from('appointments').update({ starts_at, minutes, kind, note: note.trim() || null }).eq('id', editing.id)
      : await supabase.from('appointments').insert([...picked].map((learner_id) => ({ learner_id, starts_at, minutes, kind, note: note.trim() || null })))
    setBusy(false)
    if (error) return alert(t('notSaved'))
    setAdding(false)
    load()
    help.reload()
  }

  const del = async () => {
    if (!editing || !confirm(t('confirmDelete'))) return
    setBusy(true)
    const { error } = await supabase.from('appointments').delete().eq('id', editing.id)
    setBusy(false)
    if (error) return alert(t('notSaved'))
    setAdding(false)
    load()
    help.reload()
  }

  const repeatNextWeek = async (a: Appointment) => {
    // نفس الساعة حتى لو التوقيت الصيفي اتغيّر في النص
    const next = new Date(a.starts_at)
    next.setDate(next.getDate() + 7)
    const { error } = await supabase.from('appointments').insert({
      learner_id: a.learner_id,
      starts_at: next.toISOString(),
      minutes: a.minutes,
      kind: a.kind,
      note: a.note
    })
    if (error) {
      alert(t('notSaved'))
      return false
    }
    load()
    return true
  }

  const stepCursor = (dir: -1 | 1) => {
    if (mode === 'month') setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + dir, 1))
    else if (mode === 'week') setCursor(addDays(cursor, dir * 7))
    else setCursor(addDays(cursor, dir * 14))
  }

  const jumpToday = () => {
    const t0 = startOfDay(new Date())
    setCursor(t0)
    setSelectedDay(localDateStr(t0))
  }

  if (!ready) return <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">{t('tjSetup')}</p>
  if (!list) return <Spinner />

  const today = startOfDay(new Date())
  const todayStr = localDateStr(today)
  const tmrStr = localDateStr(addDays(today, 1))

  const byDay = new Map<string, Appointment[]>()
  for (const a of list) {
    const k = localDateStr(new Date(a.starts_at))
    const arr = byDay.get(k) ?? []
    arr.push(a)
    byDay.set(k, arr)
  }

  // أسماء أيام الأسبوع حسب البداية
  const weekDaysHeader = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(startOfWeek(today, lang), i)
    return d.toLocaleDateString(localeOf(lang, 'en-US'), { weekday: 'short' })
  })

  // عنوان الفترة الحالية
  const locale = localeOf(lang, 'en-US')
  const periodTitle =
    mode === 'month'
      ? cursor.toLocaleDateString(locale, { month: 'long', year: 'numeric' })
      : mode === 'week'
        ? `${range.from.toLocaleDateString(locale, { day: 'numeric', month: 'short' })} – ${addDays(range.from, 6).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' })}`
        : `${range.from.toLocaleDateString(locale, { day: 'numeric', month: 'short' })} – ${addDays(range.to, -1).toLocaleDateString(locale, { day: 'numeric', month: 'short' })}`

  const monthCells = mode === 'month' ? Array.from({ length: 42 }, (_, i) => addDays(range.from, i)) : []
  const weekDays = mode === 'week' ? Array.from({ length: 7 }, (_, i) => addDays(range.from, i)) : []
  // لو فيه ميعاد بدري (بعد الفجر مثلاً) الشبكة تبدأ من ساعته
  const START_HOUR = Math.min(DAY_START, ...list.map((a) => new Date(a.starts_at).getHours()))
  const hours = Array.from({ length: END_HOUR - START_HOUR + 1 }, (_, i) => START_HOUR + i)
  const selectedItems = byDay.get(selectedDay) ?? []

  // خط الوقت الحالي في عرض الأسبوع
  const now = new Date()
  const nowMinutes = (now.getHours() - START_HOUR) * 60 + now.getMinutes()
  const showNowLine = nowMinutes >= 0 && nowMinutes <= (END_HOUR - START_HOUR + 1) * 60

  const toggleJoin = async (a: Appointment) => {
    const joined = help.rows.some((r) => r.appointment_id === a.id && r.helper_id === meId && r.status === 'yes')
    setJoinBusy(a.id)
    const err = joined ? await help.unvolunteer([a.id]) : await help.volunteer([a.id])
    setJoinBusy(null)
    if (err) alert(t('notSaved'))
  }

  const joinBtn = (a: Appointment, full = false) => {
    const l = learnerMap.get(a.learner_id)
    if (!help.ready || !l || l.teacher_id === meId || isTimeTbd(a)) return null
    const joined = help.rows.some((r) => r.appointment_id === a.id && r.helper_id === meId && r.status === 'yes')
    return (
      <button
        type="button"
        disabled={joinBusy === a.id}
        onClick={() => toggleJoin(a)}
        className={`rounded-xl px-3 py-1.5 text-xs font-extrabold transition active:scale-95 disabled:opacity-50 ${
          full ? 'w-full !py-2.5 text-sm' : 'shrink-0'
        } ${joined ? 'bg-emerald-100 text-emerald-900 ring-1 ring-emerald-300 hover:bg-emerald-200' : 'bg-indigo-600 text-white hover:bg-indigo-700'}`}
      >
        {joined ? `✅ ${t(full ? 'calUnjoin' : 'calJoined')}` : `🙋 ${t('calJoin')}`}
      </button>
    )
  }

  return (
    <div className="space-y-4">
      {/* شريط الكاليندرات المتشاركة (زي Outlook): اختار كاليندر أي مدرس وشوف مواعيده كلها */}
      <Card className="!p-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setCalFilter(meId)}
            className={`rounded-xl px-3 py-1.5 text-xs font-extrabold transition ${
              calFilter === meId ? 'bg-indigo-600 text-white shadow-sm' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            📅 {t('calMine')}
          </button>
          {sharedWithMe.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setCalFilter(m.id)}
              className={`rounded-xl px-3 py-1.5 text-xs font-extrabold transition ${
                calFilter === m.id ? 'bg-teal-600 text-white shadow-sm' : 'bg-teal-50 text-teal-900 hover:bg-teal-100'
              }`}
            >
              📅 {t('calOf', { name: m.display_name })}
            </button>
          ))}
          {sharedWithMe.length > 0 && (
            <button
              type="button"
              onClick={() => setCalFilter('all')}
              className={`rounded-xl px-3 py-1.5 text-xs font-extrabold transition ${
                calFilter === 'all' ? 'bg-slate-800 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {t('calAll')}
            </button>
          )}
          <div className="flex-1" />
          <Btn variant="soft" className="!px-3 !py-1.5 text-xs" onClick={() => setSharing(true)}>
            🔗 {t('calShare')} {mates.length > 0 ? `(${mates.length})` : ''}
          </Btn>
        </div>
      </Card>

      {/* شريط التحكم العلوي بشكل Outlook */}
      <Card className="!p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1">
            <Btn variant="soft" className="!px-3 !py-1.5 text-sm" onClick={jumpToday}>
              {t('today')}
            </Btn>
            <button
              type="button"
              onClick={() => stepCursor(-1)}
              className="grid h-9 w-9 place-items-center rounded-xl bg-slate-100 font-bold text-slate-700 hover:bg-slate-200"
              aria-label="previous"
            >
              {lang === 'ar' ? '›' : '‹'}
            </button>
            <button
              type="button"
              onClick={() => stepCursor(1)}
              className="grid h-9 w-9 place-items-center rounded-xl bg-slate-100 font-bold text-slate-700 hover:bg-slate-200"
              aria-label="next"
            >
              {lang === 'ar' ? '‹' : '›'}
            </button>
          </div>

          <h2 className="min-w-[140px] flex-1 text-base font-extrabold text-slate-800 sm:text-lg">{periodTitle}</h2>

          <div className="flex rounded-xl bg-slate-100 p-1 text-xs font-bold">
            {(['month', 'week', 'schedule'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`rounded-lg px-3 py-1.5 transition ${mode === m ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600'}`}
              >
                {t(m === 'month' ? 'calMonth' : m === 'week' ? 'calWeek' : 'calSchedule')}
              </button>
            ))}
          </div>

          <Btn className="!py-2 text-sm" onClick={() => openAdd(new Date(selectedDay + 'T00:00:00'))}>
            {t('calAdd')}
          </Btn>
          {learners.some((l) => l.teacher_id === meId) && (
            <Btn variant="soft" className="!py-2 text-sm" onClick={() => setAsking(true)}>
              🙋 {t('helpTitle')}
            </Btn>
          )}
        </div>
      </Card>
      {sharing && <ShareCalendar meId={meId} mates={mates} onMates={onMates} onClose={() => setSharing(false)} />}
      {asking && <AskHelp help={help} learners={learners} mates={mates} meId={meId} onMates={onMates} onClose={() => setAsking(false)} />}
      <TeacherProposals proposals={proposals} learnerMap={learnerMap} onApproved={load} />

      {learners.length === 0 ? (
        <Empty>{t('noStudents')}</Empty>
      ) : mode === 'month' ? (
        /* ================== عرض الشهر ================== */
        <div className="space-y-3">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-center text-xs font-extrabold text-slate-600">
              {weekDaysHeader.map((w, i) => (
                <div key={i} className="py-2.5">
                  {w}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 divide-x divide-y divide-slate-100 rtl:divide-x-reverse">
              {monthCells.map((d) => {
                const k = localDateStr(d)
                const inMonth = d.getMonth() === cursor.getMonth()
                const isToday = k === todayStr
                const isSel = k === selectedDay
                const items = byDay.get(k) ?? []
                return (
                  <div
                    key={k}
                    onClick={() => setSelectedDay(k)}
                    onDoubleClick={() => openAdd(d)}
                    className={`group relative min-h-[78px] cursor-pointer p-1 transition sm:min-h-[104px] sm:p-1.5 ${
                      !inMonth ? 'bg-slate-50/70 text-slate-400' : 'bg-white'
                    } ${isSel ? 'ring-2 ring-inset ring-indigo-500' : 'hover:bg-indigo-50/30'}`}
                  >
                    <div className="mb-1 flex items-center justify-between">
                      <span
                        className={`grid h-6 w-6 place-items-center rounded-full text-xs font-extrabold ${
                          isToday ? 'bg-indigo-600 text-white' : inMonth ? 'text-slate-700' : 'text-slate-400'
                        }`}
                      >
                        {d.getDate()}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          setSelectedDay(k)
                          openAdd(d)
                        }}
                        className="hidden h-5 w-5 place-items-center rounded-md bg-indigo-50 text-xs font-bold text-indigo-700 hover:bg-indigo-100 group-hover:grid sm:grid sm:opacity-0 sm:group-hover:opacity-100"
                        aria-label={t('calAdd')}
                      >
                        +
                      </button>
                    </div>
                    <div className="space-y-0.5">
                      {items.slice(0, 3).map((a) => {
                        const l = learnerMap.get(a.learner_id)
                        const tbd = isTimeTbd(a)
                        return (
                          <button
                            key={a.id}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              openEdit(a)
                            }}
                            className={`block w-full truncate rounded-md border px-1 py-0.5 text-start text-[10px] font-bold leading-tight sm:text-[11px] ${
                              tbd ? 'border-dashed border-amber-400 bg-amber-50 text-amber-900' : KIND_CHIP[a.kind]
                            }`}
                          >
                            {tbd ? (
                              <span>⏰ </span>
                            ) : (
                              <span className="hidden sm:inline" dir="ltr">
                                {formatTime(a.starts_at, lang)}{' '}
                              </span>
                            )}
                            {covered.has(a.id) && '✅ '}
                            {l?.name ?? '—'}
                          </button>
                        )
                      })}
                      {items.length > 3 && (
                        <div className="px-1 text-[10px] font-bold text-indigo-600">{t('calMore', { n: items.length - 3 })}</div>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {/* شريط تفاصيل اليوم المختار تحت الشهر */}
          <Card className="!p-3">
            <div className="mb-2 flex items-center justify-between">
              <div className="font-extrabold text-slate-800">
                📅 {formatDayLabel(new Date(selectedDay + 'T00:00:00'), lang, todayStr, tmrStr, t('today'), t('calTomorrow'))}
                <span className="ms-2 text-xs font-normal text-slate-400" dir="ltr">
                  {selectedDay}
                </span>
              </div>
              <Btn variant="soft" className="!px-3 !py-1 text-xs" onClick={() => openAdd(new Date(selectedDay + 'T00:00:00'))}>
                {t('calAdd')}
              </Btn>
            </div>
            {selectedItems.length === 0 ? (
              <div className="text-xs text-slate-400">{t('calNone')}</div>
            ) : (
              <div className="space-y-1.5">
                {selectedItems.map((a) => {
                  const l = learnerMap.get(a.learner_id)
                  const tbd = isTimeTbd(a)
                  const cleanNote = stripTbd(a.note)
                  return (
                    <div key={a.id} className={`flex items-center gap-2 rounded-xl px-3 py-2 ${tbd ? 'border border-dashed border-amber-300 bg-amber-50/70' : 'bg-slate-50'}`}>
                      <span className="text-lg">{tbd ? '⏰' : KIND_ICON[a.kind]}</span>
                      <button type="button" onClick={() => openEdit(a)} className="min-w-0 flex-1 text-start">
                        <div className="flex flex-wrap items-center gap-2 font-bold">
                          {tbd ? (
                            <span className="rounded-md bg-amber-200/80 px-1.5 py-0.5 text-xs text-amber-950">{t('calTbd')}</span>
                          ) : (
                            <span className="text-indigo-700" dir="ltr">
                              {formatTime(a.starts_at, lang)} – {formatEndTime(a.starts_at, a.minutes, lang)}
                            </span>
                          )}
                          <span className="truncate">{l?.name ?? '—'}</span>
                        </div>
                        {cleanNote && <div className="truncate text-xs text-slate-500">💬 {cleanNote}</div>}
                        <HelpBadges help={help} appt={a} mates={mates} meId={meId} />
                      </button>
                      {joinBtn(a)}
                      {!tbd && l?.teacher_id === meId && (
                        <button
                          type="button"
                          onClick={() => repeatNextWeek(a)}
                          title={t('calRepeat')}
                          className="rounded-lg bg-white px-2 py-1 text-xs font-bold text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100"
                        >
                          +7
                        </button>
                      )}
                      {l && (
                        <button
                          type="button"
                          onClick={() => onOpenStudent(l.id)}
                          className="rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-700 hover:bg-indigo-100"
                        >
                          {t('calOpenStudent')}
                        </button>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </Card>
        </div>
      ) : mode === 'week' ? (
        /* ================== عرض الأسبوع (شبكة الساعات زي Outlook) ================== */
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <div className="min-w-[640px]">
              {/* هيدر الأيام */}
              <div className="grid grid-cols-[56px_repeat(7,1fr)] border-b border-slate-200 bg-slate-50">
                <div className="p-2" />
                {weekDays.map((d) => {
                  const k = localDateStr(d)
                  const isToday = k === todayStr
                  return (
                    <div key={k} className={`border-s border-slate-200 py-2 text-center ${isToday ? 'bg-indigo-50/70' : ''}`}>
                      <div className="text-[11px] font-bold text-slate-500">
                        {d.toLocaleDateString(locale, { weekday: 'short' })}
                      </div>
                      <div
                        className={`mx-auto mt-0.5 grid h-7 w-7 place-items-center rounded-full text-sm font-extrabold ${
                          isToday ? 'bg-indigo-600 text-white' : 'text-slate-800'
                        }`}
                      >
                        {d.getDate()}
                      </div>
                    </div>
                  )
                })}
              </div>

              {/* صف الدروس اللي اتضافت من الواجب ولسه ساعتها ما اتحددتش */}
              {weekDays.some((d) => (byDay.get(localDateStr(d)) ?? []).some(isTimeTbd)) && (
                <div className="grid grid-cols-[56px_repeat(7,1fr)] border-b border-amber-200 bg-amber-50/40">
                  <div className="grid place-items-center p-1 text-center text-[10px] font-bold text-amber-800">⏰</div>
                  {weekDays.map((d) => {
                    const k = localDateStr(d)
                    const tbds = (byDay.get(k) ?? []).filter(isTimeTbd)
                    return (
                      <div key={k} className="space-y-1 border-s border-slate-200 p-1">
                        {tbds.map((a) => (
                          <button
                            key={a.id}
                            type="button"
                            onClick={() => openEdit(a)}
                            className="block w-full truncate rounded-md border border-dashed border-amber-400 bg-amber-100/80 px-1.5 py-0.5 text-start text-[11px] font-bold text-amber-950 hover:bg-amber-200/70"
                          >
                            ⏰ {learnerMap.get(a.learner_id)?.name ?? '—'}
                          </button>
                        ))}
                      </div>
                    )
                  })}
                </div>
              )}

              {/* شبكة الساعات */}
              <div ref={weekScrollRef} className="max-h-[62vh] overflow-y-auto">
                <div className="grid grid-cols-[56px_repeat(7,1fr)]">
                  {/* عمود الساعات */}
                  <div className="relative bg-slate-50/50">
                    {hours.map((h) => (
                      <div key={h} style={{ height: HOUR_H }} className="border-b border-slate-100 px-1.5 pt-1 text-end text-[10px] font-bold text-slate-400" dir="ltr">
                        {lang === 'fi' ? `${h}.00` : h === 12 ? '12 PM' : h > 12 ? `${h - 12} PM` : `${h || 12} AM`}
                      </div>
                    ))}
                  </div>

                  {/* أعمدة الأيام السبعة */}
                  {weekDays.map((d) => {
                    const k = localDateStr(d)
                    const isToday = k === todayStr
                    const items = (byDay.get(k) ?? []).filter((a) => !isTimeTbd(a))
                    const cols = lanes(items)
                    return (
                      <div key={k} className={`relative border-s border-slate-200 ${isToday ? 'bg-indigo-50/20' : ''}`}>
                        {hours.map((h) => (
                          <button
                            key={h}
                            type="button"
                            onClick={() => openAdd(d, h)}
                            style={{ height: HOUR_H }}
                            className="block w-full border-b border-slate-100 transition hover:bg-indigo-50/40"
                            aria-label={`${k} ${h}:00`}
                          />
                        ))}

                        {/* خط الساعة الحالية */}
                        {isToday && showNowLine && (
                          <div
                            style={{ top: (nowMinutes / 60) * HOUR_H }}
                            className="pointer-events-none absolute inset-x-0 z-20 flex items-center"
                          >
                            <span className="h-2.5 w-2.5 -translate-x-1/2 rounded-full bg-rose-500" />
                            <div className="h-0.5 flex-1 bg-rose-500" />
                          </div>
                        )}

                        {/* المواعيد كبلوكات */}
                        {items.map((a) => {
                          const start = new Date(a.starts_at)
                          const minsFromStart = (start.getHours() - START_HOUR) * 60 + start.getMinutes()
                          const top = Math.max(0, (minsFromStart / 60) * HOUR_H)
                          const height = Math.max(24, (a.minutes / 60) * HOUR_H - 2)
                          const l = learnerMap.get(a.learner_id)
                          return (
                            <button
                              key={a.id}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                openEdit(a)
                              }}
                              style={{ top, height, insetInlineStart: `calc(${(cols.get(a.id)!.lane / cols.get(a.id)!.of) * 100}% + 2px)`, width: `calc(${100 / cols.get(a.id)!.of}% - 4px)` }}
                              className={`absolute z-10 overflow-hidden rounded-lg border px-1.5 py-0.5 text-start text-[11px] font-bold shadow-sm transition hover:brightness-95 ${KIND_BLOCK[a.kind]}`}
                            >
                              <div className="truncate leading-tight">
                                {covered.has(a.id) ? '✅' : KIND_ICON[a.kind]} {l?.name ?? '—'}
                              </div>
                              {height >= 34 && (
                                <div className="truncate text-[10px] opacity-90" dir="ltr">
                                  {formatTime(a.starts_at, lang)}
                                </div>
                              )}
                            </button>
                          )
                        })}
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* ================== عرض الجدول (Schedule / Agenda) ================== */
        <div className="space-y-3">
          {list.length === 0 ? (
            <Empty>{t('calNone')}</Empty>
          ) : (
            [...byDay.entries()].map(([dayKey, items]) => {
              const d = new Date(dayKey + 'T00:00:00')
              const isToday = dayKey === todayStr
              return (
                <Card key={dayKey} className={`!p-3 ${isToday ? 'ring-2 ring-indigo-400' : ''}`}>
                  <div className="mb-2 flex items-center justify-between">
                    <div className={`font-extrabold ${isToday ? 'text-indigo-700' : 'text-slate-700'}`}>
                      {formatDayLabel(d, lang, todayStr, tmrStr, t('today'), t('calTomorrow'))}
                      <span className="ms-2 text-xs font-normal text-slate-400" dir="ltr">
                        {dayKey}
                      </span>
                    </div>
                    <button type="button" onClick={() => openAdd(d)} className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold text-indigo-700 hover:bg-indigo-50">
                      ＋
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    {items.map((a) => {
                      const l = learnerMap.get(a.learner_id)
                      const tbd = isTimeTbd(a)
                      const cleanNote = stripTbd(a.note)
                      return (
                        <div key={a.id} className={`flex items-center gap-2 rounded-xl px-3 py-2 ${tbd ? 'border border-dashed border-amber-300 bg-amber-50/70' : 'bg-slate-50'}`}>
                          <span className="text-lg">{tbd ? '⏰' : KIND_ICON[a.kind]}</span>
                          <button type="button" onClick={() => openEdit(a)} className="min-w-0 flex-1 text-start">
                            <div className="flex flex-wrap items-center gap-2 font-bold">
                              {tbd ? (
                                <span className="rounded-md bg-amber-200/80 px-1.5 py-0.5 text-xs text-amber-950">{t('calTbd')}</span>
                              ) : (
                                <span className="text-indigo-700" dir="ltr">
                                  {formatTime(a.starts_at, lang)} – {formatEndTime(a.starts_at, a.minutes, lang)}
                                </span>
                              )}
                              <span className="truncate">{l?.name ?? '—'}</span>
                            </div>
                            {cleanNote && <div className="truncate text-xs text-slate-500">💬 {cleanNote}</div>}
                        <HelpBadges help={help} appt={a} mates={mates} meId={meId} />
                          </button>
                          {joinBtn(a)}
                          {!tbd && l?.teacher_id === meId && (
                            <button
                              type="button"
                              onClick={() => repeatNextWeek(a)}
                              title={t('calRepeat')}
                              className="rounded-lg bg-white px-2 py-1 text-xs font-bold text-slate-600 ring-1 ring-slate-200"
                            >
                              +7
                            </button>
                          )}
                          {l && (
                            <button
                              type="button"
                              onClick={() => onOpenStudent(l.id)}
                              className="rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-700"
                            >
                              ‹
                            </button>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </Card>
              )
            })
          )}
        </div>
      )}

      {/* نموذج إضافة / تعديل ميعاد */}
      <Modal open={adding} onClose={() => setAdding(false)} title={editing ? t('calEdit') : t('calAdd')}>
        <div className="space-y-4">
          {editing && joinBtn(editing, true)}
          {editing && isTimeTbd(editing) && (
            <p className="rounded-xl bg-amber-50 p-3 text-xs font-semibold text-amber-900">⏰ {t('calTbdHint')}</p>
          )}
          {!editing && (
            <div>
              <span className="mb-1.5 block text-sm font-semibold text-slate-700">{t('calStudents')}</span>
              <div className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto">
                {learners.map((l) => {
                  const on = picked.has(l.id)
                  return (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() =>
                        setPicked((o) => {
                          const n = new Set(o)
                          on ? n.delete(l.id) : n.add(l.id)
                          return n
                        })
                      }
                      className={`rounded-xl border-2 px-3 py-1.5 text-sm font-bold ${on ? 'border-indigo-500 bg-indigo-50 text-indigo-800' : 'border-slate-200 bg-white text-slate-600'}`}
                    >
                      {on ? '✓ ' : ''}
                      {l.name}
                    </button>
                  )
                })}
              </div>
            </div>
          )}
          <div className="grid grid-cols-2 gap-2">
            <Field label={t('date')}>
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="h-10 w-full rounded-xl border border-slate-200 px-2" />
            </Field>
            <Field label={t('calTime')}>
              <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className="h-10 w-full rounded-xl border border-slate-200 px-2" />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Field label={t('calMinutes')}>
              <input type="number" min={5} max={300} step={5} value={minutes} onChange={(e) => setMinutes(Number(e.target.value) || 30)} className="h-10 w-full rounded-xl border border-slate-200 px-2" />
            </Field>
            <Field label={t('calKind')}>
              <select value={kind} onChange={(e) => setKind(e.target.value as Appointment['kind'])} className="h-10 w-full rounded-xl border border-slate-200 bg-white px-2">
                <option value="mixed">{t('kindMixed')}</option>
                <option value="new">{t('newHifz')}</option>
                <option value="review">{t('review')}</option>
                <option value="tajweed">{t('kindTajweed')}</option>
              </select>
            </Field>
          </div>
          <Field label={t('generalNote')}>
            <input value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} className="h-10 w-full rounded-xl border border-slate-200 px-3" />
          </Field>
          {editing && !isTimeTbd(editing) && new Date(editing.starts_at) > new Date() && learnerMap.get(editing.learner_id)?.teacher_id === meId && <HelpForAppointment help={help} appt={editing} mates={mates} />}
          {editing && help.rows.some((r) => r.appointment_id === editing.id && r.status === 'yes') && <p className="text-xs font-semibold text-amber-800">{t('helpTimeNote')}</p>}
          <div className="flex flex-wrap gap-2">
            <Btn className="flex-1" disabled={busy || !picked.size} onClick={save}>
              {t('save')}
            </Btn>
            {editing && (
              <>
                {!isTimeTbd(editing) && (
                  <>
                    <Btn
                      variant="soft"
                      disabled={busy}
                      onClick={() => {
                        const studentName = learnerMap.get(editing.learner_id)?.name ?? ''
                        downloadIcs(`${t('kindMixed')} ${studentName}`, editing.starts_at, editing.minutes, stripTbd(editing.note) || null)
                      }}
                    >
                      {t('calExport')}
                    </Btn>
                    <Btn
                      variant="soft"
                      disabled={busy}
                      onClick={async () => {
                        if (await repeatNextWeek(editing)) setAdding(false)
                      }}
                    >
                      {t('calRepeat')}
                    </Btn>
                  </>
                )}
                <Btn variant="danger" disabled={busy} onClick={del}>
                  {t('delete')}
                </Btn>
              </>
            )}
          </div>
        </div>
      </Modal>
    </div>
  )
}

/** كارت الميعاد الجاي + زرار «ادخل غرفة الحلقة» وتذكير التقويم للطالب وولي الأمر */
export function NextSessionCard({ learnerId, teacherId }: { learnerId: string; teacherId: string | null }) {
  const { t, lang } = useI18n()
  const nav = useNavigate()
  const [appt, setAppt] = useState<Appointment | null>(null)

  useEffect(() => {
    fetchNextAppointment(learnerId).then(setAppt)
  }, [learnerId, teacherId])

  if (!appt && !teacherId) return null

  const tbd = appt ? isTimeTbd(appt) : false
  const cleanNote = appt ? stripTbd(appt.note) : ''
  const now = Date.now()
  const isNow = appt && !tbd ? new Date(appt.starts_at).getTime() <= now + 5 * 60_000 : false
  const today = startOfDay(new Date())
  const dayLabel = appt
    ? formatDayLabel(new Date(appt.starts_at), lang, localDateStr(today), localDateStr(addDays(today, 1)), t('today'), t('calTomorrow'))
    : ''

  return (
    <section className="flex flex-wrap items-center gap-3 rounded-3xl border-2 border-indigo-200 bg-indigo-50 p-4">
      <div className="min-w-0 flex-1">
        {appt ? (
          <>
            <div className="text-xs font-extrabold text-indigo-700">{isNow ? `🟢 ${t('calNow')}` : `📅 ${t('calNext')}`}</div>
            <div className="text-lg font-extrabold text-indigo-950">
              {dayLabel} ·{' '}
              {tbd ? (
                <span className="text-sm font-bold text-amber-800">⏰ {t('calTbdShort')}</span>
              ) : (
                <span dir="ltr">{formatTime(appt.starts_at, lang)}</span>
              )}
            </div>
            {cleanNote && <div className="text-xs text-indigo-800">💬 {cleanNote}</div>}
          </>
        ) : (
          <div className="font-extrabold text-indigo-950">🎥 {t('liveRoomTitle')}</div>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {appt && !tbd && (
          <button
            type="button"
            onClick={() => downloadIcs(`${t('kindMixed')} · ${APP_NAME[lang]}`, appt.starts_at, appt.minutes, cleanNote || null)}
            className="rounded-2xl bg-white px-3 py-2 text-xs font-extrabold text-indigo-700 shadow-sm ring-1 ring-indigo-200 active:scale-95"
          >
            {t('calExport')}
          </button>
        )}
        {teacherId && (
          <button
            type="button"
            onClick={() => nav(`/kid/${learnerId}/live`)}
            className="inline-flex items-center gap-1.5 rounded-2xl bg-indigo-600 px-4 py-2.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-indigo-700 active:scale-95"
          >
            <span>{t('liveEnterStudent')}</span>
          </button>
        )}
      </div>
    </section>
  )
}
