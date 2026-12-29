import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useI18n, listSep, localeOf, type Lang } from '../lib/i18n'
import { fetchAppointments, type Appointment } from '../lib/classroom'
import { slotStatus, toSlots, type Help, type HelpStatus, type Slot } from '../lib/helpers'
import type { Learner } from '../lib/types'
import AddMate from './AddMate'
import { Btn, Card, Modal, Spinner } from './ui'

export interface Mate {
  id: string
  display_name: string
}
const ICON: Record<HelpStatus, string> = { asked: '⏳', yes: '✅', no: '❌' }
const TONE: Record<HelpStatus, string> = { asked: 'bg-amber-100 text-amber-900', yes: 'bg-emerald-100 text-emerald-900', no: 'bg-slate-200 text-slate-600' }

function when(slot: Slot, lang: Lang) {
  const loc = localeOf(lang, 'en-US')
  const s = new Date(slot.starts_at)
  const time = (d: Date) => d.toLocaleTimeString(loc, { hour: 'numeric', minute: '2-digit' })
  return { day: s.toLocaleDateString(loc, { weekday: 'long', day: 'numeric', month: 'short' }), time: `${time(s)} – ${time(new Date(+s + slot.minutes * 60_000))}` }
}

/** المواعيد الجاية، بتتحدّث لما طلبات الحضور تتغيّر */
function useUpcoming(learnerIds: string[], days: number, stamp: unknown) {
  const [list, setList] = useState<Appointment[] | null>(null)
  const ids = learnerIds.join()
  useEffect(() => {
    let live = true
    const now = Date.now()
    fetchAppointments(ids ? ids.split(',') : [], new Date(now - 5 * 3600_000).toISOString(), new Date(now + days * 86400_000).toISOString()).then((r) => live && r.ready && setList(r.list))
    return () => {
      live = false
    }
  }, [ids, days, stamp])
  return list
}

/** عند المدرس: مين جاي ومين لسه ما ردش. عند المساعد: ردّه هو */
export function HelpBadges({ help, appt, mates, meId }: { help: Help; appt: Appointment; mates: Mate[]; meId: string }) {
  const { t } = useI18n()
  const rows = help.rows.filter((r) => r.appointment_id === appt.id)
  if (!rows.length) return null
  return (
    <span className="mt-1 flex flex-wrap gap-1" data-help={appt.id}>
      {rows.map((r) => (
        <span key={r.helper_id} className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${TONE[r.status]}`}>
          {ICON[r.status]} {r.helper_id === meId ? t(r.status === 'yes' ? 'helpYes' : r.status === 'no' ? 'helpNo' : 'helpAsked') : mates.find((m) => m.id === r.helper_id)?.display_name ?? t('withAssistant')}
        </span>
      ))}
    </span>
  )
}

/** جوه نافذة الميعاد: طلب مساعد معيّن للميعاد ده */
export function HelpForAppointment({ help, appt, mates }: { help: Help; appt: Appointment; mates: Mate[] }) {
  const { t } = useI18n()
  const [busy, setBusy] = useState(false)
  if (!help.ready || !mates.length) return null
  const run = async (p: Promise<unknown>) => {
    setBusy(true)
    if (await p) alert(t('notSaved'))
    setBusy(false)
  }
  return (
    <div className="space-y-1.5 rounded-2xl bg-slate-50 p-3">
      <div className="text-sm font-extrabold text-slate-800">🙋 {t('helpWho')}</div>
      {mates.map((m) => {
        const st = help.rows.find((r) => r.appointment_id === appt.id && r.helper_id === m.id)?.status
        return (
          <div key={m.id} className="flex items-center gap-2 rounded-xl bg-white px-3 py-1.5">
            <span className="min-w-0 flex-1 truncate text-sm font-bold">{m.display_name}</span>
            {st && <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${TONE[st]}`}>{ICON[st]} {t(st === 'yes' ? 'helpComing' : st === 'no' ? 'helpDeclined' : 'helpPending')}</span>}
            {st === 'asked' || st === 'yes' ? (
              <button type="button" disabled={busy} onClick={() => run(help.cancel([appt.id], m.id))} className="px-1 text-xs font-bold text-rose-600">
                {t('helpCancel')}
              </button>
            ) : (
              <button type="button" disabled={busy} onClick={() => run(help.ask([appt.id], [m.id]))} className="rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-bold text-white">
                {t(st ? 'helpAskAgain' : 'helpAskOne')}
              </button>
            )}
          </div>
        )
      })}
    </div>
  )
}

/** المدرس يختار حصص (أو كل مواعيده) ويبعتها لمساعد أو أكتر */
export function AskHelp({ help, learners, mates, meId, onClose, onMates }: { help: Help; learners: Learner[]; mates: Mate[]; meId: string; onClose: () => void; onMates: () => void }) {
  const { t, lang } = useI18n()
  const [days, setDays] = useState(7)
  const mine = useMemo(() => learners.filter((l) => l.teacher_id === meId), [learners, meId])
  const names = useMemo(() => new Map(mine.map((l) => [l.id, l.name])), [mine])
  const list = useUpcoming(mine.map((l) => l.id), days, 0)
  const slots = useMemo(() => toSlots(list ?? [], () => meId), [list, meId])
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [off, setOff] = useState<Set<string>>(new Set())
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState<Slot[] | null>(null)

  const chosen = slots.filter((s) => picked.has(s.key))
  const who = mates.filter((m) => !off.has(m.id))
  const all = slots.length > 0 && chosen.length === slots.length
  const flip = (set: Set<string>, k: string) => {
    const n = new Set(set)
    n.has(k) ? n.delete(k) : n.add(k)
    return n
  }
  const send = async () => {
    setBusy(true)
    const err = await help.ask(chosen.flatMap((s) => s.appts.map((a) => a.id)), who.map((m) => m.id))
    setBusy(false)
    if (err) return alert(t('notSaved'))
    setSent(chosen)
  }
  // من غير أسماء الأطفال، لأن الرسالة بتخرج بره التطبيق
  const text = sent && `${t('helpWaText')}\n${sent.map((s) => `• ${when(s, lang).day} · ${when(s, lang).time}`).join('\n')}\n${location.origin}/teacher`

  return (
    <Modal open onClose={onClose} title={`🙋 ${t('helpTitle')}`}>
      {!help.ready ? (
        <p className="rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-900">{t('helpSetup')}</p>
      ) : sent ? (
        <div className="space-y-3 py-3 text-center">
          <div className="text-4xl">📨</div>
          <p className="font-extrabold text-emerald-800">{t('helpSent', { names: who.map((m) => m.display_name).join(listSep(lang)) })}</p>
          <p className="text-sm leading-6 text-slate-600">{t('helpSentHint')}</p>
          <a href={`https://wa.me/?text=${encodeURIComponent(text!)}`} target="_blank" rel="noopener noreferrer" className="block rounded-2xl bg-emerald-600 px-4 py-2.5 font-bold text-white">
            {t('helpWa')}
          </a>
          <Btn variant="soft" className="w-full" onClick={onClose}>
            {t('close')}
          </Btn>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="space-y-1.5">
            <div className="text-sm font-bold text-slate-700">{t('helpTo')}</div>
            <div className="flex flex-wrap gap-1.5">
              {mates.map((m) => {
                const on = !off.has(m.id)
                return (
                  <button key={m.id} type="button" aria-pressed={on} onClick={() => setOff(flip(off, m.id))} className={`rounded-xl border-2 px-3 py-1.5 text-sm font-bold ${on ? 'border-indigo-500 bg-indigo-50 text-indigo-800' : 'border-slate-200 bg-white text-slate-500'}`}>
                    {on ? '✓ ' : ''}
                    {m.display_name}
                  </button>
                )
              })}
            </div>
            <AddMate meId={meId} have={mates.map((m) => m.id)} onAdded={onMates} />
          </div>
          <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 text-xs font-bold">
            {([7, 14, 30] as const).map((n) => (
              <button key={n} type="button" aria-pressed={days === n} onClick={() => setDays(n)} className={`flex-1 rounded-lg py-1.5 ${days === n ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600'}`}>
                {t(n === 7 ? 'help7' : n === 14 ? 'help14' : 'help30')}
              </button>
            ))}
          </div>
          {!list ? (
            <Spinner />
          ) : !slots.length ? (
            <p className="rounded-xl bg-slate-50 p-4 text-center text-sm text-slate-600">{t('helpNoSlots')}</p>
          ) : (
            <>
              <button type="button" onClick={() => setPicked(all ? new Set() : new Set(slots.map((s) => s.key)))} className="text-sm font-bold text-indigo-700">
                {all ? t('helpNone') : t('helpAll', { n: slots.length })}
              </button>
              <div className="max-h-[38vh] space-y-1.5 overflow-y-auto">
                {slots.map((s) => {
                  const w = when(s, lang)
                  const on = picked.has(s.key)
                  return (
                    <label key={s.key} data-slot className={`flex cursor-pointer items-start gap-2.5 rounded-xl border-2 p-2.5 ${on ? 'border-indigo-500 bg-indigo-50' : 'border-slate-100 bg-white'}`}>
                      <input type="checkbox" checked={on} onChange={() => setPicked(flip(picked, s.key))} className="mt-1 h-4 w-4 shrink-0" />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-extrabold">
                          {w.day} · <span className="whitespace-nowrap">{w.time}</span>
                        </span>
                        <span className="block text-xs text-slate-600">{s.appts.map((a) => names.get(a.learner_id)).filter(Boolean).join(listSep(lang))}</span>
                        <span className="flex flex-wrap gap-1">
                          {mates.map((m) => {
                            const st = slotStatus(help.rows, s, m.id)
                            return st && <span key={m.id} className={`mt-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${TONE[st]}`}>{ICON[st]} {m.display_name}</span>
                          })}
                        </span>
                      </span>
                    </label>
                  )
                })}
              </div>
            </>
          )}
          <Btn className="w-full" disabled={busy || !chosen.length || !who.length} onClick={send}>
            {t('helpSend', { n: chosen.length })}
          </Btn>
        </div>
      )}
    </Modal>
  )
}

/** عند المساعد: الحصص اللي اتطلب يحضرها */
export function HelpInbox({ help, learners, teachers, meId }: { help: Help; learners: Learner[]; teachers: Mate[]; meId: string }) {
  const { t, lang } = useI18n()
  const [busy, setBusy] = useState(false)
  const mine = help.rows.filter((r) => r.helper_id === meId)
  const others = learners.filter((l) => l.teacher_id !== meId)
  const list = useUpcoming(mine.length ? others.map((l) => l.id) : [], 60, help.rows)
  if (!mine.length || !list) return null

  const byId = new Map(others.map((l) => [l.id, l]))
  const asked = new Set(mine.map((r) => r.appointment_id))
  const slots = toSlots(list.filter((a) => asked.has(a.id)), (id) => byId.get(id)?.teacher_id)
  if (!slots.length) return null
  const open = slots.filter((s) => slotStatus(mine, s, meId) === 'asked')
  const coming = slots.filter((s) => slotStatus(mine, s, meId) === 'yes')
  const teacher = (id: string) => teachers.find((x) => x.id === id)?.display_name ?? ''
  const reply = async (list: Slot[], status: 'yes' | 'no') => {
    setBusy(true)
    if (await help.answer(list.flatMap((s) => s.appts.map((a) => a.id)), status)) alert(t('notSaved'))
    setBusy(false)
  }
  const line = (s: Slot) => {
    const w = when(s, lang)
    return (
      <div className="min-w-0 flex-1 basis-48">
        <div className="text-sm font-extrabold">
          {w.day} · <span className="whitespace-nowrap">{w.time}</span>
        </div>
        <div className="text-xs text-slate-600">
          {t('helpWith', { name: teacher(s.teacherId) })} · {s.appts.map((a) => byId.get(a.learner_id)?.name).filter(Boolean).join(listSep(lang))}
        </div>
      </div>
    )
  }

  if (!open.length && !coming.length) return null
  return (
    <Card className="space-y-2.5 !p-3">
      {open.length > 0 && (
        <>
          <h2 className="font-extrabold text-amber-900">🙋 {t('helpInbox')} ({open.length})</h2>
          {open.map((s) => (
            <div key={s.key} data-ask className="flex flex-wrap items-center gap-2 rounded-2xl bg-amber-50 p-2.5">
              {line(s)}
              <div className="flex flex-1 basis-52 gap-2">
                <Btn variant="success" className="flex-1 !px-3 !py-2 text-sm" disabled={busy} onClick={() => reply([s], 'yes')}>
                  ✅ {t('helpYes')}
                </Btn>
                <Btn variant="soft" className="flex-1 !px-3 !py-2 text-sm" disabled={busy} onClick={() => reply([s], 'no')}>
                  {t('helpNo')}
                </Btn>
              </div>
            </div>
          ))}
          {open.length > 1 && (
            <Btn variant="success" className="w-full !py-2 text-sm" disabled={busy} onClick={() => reply(open, 'yes')}>
              ✅ {t('helpYesAll', { n: open.length })}
            </Btn>
          )}
        </>
      )}
      {coming.length > 0 && (
        <details open={!open.length && coming.length < 4}>
          <summary className="cursor-pointer text-sm font-extrabold text-emerald-800">✅ {t('helpMine')} ({coming.length})</summary>
          <div className="mt-2 space-y-1.5">
            {coming.map((s) => (
              <div key={s.key} data-coming className="flex flex-wrap items-center gap-2 rounded-2xl bg-emerald-50 p-2.5">
                {line(s)}
                <button type="button" disabled={busy} onClick={() => confirm(t('helpBackOutSure')) && reply([s], 'no')} className="text-xs font-bold text-rose-600">
                  {t('helpBackOut')}
                </button>
              </div>
            ))}
          </div>
        </details>
      )}
    </Card>
  )
}

/** نافذة مشاركة الكاليندر مع المدرسين (زي Outlook): يشوفوا كل مواعيدك ويختاروا يحضروا اللي يناسبهم */
export function ShareCalendar({ meId, mates, onMates, onClose }: { meId: string; mates: Mate[]; onMates: () => void; onClose: () => void }) {
  const { t } = useI18n()
  const [busyId, setBusyId] = useState<string | null>(null)

  const remove = async (id: string) => {
    setBusyId(id)
    const { error } = await supabase.from('teacher_assistants').delete().eq('teacher_id', meId).eq('assistant_id', id)
    setBusyId(null)
    if (error) return alert(t('notSaved'))
    onMates()
  }

  return (
    <Modal open onClose={onClose} title={`🔗 ${t('calShareTitle')}`}>
      <div className="space-y-4">
        <p className="rounded-2xl bg-indigo-50 p-3 text-xs leading-5 text-indigo-900">{t('calShareHint')}</p>
        <div className="space-y-2">
          <div className="text-sm font-extrabold text-slate-700">{t('calSharedWith')}</div>
          {mates.length === 0 ? (
            <p className="rounded-xl bg-slate-50 p-3 text-center text-xs text-slate-500">{t('calShareNone')}</p>
          ) : (
            <div className="space-y-1.5">
              {mates.map((m) => (
                <div key={m.id} className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2">
                  <span className="font-bold text-slate-800">👤 {m.display_name}</span>
                  <button
                    type="button"
                    disabled={busyId === m.id}
                    onClick={() => remove(m.id)}
                    className="rounded-lg px-2 py-1 text-xs font-bold text-rose-600 hover:bg-rose-50 disabled:opacity-40"
                  >
                    {t('removeAssistant')}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="border-t border-slate-100 pt-3">
          <AddMate meId={meId} have={mates.map((m) => m.id)} onAdded={onMates} />
        </div>
      </div>
    </Modal>
  )
}
