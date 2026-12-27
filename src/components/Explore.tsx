import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { DEMO_ID, resetDemo, setDemoGrown } from '../lib/demo'
import { lessonTitle, useI18n, type TKey } from '../lib/i18n'
import { TUHFA, lessonAudio, lessonVerses } from '../lib/tuhfa'
import VersePlayer from './VersePlayer'
import { Btn, TopBar } from './ui'

/** استكشاف التطبيق من غير ما يبقى فيه طلاب */
export function ExplorePanel({ steps = false, narrow = false }: { steps?: boolean; narrow?: boolean }) {
  const { t } = useI18n()
  const nav = useNavigate()
  const cards: { icon: string; title: TKey; sub: TKey; to: string }[] = [
    { icon: '👨‍🏫', title: 'demoTeacher', sub: 'demoTeacherSub', to: `/teacher/s/${DEMO_ID}` },
    { icon: '🧒', title: 'demoKid', sub: 'demoKidSub', to: `/kid/${DEMO_ID}` },
    { icon: '📜', title: 'demoTuhfa', sub: 'demoTuhfaSub', to: '/teacher/tuhfa' }
  ]
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-extrabold">✨ {t('explore')}</h2>
      <div className={`grid gap-3 ${narrow ? '' : 'sm:grid-cols-3'}`}>
        {cards.map((c) => (
          <button key={c.to} onClick={() => nav(c.to)} className="flex items-center gap-3 rounded-2xl border border-slate-100 bg-white p-4 text-start shadow-sm transition hover:border-indigo-300 active:scale-[.98]">
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-indigo-50 text-3xl">{c.icon}</span>
            <span>
              <span className="block font-extrabold text-slate-800">{t(c.title)}</span>
              <span className="block text-sm leading-6 text-slate-500">{t(c.sub)}</span>
            </span>
          </button>
        ))}
      </div>
      {steps && (
        <ol className="space-y-2 rounded-2xl bg-amber-50 p-4 text-amber-950">
          <li className="font-extrabold">🚀 {t('startTitle')}</li>
          {(['start1', 'start2', 'start3', 'start4'] as const).map((k, i) => (
            <li key={k} className="flex gap-2 text-sm leading-6">
              <b className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-amber-300 text-xs">{i + 1}</b>
              {t(k)}
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

/** شريط فوق صفحات الطالب التجريبي */
export function DemoBar({ kid = false, grown = false, onReset }: { kid?: boolean; grown?: boolean; onReset: () => void }) {
  const { t } = useI18n()
  const nav = useNavigate()
  return (
    <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-2 rounded-2xl bg-amber-100 p-3 text-sm text-amber-950">
      <span className="min-w-[12rem] flex-1 font-semibold leading-6">🧪 {t('demoBar')}</span>
      <Btn variant="soft" className="!bg-white !py-1.5" onClick={() => nav(kid ? `/teacher/s/${DEMO_ID}` : `/kid/${DEMO_ID}`)}>
        {t(kid ? 'demoSeeTeacher' : 'demoSeeKid')}
      </Btn>
      <Btn
        variant="soft"
        className="!bg-white !py-1.5"
        onClick={() => {
          setDemoGrown(!grown)
          onReset()
        }}
      >
        {t(grown ? 'demoLookKid' : 'demoLookGrown')}
      </Btn>
      <Btn
        variant="ghost"
        className="!py-1.5"
        onClick={() => {
          resetDemo()
          onReset()
        }}
      >
        🔄 {t('demoReset')}
      </Btn>
    </div>
  )
}

/** المتن كله للمدرس: يسمع ويتفرج على أي قسم */
export function TuhfaLibrary() {
  const { t, lang } = useI18n()
  const nav = useNavigate()
  const [open, setOpen] = useState<number | null>(0)
  return (
    <div className="min-h-screen bg-slate-50">
      <TopBar title={t('tuhfa')} />
      <main className="mx-auto max-w-4xl space-y-3 px-4 py-5">
        <button onClick={() => nav('/')} className="text-sm text-indigo-600">
          ← {t('back')}
        </button>
        <h1 className="text-2xl font-extrabold">📜 {t('tuhfa')}</h1>
        {TUHFA.map((s, i) => {
          const lesson = { title_ar: s.title, verses: null }
          return (
            <section key={s.title} className="rounded-2xl bg-white shadow-sm">
              <button aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)} className="flex w-full items-center gap-3 p-4 text-start">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-emerald-600 font-bold text-white">{i + 1}</span>
                <span className="flex-1 font-extrabold">{lessonTitle({ title_ar: s.title, title_en: s.title }, lang)}</span>
                <span className="text-sm text-slate-500">
                  {t('verses')}: {s.verses.length} {open === i ? '▴' : '▾'}
                </span>
              </button>
              {open === i && (
                <div className="px-3 pb-4">
                  <VersePlayer verses={lessonVerses(lesson)} src={lessonAudio(lesson)} />
                </div>
              )}
            </section>
          )
        })}
      </main>
    </div>
  )
}
