import { useCallback, useEffect, useMemo, useState } from 'react'
import { useI18n, localeOf, type Lang } from '../lib/i18n'
import { fetchAppointments, isTimeTbd, stripTbd, type Appointment } from '../lib/classroom'
import { useProposals, type Proposal, type Proposals } from '../lib/proposals'
import type { Learner } from '../lib/types'
import { Btn, Card, Field, Modal, Spinner } from './ui'

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate())
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
const localDateStr = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const localTimeStr = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`

function startOfWeek(d: Date, lang: Lang) {
  const s = startOfDay(d)
  const weekStartDow = lang === 'ar' ? 6 : 0
  return addDays(s, -((s.getDay() - weekStartDow + 7) % 7))
}

function fmtTime(iso: string, lang: Lang) {
  return new Date(iso).toLocaleTimeString(localeOf(lang, 'en-US'), { hour: 'numeric', minute: '2-digit' })
}
function fmtDateTime(iso: string, lang: Lang) {
  return new Date(iso).toLocaleString(localeOf(lang, 'en-US'), { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
}

const KIND_ICON: Record<Appointment['kind'], string> = { mixed: '📖', new: '🌱', review: '🔁', tajweed: '🎧' }

/** كاليندر الطالب الكبير: يشوف مواعيده ويقترح مواعيد جديدة على مدرسه أو يعدّل حسب طلب المدرس */
export function StudentCalendar({ learner }: { learner: Learner }) {
  const { t, lang } = useI18n()
  const ids = useMemo(() => [learner.id], [learner.id])
  const props = useProposals(ids)

  const [cursor, setCursor] = useState(() => startOfDay(new Date()))
  const [selectedDay, setSelectedDay] = useState(() => localDateStr(new Date()))
  const [appts, setAppts] = useState<Appointment[] | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Proposal | null>(null)

  const [date, setDate] = useState(() => localDateStr(new Date()))
  const [time, setTime] = useState('16:00')
  const [minutes, setMinutes] = useState(30)
  const [kind, setKind] = useState<Appointment['kind']>('mixed')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  const range = useMemo(() => {
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1)
    const from = startOfWeek(first, lang)
    return { from, to: addDays(from, 42) }
  }, [cursor, lang])

  const loadAppts = useCallback(async () => {
    const res = await fetchAppointments([learner.id], range.from.toISOString(), range.to.toISOString())
    setAppts(res.list)
  }, [learner.id, range])

  const propStatusKey = props.list.map((p) => `${p.id}:${p.status}`).join(',')
  useEffect(() => {
    loadAppts()
  }, [loadAppts, propStatusKey])

  const openNew = (d?: Date) => {
    setEditing(null)
    setDate(localDateStr(d ?? new Date(selectedDay + 'T00:00:00')))
    setTime('16:00')
    setMinutes(30)
    setKind('mixed')
    setNote('')
    setModalOpen(true)
  }

  const openEdit = (p: Proposal) => {
    const base = new Date(p.suggested_at ?? p.starts_at)
    setEditing(p)
    setDate(localDateStr(base))
    setTime(localTimeStr(base))
    setMinutes(p.minutes)
    setKind(p.kind)
    setNote(p.student_note ?? '')
    setModalOpen(true)
  }

  const submit = async () => {
    if (!date || !time) return
    setBusy(true)
    const starts_at = new Date(`${date}T${time}:00`).toISOString()
    const payload = { starts_at, minutes, kind, student_note: note.trim() || null }
    const err = editing ? await props.resubmit(editing.id, payload) : await props.propose(learner.id, payload)
    setBusy(false)
    if (err) return alert(t('notSaved'))
    setModalOpen(false)
  }

  const acceptSuggested = async (p: Proposal) => {
    if (!p.suggested_at) return
    setBusy(true)
    const err = await props.resubmit(p.id, {
      starts_at: p.suggested_at,
      minutes: p.minutes,
      kind: p.kind,
      student_note: p.student_note
    })
    setBusy(false)
    if (err) alert(t('notSaved'))
  }

  const cancelProp = async (id: string) => {
    if (!confirm(t('confirmDelete'))) return
    setBusy(true)
    const err = await props.cancel(id)
    setBusy(false)
    if (err) alert(t('notSaved'))
  }

  if (!appts) return <Spinner />

  const today = startOfDay(new Date())
  const todayStr = localDateStr(today)
  const locale = localeOf(lang, 'en-US')
  const cells = Array.from({ length: 42 }, (_, i) => addDays(range.from, i))
  const headers = Array.from({ length: 7 }, (_, i) => addDays(startOfWeek(today, lang), i).toLocaleDateString(locale, { weekday: 'short' }))

  const activeProps = props.list.filter((p) => p.status === 'pending' || p.status === 'changes')
  const recentRejected = props.list.filter((p) => p.status === 'rejected' && new Date(p.starts_at).getTime() > Date.now() - 3 * 86400_000)

  const apptsByDay = new Map<string, Appointment[]>()
  for (const a of appts) {
    const k = localDateStr(new Date(a.starts_at))
    const arr = apptsByDay.get(k) ?? []
    arr.push(a)
    apptsByDay.set(k, arr)
  }
  const propsByDay = new Map<string, Proposal[]>()
  for (const p of activeProps) {
    const k = localDateStr(new Date(p.starts_at))
    const arr = propsByDay.get(k) ?? []
    arr.push(p)
    propsByDay.set(k, arr)
  }

  const dayAppts = apptsByDay.get(selectedDay) ?? []
  const dayProps = propsByDay.get(selectedDay) ?? []

  return (
    <div className="space-y-4">
      {!props.ready && <p className="rounded-xl bg-amber-50 p-3 text-xs font-semibold text-amber-900">{t('propSetup')}</p>}

      {/* اقتراحاتي النشطة (مستني رد أو المدرس طلب تعديل) */}
      {(activeProps.length > 0 || recentRejected.length > 0) && (
        <Card className="space-y-2.5 !p-3">
          <div className="font-extrabold text-slate-800">📩 {t('propMine')}</div>
          {activeProps.map((p) => {
            const needEdit = p.status === 'changes'
            return (
              <div
                key={p.id}
                className={`space-y-2 rounded-2xl border p-3 ${needEdit ? 'border-amber-300 bg-amber-50/80' : 'border-slate-200 bg-slate-50'}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-extrabold text-slate-900">
                    {KIND_ICON[p.kind]} {fmtDateTime(p.starts_at, lang)} <span className="text-xs font-normal text-slate-500">({p.minutes}m)</span>
                  </div>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${needEdit ? 'bg-amber-200 text-amber-950' : 'bg-indigo-100 text-indigo-800'}`}>
                    {needEdit ? `✏️ ${t('propChanges')}` : `⏳ ${t('propPending')}`}
                  </span>
                </div>
                {p.teacher_note && <p className="rounded-xl bg-white px-3 py-2 text-xs font-semibold text-amber-950">💬 {p.teacher_note}</p>}
                {p.suggested_at && (
                  <div className="text-xs font-bold text-indigo-800">
                    📅 {t('propSuggestedByTeacher')}: {fmtDateTime(p.suggested_at, lang)}
                  </div>
                )}
                <div className="flex flex-wrap gap-2">
                  {needEdit && p.suggested_at && (
                    <Btn variant="success" className="!px-3 !py-1.5 text-xs" disabled={busy} onClick={() => acceptSuggested(p)}>
                      ✅ {t('propAcceptSuggested')}
                    </Btn>
                  )}
                  <Btn variant="soft" className="!px-3 !py-1.5 text-xs" disabled={busy} onClick={() => openEdit(p)}>
                    ✏️ {t('edit')}
                  </Btn>
                  <button type="button" disabled={busy} onClick={() => cancelProp(p.id)} className="px-2 text-xs font-bold text-rose-600">
                    {t('cancel')}
                  </button>
                </div>
              </div>
            )
          })}
          {recentRejected.map((p) => (
            <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-rose-50/70 p-2.5 text-xs text-rose-900">
              <div>
                ❌ <b>{fmtDateTime(p.starts_at, lang)}</b> — {t('propRejected')}
                {p.teacher_note && <span className="ms-1">({p.teacher_note})</span>}
              </div>
              <button type="button" onClick={() => cancelProp(p.id)} className="font-bold text-slate-500">
                ✕
              </button>
            </div>
          ))}
        </Card>
      )}

      {/* شريط الكاليندر الشهري */}
      <Card className="!p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1">
            <Btn
              variant="soft"
              className="!px-3 !py-1.5 text-xs"
              onClick={() => {
                setCursor(today)
                setSelectedDay(todayStr)
              }}
            >
              {t('today')}
            </Btn>
            <button
              type="button"
              onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))}
              className="grid h-8 w-8 place-items-center rounded-xl bg-slate-100 font-bold text-slate-700"
              aria-label="previous"
            >
              {lang === 'ar' ? '›' : '‹'}
            </button>
            <button
              type="button"
              onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))}
              className="grid h-8 w-8 place-items-center rounded-xl bg-slate-100 font-bold text-slate-700"
              aria-label="next"
            >
              {lang === 'ar' ? '‹' : '›'}
            </button>
          </div>
          <h2 className="flex-1 text-base font-extrabold text-slate-800">{cursor.toLocaleDateString(locale, { month: 'long', year: 'numeric' })}</h2>
          {learner.teacher_id && props.ready && (
            <Btn className="!py-2 text-xs" onClick={() => openNew()}>
              {t('propAdd')}
            </Btn>
          )}
        </div>
      </Card>

      {/* شبكة الشهر */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-center text-xs font-extrabold text-slate-600">
          {headers.map((w, i) => (
            <div key={i} className="py-2">
              {w}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 divide-x divide-y divide-slate-100 rtl:divide-x-reverse">
          {cells.map((d) => {
            const k = localDateStr(d)
            const inMonth = d.getMonth() === cursor.getMonth()
            const isToday = k === todayStr
            const isSel = k === selectedDay
            const dAppts = apptsByDay.get(k) ?? []
            const dProps = propsByDay.get(k) ?? []
            return (
              <div
                key={k}
                onClick={() => setSelectedDay(k)}
                onDoubleClick={() => learner.teacher_id && props.ready && openNew(d)}
                className={`min-h-[68px] cursor-pointer p-1 transition sm:min-h-[84px] ${
                  !inMonth ? 'bg-slate-50/70 text-slate-400' : 'bg-white'
                } ${isSel ? 'ring-2 ring-inset ring-slate-900' : 'hover:bg-slate-50'}`}
              >
                <span
                  className={`mb-1 grid h-6 w-6 place-items-center rounded-full text-xs font-extrabold ${
                    isToday ? 'bg-slate-900 text-white' : inMonth ? 'text-slate-700' : 'text-slate-400'
                  }`}
                >
                  {d.getDate()}
                </span>
                <div className="space-y-0.5">
                  {dAppts.slice(0, 2).map((a) => (
                    <div key={a.id} className="truncate rounded bg-indigo-100 px-1 py-0.5 text-[10px] font-bold text-indigo-900" dir="ltr">
                      {isTimeTbd(a) ? '⏰' : fmtTime(a.starts_at, lang)}
                    </div>
                  ))}
                  {dProps.slice(0, 2).map((p) => (
                    <div
                      key={p.id}
                      className={`truncate rounded border border-dashed px-1 py-0.5 text-[10px] font-bold ${
                        p.status === 'changes' ? 'border-amber-500 bg-amber-100 text-amber-950' : 'border-indigo-400 bg-indigo-50 text-indigo-800'
                      }`}
                      dir="ltr"
                    >
                      {p.status === 'changes' ? '✏️' : '⏳'} {fmtTime(p.starts_at, lang)}
                    </div>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* تفاصيل اليوم المختار */}
      <Card className="space-y-2 !p-3">
        <div className="flex items-center justify-between">
          <div className="font-extrabold text-slate-800" dir="ltr">
            📅 {selectedDay}
          </div>
          {learner.teacher_id && props.ready && (
            <Btn variant="soft" className="!px-3 !py-1 text-xs" onClick={() => openNew(new Date(selectedDay + 'T00:00:00'))}>
              {t('propAdd')}
            </Btn>
          )}
        </div>
        {dayAppts.length === 0 && dayProps.length === 0 ? (
          <div className="text-xs text-slate-400">{t('calNone')}</div>
        ) : (
          <div className="space-y-1.5">
            {dayAppts.map((a) => (
              <div key={a.id} className="flex items-center gap-2 rounded-xl bg-indigo-50 px-3 py-2 text-sm font-bold text-indigo-950">
                <span>{KIND_ICON[a.kind]}</span>
                <span dir="ltr">{isTimeTbd(a) ? `⏰ ${t('calTbdShort')}` : `${fmtTime(a.starts_at, lang)} (${a.minutes}m)`}</span>
                {stripTbd(a.note) && <span className="truncate text-xs font-normal text-indigo-800">· {stripTbd(a.note)}</span>}
              </div>
            ))}
            {dayProps.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => openEdit(p)}
                className="flex w-full items-center justify-between gap-2 rounded-xl border border-dashed border-amber-300 bg-amber-50 px-3 py-2 text-start text-sm font-bold text-amber-950"
              >
                <span dir="ltr">
                  {p.status === 'changes' ? '✏️' : '⏳'} {fmtTime(p.starts_at, lang)} ({p.minutes}m)
                </span>
                <span className="text-xs">{t(p.status === 'changes' ? 'propChanges' : 'propPending')}</span>
              </button>
            ))}
          </div>
        )}
      </Card>

      {/* نموذج اقتراح / تعديل ميعاد */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? t('propEdit') : t('propAdd')}>
        <div className="space-y-4">
          {editing?.teacher_note && (
            <p className="rounded-xl bg-amber-50 p-3 text-xs font-semibold text-amber-950">💬 {editing.teacher_note}</p>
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
          <Field label={t('propStudentNote')}>
            <input value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} className="h-10 w-full rounded-xl border border-slate-200 px-3" />
          </Field>
          <Btn className="w-full" disabled={busy || !date || !time} onClick={submit}>
            {editing ? t('propResubmit') : t('propSend')}
          </Btn>
        </div>
      </Modal>
    </div>
  )
}

/** كارت اقتراحات الطلاب الكبار فوق كاليندر المدرس: موافقة أو طلب تعديل أو رفض */
export function TeacherProposals({
  proposals,
  learnerMap,
  onApproved
}: {
  proposals: Proposals
  learnerMap: Map<string, Learner>
  onApproved: () => void
}) {
  const { t, lang } = useI18n()
  const [busyId, setBusyId] = useState<string | null>(null)
  const [changing, setChanging] = useState<Proposal | null>(null)
  const [tNote, setTNote] = useState('')
  const [sDate, setSDate] = useState('')
  const [sTime, setSTime] = useState('')

  const pending = proposals.list.filter((p) => p.status === 'pending')
  if (!proposals.ready || !pending.length) return null

  const openChange = (p: Proposal) => {
    const d = new Date(p.starts_at)
    setChanging(p)
    setTNote(p.teacher_note ?? '')
    setSDate(localDateStr(d))
    setSTime(localTimeStr(d))
  }

  const approve = async (p: Proposal) => {
    setBusyId(p.id)
    const err = await proposals.approve(p)
    setBusyId(null)
    if (err) return alert(t('notSaved'))
    onApproved()
  }

  const sendChanges = async () => {
    if (!changing) return
    setBusyId(changing.id)
    const suggested = sDate && sTime ? new Date(`${sDate}T${sTime}:00`).toISOString() : null
    const err = await proposals.requestChanges(changing.id, tNote.trim() || null, suggested)
    setBusyId(null)
    if (err) return alert(t('notSaved'))
    setChanging(null)
  }

  const reject = async (p: Proposal) => {
    if (!confirm(t('confirmDelete'))) return
    setBusyId(p.id)
    const err = await proposals.reject(p.id, null)
    setBusyId(null)
    if (err) alert(t('notSaved'))
  }

  return (
    <>
      <Card className="space-y-2.5 border-amber-200 bg-amber-50 !p-3">
        <h2 className="font-extrabold text-amber-950">
          📩 {t('propTitle')} ({pending.length})
        </h2>
        <div className="space-y-2">
          {pending.map((p) => {
            const l = learnerMap.get(p.learner_id)
            return (
              <div key={p.id} className="flex flex-wrap items-center gap-2 rounded-2xl bg-white p-3 shadow-sm">
                <div className="min-w-0 flex-1 basis-48">
                  <div className="font-extrabold text-slate-900">
                    {KIND_ICON[p.kind]} {l?.name ?? '—'} · <span className="text-indigo-700">{fmtDateTime(p.starts_at, lang)}</span>{' '}
                    <span className="text-xs font-normal text-slate-400">({p.minutes}m)</span>
                  </div>
                  {p.student_note && <div className="mt-0.5 text-xs text-slate-600">💬 {p.student_note}</div>}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Btn variant="success" className="!px-3 !py-1.5 text-xs" disabled={busyId === p.id} onClick={() => approve(p)}>
                    ✅ {t('propApprove')}
                  </Btn>
                  <Btn variant="soft" className="!px-3 !py-1.5 text-xs" disabled={busyId === p.id} onClick={() => openChange(p)}>
                    ✏️ {t('propAskChanges')}
                  </Btn>
                  <Btn variant="danger" className="!px-3 !py-1.5 text-xs" disabled={busyId === p.id} onClick={() => reject(p)}>
                    {t('propReject')}
                  </Btn>
                </div>
              </div>
            )
          })}
        </div>
      </Card>

      <Modal open={!!changing} onClose={() => setChanging(null)} title={`✏️ ${t('propChangeTitle')}`}>
        {changing && (
          <div className="space-y-4">
            <div className="rounded-xl bg-slate-50 p-2.5 text-xs font-bold text-slate-700">
              {learnerMap.get(changing.learner_id)?.name} · {fmtDateTime(changing.starts_at, lang)}
            </div>
            <Field label={t('propTeacherNote')}>
              <textarea
                value={tNote}
                maxLength={300}
                rows={2}
                onChange={(e) => setTNote(e.target.value)}
                className="w-full rounded-xl border border-slate-200 p-2 text-sm"
              />
            </Field>
            <div className="space-y-1.5">
              <div className="text-xs font-bold text-slate-600">{t('propSuggestTime')}</div>
              <div className="grid grid-cols-2 gap-2">
                <input type="date" value={sDate} onChange={(e) => setSDate(e.target.value)} className="h-10 rounded-xl border border-slate-200 px-2 text-sm" />
                <input type="time" value={sTime} onChange={(e) => setSTime(e.target.value)} className="h-10 rounded-xl border border-slate-200 px-2 text-sm" />
              </div>
            </div>
            <Btn className="w-full" disabled={busyId === changing.id} onClick={sendChanges}>
              {t('send')}
            </Btn>
          </div>
        )}
      </Modal>
    </>
  )
}
