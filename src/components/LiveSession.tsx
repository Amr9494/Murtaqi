import { useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useI18n, lessonTitle, listSep } from '../lib/i18n'
import { useAuth } from '../lib/auth'
import { surah } from '../lib/quran'
import { computeProgress, starsFor } from '../lib/progress'
import { assign, type Kind } from '../lib/homework'
import { KINDS, PASS, localDay, ms, nextNew, planItems, planNote, wholeSurah, type Item } from '../lib/book'
import { useLearnerData } from '../lib/data'
import type { Learner, Note, Session, TajweedLesson } from '../lib/types'
import { TO_STUDENT } from '../lib/data'
import {
  fetchTajweedExtras,
  freshAssigned,
  NO_TAJWEED_EXTRAS,
  parseTajweedNote,
  savePlan,
  setTajweedCheck,
  setTajweedHomework,
  tajweedRangeLabel,
  type SessionPlan,
  type TajweedExtras,
  type TajweedRange
} from '../lib/classroom'
import { lessonVerses } from '../lib/tuhfa'
import { isGrown } from '../lib/age'
import { AssignForm, Book, KIND_STYLE, itemLabel } from './Book'
import SurahGrid from './SurahGrid'
import { StickerPicker, giveSticker } from './Stickers'
import { TajweedLessonPicker } from './TajweedReport'
import { Btn, Empty, Field, Spinner, Stars, formatDate } from './ui'

type Tab = Kind | 'tajweed' | 'finish'
interface Mark {
  score: number | null
  mistakes: number
  tajweed_mistakes: number
  note: string
  from: number
  to: number
}
/** واجب المرة اللي فاتت من نوع واحد */
interface Was {
  plan: SessionPlan
  /** الخطة دي لسه مش في القاعدة (واجب قديم اتكتب قبل الدفتر) */
  virtual: boolean
  items: Item[]
  due: string | null
  note: string | null
  updated_at?: string
}

/** الحلقة: الجديد لوحده والمراجعة لوحدها. في كل واحد: سمّع اللي كان عليه، وبعدين اكتب اللي عليه للمرة الجاية */
export default function LiveSession({ learner, initialTab, onDone }: { learner: Learner; initialTab?: Tab; onDone: () => void }) {
  const { t } = useI18n()
  const d = useLearnerData(learner.id)
  if (d.loading) return <Spinner />
  if (d.error) return <Empty>{t('error')}</Empty>
  return <Live learner={learner} initialTab={initialTab} d={d} onDone={onDone} />
}

function Live({ learner, initialTab, d, onDone }: { learner: Learner; initialTab?: Tab; d: ReturnType<typeof useLearnerData>; onDone: () => void }) {
  const { t, lang } = useI18n()
  const { profile } = useAuth()
  const today = localDay()
  const ready = d.plansReady
  const [tab, setTab] = useState<Tab>(initialTab ?? 'new')
  const [plans, setPlans] = useState(d.plans)
  const [sess, setSess] = useState(d.sessions)
  const [err, setErr] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  // لو الحلقة بدأت النهارده ومرّ أقل من ساعتين على آخر تسجيل فيها نكمّلها، وإلا نبدأ حلقة جديدة
  const [startedAt] = useState(() => {
    const p = d.plans.find((x) => {
      if (localDay(x.started_at) !== today) return false
      const last = Math.max(ms(x.started_at), ...d.sessions.filter((s) => s.created_at === x.started_at).map((s) => ms(s.created_at)))
      return Date.now() - last <= 2 * 3600_000
    })
    return p?.started_at ?? new Date().toISOString()
  })
  const isNow = (iso: string) => ms(iso) === ms(startedAt)
  const cur: SessionPlan = plans.find((p) => isNow(p.started_at)) ?? { learner_id: learner.id, started_at: startedAt, assigned: {} }
  const keepPlan = (p: SessionPlan) => setPlans((o) => [p, ...o.filter((x) => ms(x.started_at) !== ms(p.started_at))].sort((a, b) => ms(b.started_at) - ms(a.started_at)))

  const [was, setWas] = useState<Record<Kind, Was | null>>(() => {
    const find = (kind: Kind): Was | null => {
      const row = d.homework.list.find((h) => h.kind === kind)
      const prev = d.plans.find((p) => ms(p.started_at) < ms(startedAt) && p.assigned[kind]?.length)
      const setToday = !!cur.assigned[kind]?.length
      if (row && !setToday && !(prev && row.surahs.every((n) => prev.assigned[kind]!.includes(n)))) {
        const at = new Date(Math.min(ms(row.updated_at ?? startedAt), ms(startedAt) - 1)).toISOString()
        const plan: SessionPlan = { learner_id: learner.id, started_at: at, assigned: { [kind]: row.surahs, notes: { [kind]: row.note } } }
        return { plan, virtual: true, items: row.surahs.map(wholeSurah), due: row.due_date, note: row.note, updated_at: row.updated_at }
      }
      if (!prev) return null
      const w: Was = { plan: prev, virtual: false, items: planItems(prev, kind), due: row?.due_date ?? null, note: planNote(prev, kind), updated_at: row?.updated_at }
      // واجب خلص تسميعه في حلقة قبل كده: مكانه في «اللي فات»
      return w.items.every((i) => {
        const r = resultOf(w, kind, i, d.sessions)
        return r && !isNow(r.created_at)
      })
        ? null
        : w
    }
    return { new: find('new'), review: find('review') }
  })
  /** السور اللي لسه مفتوحة في جدول الواجب */
  const [open, setOpen] = useState<Record<Kind, number[]>>(() => {
    const of = (k: Kind) => (cur.assigned[k]?.length ? [] : d.homework.list.find((h) => h.kind === k)?.surahs ?? [])
    return { new: of('new'), review: of('review') }
  })

  const [marks, setMarks] = useState<Record<string, Mark>>({})
  const [expanded, setExpanded] = useState<string | null>(null)
  const [base, setBase] = useState(9)
  const [others, setOthers] = useState<Record<Kind, Item[]>>({ new: [], review: [] })
  const [adding, setAdding] = useState(false)
  const [addPicked, setAddPicked] = useState<Set<number>>(new Set())

  const [draft, setDraft] = useState<Record<Kind, Item[] | null>>({ new: null, review: null })
  const [editing, setEditing] = useState<Record<Kind, boolean>>({ new: false, review: false })
  const [notes, setNotes] = useState<Record<Kind, string>>(() => ({ new: cur.assigned.notes?.new ?? '', review: cur.assigned.notes?.review ?? '' }))
  const [due, setDue] = useState(() => (cur.assigned.new?.length || cur.assigned.review?.length ? d.homework.list[0]?.due_date ?? '' : ''))
  const [dueTime, setDueTime] = useState('')

  const progress = useMemo(() => computeProgress(sess, d.statuses), [sess, d.statuses])
  const next = useMemo(() => nextNew(learner, [...sess], progress), [learner, sess, progress])

  const markOf = (kind: Kind, i: Item, r: Session | null): Mark =>
    marks[`${kind}:${i.s}`] ??
    (r
      ? { score: r.score, mistakes: r.mistakes, tajweed_mistakes: r.tajweed_mistakes, note: r.teacher_note ?? '', from: r.from_ayah, to: r.to_ayah }
      : { score: null, mistakes: 0, tajweed_mistakes: 0, note: '', from: i.from, to: i.to })

  /** صف في جدول الواجب بيساوي السور اللي لسه ما اتسمّعتش. لو واجب المرة الجاية اتكتب خلاص، الجدول بقى بتاعه */
  const syncOpen = async (kind: Kind, list: number[]) => {
    if (cur.assigned[kind]?.length) return null
    const w = was[kind]
    setOpen((o) => ({ ...o, [kind]: list }))
    if (!list.length) return (await supabase.from('homework').delete().eq('learner_id', learner.id).eq('kind', kind)).error
    return (
      await supabase.from('homework').upsert({ learner_id: learner.id, kind, surahs: list, note: w?.note ?? null, due_date: w?.due ?? null, updated_at: w?.updated_at ?? startedAt })
    ).error
  }

  /** أول تسميع: الواجب القديم ياخد صفحة في الدفتر، والحلقة دي كمان */
  const openPages = async (kind: Kind) => {
    if (!ready) return
    const w = was[kind]
    if (w?.virtual) {
      if (await savePlan(learner.id, w.plan.started_at, w.plan.assigned)) return
      keepPlan(w.plan)
      setWas((o) => ({ ...o, [kind]: { ...w, virtual: false } }))
    }
    if (!plans.some((p) => isNow(p.started_at)) && !(await savePlan(learner.id, startedAt, cur.assigned))) keepPlan(cur)
  }

  const hear = async (kind: Kind, list: { i: Item; r: Session | null }[]) => {
    setBusy(true)
    setErr(null)
    let left = open[kind]
    await openPages(kind)
    for (const { i, r } of list) {
      const m = markOf(kind, i, r)
      const row = {
        learner_id: learner.id,
        session_date: today,
        kind,
        surah: i.s,
        from_ayah: m.from,
        to_ayah: m.to,
        score: m.score ?? base,
        mistakes: m.mistakes,
        tajweed_mistakes: m.tajweed_mistakes,
        teacher_note: m.note.trim() || null,
        created_at: startedAt
      }
      const { data, error } = r
        ? await supabase.from('sessions').update(row).eq('id', r.id).select('*').single()
        : await supabase.from('sessions').insert(row).select('*').single()
      if (error || !data) {
        setErr(t('notSaved'))
        break
      }
      setSess((o) => [data as Session, ...o.filter((x) => x.id !== (data as Session).id)])
      if (left.includes(i.s)) {
        left = left.filter((n) => n !== i.s)
        if (await syncOpen(kind, left)) setErr(t('hwSettleFail'))
        await supabase.from('homework_ticks').delete().eq('learner_id', learner.id).eq('kind', kind).eq('surah', i.s)
      }
    }
    setExpanded(null)
    setBusy(false)
  }

  const undo = async (kind: Kind, i: Item, r: Session) => {
    setBusy(true)
    setErr(null)
    const { error } = await supabase.from('sessions').delete().eq('id', r.id)
    if (error) setErr(t('notSaved'))
    else {
      setMarks((o) => ({ ...o, [`${kind}:${i.s}`]: markOf(kind, i, r) }))
      setSess((o) => o.filter((x) => x.id !== r.id))
      const items = was[kind]?.items ?? []
      if (items.some((x) => x.s === i.s)) {
        const back = items.map((x) => x.s).filter((n) => n === i.s || open[kind].includes(n))
        if (await syncOpen(kind, back)) setErr(t('hwSettleFail'))
      } else setOthers((o) => ({ ...o, [kind]: [...o[kind].filter((x) => x.s !== i.s), i] }))
    }
    setBusy(false)
  }

  const saveNext = async (kind: Kind, items: Item[]) => {
    setBusy(true)
    setErr(null)
    setNotice(null)
    // الواجب القديم ياخد صفحته في الدفتر قبل ما الجديد ياخد مكانه
    const w = was[kind]
    if (ready && w?.virtual && !(await savePlan(learner.id, w.plan.started_at, w.plan.assigned))) {
      keepPlan(w.plan)
      setWas((o) => ({ ...o, [kind]: { ...w, virtual: false } }))
    }
    const res = await assign(learner.id, cur, ready, kind, items, notes[kind].trim() || null, due || null, [], dueTime || null)
    setBusy(false)
    if (res.error) return setErr(t('notSaved'))
    if (res.keptTime) setNotice(t('hwApptKept', { time: res.keptTime }))
    keepPlan(res.plan)
    setOpen((o) => ({ ...o, [kind]: [] }))
    setDraft((o) => ({ ...o, [kind]: null }))
    setEditing((o) => ({ ...o, [kind]: false }))
  }

  // ---------------- التجويد ----------------
  const [tjLessons, setTjLessons] = useState<TajweedLesson[]>([])
  const [tj, setTj] = useState<TajweedExtras>(NO_TAJWEED_EXTRAS)
  const [tjPick, setTjPick] = useState<Set<string> | null>(null)
  const [tjRanges, setTjRanges] = useState<Record<string, TajweedRange | null> | null>(null)
  const [tjSaved, setTjSaved] = useState(false)
  const loadTj = async () => setTj(await fetchTajweedExtras(learner.id))
  useEffect(() => {
    supabase.from('tajweed_lessons').select('*').order('position').then(({ data }) => setTjLessons((data as TajweedLesson[]) ?? []))
    loadTj()
  }, [learner.id])
  const tjPicked = tjPick ?? new Set(tj.homework.map((h) => h.lesson_id))
  const tjRangeMap: Record<string, TajweedRange | null> =
    tjRanges ?? Object.fromEntries(tj.homework.map((h) => [h.lesson_id, parseTajweedNote(h.note).range]))
  const tjTitle = (l: TajweedLesson) => (lessonTitle(l, lang))
  const saveTj = async () => {
    setBusy(true)
    setErr(null)
    const assigned = {
      ...(await freshAssigned(learner.id, startedAt, cur.assigned)),
      tajweed: tjLessons
        .filter((l) => tjPicked.has(l.id))
        .map((l) => {
          const lbl = tajweedRangeLabel(tjRangeMap[l.id], lessonVerses(l).length, lang)
          return lbl ? `${tjTitle(l)} (${lbl})` : tjTitle(l)
        })
    }
    const existingNote = parseTajweedNote(tj.homework[0]?.note).note || null
    const error = (await setTajweedHomework(learner.id, [...tjPicked], existingNote, due || null, tjRangeMap)) || (await savePlan(learner.id, startedAt, assigned))
    setBusy(false)
    if (error) return setErr(t('notSaved'))
    keepPlan({ ...cur, assigned })
    setTjSaved(true)
    loadTj()
  }

  // ---------------- ملاحظات ----------------
  const [sticker, setSticker] = useState<string | null>(null)
  // اللي اتكتب ولسه ما اتحفظش يفضل موجود لو الشاشة اتقفلت
  const [parentNote, setParentNote] = useDraft(`parent.${learner.id}`)
  const [kidNote, setKidNote] = useDraft(`kid.${learner.id}`)
  const [sent, setSent] = useState<Note[]>(() => d.notes.filter((n) => n.author_role !== 'parent' && localDay(n.created_at) === today))
  const [saved, setSaved] = useState(false)
  const [apptDate, setApptDate] = useState('')
  const [apptTime, setApptTime] = useState('16:00')
  const [apptMin, setApptMin] = useState(30)
  const doneSteps = useRef(new Set<string>()) // لو حاجة فشلت وجرّب تاني، اللي اتبعت ما يتبعتش مرتين
  const once = async (key: string, run: () => PromiseLike<unknown>) => {
    if (doneSteps.current.has(key)) return
    const error = await run()
    if (error) throw error
    doneSteps.current.add(key)
  }
  const write = async (body: string, author_role: string) => {
    const { data, error } = await supabase.from('notes').insert({ learner_id: learner.id, body, author_id: profile!.id, author_name: profile!.display_name, author_role }).select('*').single()
    if (data) setSent((o) => [data as Note, ...o])
    return error
  }
  const unsend = async (n: Note) => {
    if (!confirm(t('confirmDelete'))) return
    const { error } = await supabase.from('notes').delete().eq('id', n.id)
    if (error) return setErr(t('notSaved'))
    setSent((o) => o.filter((x) => x.id !== n.id))
  }
  const filled = Boolean(parentNote.trim() || kidNote.trim() || sticker || apptDate)
  const saveNotes = async () => {
    setBusy(true)
    setErr(null)
    try {
      if (parentNote.trim() && profile) await once('note', () => write(parentNote.trim(), 'teacher'))
      if (kidNote.trim() && profile) await once('kid', () => write(kidNote.trim(), TO_STUDENT))
      if (sticker) await once('sticker', () => giveSticker(learner.id, sticker, d.rewards.wish))
      if (tj.ready && apptDate && apptTime)
        await once('appt', async () => (await supabase.from('appointments').insert({ learner_id: learner.id, starts_at: new Date(`${apptDate}T${apptTime}:00`).toISOString(), minutes: apptMin, kind: 'mixed', note: null })).error)
      if (ready && plans.some((p) => isNow(p.started_at))) await once('done', async () => savePlan(learner.id, startedAt, { ...(await freshAssigned(learner.id, startedAt, cur.assigned)), done: true }))
      doneSteps.current.clear()
      setParentNote('')
      setKidNote('')
      setSticker(null)
      setApptDate('')
      setSaved(true)
    } catch {
      setErr(t('notSaved'))
    }
    setBusy(false)
  }

  // ---------------- العرض ----------------
  const heardNow = (kind: Kind) => sess.filter((s) => s.kind === kind && isNow(s.created_at))

  const row = (kind: Kind, i: Item) => {
    const w = was[kind]
    const mine = w?.items.some((x) => x.s === i.s)
    const r = (mine ? resultOf(w!, kind, i, sess) : heardNow(kind).find((s) => s.surah === i.s)) ?? null
    const old = !!r && !isNow(r.created_at)
    const m = markOf(kind, i, r)
    const score = m.score ?? base
    const key = `${kind}:${i.s}`
    const isOpen = expanded === key
    const set = (p: Partial<Mark>) => setMarks((o) => ({ ...o, [key]: { ...m, ...p } }))
    const max = surah(i.s).ayahs
    const counter = (label: string, v: number, lo: number, top: number, on: (v: number) => void, shown = String(v)) => (
      <div className="flex items-center gap-2">
        <span className="flex-1 text-sm font-semibold text-slate-700">{label}</span>
        <button type="button" aria-label={`− ${label}`} disabled={v <= lo} onClick={() => on(v - 1)} className="h-9 w-9 rounded-lg bg-slate-100 font-bold disabled:opacity-30">
          −
        </button>
        <b className="w-11 text-center" dir="ltr">
          {shown}
        </b>
        <button type="button" aria-label={`+ ${label}`} disabled={v >= top} onClick={() => on(v + 1)} className="h-9 w-9 rounded-lg bg-slate-100 font-bold disabled:opacity-30">
          +
        </button>
      </div>
    )
    return (
      <div key={key} data-hear={i.s} className={`rounded-xl border ${r ? 'border-emerald-300 bg-emerald-50' : 'border-slate-200 bg-white'}`}>
        <div className="flex items-center gap-1 px-2">
          <button type="button" aria-expanded={isOpen} disabled={old} onClick={() => setExpanded(isOpen ? null : key)} className="flex min-w-0 flex-1 items-center gap-2 py-2.5 text-start">
            <span aria-hidden>{r ? '✅' : isOpen ? '▾' : '✏️'}</span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold">{itemLabel({ s: i.s, from: m.from, to: m.to }, lang)}</span>
              {!r && d.homework.ticks.some((x) => x.kind === kind && x.surah === i.s) && <span className="block text-[11px] text-emerald-700">✓ {t('hwTicked')}</span>}
              {m.note && !isOpen && <span className="block truncate text-xs text-amber-700">💬 {m.note}</span>}
            </span>
            {m.mistakes + m.tajweed_mistakes > 0 && (
              <span className="text-xs text-rose-600">
                {m.mistakes + m.tajweed_mistakes} {t('stumblesShort')}
              </span>
            )}
            <span className={`rounded-lg px-2 py-0.5 text-sm font-bold ${r ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-700'}`} dir="ltr">
              {score}/10
            </span>
          </button>
          {old ? null : r ? (
            <button type="button" disabled={busy} onClick={() => undo(kind, i, r)} className="h-9 rounded-lg bg-white px-2 text-xs font-bold text-slate-600 ring-1 ring-slate-200 disabled:opacity-50">
              {t('lsUndo')}
            </button>
          ) : (
            <button type="button" disabled={busy} onClick={() => hear(kind, [{ i, r }])} className="h-9 rounded-lg bg-emerald-600 px-2.5 text-xs font-bold text-white disabled:opacity-50">
              {t('lsConfirm')}
            </button>
          )}
        </div>
        {isOpen && (
          <div className="space-y-2 border-t border-slate-100 p-3">
            {counter(t('score'), score, 0, 10, (v) => set({ score: v }), `${score}/10`)}
            {counter(t('mistakes'), m.mistakes, 0, 99, (v) => set({ mistakes: v }))}
            {counter(t('tajweedMistakes'), m.tajweed_mistakes, 0, 99, (v) => set({ tajweed_mistakes: v }))}
            {kind === 'new' && (
              <>
                {counter(t('from'), m.from, 1, m.to, (v) => set({ from: v }))}
                {counter(t('to'), m.to, m.from, max, (v) => set({ to: v }))}
              </>
            )}
            <textarea value={m.note} maxLength={500} rows={2} aria-label={t('teacherNote')} placeholder={t('teacherNote')} onChange={(e) => set({ note: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
            <Btn type="button" variant="success" className="w-full" disabled={busy} onClick={() => hear(kind, [{ i, r }])}>
              {t(r ? 'save' : 'lsConfirm')}
            </Btn>
          </div>
        )}
      </div>
    )
  }

  const section = (kind: Kind) => {
    const w = was[kind]
    const st = KIND_STYLE[kind]
    const mine = w?.items ?? []
    const now = heardNow(kind).filter((s) => !mine.some((i) => i.s === s.surah))
    const extra: Item[] = [...now.map((s) => ({ s: s.surah, from: s.from_ayah, to: s.to_ayah })), ...others[kind].filter((i) => !now.some((s) => s.surah === i.s))]
    const waiting = [...mine, ...others[kind]].filter((i) => !(mine.includes(i) ? resultOf(w!, kind, i, sess) : now.some((s) => s.surah === i.s)))
    const setToday = !!cur.assigned[kind]?.length && !editing[kind]
    /** كان عليه ومفيش درجة: لو سمّعه فعلاً، المدرس نسي يدوس «تأكيد» */
    const missed = mine.filter((i) => !resultOf(w!, kind, i, sess))
    const weak = mine.filter((i) => {
      const r = resultOf(w!, kind, i, sess)
      return !r || (r.score ?? 10) < PASS
    })
    // الجديد: اللي ما اتسمّعش يفضل عليه، وإلا يكمّل من مكانه
    const items = draft[kind] ?? (kind === 'new' ? (weak.length ? weak : [next]) : weak)
    return (
      <div className="space-y-4" key={kind}>
        <section className={`space-y-2 rounded-2xl border p-3 ${st.box}`}>
          <h4 className={`font-extrabold ${st.text}`}>
            {t('bkWas')}
            {w && <span className="ms-2 text-sm font-semibold">📅 {formatDate(localDay(w.plan.started_at), lang)}</span>}
          </h4>
          {w?.note && <p className="text-sm text-slate-700">📝 {w.note}</p>}
          {!mine.length && <p className="text-sm text-slate-600">{t('bkNothing')}</p>}
          {mine.map((i) => row(kind, i))}
          {extra.map((i) => row(kind, i))}
          {waiting.length > 1 && (
            <>
              <label className="block rounded-xl bg-white p-3 text-xs font-bold text-slate-700">
                <span className="flex items-center justify-between">
                  {t('scoreAll')}
                  <span className="flex items-center gap-1.5">
                    <Stars n={starsFor(base)} size={12} /> <b dir="ltr">{base}/10</b>
                  </span>
                </span>
                <input type="range" min={0} max={10} value={base} onChange={(e) => setBase(Number(e.target.value))} className="w-full accent-indigo-600" />
              </label>
              <Btn type="button" variant="success" className="w-full text-sm" disabled={busy} onClick={() => hear(kind, waiting.map((i) => ({ i, r: null })))}>
                {t('bkConfirmAll', { n: waiting.length })}
              </Btn>
            </>
          )}
          {adding ? (
            <div className="space-y-2 rounded-xl bg-white p-3">
              <SurahGrid direction={learner.direction} start={next.s} picked={addPicked} onChange={setAddPicked} />
              <div className="flex gap-2">
                <Btn
                  type="button"
                  className="flex-1"
                  disabled={!addPicked.size}
                  onClick={() => {
                    const have = new Set([...mine, ...extra].map((i) => i.s))
                    const add = [...addPicked].filter((n) => !have.has(n)).map((n) => (kind === 'new' && n === next.s ? next : wholeSurah(n)))
                    setOthers((o) => ({ ...o, [kind]: [...o[kind], ...add] }))
                    setAdding(false)
                  }}
                >
                  {t('lsAddPick')} ({addPicked.size})
                </Btn>
                <Btn type="button" variant="soft" onClick={() => setAdding(false)}>
                  {t('cancel')}
                </Btn>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setAddPicked(new Set())
                setAdding(true)
              }}
              className={`w-full rounded-xl py-2 text-sm font-bold ${st.text}`}
            >
              {t('bkHearOther')}
            </button>
          )}
        </section>

        <section className="space-y-2 rounded-2xl border-2 border-indigo-200 p-3" data-next={kind}>
          <h4 className="font-extrabold text-indigo-900">📌 {t('bkNext')}</h4>
          {setToday && missed.length > 0 && (
            <div data-missed className="space-y-2 rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-900">
              <p>{t('bkMissedScore', { s: missed.map((i) => itemLabel(i, lang)).join(listSep(lang)) })}</p>
              <button
                type="button"
                onClick={() => {
                  setExpanded(`${kind}:${missed[0].s}`)
                  document.querySelector(`[data-hear="${missed[0].s}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' })
                }}
                className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white"
              >
                {t('bkRecord')}
              </button>
            </div>
          )}
          {setToday ? (
            <div className="flex items-start gap-2 rounded-xl bg-indigo-50 p-3">
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-emerald-700">✓ {t('bkSaved')}</div>
                <div className="font-bold">{planItems(cur, kind).map((i) => itemLabel(i, lang)).join(listSep(lang))}</div>
                {cur.assigned.notes?.[kind] && <div className="text-sm text-slate-600">📝 {cur.assigned.notes[kind]}</div>}
              </div>
              <Btn
                type="button"
                variant="soft"
                className="!px-3 !py-1.5 text-sm"
                onClick={() => {
                  setDraft((o) => ({ ...o, [kind]: planItems(cur, kind) }))
                  setEditing((o) => ({ ...o, [kind]: true }))
                }}
              >
                {t('bkChange')}
              </Btn>
            </div>
          ) : (
            <AssignForm
              kind={kind}
              learner={learner}
              items={items}
              onItems={(x) => setDraft((o) => ({ ...o, [kind]: x }))}
              note={notes[kind]}
              onNote={(x) => setNotes((o) => ({ ...o, [kind]: x }))}
              due={due}
              onDue={setDue}
              dueTime={dueTime}
              onDueTime={setDueTime}
              progress={progress}
              sessions={sess}
              start={next.s}
              last={mine}
              busy={busy}
              onSave={() => saveNext(kind, items)}
            />
          )}
        </section>

        <details className="rounded-2xl bg-slate-50 p-3">
          <summary className="cursor-pointer font-extrabold text-slate-700">
            📒 {t('bkHistory')} · {t(kind === 'new' ? 'newHifz' : 'review')}
          </summary>
          <div className="mt-3">
            <Book plans={plans} sessions={sess} only={kind} limit={5} />
          </div>
        </details>
      </div>
    )
  }

  const tabs: Tab[] = ['new', 'review', ...(tj.ready || tab === 'tajweed' ? (['tajweed'] as const) : []), 'finish']
  return (
    <div className="space-y-4">
      <div className="grid gap-1 rounded-2xl bg-slate-100 p-1 text-sm font-bold" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}>
        {tabs.map((k) => (
          <button
            key={k}
            type="button"
            data-tab={k}
            aria-pressed={tab === k}
            onClick={() => {
              setTab(k)
              setAdding(false)
              setErr(null)
            }}
            className={`rounded-xl px-1 py-2.5 ${tab === k ? (k === 'new' || k === 'review' ? KIND_STYLE[k].on : 'bg-slate-800 text-white') : 'text-slate-600'}`}
          >
            {k === 'new' ? t('newHifz') : k === 'review' ? t('review') : k === 'tajweed' ? t('tajweed') : t('bkFinishTab')}
            {(k === 'new' || k === 'review') && cur.assigned[k]?.length ? ' ✓' : ''}
          </button>
        ))}
      </div>
      {!ready && <p className="rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-900">{t('bkSetupHint')}</p>}

      {(tab === 'new' || tab === 'review') && section(tab)}

      {tab === 'tajweed' && (
        <div className="space-y-4">
          {tj.homework.length > 0 && (
            <section className="space-y-2 rounded-2xl border border-teal-200 bg-teal-50 p-3">
              <h4 className="font-extrabold text-teal-900">{t('bkWas')}</h4>
              {tj.homework.map((h) => {
                const les = tjLessons.find((l) => l.id === h.lesson_id)
                if (!les) return null
                const lbl = tajweedRangeLabel(parseTajweedNote(h.note).range, lessonVerses(les).length, lang)
                return (
                  <div key={les.id} className="flex items-center gap-2 rounded-xl bg-white px-3 py-2">
                    <span className="flex-1 text-sm font-bold">
                      {tjTitle(les)}
                      {lbl && <span className="ms-1.5 rounded-full bg-teal-100 px-2 py-0.5 text-[11px] font-bold text-teal-800">{lbl}</span>}
                    </span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true)
                        setErr((await setTajweedCheck(learner.id, les.id, true)) ? t('notSaved') : null)
                        await loadTj()
                        setBusy(false)
                      }}
                      className="rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-bold text-white disabled:opacity-50"
                    >
                      {t('tjApprove')}
                    </button>
                  </div>
                )
              })}
            </section>
          )}
          <section className="space-y-2 rounded-2xl border-2 border-indigo-200 p-3">
            <h4 className="font-extrabold text-indigo-900">📌 {t('bkNext')}</h4>
            <TajweedLessonPicker
              lessons={tjLessons}
              picked={tjPicked}
              ranges={tjRangeMap}
              checkedIds={new Set(tj.checks.map((c) => c.lesson_id))}
              onToggle={(id) => {
                const n = new Set(tjPicked)
                n.has(id) ? n.delete(id) : n.add(id)
                setTjPick(n)
                setTjSaved(false)
              }}
              onRange={(id, r) => {
                setTjRanges({ ...tjRangeMap, [id]: r })
                setTjSaved(false)
              }}
            />
            <Btn type="button" className="w-full" disabled={busy || tjSaved} onClick={saveTj}>
              {tjSaved ? `✓ ${t('bkSaved')}` : t('save')}
            </Btn>
          </section>
        </div>
      )}

      {tab === 'finish' && (
        <div className="space-y-4">
          <div className="space-y-2">
            {KINDS.map((k) => {
              const got = planItems(cur, k)
              return (
                <button key={k} type="button" onClick={() => setTab(k)} className={`block w-full rounded-2xl border p-3 text-start text-sm ${KIND_STYLE[k].box}`}>
                  <span className={`block font-extrabold ${KIND_STYLE[k].text}`}>
                    {KIND_STYLE[k].icon} {t(k === 'new' ? 'newHifz' : 'review')}
                  </span>
                  <span className="block">
                    {t('lsHeard')}: {heardNow(k).map((s) => itemLabel({ s: s.surah, from: s.from_ayah, to: s.to_ayah }, lang)).join(listSep(lang)) || '—'}
                  </span>
                  <span className={`block ${got.length ? '' : 'font-bold text-amber-700'}`}>
                    {t('bkNext')}: {got.length ? got.map((i) => itemLabel(i, lang)).join(listSep(lang)) : `⚠️ ${t('bkMissing')}`}
                  </span>
                </button>
              )
            })}
          </div>
          {d.rewards.ready && !isGrown(learner) && (
            <div>
              <span className="mb-1 block text-sm font-semibold text-slate-700">🎁 {t('stickerGive')}</span>
              <StickerPicker rewards={d.rewards} value={sticker} onChange={setSticker} />
            </div>
          )}
          <Field label={t('lsNoteParent')} hint={t('lsNoteParentHint')}>
            <textarea value={parentNote} maxLength={1000} onChange={(e) => setParentNote(e.target.value)} rows={2} className="w-full rounded-xl border border-slate-200 p-2" />
          </Field>
          <Field label={t('lsNoteKid')} hint={t('lsNoteKidHint')}>
            <textarea value={kidNote} maxLength={1000} onChange={(e) => setKidNote(e.target.value)} rows={2} className="w-full rounded-xl border border-slate-200 p-2" />
          </Field>
          {tj.ready && (
            <div className="space-y-2 rounded-2xl border border-slate-100 p-3">
              <div className="text-sm font-bold text-slate-700">📅 {t('lsNextAppt')}</div>
              <div className="grid grid-cols-3 gap-2">
                <input type="date" aria-label={t('date')} value={apptDate} onChange={(e) => setApptDate(e.target.value)} className="h-10 min-w-0 rounded-xl border border-slate-200 px-2 text-sm" />
                <input type="time" aria-label={t('calTime')} value={apptTime} onChange={(e) => setApptTime(e.target.value)} className="h-10 min-w-0 rounded-xl border border-slate-200 px-2 text-sm" />
                <input type="number" aria-label={t('calMinutes')} min={5} max={240} step={5} value={apptMin} onChange={(e) => setApptMin(Number(e.target.value) || 30)} className="h-10 min-w-0 rounded-xl border border-slate-200 px-2 text-center text-sm" />
              </div>
            </div>
          )}
          <Btn type="button" variant="success" className="w-full !py-3" disabled={busy || !filled} onClick={saveNotes}>
            {saved && !filled ? `✓ ${t('lsNotesSaved')}` : t('lsSaveNotes')}
          </Btn>
          {sent.length > 0 && (
            <section data-sent className="space-y-2 rounded-2xl bg-slate-50 p-3">
              <h4 className="text-sm font-extrabold text-slate-700">{t('lsSentToday')}</h4>
              {sent.map((n) => (
                <div key={n.id} className="flex items-start gap-2 rounded-xl bg-white p-2.5">
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-slate-500">{t(n.author_role === TO_STUDENT ? 'noteToKid' : 'noteToParent')}</div>
                    <p className="whitespace-pre-wrap text-sm">{n.body}</p>
                  </div>
                  {n.author_id === profile?.id && (
                    <button type="button" onClick={() => unsend(n)} aria-label={t('delete')} className="px-1 text-rose-500">
                      ✕
                    </button>
                  )}
                </div>
              ))}
            </section>
          )}
          {saved && !filled && (
            <Btn type="button" variant="soft" className="w-full" onClick={onDone}>
              {t('close')}
            </Btn>
          )}
        </div>
      )}
      {notice && <p role="status" className="rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-900">📅 {notice}</p>}
      {err && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm font-semibold text-rose-700">{err}</p>}
    </div>
  )
}

function useDraft(key: string) {
  const k = `murtaqi.draft.${key}`
  const [v, setV] = useState(() => {
    try {
      return sessionStorage.getItem(k) ?? ''
    } catch {
      return ''
    }
  })
  const set = (x: string) => {
    setV(x)
    try {
      x ? sessionStorage.setItem(k, x) : sessionStorage.removeItem(k)
    } catch {}
  }
  return [v, set] as const
}

/** تسميع السورة دي بعد ما الواجب اتكتب */
function resultOf(w: Was, kind: Kind, i: Item, sessions: Session[]) {
  const at = ms(w.plan.started_at)
  return (
    sessions
      .filter((s) => s.kind === kind && s.surah === i.s && ms(s.created_at) > at && s.from_ayah <= i.to && s.to_ayah >= i.from)
      .sort((a, b) => ms(b.created_at) - ms(a.created_at))[0] ?? null
  )
}
