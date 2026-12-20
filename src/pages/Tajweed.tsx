import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useI18n } from '../lib/i18n'
import type { TajweedLesson, TajweedProgress, TajweedQuestion } from '../lib/types'
import { Btn, Empty, Spinner, Stars } from '../components/ui'

function useTajweed(learnerId: string | undefined) {
  const [lessons, setLessons] = useState<TajweedLesson[] | null>(null)
  const [questions, setQuestions] = useState<TajweedQuestion[]>([])
  const [progress, setProgress] = useState<TajweedProgress[]>([])
  const load = async () => {
    const [l, q, p] = await Promise.all([
      supabase.from('tajweed_lessons').select('*').order('position'),
      supabase.from('tajweed_questions').select('*'),
      learnerId ? supabase.from('tajweed_progress').select('*').eq('learner_id', learnerId) : Promise.resolve({ data: [] })
    ])
    setLessons((l.data as TajweedLesson[]) ?? [])
    setQuestions((q.data as TajweedQuestion[]) ?? [])
    setProgress((p.data as TajweedProgress[]) ?? [])
  }
  useEffect(() => {
    load()
  }, [learnerId])
  return { lessons, questions, progress, reload: load }
}

const scoreStars = (pct: number) => (pct >= 90 ? 3 : pct >= 70 ? 2 : pct >= 50 ? 1 : 0)

// ================= خريطة دروس التحفة =================
export default function TajweedJourney({ learnerId }: { learnerId: string }) {
  const { t, lang } = useI18n()
  const nav = useNavigate()
  const { lessons, questions, progress } = useTajweed(learnerId)
  if (!lessons) return <Spinner />
  if (!lessons.length) return <Empty>{t('versesSoon')}</Empty>

  let prevDone = true
  return (
    <div className="space-y-3">
      <div className="rounded-3xl bg-gradient-to-l from-teal-600 to-emerald-500 p-4 text-white">
        <div className="text-2xl font-extrabold">📜 {t('tuhfa')}</div>
        <div className="text-sm opacity-90">{lang === 'ar' ? 'احفظ الأبيات، والعب، واعرف الحكم!' : 'Memorize the verses, play, and learn the rules!'}</div>
      </div>
      <div className="relative space-y-3 ps-6">
        <div className="absolute bottom-4 top-4 w-1 rounded-full bg-emerald-200 ltr:left-[34px] rtl:right-[34px]" />
        {lessons.map((les, i) => {
          const qs = questions.filter((q) => q.lesson_id === les.id).length
          const pr = progress.find((p) => p.lesson_id === les.id)
          const unlocked = prevDone
          const done = qs === 0 ? true : (pr?.best_score ?? 0) >= 60
          prevDone = unlocked && done
          return (
            <button
              key={les.id}
              disabled={!unlocked}
              onClick={() => nav(`/kid/${learnerId}/tajweed/${les.id}`)}
              className={`relative flex w-full items-center gap-3 rounded-2xl bg-white p-3 text-start shadow-sm transition ${unlocked ? 'hover:scale-[1.01]' : 'opacity-50'}`}
            >
              <span
                className={`relative z-10 grid h-12 w-12 shrink-0 place-items-center rounded-full text-lg font-extrabold text-white ${
                  !unlocked ? 'bg-slate-300' : pr && pr.best_score >= 60 ? 'bg-amber-400' : 'bg-emerald-500'
                }`}
              >
                {unlocked ? i + 1 : '🔒'}
              </span>
              <div className="min-w-0 flex-1">
                <div className="font-bold">{lang === 'ar' ? les.title_ar : les.title_en}</div>
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  {qs > 0 && <Stars n={scoreStars(pr?.best_score ?? 0)} size={12} />}
                  {qs > 0 && <span>{qs} {t('questions')}</span>}
                  {pr?.verses_done && <span className="text-emerald-600">✓ {t('verses')}</span>}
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
  const { id, lessonId } = useParams()
  const { t, lang } = useI18n()
  const nav = useNavigate()
  const { lessons, questions, progress, reload } = useTajweed(id)
  const [playing, setPlaying] = useState(false)
  const lesson = lessons?.find((l) => l.id === lessonId)
  const qs = useMemo(() => questions.filter((q) => q.lesson_id === lessonId), [questions, lessonId])
  const pr = progress.find((p) => p.lesson_id === lessonId)

  if (!lessons) return <Spinner />
  if (!lesson) return <Empty>{t('error')}</Empty>

  const verses = (lesson.verses ?? '').split('\n').map((v) => v.trim()).filter(Boolean)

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
          <h1 className="mt-3 text-3xl font-extrabold">{lang === 'ar' ? lesson.title_ar : lesson.title_en}</h1>
          {(lang === 'ar' ? lesson.summary_ar : lesson.summary_en) && (
            <p className="mt-2 leading-7 opacity-95">{lang === 'ar' ? lesson.summary_ar : lesson.summary_en}</p>
          )}
        </div>
      </header>
      <main className="mx-auto max-w-2xl space-y-5 px-4 pt-5">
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
                <div className="space-y-3" dir="rtl">
                  {verses.map((v, i) => {
                    const [a, b] = v.split('*').map((x) => x.trim())
                    return (
                      <div key={i} className="grid gap-1 rounded-2xl bg-amber-50/60 px-3 py-2 font-quran text-xl leading-10 text-slate-800 sm:grid-cols-2 sm:gap-6">
                        <span className="text-center sm:text-start">{a}</span>
                        {b && <span className="text-center sm:text-end">{b}</span>}
                      </div>
                    )
                  })}
                </div>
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
  const { t } = useI18n()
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
              {c}
            </button>
          )
        })}
      </div>
      {picked != null && (
        <div className={`animate-pop rounded-2xl p-4 ${picked === q.answer ? 'bg-emerald-50 text-emerald-900' : 'bg-rose-50 text-rose-900'}`}>
          <div className="font-extrabold">{picked === q.answer ? t('correct') : `${t('wrong')} ${q.choices[q.answer]}`}</div>
          {q.explain && <p className="mt-1 text-sm">{q.explain}</p>}
          <Btn className="mt-3 w-full" onClick={next}>
            {t('next')}
          </Btn>
        </div>
      )}
    </div>
  )
}
