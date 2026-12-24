import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useI18n } from '../lib/i18n'
import type { Learner } from '../lib/types'
import { fetchAppointments, fetchJoinLink, fetchNextAppointment, type Appointment } from '../lib/classroom'
import { Btn, Card, Empty, Field, Modal, Spinner } from './ui'

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate())
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
const localDateStr = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const localTimeStr = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`

function formatTime(iso: string, lang: 'ar' | 'en') {
  return new Date(iso).toLocaleTimeString(lang === 'ar' ? 'ar-EG' : 'en-US', { hour: 'numeric', minute: '2-digit' })
}
function formatDayLabel(d: Date, lang: 'ar' | 'en', todayStr: string, tmrStr: string, tToday: string, tTmr: string) {
  const s = localDateStr(d)
  if (s === todayStr) return tToday
  if (s === tmrStr) return tTmr
  return d.toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', { weekday: 'short', day: 'numeric', month: 'short' })
}

const KIND_ICON: Record<Appointment['kind'], string> = { mixed: '📖', new: '🌱', review: '🔁', tajweed: '🎧' }

/** كاليندر المواعيد للمدرس (أسبوعي + النهارده وبكرة) */
export function TeacherCalendar({ learners, onOpenStudent }: { learners: Learner[]; onOpenStudent: (id: string) => void }) {
  const { t, lang } = useI18n()
  const [weekStart, setWeekStart] = useState(() => startOfDay(new Date()))
  const [ready, setReady] = useState(true)
  const [list, setList] = useState<Appointment[] | null>(null)
  const [editing, setEditing] = useState<Appointment | null>(null)
  const [adding, setAdding] = useState(false)

  // حقول النموذج
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [date, setDate] = useState(() => localDateStr(new Date()))
  const [time, setTime] = useState('16:00')
  const [minutes, setMinutes] = useState(30)
  const [kind, setKind] = useState<Appointment['kind']>('mixed')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  const learnerMap = useMemo(() => new Map(learners.map((l) => [l.id, l])), [learners])
  const learnerIds = useMemo(() => learners.map((l) => l.id), [learners])

  const load = useCallback(async () => {
    const from = weekStart.toISOString()
    const to = addDays(weekStart, 7).toISOString()
    const res = await fetchAppointments(learnerIds, from, to)
    setReady(res.ready)
    setList(res.list)
  }, [learnerIds, weekStart])

  useEffect(() => {
    load()
  }, [load])

  const openAdd = (defaultDate?: Date) => {
    setEditing(null)
    setPicked(new Set(learners.length === 1 ? [learners[0].id] : []))
    setDate(localDateStr(defaultDate ?? new Date()))
    setTime('16:00')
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
    setTime(localTimeStr(d))
    setMinutes(a.minutes)
    setKind(a.kind)
    setNote(a.note ?? '')
    setAdding(true)
  }

  const save = async () => {
    if (!date || !time || !picked.size) return
    setBusy(true)
    const starts_at = new Date(`${date}T${time}:00`).toISOString()
    if (editing) {
      await supabase.from('appointments').update({ starts_at, minutes, kind, note: note.trim() || null }).eq('id', editing.id)
    } else {
      await supabase.from('appointments').insert(
        [...picked].map((learner_id) => ({ learner_id, starts_at, minutes, kind, note: note.trim() || null }))
      )
    }
    setBusy(false)
    setAdding(false)
    load()
  }

  const del = async () => {
    if (!editing || !confirm(t('confirmDelete'))) return
    setBusy(true)
    await supabase.from('appointments').delete().eq('id', editing.id)
    setBusy(false)
    setAdding(false)
    load()
  }

  const repeatNextWeek = async (a: Appointment) => {
    const next = new Date(new Date(a.starts_at).getTime() + 7 * 86400_000).toISOString()
    await supabase.from('appointments').insert({
      learner_id: a.learner_id,
      starts_at: next,
      minutes: a.minutes,
      kind: a.kind,
      note: a.note
    })
    alert(t('saved'))
    load()
  }

  if (!ready) return <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">{t('tjSetup')}</p>
  if (!list) return <Spinner />

  const today = startOfDay(new Date())
  const todayStr = localDateStr(today)
  const tmrStr = localDateStr(addDays(today, 1))
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i))
  const byDay = new Map<string, Appointment[]>()
  for (const a of list) {
    const k = localDateStr(new Date(a.starts_at))
    const arr = byDay.get(k) ?? []
    arr.push(a)
    byDay.set(k, arr)
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Btn variant="soft" className="text-sm" onClick={() => setWeekStart(addDays(weekStart, -7))}>
          ← {t('calPrev')}
        </Btn>
        <Btn variant="soft" className="text-sm" onClick={() => setWeekStart(today)}>
          {t('calThisWeek')}
        </Btn>
        <Btn variant="soft" className="text-sm" onClick={() => setWeekStart(addDays(weekStart, 7))}>
          {t('calNextWeek')} →
        </Btn>
        <div className="flex-1" />
        <Btn onClick={() => openAdd()}>{t('calAdd')}</Btn>
      </div>

      {learners.length === 0 ? (
        <Empty>{t('noStudents')}</Empty>
      ) : (
        <div className="space-y-3">
          {days.map((d) => {
            const k = localDateStr(d)
            const items = byDay.get(k) ?? []
            const isToday = k === todayStr
            return (
              <Card key={k} className={`!p-3 ${isToday ? 'ring-2 ring-indigo-400' : ''}`}>
                <div className="mb-2 flex items-center justify-between">
                  <div className={`font-extrabold ${isToday ? 'text-indigo-700' : 'text-slate-700'}`}>
                    {formatDayLabel(d, lang, todayStr, tmrStr, t('today'), t('calTomorrow'))}
                    <span className="ms-2 text-xs font-normal text-slate-400" dir="ltr">
                      {k}
                    </span>
                  </div>
                  <button type="button" onClick={() => openAdd(d)} className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold text-indigo-700 hover:bg-indigo-50">
                    ＋
                  </button>
                </div>
                {items.length === 0 ? (
                  <div className="text-xs text-slate-400">{t('calNone')}</div>
                ) : (
                  <div className="space-y-1.5">
                    {items.map((a) => {
                      const l = learnerMap.get(a.learner_id)
                      return (
                        <div key={a.id} className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2">
                          <span className="text-lg">{KIND_ICON[a.kind]}</span>
                          <button type="button" onClick={() => openEdit(a)} className="min-w-0 flex-1 text-start">
                            <div className="flex items-center gap-2 font-bold">
                              <span className="text-indigo-700" dir="ltr">
                                {formatTime(a.starts_at, lang)}
                              </span>
                              <span className="truncate">{l?.name ?? '—'}</span>
                              <span className="text-xs font-normal text-slate-400">({a.minutes}m)</span>
                            </div>
                            {a.note && <div className="truncate text-xs text-slate-500">💬 {a.note}</div>}
                          </button>
                          <button
                            type="button"
                            onClick={() => repeatNextWeek(a)}
                            title={t('calRepeat')}
                            className="rounded-lg bg-white px-2 py-1 text-xs font-bold text-slate-600 ring-1 ring-slate-200"
                          >
                            +7
                          </button>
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
                )}
              </Card>
            )
          })}
        </div>
      )}

      <Modal open={adding} onClose={() => setAdding(false)} title={editing ? t('calEdit') : t('calAdd')}>
        <div className="space-y-4">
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
          <div className="flex gap-2">
            <Btn className="flex-1" disabled={busy || !picked.size} onClick={save}>
              {t('save')}
            </Btn>
            {editing && (
              <Btn variant="danger" disabled={busy} onClick={del}>
                {t('delete')}
              </Btn>
            )}
          </div>
        </div>
      </Modal>
    </div>
  )
}

/** كارت الميعاد الجاي + زرار «ادخل الحلقة» للطالب وولي الأمر */
export function NextSessionCard({ learnerId, teacherId }: { learnerId: string; teacherId: string | null }) {
  const { t, lang } = useI18n()
  const [appt, setAppt] = useState<Appointment | null>(null)
  const [link, setLink] = useState<{ url: string; withAssistant: boolean } | null>(null)

  useEffect(() => {
    fetchNextAppointment(learnerId).then(setAppt)
    fetchJoinLink(learnerId, teacherId).then((r) => setLink(r ? { url: r.url, withAssistant: r.withAssistant } : null))
  }, [learnerId, teacherId])

  if (!appt && !link) return null

  const now = Date.now()
  const isNow = appt ? new Date(appt.starts_at).getTime() <= now + 5 * 60_000 : false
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
              {dayLabel} · <span dir="ltr">{formatTime(appt.starts_at, lang)}</span>
            </div>
            {appt.note && <div className="text-xs text-indigo-800">💬 {appt.note}</div>}
          </>
        ) : (
          <div className="font-extrabold text-indigo-950">🎥 {t('kindMixed')}</div>
        )}
      </div>
      {link && (
        <a
          href={link.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-2xl bg-indigo-600 px-4 py-2.5 text-sm font-extrabold text-white shadow-sm transition active:scale-95"
        >
          <span>{t('joinRoom')}</span>
          {link.withAssistant && <span className="rounded-full bg-white/20 px-2 py-0.5 text-xs">{t('withAssistant')}</span>}
        </a>
      )}
    </section>
  )
}
