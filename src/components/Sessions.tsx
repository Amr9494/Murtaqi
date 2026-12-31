import { useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { supabase } from '../lib/supabase'
import { SURAHS, surah, surahName } from '../lib/quran'
import { localeOf, useI18n, type TKey, listSep } from '../lib/i18n'
import { useAuth } from '../lib/auth'
import type { Learner, Note, Session, SurahStatus } from '../lib/types'
import { localDay } from '../lib/book'
import { fetchHomework, restoreHomework, settleHomework, NO_HOMEWORK, type Homework } from '../lib/homework'
import { computeProgress, groupScore, groupSessions, starsFor, daysSince, type SurahProgress } from '../lib/progress'
import { TO_STUDENT, fetchAllSessions, fetchRewards, NO_REWARDS } from '../lib/data'
import type { SessionPlan } from '../lib/classroom'
import { isGrown, StarsOnlyContext, useGrown } from '../lib/age'
import { callMinutes, minutesKey, type CallRow } from '../lib/liveRoom'
import SurahGrid from './SurahGrid'
import { PickModeToggle, RubPicker, usePickMode } from './RubPicker'
import { StickerPicker, giveSticker } from './Stickers'
import { Btn, Stars, Empty, formatDate, ProgressBar, Modal } from './ui'

interface Mark {
  /** null = الدرجة العامة */
  score: number | null
  mistakes: number
  tajweed_mistakes: number
  note: string
}

// ---------------- نموذج تسجيل حلقة (للمدرس) ----------------
export function SessionForm({
  learner,
  initial,
  onDone
}: {
  learner: Learner
  initial?: Partial<Session>
  onDone: () => void
}) {
  const { t, lang } = useI18n()
  const { profile } = useAuth()
  const [pickMode, setPickMode] = usePickMode()
  const today = localDay()
  const [batchTs] = useState(() => new Date().toISOString())
  const [f, setF] = useState({
    session_date: initial?.session_date ?? today,
    kind: (initial?.kind ?? 'new') as 'new' | 'review',
    surah: initial?.surah ?? 114,
    from_ayah: initial?.from_ayah ?? 1,
    to_ayah: initial?.to_ayah ?? surah(initial?.surah ?? 114).ayahs,
    score: initial?.score ?? 8,
    mistakes: initial?.mistakes ?? 0,
    tajweed_mistakes: initial?.tajweed_mistakes ?? 0,
    teacher_note: initial?.teacher_note ?? ''
  })
  const [busy, setBusy] = useState(false)
  const [busySurah, setBusySurah] = useState<number | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [rewards, setRewards] = useState(NO_REWARDS)
  const [sticker, setSticker] = useState<string | null>(null)
  useEffect(() => {
    if (initial?.id) return
    fetchRewards(learner.id).then(setRewards)
    fetchHomework(learner.id).then(setHwData)
    Promise.all([
      fetchAllSessions(learner.id),
      supabase.from('surah_status').select('*').eq('learner_id', learner.id)
    ]).then(([s, st]) => {
      const p = computeProgress(s, (st.data as SurahStatus[]) ?? [])
      setMemorized([...p.values()].filter((x) => x.memorized).map((x) => x.n))
    })
  }, [learner.id, initial?.id])
  // أكتر من سورة في نفس الحلقة: كل سورة كاملة، وأخطاءها لوحدها، وتتأكد سورة سورة
  const [memorized, setMemorized] = useState<number[]>([])
  const [multi, setMulti] = useState((!initial?.id && initial?.kind === 'review'))
  const [picked, setPicked] = useState<Set<number>>(() => new Set(initial?.surah ? [initial.surah] : []))
  const [hwData, setHwData] = useState(NO_HOMEWORK)
  const [fromHw, setFromHw] = useState(false)
  const [showGrid, setShowGrid] = useState(true)
  const [open, setOpen] = useState<number | null>(null)
  const [marks, setMarks] = useState<Record<number, Mark>>({})
  /** السور اللي اتأكدت واتحفظت فعلاً في قاعدة البيانات (surah -> session.id) */
  const [confirmed, setConfirmed] = useState<Record<number, string>>({})
  const [cleared, setCleared] = useState<Record<number, Homework>>({})
  // واجب الجديد ليه آيات محددة وبيتسمّع من «ابدأ الحلقة»
  const pending = f.kind === 'review' ? hwData.list.find((h) => h.kind === 'review') : undefined
  const loadHomework = (h: Homework) => {
    setMulti(true)
    setPicked(new Set(h.surahs))
    setFromHw(true)
    setShowGrid(false)
  }
  const list = useMemo(() => [...picked].sort((a, b) => (learner.direction === 'desc' ? b - a : a - b)), [picked, learner.direction])
  const markOf = (n: number): Mark => marks[n] ?? { score: null, mistakes: 0, tajweed_mistakes: 0, note: '' }
  const mark = (n: number, p: Partial<Mark>) => setMarks((o) => ({ ...o, [n]: { ...markOf(n), ...p } }))
  const max = surah(f.surah).ayahs
  const set = (p: Partial<typeof f>) => setF((o) => ({ ...o, ...p }))

  const rowFor = (n: number) => ({
    session_date: f.session_date,
    kind: f.kind,
    learner_id: learner.id,
    surah: n,
    from_ayah: 1,
    to_ayah: surah(n).ayahs,
    score: markOf(n).score ?? f.score,
    mistakes: markOf(n).mistakes,
    tajweed_mistakes: markOf(n).tajweed_mistakes,
    teacher_note: markOf(n).note.trim() || null,
    created_at: batchTs
  })

  const confirmOne = async (n: number) => {
    setBusySurah(n)
    setErr(null)
    const r = rowFor(n)
    const existingId = confirmed[n]
    if (existingId) {
      const { error } = await supabase.from('sessions').update(r).eq('id', existingId)
      setBusySurah(null)
      if (error) return setErr(error.message)
      setOpen(null)
      return
    }
    const { data, error } = await supabase.from('sessions').insert(r).select('id').single()
    if (error) {
      setBusySurah(null)
      return setErr(error.message)
    }
    setConfirmed((o) => ({ ...o, [n]: (data as { id: string } | null)?.id ?? 'saved' }))
    const res = await settleHomework(learner.id, [r])
    if (res.error) setErr(t('hwSettleFail'))
    const was = res.before[0]
    if (was) setCleared((o) => ({ ...o, [n]: was }))
    fetchHomework(learner.id).then(setHwData)
    setBusySurah(null)
    setOpen(null)
  }

  const undoOne = async (n: number) => {
    const id = confirmed[n]
    if (!id) return
    setBusySurah(n)
    setErr(null)
    const { error } = await supabase.from('sessions').delete().eq('id', id)
    if (error) {
      setBusySurah(null)
      return setErr(t('error'))
    }
    if (cleared[n]) {
      if (await restoreHomework(cleared[n], n, learner.direction)) setErr(t('hwSettleFail'))
      fetchHomework(learner.id).then(setHwData)
    }
    setConfirmed((o) => {
      const next = { ...o }
      delete next[n]
      return next
    })
    setBusySurah(null)
  }

  const save = async () => {
    setBusy(true)
    setErr(null)
    const row = {
      ...f,
      from_ayah: Math.min(Math.max(1, f.from_ayah), max),
      to_ayah: Math.min(Math.max(f.from_ayah, f.to_ayah), max),
      teacher_note: f.teacher_note.trim() || null,
      learner_id: learner.id
    }
    const remaining = multi ? list.filter((n) => !confirmed[n]).map(rowFor) : []
    if (initial?.id) {
      const res = await supabase.from('sessions').update(row).eq('id', initial.id)
      if (res.error) {
        setBusy(false)
        return setErr(res.error.message)
      }
    } else if (!multi) {
      const res = await supabase.from('sessions').insert(row)
      if (res.error) {
        setBusy(false)
        return setErr(res.error.message)
      }
      if ((await settleHomework(learner.id, [row])).error) alert(t('hwSettleFail'))
    } else if (remaining.length > 0) {
      const res = await supabase.from('sessions').insert(remaining)
      if (res.error) {
        setBusy(false)
        return setErr(res.error.message)
      }
      if ((await settleHomework(learner.id, remaining)).error) alert(t('hwSettleFail'))
    }
    if (!initial?.id) {
      // الملاحظة العامة على حلقة فيها كذا سورة بتروح لصفحة الملاحظات
      if (multi && row.teacher_note && profile)
        await supabase.from('notes').insert({ learner_id: learner.id, body: row.teacher_note, author_id: profile.id, author_name: profile.display_name, author_role: 'teacher' })
    }
    if (sticker && (await giveSticker(learner.id, sticker, rewards.wish))) alert(t('stickerFail'))
    setBusy(false)
    onDone()
  }

  const remove = async () => {
    if (!initial?.id || !confirm(t('confirmDelete'))) return
    await supabase.from('sessions').delete().eq('id', initial.id)
    onDone()
  }

  const num = (k: 'from_ayah' | 'to_ayah' | 'mistakes' | 'tajweed_mistakes', label: TKey, maxV?: number) => (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold text-slate-700">{t(label)}</span>
      <div className="flex items-center gap-1">
        <button type="button" className="h-10 w-10 rounded-xl bg-slate-100 text-lg font-bold" onClick={() => set({ [k]: Math.max(k.includes('ayah') ? 1 : 0, f[k] - 1) })}>
          −
        </button>
        <input
          type="number"
          inputMode="numeric"
          value={f[k]}
          min={0}
          max={maxV}
          onChange={(e) => set({ [k]: Number(e.target.value) || 0 })}
          className="h-10 w-full min-w-0 rounded-xl border border-slate-200 text-center font-bold"
        />
        <button type="button" className="h-10 w-10 rounded-xl bg-slate-100 text-lg font-bold" onClick={() => set({ [k]: Math.min(maxV ?? 999, f[k] + 1) })}>
          +
        </button>
      </div>
    </label>
  )

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2">
        {(['new', 'review'] as const).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => {
              set({ kind: k })
              if (!initial?.id && k !== f.kind) setMulti(k === 'review')
            }}
            className={`rounded-2xl py-3 font-bold ${f.kind === k ? (k === 'new' ? 'bg-emerald-600 text-white' : 'bg-sky-600 text-white') : 'bg-slate-100 text-slate-600'}`}
          >
            {k === 'new' ? '🌱 ' + t('newHifz') : '🔁 ' + t('review')}
          </button>
        ))}
      </div>
      {!initial?.id && !fromHw && pending && (
        <button type="button" onClick={() => loadHomework(pending)} className="flex w-full items-center gap-3 rounded-2xl border-2 border-sky-200 bg-sky-50 p-3 text-start">
          <span className="text-2xl">📌</span>
          <span className="flex-1 font-bold text-sky-900">{t('hwPending', { n: pending.surahs.length })}</span>
          <span className="rounded-xl bg-sky-600 px-3 py-1.5 text-sm font-bold text-white">{t('hwGrade')}</span>
        </button>
      )}
      {!initial?.id && !fromHw && (
        <div className="grid grid-cols-2 gap-1 rounded-2xl bg-slate-100 p-1 text-sm font-bold">
          {[false, true].map((m) => (
            <button key={String(m)} type="button" aria-pressed={multi === m} onClick={() => setMulti(m)} className={`rounded-xl py-2 ${multi === m ? 'bg-white text-indigo-700 shadow' : 'text-slate-500'}`}>
              {t(m ? 'manySurahs' : 'oneSurah')}
            </button>
          ))}
        </div>
      )}
      <div className="grid grid-cols-2 gap-3">
        <label className={multi ? 'col-span-2 block' : 'block'}>
          <span className="mb-1 block text-sm font-semibold text-slate-700">{t('date')}</span>
          <input type="date" value={f.session_date} onChange={(e) => set({ session_date: e.target.value })} className="h-10 w-full rounded-xl border border-slate-200 px-2" />
        </label>
        {!multi && (
          <>
            <label className="block">
              <span className="mb-1 block text-sm font-semibold text-slate-700">{t('surahWord')}</span>
              <select
                value={f.surah}
                onChange={(e) => {
                  const n = Number(e.target.value)
                  set({ surah: n, from_ayah: 1, to_ayah: surah(n).ayahs })
                }}
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-2"
              >
                {[...SURAHS].reverse().map((s) => (
                  <option key={s.n} value={s.n}>
                    {s.n}. {surahName(s.n, lang)} ({s.ayahs})
                  </option>
                ))}
              </select>
            </label>
            <div className="col-span-2">
              <PickModeToggle mode={pickMode} onChange={setPickMode} />
            </div>
            {pickMode === 'rubs' ? (
              <div className="col-span-2">
                <RubPicker surahNum={f.surah} from={f.from_ayah} to={f.to_ayah} onChange={(from_ayah, to_ayah) => set({ from_ayah, to_ayah })} />
              </div>
            ) : (
              <>
                {num('from_ayah', 'from', max)}
                {num('to_ayah', 'to', max)}
              </>
            )}
          </>
        )}
      </div>
      {multi && (
        <>
          {fromHw && <p className="rounded-xl bg-sky-50 p-3 text-sm leading-6 text-sky-900">{t('hwGradeHint')}</p>}
          {!showGrid ? null : (
          <SurahGrid
            direction={learner.direction}
            picked={picked}
            onChange={setPicked}
            extra={
              memorized.length > 0 && (
                <Btn type="button" variant="soft" className="flex-1" onClick={() => setPicked(new Set(memorized))}>
                  🏆 {t('allMemorized', { n: memorized.length })}
                </Btn>
              )
            }
          />
          )}
          {list.length > 0 && (
            <div className="rounded-2xl border border-slate-100 p-2">
              <div className="mb-1 flex items-center justify-between px-1 text-sm font-extrabold">
                <span>
                  {t('pickedSurahs', { n: list.length })}
                  {Object.keys(confirmed).length > 0 && (
                    <span className="ms-2 rounded-full bg-emerald-100 px-2 py-0.5 text-xs text-emerald-800">
                      {t('lsCount', { n: Object.keys(confirmed).length })}
                    </span>
                  )}
                </span>
                <button type="button" onClick={() => setPicked(new Set(Object.keys(confirmed).map(Number)))} className="text-rose-600">
                  {t('clearAll')}
                </button>
              </div>
              <div className="max-h-[50vh] space-y-1.5 overflow-y-auto">
                {list.map((n) => {
                  const m = markOf(n)
                  const score = m.score ?? f.score
                  const isConfirmed = Boolean(confirmed[n])
                  const ticked = fromHw && hwData.ticks.some((x) => x.kind === f.kind && x.surah === n)
                  const counter = (k: 'score' | 'mistakes' | 'tajweed_mistakes', label: string, v: number, top: number) => (
                    <div className="flex items-center gap-2">
                      <span className="flex-1 text-sm font-semibold text-slate-700">{label}</span>
                      <button type="button" aria-label={`− ${label}`} disabled={v <= 0} onClick={() => mark(n, { [k]: v - 1 })} className="h-9 w-9 rounded-lg bg-slate-100 font-bold disabled:opacity-30">
                        −
                      </button>
                      <b className="w-10 text-center">{k === 'score' ? `${v}/10` : v}</b>
                      <button type="button" aria-label={`+ ${label}`} disabled={v >= top} onClick={() => mark(n, { [k]: v + 1 })} className="h-9 w-9 rounded-lg bg-slate-100 font-bold disabled:opacity-30">
                        +
                      </button>
                    </div>
                  )
                  return (
                    <div key={n} className={`rounded-xl border transition ${isConfirmed ? 'border-emerald-300 bg-emerald-50/70' : 'border-transparent bg-slate-50'}`}>
                      <div className="flex items-center gap-1 px-1">
                        <button type="button" aria-expanded={open === n} onClick={() => setOpen(open === n ? null : n)} className="flex min-w-0 flex-1 items-center gap-2 px-1 py-2.5 text-start">
                          <span className="text-slate-400">{open === n ? '▾' : isConfirmed ? '✅' : '✏️'}</span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-bold">
                              {surahName(n, lang)} {ticked && <span className="text-xs text-emerald-600">✓ {t('hwTicked')}</span>}
                            </span>
                            {m.note && open !== n && <span className="block truncate text-xs text-amber-700">💬 {m.note}</span>}
                          </span>
                          {m.mistakes + m.tajweed_mistakes > 0 && (
                            <span className="text-xs text-rose-600">
                              {m.mistakes + m.tajweed_mistakes} {t('stumblesShort')}
                            </span>
                          )}
                          <span className={`rounded-lg px-2 py-0.5 text-sm font-bold ${isConfirmed ? 'bg-emerald-600 text-white' : m.score == null ? 'bg-slate-200 text-slate-600' : 'bg-indigo-600 text-white'}`} dir="ltr">
                            {score}/10
                          </span>
                        </button>
                        {!isConfirmed ? (
                          <>
                            <button
                              type="button"
                              disabled={busySurah != null}
                              onClick={() => confirmOne(n)}
                              className="h-9 shrink-0 rounded-lg bg-emerald-600 px-2.5 text-xs font-bold text-white active:scale-95 disabled:opacity-50"
                            >
                              {t('lsConfirm')}
                            </button>
                            <button
                              type="button"
                              aria-label={`${t(fromHw ? 'hwNotDone' : 'delete')} ${surahName(n, lang)}`}
                              onClick={() => setPicked(new Set(list.filter((x) => x !== n)))}
                              className="h-9 shrink-0 rounded-lg px-2 text-xs font-bold text-rose-600"
                            >
                              {fromHw ? t('hwNotDone') : '✕'}
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            disabled={busySurah != null}
                            onClick={() => undoOne(n)}
                            className="h-9 shrink-0 rounded-lg bg-white px-2 text-xs font-bold text-slate-600 ring-1 ring-slate-200"
                          >
                            {t('lsUndo')}
                          </button>
                        )}
                      </div>
                      {open === n && (
                        <div className="m-1 space-y-2 rounded-xl bg-white p-3 shadow-sm">
                          {counter('score', t('score'), score, 10)}
                          {counter('mistakes', t('mistakes'), m.mistakes, 99)}
                          {counter('tajweed_mistakes', t('tajweedMistakes'), m.tajweed_mistakes, 99)}
                          <input
                            value={m.note}
                            maxLength={500}
                            onChange={(e) => mark(n, { note: e.target.value })}
                            placeholder={t('surahNote', { s: surahName(n, lang) })}
                            aria-label={t('surahNote', { s: surahName(n, lang) })}
                            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                          />
                          <Btn type="button" variant="success" className="w-full !py-2 text-sm" disabled={busySurah != null} onClick={() => confirmOne(n)}>
                            {isConfirmed ? t('save') : t('lsConfirm')}
                          </Btn>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          )}
          {fromHw && !showGrid && (
            <Btn type="button" variant="ghost" className="w-full text-sm" onClick={() => setShowGrid(true)}>
              ＋ {t('hwAddMore')}
            </Btn>
          )}
          {fromHw && pending && pending.surahs.some((n) => !picked.has(n)) && (
            <p className="rounded-xl bg-amber-50 p-2 text-sm text-amber-800">{t('hwRest', { n: pending.surahs.filter((n) => !picked.has(n)).length })}</p>
          )}
          {f.kind === 'new' && list.length > 0 && <p className="rounded-xl bg-amber-50 p-2 text-sm text-amber-800">{t('newManyHint')}</p>}
        </>
      )}
      <div>
        <div className="mb-1 flex items-center justify-between text-sm font-semibold text-slate-700">
          <span>{t(multi ? 'scoreAll' : 'score')}</span>
          <span className="flex items-center gap-2">
            <Stars n={starsFor(f.score)} /> <b className="text-lg text-indigo-700">{f.score}/10</b>
          </span>
        </div>
        <input type="range" min={0} max={10} value={f.score} onChange={(e) => set({ score: Number(e.target.value) })} className="w-full accent-indigo-600" />
      </div>
      {!multi && (
        <div className="grid grid-cols-2 gap-3">
          {num('mistakes', 'mistakes')}
          {num('tajweed_mistakes', 'tajweedMistakes')}
        </div>
      )}
      <label className="block">
        <span className="mb-1 block text-sm font-semibold text-slate-700">{t(multi ? 'generalNote' : 'teacherNote')}</span>
        <textarea
          value={f.teacher_note}
          onChange={(e) => set({ teacher_note: e.target.value })}
          rows={2}
          className="w-full rounded-xl border border-slate-200 p-2"
        />
      </label>
      {rewards.ready && !isGrown(learner) && (
        <div>
          <span className="mb-1 block text-sm font-semibold text-slate-700">🎁 {t('stickerGive')}</span>
          <StickerPicker rewards={rewards} value={sticker} onChange={setSticker} />
        </div>
      )}
      {err && <p className="text-sm text-rose-600">{err}</p>}
      <div className="flex gap-2">
        <Btn onClick={save} disabled={busy || (multi && !list.length)} className="flex-1">
          {multi
            ? list.filter((n) => !confirmed[n]).length > 1
              ? t('saveMany', { n: list.filter((n) => !confirmed[n]).length })
              : list.every((n) => confirmed[n])
                ? t('lsFinish')
                : t('save')
            : t('save')}
        </Btn>
        {initial?.id && (
          <Btn variant="danger" onClick={remove}>
            {t('delete')}
          </Btn>
        )}
      </div>
    </div>
  )
}

// ---------------- قائمة الحلقات ----------------
export function SessionList(p: { sessions: Session[]; plans?: SessionPlan[]; onEdit?: (s: Session) => void; onDeleteMany?: (ids: string[]) => void; limit?: number }) {
  const { t, lang } = useI18n()
  const groups = groupSessions(p.sessions).slice(0, p.limit)
  const planByTs = useMemo(() => new Map((p.plans ?? []).map((x) => [x.started_at, x])), [p.plans])
  if (!groups.length) return <Empty>{t('noSessions')}</Empty>

  // حلقة فيها جديد ومراجعة بتظهر مجموعتين، والواجب يتكتب مرة واحدة
  const shown = new Set<string>()
  const renderPlan = (createdAt: string) => {
    if (shown.has(createdAt)) return null
    shown.add(createdAt)
    const plan = planByTs.get(createdAt)
    if (!plan) return null
    const a = plan.assigned
    const parts: string[] = []
    if (a.new?.length) parts.push(`🌱 ${a.new.map((n) => surahName(n, lang) + (a.ranges?.[n] ? ` (${a.ranges[n].join('–')})` : '')).join(listSep(lang))}`)
    if (a.review?.length) parts.push(`🔁 ${a.review.map((n) => surahName(n, lang)).join(listSep(lang))}`)
    if (a.tajweed?.length) parts.push(`🎧 ${a.tajweed.join(listSep(lang))}`)
    if (!parts.length) return null
    return (
      <div className="mt-2 rounded-xl bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-900">
        📌 {t('lsGot')}: {parts.join(' · ')}
      </div>
    )
  }

  return (
    <div className="space-y-2">
      {groups.map((g) => {
        const planEl = renderPlan(g[0].created_at)
        if (g.length === 1)
          return (
            <div key={g[0].id}>
              <SessionRows sessions={g} onEdit={p.onEdit} />
              {planEl}
            </div>
          )
        const slips = g.reduce((a, s) => a + s.mistakes + s.tajweed_mistakes, 0)
        const score = groupScore(g)
        const notes = g.filter((s) => s.teacher_note).length
        return (
          <details key={g[0].id} className="rounded-2xl border border-slate-100 bg-white p-3">
            <summary className="cursor-pointer list-none">
              <div className="flex items-center gap-3">
                <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl text-lg ${g[0].kind === 'new' ? 'bg-emerald-50' : 'bg-sky-50'}`}>{g[0].kind === 'new' ? '🌱' : '🔁'}</span>
                <div className="min-w-0 flex-1">
                  <div className="font-bold">
                    {g[0].kind === 'new' ? t('newHifz') : t('review')} · {t('surahsN', { n: g.length })} <span className="text-slate-400">▾</span>
                  </div>
                  <div className="truncate text-xs text-slate-500">
                    {formatDate(g[0].session_date, lang)} · {g.map((s) => surahName(s.surah, lang)).join(listSep(lang))}
                  </div>
                  {slips > 0 && (
                    <div className="text-xs text-rose-500">
                      {slips} {t('stumblesShort')}
                    </div>
                  )}
                </div>
                <div className="text-end">
                  <Score score={score} />
                </div>
              </div>
              {notes > 0 && <p className="mt-2 text-sm font-semibold text-amber-800">💬 {t('notesInside', { n: notes })}</p>}
              {planEl}
            </summary>
            <div className="mt-3 space-y-2">
              <SessionRows sessions={g} onEdit={p.onEdit} />
              {p.onDeleteMany && (
                <Btn variant="danger" className="w-full text-sm" onClick={() => confirm(t('confirmDelete')) && p.onDeleteMany!(g.map((s) => s.id))}>
                  {t('deleteSession')}
                </Btn>
              )}
            </div>
          </details>
        )
      })}
    </div>
  )
}

function Score({ score }: { score: number | null }) {
  const only = useContext(StarsOnlyContext)
  if (only && score == null) return null
  return (
    <>
      <Stars n={starsFor(score)} size={only ? 17 : 13} />
      {!only && score != null && <div className="text-sm font-bold text-indigo-700">{score}/10</div>}
    </>
  )
}

function SessionRows({ sessions: list, onEdit }: { sessions: Session[]; onEdit?: (s: Session) => void }) {
  const { t, lang } = useI18n()
  return (
    <ul className="space-y-2">
      {list.map((s) => (
        <li
          key={s.id}
          onClick={() => onEdit?.(s)}
          className={`rounded-2xl border border-slate-100 bg-white p-3 ${onEdit ? 'cursor-pointer hover:border-indigo-200' : ''}`}
        >
          <div className="flex items-center gap-3">
            <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl text-lg ${s.kind === 'new' ? 'bg-emerald-50' : 'bg-sky-50'}`}>
              {s.kind === 'new' ? '🌱' : '🔁'}
            </span>
            <div className="min-w-0 flex-1">
              <div className="font-bold">
                {surahName(s.surah, lang)} <span className="text-sm font-medium text-slate-500">({s.from_ayah}–{s.to_ayah})</span>
              </div>
              <div className="text-xs text-slate-500">
                {formatDate(s.session_date, lang)} · {s.kind === 'new' ? t('newHifz') : t('review')}
                {s.mistakes + s.tajweed_mistakes > 0 && (
                  <span className="text-rose-500">
                    {' '}
                    · {s.mistakes + s.tajweed_mistakes} {t('stumblesShort')}
                  </span>
                )}
              </div>
            </div>
            <div className="text-end">
              <Score score={s.score} />
            </div>
          </div>
          {s.teacher_note && <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">💬 {s.teacher_note}</p>}
        </li>
      ))}
    </ul>
  )
}

// ---------------- الملاحظات ----------------
export function NotesThread({ learnerId, notes, onChange }: { learnerId: string; notes: Note[]; onChange: () => void }) {
  const { t, lang } = useI18n()
  const { profile } = useAuth()
  const [body, setBody] = useState('')
  const [busy, setBusy] = useState(false)
  const quick = t('quickReplies').split('|')

  const send = async (text: string) => {
    if (!text.trim() || !profile) return
    setBusy(true)
    await supabase.from('notes').insert({
      learner_id: learnerId,
      body: text.trim(),
      author_id: profile.id,
      author_name: profile.display_name,
      author_role: profile.role === 'family' ? 'parent' : 'teacher'
    })
    setBody('')
    setBusy(false)
    onChange()
  }

  const del = async (id: string) => {
    if (!confirm(t('confirmDelete'))) return
    await supabase.from('notes').delete().eq('id', id)
    onChange()
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5">
        {quick.map((q) => (
          <button key={q} onClick={() => send(q)} disabled={busy} className="rounded-full bg-slate-100 px-3 py-1 text-sm hover:bg-indigo-100">
            {q}
          </button>
        ))}
      </div>
      <div className="flex gap-2">
        <input
          value={body}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && send(body)}
          placeholder={t('writeNote')}
          className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-2"
        />
        <Btn onClick={() => send(body)} disabled={busy || !body.trim()}>
          {t('send')}
        </Btn>
      </div>
      <ul className="space-y-2">
        {notes.map((n) => {
          const mine = n.author_id === profile?.id
          return (
            <li key={n.id} className={`rounded-2xl p-3 ${n.author_role === 'parent' ? 'bg-emerald-50' : 'bg-indigo-50'}`}>
              <div className="mb-1 flex items-center justify-between text-xs text-slate-500">
                <span className="font-bold text-slate-700">
                  {n.author_role === 'parent' ? '👪' : '👨‍🏫'} {n.author_name}
                  {n.author_role === TO_STUDENT && <span className="ms-1 font-semibold text-indigo-700">· {t('noteToKid')}</span>}
                </span>
                <span className="flex items-center gap-2">
                  {formatDate(n.created_at.slice(0, 10), lang)}
                  {mine && (
                    <button onClick={() => del(n.id)} className="text-rose-400">
                      ✕
                    </button>
                  )}
                </span>
              </div>
              <p className="whitespace-pre-wrap">{n.body}</p>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/** رسالة المدرس في أول الصفحة: للطالب في صفحته، أو لولي الأمر عند ابنه */
export function TeacherMessage({ notes, to }: { notes: Note[]; to: 'student' | 'parent' }) {
  const { t, lang } = useI18n()
  const grown = useGrown()
  const list = notes.filter((n) => (to === 'student' ? n.author_role === TO_STUDENT : n.author_role === 'teacher'))
  // ولي الأمر عنده صفحة الملاحظات كاملة، فهنا الجديد بس
  const top = list[0]
  if (!top || (to === 'parent' && Date.now() - new Date(top.created_at).getTime() > 14 * 86400_000)) return null
  const old = to === 'student' ? list.slice(1, 11) : []
  const kid = to === 'student' && !grown
  return (
    <section data-message={to} className={`rounded-2xl border p-4 ${kid ? 'border-amber-200 bg-amber-50' : 'border-slate-200 bg-white'}`}>
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-extrabold">
          {kid && '💌 '}
          {t('msgFrom', { name: top.author_name ?? t('teacherLabel') })}
        </h2>
        <span className="shrink-0 text-xs text-slate-500">{formatDate(top.created_at.slice(0, 10), lang)}</span>
      </div>
      <p className="mt-1 whitespace-pre-wrap leading-7">{top.body}</p>
      {old.length > 0 && (
        <details className="mt-2">
          <summary className="cursor-pointer text-sm font-bold text-slate-600">
            {t('msgOlder')} ({old.length})
          </summary>
          <ul className="mt-2 space-y-2">
            {old.map((n) => (
              <li key={n.id} className="border-t border-black/5 pt-2 text-sm">
                <span className="text-xs text-slate-500">{formatDate(n.created_at.slice(0, 10), lang)}</span>
                <p className="whitespace-pre-wrap">{n.body}</p>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  )
}

/** مدة كل مكالمة بتاريخها */
export function CallHistory({ calls }: { calls: CallRow[] }) {
  const { t, lang } = useI18n()
  const [max, setMax] = useState(6)
  if (!calls.length) return null
  return (
    <section data-calls className="rounded-2xl border border-slate-100 bg-white p-3">
      <h3 className="font-extrabold text-slate-800">{t('callHistory')}</h3>
      <ul className="divide-y divide-slate-100">
        {calls.slice(0, max).map((c) => (
          <li key={c.id} className="flex items-center gap-2 py-2 text-sm">
            <span className="flex-1">{new Date(c.started_at).toLocaleString(localeOf(lang), { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' })}</span>
            <b className="shrink-0 text-indigo-700">{t(minutesKey(callMinutes(c)), { n: callMinutes(c) })}</b>
          </li>
        ))}
      </ul>
      {calls.length > max && (
        <button type="button" onClick={() => setMax(max + 20)} className="w-full pt-2 text-sm font-bold text-indigo-600">
          {t('calMore', { n: calls.length - max })}
        </button>
      )}
    </section>
  )
}

// ---------------- تفاصيل سورة (لما تدوس على محطة) ----------------
export function SurahSheet({
  n,
  progress,
  sessions,
  onClose,
  teacherActions
}: {
  n: number | null
  progress: Map<number, SurahProgress>
  sessions: Session[]
  onClose: () => void
  teacherActions?: (n: number, p: SurahProgress) => ReactNode
}) {
  const { t, lang } = useI18n()
  if (n == null) return null
  const s = surah(n)
  const p = progress.get(n)!
  const list = sessions.filter((x) => x.surah === n)
  const d = daysSince(p.lastReview)
  return (
    <Modal open onClose={onClose} title={`${s.n}. ${lang === 'ar' ? 'سورة ' + s.ar : s.en}`}>
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-2xl bg-emerald-50 p-2">
            <div className="text-xl font-extrabold text-emerald-700">
              {p.covered}/{s.ayahs}
            </div>
            <div className="text-xs text-slate-500">{t('ayahs')}</div>
          </div>
          <div className="rounded-2xl bg-rose-50 p-2">
            <div className="text-xl font-extrabold text-rose-600">{p.stumbles}</div>
            <div className="text-xs text-slate-500">{t('stumbles')}</div>
          </div>
          <div className="rounded-2xl bg-sky-50 p-2">
            <div className="text-sm font-extrabold text-sky-700">{d == null ? '—' : d === 0 ? t('today') : t('daysAgo', { n: d })}</div>
            <div className="text-xs text-slate-500">{t('lastReview')}</div>
          </div>
        </div>
        <div>
          <div className="mb-1 flex justify-between text-sm">
            <span>{t('surahProgress')}</span>
            <b>{p.memorized ? '🏆 ' + t('memorized') : p.percent + '%'}</b>
          </div>
          <ProgressBar value={p.percent} color={p.memorized ? '#f59e0b' : '#10b981'} h={10} />
        </div>
        {teacherActions?.(n, p)}
        <SessionList sessions={list} />
      </div>
    </Modal>
  )
}
