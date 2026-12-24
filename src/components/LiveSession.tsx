import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useI18n } from '../lib/i18n'
import { useAuth } from '../lib/auth'
import { SURAHS, surah, surahName } from '../lib/quran'
import { memoryStrength, starsFor, type SurahProgress } from '../lib/progress'
import type { HomeworkData, Kind } from '../lib/homework'
import { settleHomework } from '../lib/homework'
import type { Rewards } from '../lib/data'
import type { Learner, Session, TajweedLesson } from '../lib/types'
import {
  fetchTajweedExtras,
  NO_TAJWEED_EXTRAS,
  savePlan,
  setTajweedCheck,
  setTajweedHomework,
  type TajweedExtras
} from '../lib/classroom'
import { isGrown } from '../lib/age'
import SurahGrid from './SurahGrid'
import { StickerPicker, giveSticker } from './Stickers'
import { Btn, Field, Stars } from './ui'

interface HearItem {
  key: string
  kind: Kind
  surah: number
  fromHw: boolean
  ticked: boolean
  score: number | null
  mistakes: number
  tajweed_mistakes: number
  note: string
  savedId: string | null
  skipped: boolean
}

const keyOf = (kind: Kind, n: number) => `${kind}:${n}`
const draftKey = (learnerId: string, today: string) => `murtaqi.live.${learnerId}.${today}`

/** الحلقة الموحّدة: 1) سمّع الواجب سورة سورة ← 2) حدّد واجب الجاية بمقترح جاهز ← 3) اختم الحلقة */
export default function LiveSession({
  learner,
  sessions,
  progress,
  homework,
  rewards,
  onDone
}: {
  learner: Learner
  sessions: Session[]
  progress: Map<number, SurahProgress>
  homework: HomeworkData
  rewards: Rewards
  onDone: () => void
}) {
  const { t, lang } = useI18n()
  const { profile } = useAuth()
  const today = new Date().toISOString().slice(0, 10)

  const [step, setStep] = useState<'hear' | 'assign' | 'finish'>('hear')
  const [startedAt] = useState(() => {
    try {
      const saved = sessionStorage.getItem(draftKey(learner.id, today))
      if (saved) return JSON.parse(saved).startedAt as string
    } catch {}
    return new Date().toISOString()
  })
  const [resumed, setResumed] = useState(false)
  const [defaultScore, setDefaultScore] = useState(9)
  const [openKey, setOpenKey] = useState<string | null>(null)
  const [busyKey, setBusyKey] = useState<string | null>(null)
  const [addingKind, setAddingKind] = useState<Kind | null>(null)
  const [addPicked, setAddPicked] = useState<Set<number>>(new Set())

  // بناء قايمة السور اللي هتتسمّع من الواجب + أي سور اتأكدت النهارده
  const [items, setItems] = useState<HearItem[]>(() => {
    const out: HearItem[] = []
    const seen = new Set<string>()
    let savedMap: Record<string, string> = {}
    try {
      const raw = sessionStorage.getItem(draftKey(learner.id, today))
      if (raw) savedMap = JSON.parse(raw).saved ?? {}
    } catch {}
    for (const hw of homework.list) {
      for (const n of hw.surahs) {
        const k = keyOf(hw.kind, n)
        if (seen.has(k)) continue
        seen.add(k)
        out.push({
          key: k,
          kind: hw.kind,
          surah: n,
          fromHw: true,
          ticked: homework.ticks.some((x) => x.kind === hw.kind && x.surah === n),
          score: null,
          mistakes: 0,
          tajweed_mistakes: 0,
          note: '',
          savedId: savedMap[k] ?? null,
          skipped: false
        })
      }
    }
    return out
  })

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(draftKey(learner.id, today))
      if (raw && Object.keys(JSON.parse(raw).saved ?? {}).length > 0) setResumed(true)
    } catch {}
  }, [learner.id, today])

  const persistDraft = (nextItems: HearItem[]) => {
    try {
      const saved = Object.fromEntries(nextItems.filter((x) => x.savedId).map((x) => [x.key, x.savedId]))
      sessionStorage.setItem(draftKey(learner.id, today), JSON.stringify({ startedAt, saved }))
    } catch {}
  }

  // التجويد
  const [tjLessons, setTjLessons] = useState<TajweedLesson[]>([])
  const [tjExtras, setTjExtras] = useState<TajweedExtras>(NO_TAJWEED_EXTRAS)
  const [tjBusy, setTjBusy] = useState<string | null>(null)
  useEffect(() => {
    Promise.all([
      supabase.from('tajweed_lessons').select('*').order('position'),
      fetchTajweedExtras(learner.id)
    ]).then(([l, ex]) => {
      setTjLessons((l.data as TajweedLesson[]) ?? [])
      setTjExtras(ex)
    })
  }, [learner.id])

  const memorized = useMemo(() => [...progress.values()].filter((p) => p.memorized).map((p) => p.n), [progress])
  const memorizedSet = useMemo(() => new Set(memorized), [memorized])

  // الخطوة 2: واجب المرة الجاية (بمقترح جاهز)
  const [keepHw, setKeepHw] = useState(false)
  const [nextNew, setNextNew] = useState<Set<number>>(new Set())
  const [nextReview, setNextReview] = useState<Set<number>>(new Set())
  const [nextTj, setNextTj] = useState<Set<string>>(new Set())
  const [hwNote, setHwNote] = useState('')
  const [hwDue, setHwDue] = useState('')
  const [assignTab, setAssignTab] = useState<'review' | 'new' | 'tajweed'>('review')
  const [suggestedOnce, setSuggestedOnce] = useState(false)

  // الخطوة 3: الختام
  const [sticker, setSticker] = useState<string | null>(null)
  const [parentNote, setParentNote] = useState('')
  const [apptDate, setApptDate] = useState('')
  const [apptTime, setApptTime] = useState('16:00')
  const [apptMin, setApptMin] = useState(30)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  const updateItem = (k: string, patch: Partial<HearItem>) =>
    setItems((o) => {
      const next = o.map((x) => (x.key === k ? { ...x, ...patch } : x))
      persistDraft(next)
      return next
    })

  const confirmItem = async (it: HearItem) => {
    setBusyKey(it.key)
    setErr(null)
    const row = {
      learner_id: learner.id,
      session_date: today,
      kind: it.kind,
      surah: it.surah,
      from_ayah: 1,
      to_ayah: surah(it.surah).ayahs,
      score: it.score ?? defaultScore,
      mistakes: it.mistakes,
      tajweed_mistakes: it.tajweed_mistakes,
      teacher_note: it.note.trim() || null,
      created_at: startedAt
    }
    if (it.savedId && it.savedId !== 'saved') {
      const { error } = await supabase.from('sessions').update(row).eq('id', it.savedId)
      setBusyKey(null)
      if (error) return setErr(error.message)
      setOpenKey(null)
      return
    }
    const { data, error } = await supabase.from('sessions').insert(row).select('id').single()
    if (error) {
      setBusyKey(null)
      return setErr(error.message)
    }
    updateItem(it.key, { savedId: (data as { id: string } | null)?.id ?? 'saved', skipped: false })
    await settleHomework(learner.id, homework, [row])
    setBusyKey(null)
    setOpenKey(null)
  }

  const undoItem = async (it: HearItem) => {
    if (!it.savedId) return
    setBusyKey(it.key)
    if (it.savedId !== 'saved') await supabase.from('sessions').delete().eq('id', it.savedId)
    updateItem(it.key, { savedId: null })
    setBusyKey(null)
  }

  const addSelected = () => {
    if (!addingKind || !addPicked.size) return setAddingKind(null)
    setItems((o) => {
      const existing = new Set(o.map((x) => x.key))
      const added: HearItem[] = []
      const sorted = [...addPicked].sort((a, b) => (learner.direction === 'desc' ? b - a : a - b))
      for (const n of sorted) {
        const k = keyOf(addingKind, n)
        if (existing.has(k)) continue
        added.push({
          key: k,
          kind: addingKind,
          surah: n,
          fromHw: false,
          ticked: false,
          score: null,
          mistakes: 0,
          tajweed_mistakes: 0,
          note: '',
          savedId: null,
          skipped: false
        })
      }
      return [...o, ...added]
    })
    setAddPicked(new Set())
    setAddingKind(null)
  }

  const approveTajweed = async (lessonId: string) => {
    setTjBusy(lessonId)
    await setTajweedCheck(learner.id, lessonId, true)
    const ex = await fetchTajweedExtras(learner.id)
    setTjExtras(ex)
    setTjBusy(null)
  }

  // بناء مقترحات واجب المرة الجاية عند الدخول للخطوة 2
  const buildSuggestions = () => {
    const justSavedNew = new Set(items.filter((x) => x.savedId && x.kind === 'new').map((x) => x.surah))
    const skippedNew = items.filter((x) => x.kind === 'new' && (x.skipped || !x.savedId) && x.fromHw).map((x) => x.surah)
    const skippedRev = items.filter((x) => x.kind === 'review' && (x.skipped || !x.savedId) && x.fromHw).map((x) => x.surah)

    // الجديد: لو فيه مؤجّل نكمل بيه، وإلا أول سورة لسه مش محفوظة في اتجاه الطالب
    const ordered = learner.direction === 'desc' ? [...SURAHS].reverse() : SURAHS
    const nextUnmem = ordered.find((s) => !memorizedSet.has(s.n) && !justSavedNew.has(s.n))
    setNextNew(new Set(skippedNew.length ? skippedNew : nextUnmem ? [nextUnmem.n] : []))

    // المراجعة: المؤجّل + أضعف السور المحفوظة (لحد 4 سور)
    const weak = [...progress.values()]
      .filter((p) => p.memorized && !skippedRev.includes(p.n))
      .sort((a, b) => memoryStrength(a, sessions) - memoryStrength(b, sessions))
      .slice(0, Math.max(0, 4 - skippedRev.length))
      .map((p) => p.n)
    setNextReview(new Set([...skippedRev, ...weak]))

    // التجويد: الواجب اللي لسه ما اتعتمدش
    setNextTj(new Set(tjExtras.homework.map((h) => h.lesson_id)))
    setSuggestedOnce(true)
  }

  const goAssign = () => {
    const unsaved = items.filter((x) => !x.savedId && !x.skipped)
    if (unsaved.length > 0 && !confirm(t('lsUnsaved'))) return
    if (!suggestedOnce) buildSuggestions()
    setStep('assign')
  }

  const finish = async () => {
    setBusy(true)
    setErr(null)
    try {
      // 1) حفظ واجب المرة الجاية
      if (!keepHw && homework.ready) {
        const dueVal = hwDue || null
        const noteVal = hwNote.trim() || null
        for (const [kind, set] of [
          ['new', nextNew],
          ['review', nextReview]
        ] as const) {
          const arr = [...set].sort((a, b) => (learner.direction === 'desc' ? b - a : a - b))
          if (arr.length) {
            await supabase
              .from('homework')
              .upsert({ learner_id: learner.id, kind, surahs: arr, note: noteVal, due_date: dueVal, updated_at: new Date().toISOString() })
            await supabase.from('homework_ticks').delete().eq('learner_id', learner.id).eq('kind', kind)
          } else {
            await supabase.from('homework').delete().eq('learner_id', learner.id).eq('kind', kind)
            await supabase.from('homework_ticks').delete().eq('learner_id', learner.id).eq('kind', kind)
          }
        }
        if (tjExtras.ready) {
          await setTajweedHomework(learner.id, [...nextTj], noteVal, dueVal)
        }
        // 2) حفظ ملخص الواجب اللي اتعطى في الحلقة دي عشان يظهر في السجل
        const tjTitles = tjLessons.filter((l) => nextTj.has(l.id)).map((l) => (lang === 'ar' ? l.title_ar : l.title_en))
        if (nextNew.size || nextReview.size || tjTitles.length) {
          await savePlan(learner.id, startedAt, {
            new: [...nextNew],
            review: [...nextReview],
            tajweed: tjTitles,
            note: noteVal
          })
        }
      }
      // 3) ملاحظة لولي الأمر
      if (parentNote.trim() && profile) {
        await supabase.from('notes').insert({
          learner_id: learner.id,
          body: parentNote.trim(),
          author_id: profile.id,
          author_name: profile.display_name,
          author_role: 'teacher'
        })
      }
      // 4) ملصق
      if (sticker) await giveSticker(learner.id, sticker, rewards.wish)
      // 5) ميعاد الحلقة الجاية (اختياري)
      if (apptDate && apptTime) {
        const iso = new Date(`${apptDate}T${apptTime}:00`).toISOString()
        await supabase.from('appointments').insert({
          learner_id: learner.id,
          starts_at: iso,
          minutes: apptMin,
          kind: 'mixed',
          note: hwNote.trim() || null
        })
      }
      try {
        sessionStorage.removeItem(draftKey(learner.id, today))
      } catch {}
      setBusy(false)
      onDone()
    } catch (e) {
      setBusy(false)
      setErr(String(e))
    }
  }

  const savedCount = items.filter((x) => x.savedId).length

  return (
    <div className="space-y-4">
      {/* شريط الخطوات */}
      <div className="grid grid-cols-3 gap-1 rounded-2xl bg-slate-100 p-1 text-xs font-bold">
        {(['hear', 'assign', 'finish'] as const).map((k, idx) => (
          <button
            key={k}
            type="button"
            onClick={() => (k === 'assign' ? goAssign() : setStep(k))}
            className={`rounded-xl py-2 transition ${step === k ? 'bg-indigo-600 text-white shadow' : 'text-slate-600'}`}
          >
            {idx + 1}. {t(k === 'hear' ? 'lsStepHear' : k === 'assign' ? 'lsStepAssign' : 'lsStepFinish')}
          </button>
        ))}
      </div>

      {/* ================== الخطوة 1: سمّع الواجب ================== */}
      {step === 'hear' && (
        <div className="space-y-3">
          {resumed && <p className="rounded-xl bg-emerald-50 p-2.5 text-xs font-semibold text-emerald-800">✅ {t('lsResumed')}</p>}
          <p className="rounded-xl bg-sky-50 p-2.5 text-xs leading-5 text-sky-900">{t('lsHearHint')}</p>

          <div className="rounded-2xl bg-slate-50 p-3">
            <div className="mb-1 flex items-center justify-between text-xs font-bold text-slate-700">
              <span>{t('scoreAll')}</span>
              <span className="flex items-center gap-1.5">
                <Stars n={starsFor(defaultScore)} size={12} /> <b className="text-indigo-700">{defaultScore}/10</b>
              </span>
            </div>
            <input type="range" min={0} max={10} value={defaultScore} onChange={(e) => setDefaultScore(Number(e.target.value))} className="w-full accent-indigo-600" />
          </div>

          {items.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-slate-200 p-4 text-center text-sm text-slate-500">{t('lsNoHw')}</p>
          ) : (
            <div className="space-y-1.5">
              {items.map((it) => {
                const score = it.score ?? defaultScore
                const isOpen = openKey === it.key
                const isBusy = busyKey === it.key
                const counter = (field: 'score' | 'mistakes' | 'tajweed_mistakes', label: string, v: number, top: number) => (
                  <div className="flex items-center gap-2">
                    <span className="flex-1 text-sm font-semibold text-slate-700">{label}</span>
                    <button type="button" disabled={v <= 0} onClick={() => updateItem(it.key, { [field]: v - 1 })} className="h-9 w-9 rounded-lg bg-slate-100 font-bold disabled:opacity-30">
                      −
                    </button>
                    <b className="w-10 text-center">{field === 'score' ? `${v}/10` : v}</b>
                    <button type="button" disabled={v >= top} onClick={() => updateItem(it.key, { [field]: v + 1 })} className="h-9 w-9 rounded-lg bg-slate-100 font-bold disabled:opacity-30">
                      +
                    </button>
                  </div>
                )
                return (
                  <div
                    key={it.key}
                    className={`rounded-xl border transition ${
                      it.savedId ? 'border-emerald-300 bg-emerald-50/70' : it.skipped ? 'border-amber-200 bg-amber-50/50 opacity-75' : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-1 px-1.5">
                      <button type="button" onClick={() => setOpenKey(isOpen ? null : it.key)} className="flex min-w-0 flex-1 items-center gap-2 py-2.5 text-start">
                        <span className="text-base">{it.savedId ? '✅' : it.kind === 'new' ? '🌱' : '🔁'}</span>
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-center gap-1 text-sm font-bold">
                            <span>{surahName(it.surah, lang)}</span>
                            {it.ticked && <span className="text-[11px] text-emerald-700">✓ {t('hwTicked')}</span>}
                            {it.skipped && <span className="text-[11px] text-amber-700">({t('lsSkipped')})</span>}
                          </span>
                          {it.note && !isOpen && <span className="block truncate text-xs text-amber-700">💬 {it.note}</span>}
                        </span>
                        <span className={`rounded-lg px-2 py-0.5 text-xs font-bold ${it.savedId ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-700'}`} dir="ltr">
                          {score}/10
                        </span>
                      </button>
                      {it.savedId ? (
                        <button type="button" disabled={isBusy} onClick={() => undoItem(it)} className="h-9 rounded-lg bg-white px-2 text-xs font-bold text-slate-600 ring-1 ring-slate-200">
                          {t('lsUndo')}
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => confirmItem(it)}
                            className="h-9 rounded-lg bg-emerald-600 px-2.5 text-xs font-bold text-white active:scale-95 disabled:opacity-50"
                          >
                            {t('lsConfirm')}
                          </button>
                          <button
                            type="button"
                            onClick={() => updateItem(it.key, { skipped: !it.skipped })}
                            className="h-9 rounded-lg px-2 text-xs font-bold text-amber-700"
                            title={t('lsSkip')}
                          >
                            {it.skipped ? '↩' : t('lsSkip')}
                          </button>
                        </>
                      )}
                    </div>
                    {isOpen && (
                      <div className="m-1.5 space-y-2 rounded-xl bg-white p-3 shadow-sm">
                        {counter('score', t('score'), score, 10)}
                        {counter('mistakes', t('mistakes'), it.mistakes, 99)}
                        {counter('tajweed_mistakes', t('tajweedMistakes'), it.tajweed_mistakes, 99)}
                        <input
                          value={it.note}
                          maxLength={500}
                          onChange={(e) => updateItem(it.key, { note: e.target.value })}
                          placeholder={t('surahNote', { s: surahName(it.surah, lang) })}
                          className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                        />
                        <Btn type="button" variant="success" className="w-full !py-2 text-sm" disabled={isBusy} onClick={() => confirmItem(it)}>
                          {it.savedId ? t('save') : t('lsConfirm')}
                        </Btn>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}

          {/* واجب التجويد (لو موجود) */}
          {tjExtras.homework.length > 0 && (
            <div className="space-y-1.5 rounded-2xl border border-teal-200 bg-teal-50 p-3">
              <div className="text-xs font-extrabold text-teal-900">🎧 {t('tjHw')}</div>
              {tjExtras.homework.map((h) => {
                const les = tjLessons.find((l) => l.id === h.lesson_id)
                if (!les) return null
                return (
                  <div key={h.lesson_id} className="flex items-center gap-2 rounded-xl bg-white px-3 py-2">
                    <span className="flex-1 text-sm font-bold">{lang === 'ar' ? les.title_ar : les.title_en}</span>
                    <button
                      type="button"
                      disabled={tjBusy === h.lesson_id}
                      onClick={() => approveTajweed(h.lesson_id)}
                      className="rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-bold text-white"
                    >
                      {t('tjApprove')}
                    </button>
                  </div>
                )
              })}
            </div>
          )}

          {/* إضافة سور مش في الواجب */}
          {addingKind ? (
            <div className="space-y-2 rounded-2xl border border-indigo-200 bg-indigo-50/40 p-3">
              <div className="flex items-center justify-between text-sm font-bold">
                <span>{addingKind === 'new' ? '🌱 ' + t('newHifz') : '🔁 ' + t('review')}</span>
                <button type="button" onClick={() => setAddingKind(null)} className="text-slate-500">
                  ✕
                </button>
              </div>
              <SurahGrid direction={learner.direction} picked={addPicked} onChange={setAddPicked} />
              <Btn type="button" className="w-full" disabled={!addPicked.size} onClick={addSelected}>
                {t('lsAddPick')} ({addPicked.size})
              </Btn>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <Btn type="button" variant="soft" className="text-sm" onClick={() => { setAddPicked(new Set()); setAddingKind('new') }}>
                {t('lsAddNew')}
              </Btn>
              <Btn type="button" variant="soft" className="text-sm" onClick={() => { setAddPicked(new Set()); setAddingKind('review') }}>
                {t('lsAddReview')}
              </Btn>
            </div>
          )}

          {err && <p className="text-sm text-rose-600">{err}</p>}
          <Btn type="button" className="w-full !py-3" onClick={goAssign}>
            {t('next')}: {t('lsStepAssign')} ({t('lsCount', { n: savedCount })}) →
          </Btn>
        </div>
      )}

      {/* ================== الخطوة 2: واجب المرة الجاية ================== */}
      {step === 'assign' && (
        <div className="space-y-3">
          <label className="flex items-center gap-2 rounded-xl bg-slate-100 px-3 py-2 text-sm font-bold">
            <input type="checkbox" checked={keepHw} onChange={(e) => setKeepHw(e.target.checked)} className="h-4 w-4 accent-indigo-600" />
            <span>{t('lsKeepHw')}</span>
          </label>
          {!keepHw && (
            <>
              <div className="grid grid-cols-3 gap-1 rounded-2xl bg-slate-100 p-1 text-xs font-bold">
                {(['review', 'new', 'tajweed'] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setAssignTab(k)}
                    className={`rounded-xl py-2 ${assignTab === k ? 'bg-white text-indigo-700 shadow' : 'text-slate-500'}`}
                  >
                    {k === 'review' ? `🔁 ${t('review')} (${nextReview.size})` : k === 'new' ? `🌱 ${t('newHifz')} (${nextNew.size})` : `🎧 ${t('tajweed')} (${nextTj.size})`}
                  </button>
                ))}
              </div>

              {assignTab === 'review' && (
                <div className="space-y-2">
                  <div className="text-xs text-slate-500">💡 {t('lsSuggest')}: {t('lsSuggestReview')}</div>
                  <SurahGrid
                    direction={learner.direction}
                    picked={nextReview}
                    onChange={setNextReview}
                    extra={
                      memorized.length > 0 && (
                        <Btn type="button" variant="soft" className="flex-1" onClick={() => setNextReview(new Set(memorized))}>
                          🏆 {t('allMemorized', { n: memorized.length })}
                        </Btn>
                      )
                    }
                  />
                </div>
              )}

              {assignTab === 'new' && (
                <div className="space-y-2">
                  <div className="text-xs text-slate-500">💡 {t('lsSuggest')}: {t('lsSuggestNew')}</div>
                  <SurahGrid direction={learner.direction} picked={nextNew} onChange={setNextNew} />
                </div>
              )}

              {assignTab === 'tajweed' && (
                <div className="max-h-60 space-y-1.5 overflow-y-auto">
                  {tjLessons.map((l) => {
                    const on = nextTj.has(l.id)
                    return (
                      <button
                        key={l.id}
                        type="button"
                        onClick={() =>
                          setNextTj((o) => {
                            const n = new Set(o)
                            on ? n.delete(l.id) : n.add(l.id)
                            return n
                          })
                        }
                        className={`flex w-full items-center gap-2 rounded-xl border-2 px-3 py-2 text-start text-sm font-bold ${
                          on ? 'border-teal-500 bg-teal-50 text-teal-900' : 'border-slate-200 bg-white text-slate-700'
                        }`}
                      >
                        <span className="w-5 text-center">{on ? '✓' : l.position}</span>
                        <span className="flex-1">{lang === 'ar' ? l.title_ar : l.title_en}</span>
                      </button>
                    )
                  })}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <Field label={t('hwDue')}>
                  <input type="date" value={hwDue} onChange={(e) => setHwDue(e.target.value)} className="h-10 w-full rounded-xl border border-slate-200 px-2" />
                </Field>
                <Field label={t('generalNote')}>
                  <input value={hwNote} maxLength={500} onChange={(e) => setHwNote(e.target.value)} className="h-10 w-full rounded-xl border border-slate-200 px-2" />
                </Field>
              </div>
            </>
          )}

          <div className="flex gap-2">
            <Btn type="button" variant="soft" onClick={() => setStep('hear')}>
              ← {t('back')}
            </Btn>
            <Btn type="button" className="flex-1 !py-3" onClick={() => setStep('finish')}>
              {t('next')}: {t('lsStepFinish')} →
            </Btn>
          </div>
        </div>
      )}

      {/* ================== الخطوة 3: اختم الحلقة ================== */}
      {step === 'finish' && (
        <div className="space-y-4">
          <div className="rounded-2xl bg-slate-50 p-3 text-sm">
            <div>
              <b>{t('lsHeard')}:</b> {t('lsCount', { n: savedCount })}
            </div>
            {!keepHw && (
              <div className="mt-1 text-slate-600">
                <b>{t('lsGot')}:</b> 🌱 {nextNew.size} · 🔁 {nextReview.size} · 🎧 {nextTj.size}
              </div>
            )}
          </div>

          {rewards.ready && !isGrown(learner) && (
            <div>
              <span className="mb-1 block text-sm font-semibold text-slate-700">🎁 {t('stickerGive')}</span>
              <StickerPicker rewards={rewards} value={sticker} onChange={setSticker} />
            </div>
          )}

          <Field label={t('lsNoteParent')}>
            <textarea value={parentNote} onChange={(e) => setParentNote(e.target.value)} rows={2} className="w-full rounded-xl border border-slate-200 p-2" />
          </Field>

          <div className="space-y-2 rounded-2xl border border-slate-100 p-3">
            <div className="text-sm font-bold text-slate-700">📅 {t('lsNextAppt')}</div>
            <div className="grid grid-cols-3 gap-2">
              <input type="date" value={apptDate} onChange={(e) => setApptDate(e.target.value)} className="h-10 rounded-xl border border-slate-200 px-2 text-sm" />
              <input type="time" value={apptTime} onChange={(e) => setApptTime(e.target.value)} className="h-10 rounded-xl border border-slate-200 px-2 text-sm" />
              <input type="number" min={5} max={240} step={5} value={apptMin} onChange={(e) => setApptMin(Number(e.target.value) || 30)} className="h-10 rounded-xl border border-slate-200 px-2 text-center text-sm" />
            </div>
          </div>

          {err && <p className="text-sm text-rose-600">{err}</p>}
          <div className="flex gap-2">
            <Btn type="button" variant="soft" onClick={() => setStep('assign')}>
              ← {t('back')}
            </Btn>
            <Btn type="button" variant="success" className="flex-1 !py-3" disabled={busy} onClick={finish}>
              {t('lsFinish')}
            </Btn>
          </div>
        </div>
      )}
    </div>
  )
}
