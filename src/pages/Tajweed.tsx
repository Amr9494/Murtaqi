import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useI18n, lessonSummary, lessonTitle, quizText } from '../lib/i18n'
import type { TajweedLesson, TajweedProgress, TajweedQuestion } from '../lib/types'
import { lessonAudio, lessonVerses } from '../lib/tuhfa'
import { GrownContext, useGrown } from '../lib/age'
import { isDemo } from '../lib/demo'
import { fetchTajweedExtras, NO_TAJWEED_EXTRAS, parseTajweedNote, tajweedRangeLabel, type TajweedExtras } from '../lib/classroom'
import VersePlayer from '../components/VersePlayer'
import { Btn, Empty, Spinner, Stars, formatDate } from '../components/ui'

function useTajweed(learnerId: string | undefined) {
  const [lessons, setLessons] = useState<TajweedLesson[] | null>(null)
  const [questions, setQuestions] = useState<TajweedQuestion[]>([])
  const [progress, setProgress] = useState<TajweedProgress[]>([])
  const [extras, setExtras] = useState<TajweedExtras>(NO_TAJWEED_EXTRAS)
  const load = async () => {
    const [l, q, p, ex] = await Promise.all([
      supabase.from('tajweed_lessons').select('*').order('position'),
      supabase.from('tajweed_questions').select('*'),
      learnerId ? supabase.from('tajweed_progress').select('*').eq('learner_id', learnerId) : Promise.resolve({ data: [] }),
      learnerId ? fetchTajweedExtras(learnerId) : Promise.resolve(NO_TAJWEED_EXTRAS)
    ])
    setLessons((l.data as TajweedLesson[]) ?? [])
    setQuestions((q.data as TajweedQuestion[]) ?? [])
    setProgress((p.data as TajweedProgress[]) ?? [])
    setExtras(ex)
  }
  useEffect(() => {
    load()
  }, [learnerId])
  return { lessons, questions, progress, extras, reload: load }
}

const scoreStars = (pct: number) => (pct >= 90 ? 3 : pct >= 70 ? 2 : pct >= 50 ? 1 : 0)

// ================= خريطة دروس التحفة =================
export default function TajweedJourney({ learnerId }: { learnerId: string }) {
  const { t, lang } = useI18n()
  const nav = useNavigate()
  const grown = useGrown()
  const { lessons, questions, progress, extras } = useTajweed(learnerId)
  if (!lessons) return <Spinner />
  if (!lessons.length) return <Empty>{t('versesSoon')}</Empty>

  const hwMap = new Map(extras.homework.map((h) => [h.lesson_id, h]))
  const checked = new Set(extras.checks.map((c) => c.lesson_id))
  const firstNote = parseTajweedNote(extras.homework[0]?.note).note

  let prevDone = true
  return (
    <div className="space-y-3">
      <div className="rounded-3xl bg-gradient-to-l from-teal-600 to-emerald-500 p-4 text-white">
        <div className="text-2xl font-extrabold">📜 {t('tuhfa')}</div>
        <div className="text-sm opacity-90">{{ ar: 'احفظ الأبيات وأكمل الرحلة، والأسئلة اختيارية!', en: 'Memorize the verses to continue — questions are optional!', fi: 'Opettele säkeet, niin matka jatkuu. Kysymykset ovat valinnaisia!' }[lang]}</div>
      </div>
      {extras.homework.length > 0 && (
        <section className="space-y-2 rounded-3xl border-2 border-teal-200 bg-teal-50 p-4">
          <div className="font-extrabold text-teal-900">📌 {t('tjHwMine')}</div>
          <p className="text-xs text-teal-800">{t('tjHwHint')}</p>
          <div className="flex flex-wrap gap-2">
            {extras.homework.map((h) => {
              const les = lessons.find((l) => l.id === h.lesson_id)
              if (!les) return null
              const pr = progress.find((p) => p.lesson_id === les.id)
              const lbl = tajweedRangeLabel(parseTajweedNote(h.note).range, lessonVerses(les).length, lang)
              return (
                <button
                  key={h.lesson_id}
                  onClick={() => nav(`/kid/${learnerId}/tajweed/${les.id}`, { state: { grown } })}
                  className={`rounded-xl px-3 py-2 text-sm font-bold shadow-sm transition active:scale-95 ${
                    pr?.verses_done ? 'bg-emerald-500 text-white' : 'bg-white text-teal-900'
                  }`}
                >
                  {pr?.verses_done ? '✓ ' : '🎧 '}
                  {lessonTitle(les, lang)}
                  {lbl && <span className={`ms-1.5 rounded-full px-1.5 py-0.5 text-[11px] ${pr?.verses_done ? 'bg-white/25' : 'bg-teal-100 text-teal-800'}`}>{lbl}</span>}
                </button>
              )
            })}
          </div>
          {firstNote && <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">💬 {firstNote}</p>}
          {extras.homework[0]?.due_date && (
            <div className="text-xs font-semibold text-teal-700">
              {t('hwDue')}: {formatDate(extras.homework[0].due_date, lang)}
            </div>
          )}
        </section>
      )}
      <div className="relative space-y-3 ps-6">
        <div className="absolute bottom-4 top-4 w-1 rounded-full bg-emerald-200 ltr:left-[34px] rtl:right-[34px]" />
        {lessons.map((les, i) => {
          const qs = questions.filter((q) => q.lesson_id === les.id).length
          const pr = progress.find((p) => p.lesson_id === les.id)
          const isChecked = checked.has(les.id)
          const hwRow = hwMap.get(les.id)
          const isHw = Boolean(hwRow)
          const hwLbl = hwRow ? tajweedRangeLabel(parseTajweedNote(hwRow.note).range, lessonVerses(les).length, lang) : ''
          const unlocked = prevDone || isDemo(learnerId) || isHw
          const done = Boolean(pr?.verses_done || isChecked)
          prevDone = unlocked && done
          return (
            <button
              key={les.id}
              disabled={!unlocked}
              onClick={() => nav(`/kid/${learnerId}/tajweed/${les.id}`, { state: { grown } })}
              className={`relative flex w-full items-center gap-3 rounded-2xl bg-white p-3 text-start shadow-sm transition ${unlocked ? 'hover:scale-[1.01]' : 'opacity-50'} ${isHw ? 'ring-2 ring-teal-400' : ''}`}
            >
              <span
                className={`relative z-10 grid h-12 w-12 shrink-0 place-items-center rounded-full text-lg font-extrabold text-white ${
                  !unlocked ? 'bg-slate-300' : isChecked ? 'bg-amber-400' : pr?.verses_done ? 'bg-emerald-500' : 'bg-teal-500'
                }`}
              >
                {!unlocked ? '🔒' : isChecked ? '✓' : i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5 font-bold">
                  <span>{lessonTitle(les, lang)}</span>
                  {isHw && <span className="rounded-full bg-teal-100 px-2 py-0.5 text-[11px] text-teal-800">📌 {hwLbl || t('tjHw')}</span>}
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  {isChecked ? (
                    <span className="font-semibold text-emerald-700">✅ {t('tjApproved')}</span>
                  ) : pr?.verses_done ? (
                    <span className="text-amber-700">⏳ {t('tjWaiting')}</span>
                  ) : null}
                  {qs > 0 && pr && pr.attempts > 0 && <Stars n={scoreStars(pr.best_score)} size={12} />}
                  {!unlocked && <span>{t('locked')}</span>}
                </div>
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}

// ================= صفحة الدرس + اللعبة =================
export function LessonPage() {
  // جاي من صفحة طالب كبير: من غير نجوم
  const grown = !!(useLocation().state as { grown?: boolean } | null)?.grown
  return (
    <GrownContext.Provider value={grown}>
      <Lesson />
    </GrownContext.Provider>
  )
}

function Lesson() {
  const { id, lessonId } = useParams()
  const { t, lang } = useI18n()
  const nav = useNavigate()
  const { lessons, questions, progress, extras, reload } = useTajweed(id)
  const [playing, setPlaying] = useState(false)
  const lesson = lessons?.find((l) => l.id === lessonId)
  const qs = useMemo(() => questions.filter((q) => q.lesson_id === lessonId), [questions, lessonId])
  const pr = progress.find((p) => p.lesson_id === lessonId)
  const hw = extras.homework.find((h) => h.lesson_id === lessonId)
  const isChecked = extras.checks.some((c) => c.lesson_id === lessonId)

  if (!lessons) return <Spinner />
  if (!lesson) return <Empty>{t('error')}</Empty>

  const verses = lessonVerses(lesson)

  const markVerses = async () => {
    await supabase.from('tajweed_progress').upsert({
      learner_id: id,
      lesson_id: lesson.id,
      verses_done: !pr?.verses_done,
      best_score: pr?.best_score ?? 0,
      attempts: pr?.attempts ?? 0,
      updated_at: new Date().toISOString()
    })
    reload()
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-emerald-50 to-white pb-10">
      <header className="bg-gradient-to-l from-teal-600 to-emerald-500 px-4 pb-6 pt-4 text-white">
        <div className="mx-auto max-w-2xl">
          <button onClick={() => nav(`/kid/${id}`)} className="rounded-full bg-black/15 px-3 py-1 text-sm font-bold">
            ↩ {t('back')}
          </button>
          <h1 className="mt-3 text-3xl font-extrabold">{lessonTitle(lesson, lang)}</h1>
          {(lessonSummary(lesson, lang)) && (
            <p className="mt-2 leading-7 opacity-95">{lessonSummary(lesson, lang)}</p>
          )}
        </div>
      </header>
      <main className="mx-auto max-w-2xl space-y-5 px-4 pt-5">
        {hw && (() => {
          const parsed = parseTajweedNote(hw.note)
          const lbl = tajweedRangeLabel(parsed.range, verses.length, lang)
          return (
            <div className="rounded-2xl border-2 border-teal-200 bg-teal-50 p-3 text-sm text-teal-900">
              <div className="flex flex-wrap items-center gap-2 font-extrabold">
                <span>📌 {t('tjHwMine')}</span>
                {lbl && <span className="rounded-full bg-teal-600 px-2.5 py-0.5 text-xs font-bold text-white">{lbl}</span>}
              </div>
              {parsed.note && <p className="mt-1">💬 {parsed.note}</p>}
              {hw.due_date && (
                <div className="mt-1 text-xs font-semibold text-teal-700">
                  {t('hwDue')}: {formatDate(hw.due_date, lang)}
                </div>
              )}
            </div>
          )
        })()}
        {isChecked && (
          <div className="rounded-2xl bg-emerald-100 p-3 text-center text-sm font-extrabold text-emerald-900">✅ {t('tjApproved')}</div>
        )}
        {playing ? (
          <Quiz
            qs={qs}
            onFinish={async (pct) => {
              await supabase.from('tajweed_progress').upsert({
                learner_id: id,
                lesson_id: lesson.id,
                best_score: Math.max(pct, pr?.best_score ?? 0),
                attempts: (pr?.attempts ?? 0) + 1,
                verses_done: pr?.verses_done ?? false,
                updated_at: new Date().toISOString()
              })
              reload()
            }}
            onExit={() => setPlaying(false)}
          />
        ) : (
          <>
            <section className="rounded-3xl bg-white p-5 shadow-sm">
              <h2 className="mb-3 text-lg font-extrabold">📜 {t('verses')}</h2>
              {verses.length === 0 ? (
                <p className="text-slate-500">{t('versesSoon')}</p>
              ) : (
                <VersePlayer key={lesson.id} verses={verses} src={lessonAudio(lesson)} />
              )}
              {verses.length > 0 && (
                <Btn variant={pr?.verses_done ? 'success' : 'soft'} className="mt-4 w-full" onClick={markVerses}>
                  {pr?.verses_done ? '✓ ' : ''}
                  {t('iMemorizedVerses')}
                </Btn>
              )}
            </section>
            <section className="rounded-3xl bg-white p-5 text-center shadow-sm">
              <div className="text-5xl">🎮</div>
              <h2 className="mt-2 text-lg font-extrabold">{t('whatRule')}</h2>
              <p className="mt-1 text-xs text-slate-500">{t('tjQuizOptional')}</p>
              {pr && pr.attempts > 0 && (
                <div className="mt-1 flex items-center justify-center gap-2 text-sm text-slate-500">
                  <Stars n={scoreStars(pr.best_score)} /> {pr.best_score}%
                </div>
              )}
              {qs.length ? (
                <Btn className="mt-4 w-full !py-3 text-lg" onClick={() => setPlaying(true)}>
                  ▶ {t('play')} ({qs.length})
                </Btn>
              ) : (
                <p className="mt-2 text-slate-500">{t('noQuestions')}</p>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  )
}

function Quiz({ qs, onFinish, onExit }: { qs: TajweedQuestion[]; onFinish: (pct: number) => void; onExit: () => void }) {
  const { t, lang } = useI18n()
  const [order, setOrder] = useState(() => [...qs].sort(() => Math.random() - 0.5))
  const [i, setI] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)
  const [correct, setCorrect] = useState(0)
  const [done, setDone] = useState(false)
  const audio = useRef<HTMLAudioElement | null>(null)
  const q = order[i]

  const pick = (c: number) => {
    if (picked != null) return
    setPicked(c)
    if (c === q.answer) setCorrect((x) => x + 1)
  }
  const next = () => {
    if (i + 1 >= order.length) {
      const pct = Math.round(((correct) / order.length) * 100)
      setDone(true)
      onFinish(pct)
    } else {
      setI(i + 1)
      setPicked(null)
    }
  }

  if (done) {
    const pct = Math.round((correct / order.length) * 100)
    return (
      <div className="animate-pop rounded-3xl bg-white p-6 text-center shadow">
        <div className="text-6xl">{pct >= 90 ? '🏆' : pct >= 60 ? '🎉' : '💪'}</div>
        <div className="mt-2 text-sm text-slate-500">{t('yourScore')}</div>
        <div className="text-5xl font-extrabold text-indigo-700">{pct}%</div>
        <div className="mt-2">
          <Stars n={scoreStars(pct)} size={28} />
        </div>
        <div className="mt-5 flex gap-2">
          <Btn
            className="flex-1"
            onClick={() => {
              setOrder([...qs].sort(() => Math.random() - 0.5))
              setI(0)
              setPicked(null)
              setCorrect(0)
              setDone(false)
            }}
          >
            {t('playAgain')}
          </Btn>
          <Btn variant="ghost" onClick={onExit}>
            {t('back')}
          </Btn>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <button onClick={onExit} className="text-slate-400">
          ✕
        </button>
        <div className="h-3 flex-1 overflow-hidden rounded-full bg-slate-200">
          <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${(i / order.length) * 100}%` }} />
        </div>
        <span className="text-sm font-bold text-slate-500">
          {i + 1}/{order.length}
        </span>
      </div>
      <div key={q.id} className="animate-pop rounded-3xl bg-white p-6 text-center shadow">
        <div className="text-sm font-bold text-slate-500">{t('whatRule')}</div>
        <div className="my-4 font-quran text-5xl leading-[1.6] text-slate-900" dir="rtl">
          {q.prompt}
        </div>
        {q.audio_url && (
          <>
            <audio ref={audio} src={q.audio_url} preload="auto" />
            <Btn variant="soft" onClick={() => audio.current?.play()}>
              🔊 {t('listen')}
            </Btn>
          </>
        )}
      </div>
      <div className="grid grid-cols-2 gap-2">
        {q.choices.map((c, ci) => {
          const state = picked == null ? '' : ci === q.answer ? 'bg-emerald-500 text-white' : ci === picked ? 'bg-rose-500 text-white' : 'opacity-50'
          return (
            <button key={ci} onClick={() => pick(ci)} className={`rounded-2xl border-2 border-slate-100 bg-white p-4 text-lg font-bold shadow-sm transition active:scale-95 ${state}`}>
              {quizText(c, lang)}
            </button>
          )
        })}
      </div>
      {picked != null && (
        <div className={`animate-pop rounded-2xl p-4 ${picked === q.answer ? 'bg-emerald-50 text-emerald-900' : 'bg-rose-50 text-rose-900'}`}>
          <div className="font-extrabold">{picked === q.answer ? t('correct') : `${t('wrong')} ${quizText(q.choices[q.answer], lang)}`}</div>
          {q.explain && <p className="mt-1 text-sm">{quizText(q.explain, lang)}</p>}
          <Btn className="mt-3 w-full" onClick={next}>
            {t('next')}
          </Btn>
        </div>
      )}
    </div>
  )
}
