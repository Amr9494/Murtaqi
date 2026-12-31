import { useMemo, useState } from 'react'
import { useI18n, type Lang } from '../lib/i18n'
import { SURAHS, surah, surahName } from '../lib/quran'
import { buildBook, isWhole, KINDS, localDay, planItems, planNote, planOf, wholeSurah, type BookEntry, type BookLine, type Item } from '../lib/book'
import { supabase } from '../lib/supabase'
import { assign, settleHomework, type Homework, type Kind } from '../lib/homework'
import { memoryStrength, starsFor, type SurahProgress } from '../lib/progress'
import { callMinutes, minutesKey, type CallRow } from '../lib/liveRoom'
import type { SessionPlan } from '../lib/classroom'
import type { Learner, Session } from '../lib/types'
import SurahGrid from './SurahGrid'
import { PickModeToggle, RubPicker, usePickMode } from './RubPicker'
import { Btn, Empty, Field, Stars, formatDate } from './ui'

export const KIND_STYLE = {
  new: { icon: '🌱', box: 'border-emerald-200 bg-emerald-50', text: 'text-emerald-900', on: 'bg-emerald-600 text-white' },
  review: { icon: '🔁', box: 'border-sky-200 bg-sky-50', text: 'text-sky-900', on: 'bg-sky-600 text-white' }
} as const

export const itemLabel = (i: Item, lang: Lang) => surahName(i.s, lang) + (isWhole(i) ? '' : ` (${i.from}–${i.to})`)

// ---------------- كتابة الواجب ----------------
function NewPicker({ learner, items, onChange }: { learner: Learner; items: Item[]; onChange: (x: Item[]) => void }) {
  const { t, lang } = useI18n()
  const [pickMode, setPickMode] = usePickMode()
  const order = learner.direction === 'desc' ? [...SURAHS].reverse() : SURAHS
  const put = (i: number, x: Item) => onChange(items.map((o, j) => (j === i ? x : o)))
  const addNext = () => {
    const last = items[items.length - 1]
    const from = last ? order.findIndex((s) => s.n === last.s) + 1 : 0
    const n = [...order.slice(from), ...order].find((s) => !items.some((x) => x.s === s.n))
    if (n) onChange([...items, wholeSurah(n.n)])
  }
  return (
    <div className="space-y-2">
      <PickModeToggle mode={pickMode} onChange={setPickMode} />
      {items.map((it, i) => {
        const max = surah(it.s).ayahs
        const num = (k: 'from' | 'to', label: string) => {
          const set = (v: number) => {
            const x = Math.min(max, Math.max(1, v))
            put(i, k === 'from' ? { ...it, from: x, to: Math.max(x, it.to) } : { ...it, to: x, from: Math.min(x, it.from) })
          }
          return (
            <div className="flex items-center gap-1">
              <span className="w-7 text-sm font-semibold text-slate-600">{label}</span>
              <button type="button" aria-label={`− ${label}`} onClick={() => set(it[k] - 1)} className="h-10 w-9 shrink-0 rounded-lg bg-slate-100 font-bold">
                −
              </button>
              <input
                type="number"
                inputMode="numeric"
                aria-label={label}
                value={it[k]}
                onFocus={(e) => e.target.select()}
                onChange={(e) => e.target.value && set(Number(e.target.value))}
                className="h-10 w-full min-w-0 rounded-lg border border-slate-200 text-center font-bold"
              />
              <button type="button" aria-label={`+ ${label}`} onClick={() => set(it[k] + 1)} className="h-10 w-9 shrink-0 rounded-lg bg-slate-100 font-bold">
                +
              </button>
            </div>
          )
        }
        return (
          <div key={i} className="space-y-2 rounded-2xl border border-slate-200 bg-white p-3">
            <div className="flex gap-2">
              <select
                aria-label={t('surahWord')}
                value={it.s}
                onChange={(e) => put(i, wholeSurah(Number(e.target.value)))}
                className="h-11 min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-2 font-bold"
              >
                {order.map((s) => (
                  <option key={s.n} value={s.n} disabled={s.n !== it.s && items.some((x) => x.s === s.n)}>
                    {surahName(s.n, lang)} ({s.ayahs}) · {t('juz')} {s.juz}
                  </option>
                ))}
              </select>
              {!isWhole(it) && (
                <button type="button" onClick={() => put(i, wholeSurah(it.s))} className="shrink-0 rounded-xl bg-slate-100 px-2.5 text-xs font-bold text-slate-700">
                  {t('bkWhole')}
                </button>
              )}
              {items.length > 1 && (
                <button type="button" aria-label={t('delete')} onClick={() => onChange(items.filter((_, j) => j !== i))} className="shrink-0 px-1 text-rose-600">
                  ✕
                </button>
              )}
            </div>
            {pickMode === 'rubs' ? (
              <RubPicker surahNum={it.s} from={it.from} to={it.to} onChange={(from, to) => put(i, { ...it, from, to })} />
            ) : (
              <div className="grid grid-cols-2 gap-3">
                {num('from', t('from'))}
                {num('to', t('to'))}
              </div>
            )}
          </div>
        )
      })}
      <button type="button" onClick={addNext} className="w-full rounded-xl py-2 text-sm font-bold text-emerald-700">
        {t('bkMoreSurah')}
      </button>
    </div>
  )
}

export function AssignForm({
  kind,
  learner,
  items,
  onItems,
  note,
  onNote,
  due,
  onDue,
  dueTime,
  onDueTime,
  progress,
  sessions,
  start,
  last,
  busy,
  onSave
}: {
  kind: Kind
  learner: Learner
  items: Item[]
  onItems: (x: Item[]) => void
  note: string
  onNote: (x: string) => void
  due: string
  onDue: (x: string) => void
  dueTime?: string
  onDueTime?: (x: string) => void
  progress: Map<number, SurahProgress>
  sessions: Session[]
  /** السورة اللي الطالب واقف عندها: القايمة تفتح على جزئها */
  start?: number
  last?: Item[]
  busy: boolean
  onSave: () => void
}) {
  const { t } = useI18n()
  const memorized = useMemo(() => [...progress.values()].filter((p) => p.memorized), [progress])
  const sort = (ns: Iterable<number>) => [...new Set(ns)].sort((a, b) => (learner.direction === 'desc' ? b - a : a - b)).map(wholeSurah)
  const suggest = () => {
    const weak = [...memorized].sort((a, b) => memoryStrength(a, sessions) - memoryStrength(b, sessions)).slice(0, 4)
    onItems(sort([...items.map((i) => i.s), ...weak.map((p) => p.n)]))
  }
  return (
    <div className="space-y-3">
      <p className="text-xs text-slate-500">{t(kind === 'new' ? 'bkNewHint' : 'bkReviewHint')}</p>
      {kind === 'new' ? (
        <NewPicker learner={learner} items={items} onChange={onItems} />
      ) : (
        <>
          <div className="flex flex-wrap gap-1.5">
            {memorized.length > 0 && (
              <>
                <Btn type="button" variant="soft" className="!px-3 !py-1.5 text-xs" onClick={suggest}>
                  {t('bkSuggest')}
                </Btn>
                <Btn type="button" variant="soft" className="!px-3 !py-1.5 text-xs" onClick={() => onItems(sort(memorized.map((p) => p.n)))}>
                  🏆 {t('allMemorized', { n: memorized.length })}
                </Btn>
              </>
            )}
            {!!last?.length && (
              <Btn type="button" variant="soft" className="!px-3 !py-1.5 text-xs" onClick={() => onItems(sort(last.map((i) => i.s)))}>
                {t('bkSameAsLast')}
              </Btn>
            )}
          </div>
          <SurahGrid direction={learner.direction} start={items[0]?.s ?? start} picked={new Set(items.map((i) => i.s))} onChange={(s) => onItems(sort(s))} />
        </>
      )}
      <Field label={t(kind === 'new' ? 'bkNoteNew' : 'bkNoteReview')} value={note} maxLength={500} onChange={(e) => onNote(e.target.value)} />
      <div className={onDueTime ? 'grid grid-cols-2 gap-2' : undefined}>
        <Field label={t('hwDue')} hint={onDueTime ? undefined : t('calAutoHint')} type="date" value={due} onChange={(e) => onDue(e.target.value)} />
        {onDueTime && <Field label={t('calTimeOpt')} type="time" value={dueTime ?? ''} onChange={(e) => onDueTime(e.target.value)} />}
      </div>
      {onDueTime && <p className="text-xs text-slate-500">{t('calAutoHint')}</p>}
      <Btn type="button" className="w-full !py-3" disabled={busy || !items.length} onClick={onSave}>
        📌 {t(kind === 'new' ? 'bkSaveNew' : 'bkSaveReview')}
        {kind === 'review' && items.length > 0 && ` (${items.length})`}
      </Btn>
    </div>
  )
}

/** تعديل واجب مكتوب قبل كده، من غير ما نبدأ حلقة */
export function EditHomework({
  learner,
  hw,
  plans,
  plansReady,
  sessions,
  progress,
  onDone
}: {
  learner: Learner
  hw: Homework
  plans: SessionPlan[]
  plansReady: boolean
  sessions: Session[]
  progress: Map<number, SurahProgress>
  onDone: () => void
}) {
  const { t } = useI18n()
  const [plan] = useState<SessionPlan>(() => planOf(hw, plans) ?? { learner_id: learner.id, started_at: hw.updated_at ?? new Date().toISOString(), assigned: {} })
  const known = planItems(plan, hw.kind)
  const [items, setItems] = useState<Item[]>(() => hw.surahs.map((s) => known.find((i) => i.s === s) ?? wholeSurah(s)))
  const [note, setNote] = useState(hw.note ?? '')
  const [due, setDue] = useState(hw.due_date ?? '')
  const [dueTime, setDueTime] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState(false)
  const save = async (list: Item[]) => {
    setBusy(true)
    setErr(false)
    const heard = known.filter((i) => !hw.surahs.includes(i.s) && !list.some((x) => x.s === i.s))
    const { error } = await assign(learner.id, plan, plansReady, hw.kind, list, note.trim() || null, due || null, heard, dueTime || null)
    setBusy(false)
    if (error) return setErr(true)
    onDone()
  }
  return (
    <div className="space-y-3">
      <AssignForm kind={hw.kind} learner={learner} items={items} onItems={setItems} note={note} onNote={setNote} due={due} onDue={setDue} dueTime={dueTime} onDueTime={setDueTime} progress={progress} sessions={sessions} busy={busy} onSave={() => save(items)} />
      {err && <p className="text-sm text-rose-600">{t('notSaved')}</p>}
      <Btn variant="danger" className="w-full" disabled={busy} onClick={() => confirm(t('confirmDelete')) && save([])}>
        {t('delete')}
      </Btn>
    </div>
  )
}

// ---------------- الدفتر ----------------
/** المدرس يكتب درجة نسي يسجلها، أو يصلّح درجة متسجلة، من الدفتر نفسه */
function LineEditor({ i, kind, open, heardAt, edit, onClose }: { i: BookLine; kind: Kind; open: boolean; heardAt: string | null; edit: Edit; onClose: () => void }) {
  const { t } = useI18n()
  const r = i.result
  const max = surah(i.s).ayahs
  const [f, setF] = useState({ score: r?.score ?? 9, mistakes: r?.mistakes ?? 0, tajweed_mistakes: r?.tajweed_mistakes ?? 0, from: r?.from_ayah ?? i.from, to: r?.to_ayah ?? i.to, note: r?.teacher_note ?? '' })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState(false)
  const run = async (job: () => PromiseLike<{ error: unknown }>) => {
    setBusy(true)
    setErr(false)
    const { error } = await job()
    setBusy(false)
    if (error) return setErr(true)
    onClose()
    edit.onSaved()
  }
  const save = () =>
    run(async () => {
      const row = { from_ayah: f.from, to_ayah: f.to, score: f.score, mistakes: f.mistakes, tajweed_mistakes: f.tajweed_mistakes, teacher_note: f.note.trim() || null }
      if (r) return supabase.from('sessions').update(row).eq('id', r.id)
      const at = heardAt ?? new Date().toISOString()
      const res = await supabase.from('sessions').insert({ ...row, learner_id: edit.learnerId, kind, surah: i.s, session_date: localDay(at), created_at: at })
      // الواجب الحالي بس هو اللي يتشال من اللي عليه. القديم واجبه اتبدّل خلاص
      return res.error || !open ? res : settleHomework(edit.learnerId, [{ kind, surah: i.s, to_ayah: f.to }])
    })
  const counter = (label: string, k: 'score' | 'mistakes' | 'tajweed_mistakes' | 'from' | 'to', lo: number, top: number) => (
    <div className="flex items-center gap-2">
      <span className="flex-1 text-sm font-semibold text-slate-700">{label}</span>
      <button type="button" aria-label={`− ${label}`} disabled={f[k] <= lo} onClick={() => setF({ ...f, [k]: f[k] - 1 })} className="h-9 w-9 rounded-lg bg-slate-100 font-bold disabled:opacity-30">
        −
      </button>
      <b className="w-11 text-center" dir="ltr">
        {k === 'score' ? `${f[k]}/10` : f[k]}
      </b>
      <button type="button" aria-label={`+ ${label}`} disabled={f[k] >= top} onClick={() => setF({ ...f, [k]: f[k] + 1 })} className="h-9 w-9 rounded-lg bg-slate-100 font-bold disabled:opacity-30">
        +
      </button>
    </div>
  )
  return (
    <div data-line-editor className="mt-2 space-y-2 rounded-xl bg-white p-3">
      {counter(t('score'), 'score', 0, 10)}
      {counter(t('mistakes'), 'mistakes', 0, 99)}
      {counter(t('tajweedMistakes'), 'tajweed_mistakes', 0, 99)}
      {counter(t('from'), 'from', 1, f.to)}
      {counter(t('to'), 'to', f.from, max)}
      <textarea value={f.note} maxLength={500} rows={2} aria-label={t('teacherNote')} placeholder={t('teacherNote')} onChange={(e) => setF({ ...f, note: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
      {err && <p className="text-sm font-semibold text-rose-600">{t('notSaved')}</p>}
      <div className="flex gap-2">
        <Btn type="button" variant="success" className="flex-1" disabled={busy} onClick={save}>
          {t('save')}
        </Btn>
        {r && !open && (
          <Btn type="button" variant="danger" disabled={busy} onClick={() => confirm(t('confirmDelete')) && run(() => supabase.from('sessions').delete().eq('id', r.id))}>
            {t('delete')}
          </Btn>
        )}
        <Btn type="button" variant="soft" disabled={busy} onClick={onClose}>
          {t('cancel')}
        </Btn>
      </div>
    </div>
  )
}

/** موجودة عند المدرس بس */
interface Edit {
  learnerId: string
  onSaved: () => void
}

function Line({ i, kind, open, heardAt = null, day, edit }: { i: BookLine; kind: Kind; open: boolean; heardAt?: string | null; day: string; edit?: Edit }) {
  const { t, lang } = useI18n()
  const [editing, setEditing] = useState(false)
  const r = i.result
  const slips = r ? r.mistakes + r.tajweed_mistakes : 0
  return (
    <li className="py-1.5">
      <div className="flex items-center gap-2">
        <span className="min-w-0 flex-1 text-sm font-bold">{itemLabel(r ? { s: i.s, from: r.from_ayah, to: r.to_ayah } : i, lang)}</span>
        {slips > 0 && (
          <span className="text-xs text-rose-600">
            {slips} {t('stumblesShort')}
          </span>
        )}
        {r ? (
          <span className="flex items-center gap-1.5">
            <Stars n={starsFor(r.score)} size={11} />
            {r.score != null && (
              <b className="text-sm text-indigo-700" dir="ltr">
                {r.score}/10
              </b>
            )}
          </span>
        ) : (
          <span className={`text-xs font-semibold ${open ? 'text-slate-500' : 'text-amber-700'}`}>{t(open ? 'bkWaiting' : 'bkNotHeard')}</span>
        )}
        {edit && !editing && (
          <button type="button" data-edit-line onClick={() => setEditing(true)} className={`shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-bold ${r ? 'bg-white text-slate-600 ring-1 ring-slate-200' : 'bg-emerald-600 text-white'}`}>
            {t(r ? 'edit' : 'bkRecord')}
          </button>
        )}
      </div>
      {r?.teacher_note && <p className="mt-1 text-xs leading-5 text-amber-900">💬 {r.teacher_note}</p>}
      {r && r.session_date !== day && <div className="text-[11px] text-slate-500">{t('bkHeardOn', { d: formatDate(r.session_date, lang) })}</div>}
      {edit && editing && <LineEditor i={i} kind={kind} open={open} heardAt={heardAt} edit={edit} onClose={() => setEditing(false)} />}
    </li>
  )
}

const asLine = (s: Session): BookLine => ({ s: s.surah, from: s.from_ayah, to: s.to_ayah, result: s })

function EntryPart({ e, kind, edit }: { e: BookEntry; kind: Kind; edit?: Edit }) {
  const { t } = useI18n()
  const st = KIND_STYLE[kind]
  const note = e.plan && e.lines[kind].length ? planNote(e.plan, kind) : null
  if (!e.lines[kind].length && !e.extra[kind].length) return null
  return (
    <div className={`rounded-xl border p-3 ${st.box}`}>
      <div className={`text-sm font-extrabold ${st.text}`}>
        {st.icon} {t(kind === 'new' ? 'newHifz' : 'review')}
      </div>
      {e.lines[kind].length > 0 && (
        <ul className="divide-y divide-black/5">
          {e.lines[kind].map((i) => (
            <Line key={i.s} i={i} kind={kind} open={e.open[kind]} heardAt={e.heardAt[kind]} day={e.day} edit={edit} />
          ))}
        </ul>
      )}
      {note && <p className="mt-1 text-xs text-slate-600">📝 {note}</p>}
      {e.extra[kind].length > 0 && (
        <>
          {e.plan && <div className="mt-2 text-xs font-bold text-slate-500">{t('bkExtra')}</div>}
          <ul className="divide-y divide-black/5">
            {e.extra[kind].map((s) => (
              <Line key={s.id} i={asLine(s)} kind={kind} open={false} day={e.day} edit={edit} />
            ))}
          </ul>
        </>
      )}
    </div>
  )
}

/** كل حلقة بتاريخها: الجديد لوحده والمراجعة لوحدها، ودرجة كل واجب عند تاريخه */
export function Book({ plans, sessions, calls = [], only, limit = 8, edit }: { edit?: Edit; calls?: CallRow[]; plans: SessionPlan[]; sessions: Session[]; only?: Kind; limit?: number }) {
  const { t, lang } = useI18n()
  const [filter, setFilter] = useState<Kind | null>(null)
  const [max, setMax] = useState(limit)
  const book = useMemo(() => buildBook(plans, sessions), [plans, sessions])
  const kinds = only ? [only] : filter ? [filter] : KINDS
  const days = new Map<string, BookEntry[]>()
  for (const e of book) if (kinds.some((k) => e.lines[k].length || e.extra[k].length)) days.set(e.day, [...(days.get(e.day) ?? []), e])
  const list = [...days]
  /** مدة المكالمة في اليوم ده */
  const spent = (day: string) => calls.filter((c) => localDay(c.started_at) === day).reduce((a, c) => a + callMinutes(c), 0)
  return (
    <div className="space-y-3">
      {!only && (
        <div className="flex gap-1.5">
          {([null, ...KINDS] as const).map((k) => (
            <button
              key={k ?? 'all'}
              type="button"
              aria-pressed={filter === k}
              onClick={() => setFilter(k)}
              className={`rounded-full px-3 py-1 text-xs font-bold ${filter === k ? 'bg-slate-800 text-white' : 'bg-slate-100 text-slate-600'}`}
            >
              {k ? `${KIND_STYLE[k].icon} ${t(k === 'new' ? 'newHifz' : 'review')}` : t('bkAll')}
            </button>
          ))}
        </div>
      )}
      {!list.length && <Empty>{t('noSessions')}</Empty>}
      {list.slice(0, max).map(([day, entries]) => (
        <section key={day} className="space-y-2 rounded-2xl border border-slate-100 bg-white p-3">
          <h3 className="font-extrabold text-slate-800">
            📅 {formatDate(day, lang)}
            {day === localDay() && <span className="ms-2 text-xs font-bold text-indigo-600">{t('today')}</span>}
            {spent(day) > 0 && <span className="ms-2 rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-bold text-indigo-700">{t(minutesKey(spent(day)), { n: spent(day) })}</span>}
          </h3>
          {kinds.flatMap((k) => entries.map((e) => <EntryPart key={k + e.at} e={e} kind={k} edit={edit} />))}
        </section>
      ))}
      {list.length > max && (
        <Btn variant="soft" className="w-full text-sm" onClick={() => setMax(max + 10)}>
          {t('calMore', { n: list.length - max })}
        </Btn>
      )}
    </div>
  )
}
