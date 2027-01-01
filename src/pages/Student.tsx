import { useState, type ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { learnerAvatar } from '../lib/age'
import type { useLearnerData } from '../lib/data'
import { isDemo } from '../lib/demo'
import { useI18n } from '../lib/i18n'
import { currentRank } from '../lib/progress'
import { surahName, surahsByJuz } from '../lib/quran'
import Avatar from '../components/Avatar'
import Celebrate from '../components/Celebrate'
import { CertificateList } from '../components/Certificates'
import { DemoBar } from '../components/Explore'
import { HomeworkCard } from '../components/Homework'
import { NextSessionCard } from '../components/Calendar'
import { StudentCalendar } from '../components/StudentCalendar'
import { SessionList, SurahSheet, TeacherMessage } from '../components/Sessions'
import StudentStats from '../components/StudentStats'
import { AvatarPicker } from '../components/Pickers'
import TafsirTab from '../components/TafsirTab'
import { TourButton, useTourAction } from '../components/Tour'
import { Btn, LangToggle, Modal, ProgressBar } from '../components/ui'
import { supabase } from '../lib/supabase'
import TajweedJourney from './Tajweed'
import { Badges, MushafButton, ReviewTab } from './Kid'

const TABS = ['home', 'surahs', 'review', 'calendar', 'tafsir', 'tajweed', 'stats'] as const
type Tab = (typeof TABS)[number]

const ICONS: Record<Tab, ReactNode> = {
  home: <path d="M3 11.5 12 4l9 7.5M5.5 10v9.5h13V10" />,
  surahs: <path d="M12 6.5C10 5 7 4.5 3.5 4.5v13c3.5 0 6.5.5 8.5 2 2-1.5 5-2 8.5-2v-13C17 4.5 14 5 12 6.5Zm0 0v13" />,
  review: <path d="M4 12a8 8 0 0 1 14-5.3L20.5 9M20.5 4v5h-5M20 12a8 8 0 0 1-14 5.3L3.5 15M3.5 20v-5h5" />,
  calendar: <path d="M7 3v3M17 3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a1 1 0 0 1 1-1Z" />,
  tafsir: <path d="M9 18h6M10 21h4M12 3a6.5 6.5 0 0 0-4 11.6c.7.6 1 1.1 1 1.9h6c0-.8.3-1.3 1-1.9A6.5 6.5 0 0 0 12 3Z" />,
  tajweed: <path d="M4.5 14v-2a7.5 7.5 0 0 1 15 0v2M4.5 14h3v5.5h-1.5A1.5 1.5 0 0 1 4.5 18Zm15 0h-3v5.5H18a1.5 1.5 0 0 0 1.5-1.5Z" />,
  stats: <path d="M4 4v16h16M7.5 15l4-4.5 3 2.5 5-6" />
}

/** صفحة الطالب الكبير (15 سنة وطالع): نفس البيانات والإمكانيات، بشكل هادي. نجوم وصورة ولعبة زي الصغيرين، من غير ملصقات */
export default function StudentHome({ d }: { d: ReturnType<typeof useLearnerData> }) {
  const { t, lang } = useI18n()
  const nav = useNavigate()
  const l = d.learner!
  const asked = useSearchParams()[0].get('tab') as Tab
  const [tab, setTab] = useState<Tab>(TABS.includes(asked) ? asked : 'home')
  const [openMushaf, setOpenMushaf] = useState(false)

  useTourAction('student', (sub) => {
    if (TABS.includes(sub as Tab)) {
      setOpenMushaf(false)
      setTab(sub as Tab)
    }
  })
  const [picking, setPicking] = useState<string | null>(null)
  const lvlPct = ((d.stats.xp - d.stats.prevLevelXp) / (d.stats.nextLevelXp - d.stats.prevLevelXp)) * 100
  const [openSurah, setOpenSurah] = useState<number | null>(null)
  const groups = surahsByJuz(l.direction)
  const [juz, setJuz] = useState(() => (groups.find((g) => g.surahs.some((s) => !d.progress.get(s.n)?.memorized)) ?? groups[0]).juz)
  const rank = currentRank(d.sessions, d.homework.list)
  const done = (g: (typeof groups)[number]) => g.surahs.filter((s) => d.progress.get(s.n)?.memorized).length
  const active = groups.filter((g) => g.juz === juz || g.surahs.some((s) => d.progress.get(s.n)?.started)).slice(0, 4)
  const group = groups.find((g) => g.juz === juz) ?? groups[0]

  const tabs: { k: Tab; label: string }[] = [
    { k: 'home', label: t('home') },
    { k: 'surahs', label: t('surahsTab') },
    { k: 'review', label: t('sessionsTab') },
    { k: 'calendar', label: t('calTab') },
    { k: 'tafsir', label: t('tafsir') },
    { k: 'tajweed', label: t('tajweed') },
    { k: 'stats', label: t('statistics') }
  ]
  const savePicture = async () => {
    const avatar = picking!
    const { error } = await supabase.from('learners').update({ avatar }).eq('id', l.id)
    if (error) return alert(error.message)
    d.setLearner({ ...l, avatar })
    setPicking(null)
  }
  const fact = (value: ReactNode, label: string) => (
    <div>
      <div className="text-2xl font-extrabold">{value}</div>
      <div className="text-xs text-slate-300">{label}</div>
    </div>
  )

  return (
    <div className="min-h-screen bg-slate-50 pb-24">
      <header className="bg-slate-900 px-4 pb-5 pt-4 text-white">
        <div className="mx-auto max-w-3xl">
          <div className="flex items-center justify-between gap-2">
            <button onClick={() => nav(isDemo(l.id) ? '/' : '/family')} className="rounded-lg bg-white/10 px-3 py-1 text-sm font-semibold">
              ↩ {t('back')}
            </button>
            <div className="flex items-center gap-2">
              <TourButton kind="student" autoPrompt light />
              <LangToggle light />
            </div>
          </div>
          <div className="mt-4 flex items-center gap-3">
            <button type="button" data-change-avatar onClick={() => setPicking(l.avatar)} aria-label={t('avChange')} className="relative shrink-0">
              <Avatar id={learnerAvatar(l)} size={64} />
              <span aria-hidden className="absolute -bottom-1 -end-1 grid h-6 w-6 place-items-center rounded-full bg-white text-slate-700 shadow">
                <svg viewBox="0 0 24 24" width={13} height={13} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 20h4L19 9l-4-4L4 16Z" />
                </svg>
              </span>
            </button>
            <div className="min-w-0 flex-1">
              <h1 className="truncate text-2xl font-extrabold leading-normal">{l.name}</h1>
              {d.teacher && (
                <div className="text-sm text-slate-300">
                  {t('teacherLabel')}: {d.teacher.display_name}
                </div>
              )}
              <div className="mt-1.5 flex items-center gap-2 text-sm font-bold">
                <span data-stars className="rounded-full bg-white/10 px-2.5 py-0.5">⭐ {d.stats.stars}</span>
                <span className="shrink-0">
                  {t('level')} {d.stats.level}
                </span>
                <div className="max-w-[160px] flex-1">
                  <ProgressBar value={lvlPct} color="#fbbf24" bg="rgba(255,255,255,.2)" h={6} />
                </div>
              </div>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-3 border-t border-white/10 pt-3 text-center">
            {fact(d.stats.memorized, t('surahsMemorized'))}
            {fact(d.stats.ayahsMemorized, t('ayahsMemorized'))}
            {fact(d.stats.sessions, t('sessionsCount'))}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-4 px-4 pt-4">
        {isDemo(l.id) && <DemoBar kid grown onReset={d.reload} />}

        {tab === 'home' && (
          <>
            <div data-tour="s-next">
              <NextSessionCard learnerId={l.id} teacherId={l.teacher_id} />
            </div>
            <TeacherMessage notes={d.notes} to="student" />
            <MushafButton learnerId={l.id} onOpen={() => { setOpenMushaf(true); setTab('review') }} />
            {d.homework.list.map((h) => (
              <HomeworkCard key={h.kind + h.surahs.join()} hw={h} data={d.homework} canTick onChange={d.reload} />
            ))}
            <section className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="text-sm text-slate-500">{t('lastPoint')}</div>
              <div className="text-xl font-extrabold">{rank ? `${lang === 'ar' ? 'سورة ' : ''}${surahName(rank.surah.n, lang)} · ${t('ayah')} ${rank.ayah}` : '—'}</div>
              {d.stats.bestStreak > 1 && <div className="mt-1 text-sm text-slate-600">🔥 {t('bestStreak', { n: d.stats.bestStreak })}</div>}
            </section>
            <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
              <h2 className="font-extrabold">{t('juzProgress')}</h2>
              {active.map((g) => (
                <button
                  key={g.juz}
                  onClick={() => {
                    setJuz(g.juz)
                    setTab('surahs')
                  }}
                  className="block w-full text-start"
                >
                  <span className="mb-1 flex justify-between text-sm font-semibold">
                    <span>
                      {t('juz')} {g.juz}
                    </span>
                    <span className="text-slate-500" dir="ltr">
                      {done(g)}/{g.surahs.length}
                    </span>
                  </span>
                  <ProgressBar value={(done(g) / g.surahs.length) * 100} color="#0f766e" />
                </button>
              ))}
            </section>
            <h2 className="font-extrabold">{t('latest')}</h2>
            <SessionList sessions={d.sessions} limit={5} />
          </>
        )}

        {tab === 'surahs' && (
          <>
            <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
              {groups.map((g) => (
                <button
                  key={g.juz}
                  aria-pressed={g.juz === juz}
                  onClick={() => setJuz(g.juz)}
                  className={`shrink-0 rounded-lg border px-3 py-1.5 text-sm font-bold ${g.juz === juz ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white text-slate-600'}`}
                >
                  {t('juz')} {g.juz}
                  <span className="block text-[11px] font-medium opacity-75" dir="ltr">
                    {done(g)}/{g.surahs.length}
                  </span>
                </button>
              ))}
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {group.surahs.map((s) => {
                const p = d.progress.get(s.n)!
                return (
                  <button key={s.n} onClick={() => setOpenSurah(s.n)} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 text-start">
                    <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg text-sm font-bold ${p.memorized ? 'bg-teal-700 text-white' : 'bg-slate-100 text-slate-500'}`}>{p.memorized ? '✓' : s.n}</span>
                    <span className="min-w-0 flex-1">
                      <span className="flex justify-between">
                        <b>{surahName(s.n, lang)}</b>
                        <span className="text-xs text-slate-500">
                          {s.ayahs} {t(lang === 'fi' ? 'ayahs' : 'ayah')}
                        </span>
                      </span>
                      {!p.memorized && p.percent > 0 && <ProgressBar value={p.percent} color="#0f766e" h={5} />}
                    </span>
                  </button>
                )
              })}
            </div>
          </>
        )}

        {tab === 'review' && <ReviewTab d={d} initialMushaf={openMushaf} />}
        {tab === 'calendar' && <StudentCalendar learner={l} />}
        {tab === 'tafsir' && <TafsirTab d={d} />}
        {tab === 'tajweed' && <TajweedJourney learnerId={l.id} />}
        {tab === 'stats' && (
          <>
            <Badges badges={d.stats.badges} />
            <StudentStats sessions={d.sessions} certs={d.certs} />
            {d.certs.length > 0 && (
              <details className="rounded-2xl border border-slate-200 bg-white p-4">
                <summary className="cursor-pointer font-extrabold">
                  {t('certificates')} ({d.certs.length})
                </summary>
                <div className="mt-3">
                  <CertificateList certs={d.certs} learner={l} teacher={d.teacher?.display_name} certName={d.rewards.certName} canEdit onSaved={d.reload} />
                </div>
              </details>
            )}
          </>
        )}
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto grid max-w-3xl grid-cols-7">
          {tabs.map((x) => (
            <button key={x.k} data-tour={`s-tab-${x.k}`} aria-current={tab === x.k} onClick={() => { setOpenMushaf(false); setTab(x.k) }} className={`flex min-w-0 flex-col items-center gap-0.5 py-2 text-[10px] font-bold min-[400px]:text-[11px] sm:text-xs ${tab === x.k ? 'text-slate-900' : 'text-slate-400'}`}>
              <svg viewBox="0 0 24 24" width={24} height={24} fill="none" stroke="currentColor" strokeWidth={tab === x.k ? 2.2 : 1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                {ICONS[x.k]}
              </svg>
              {x.label}
            </button>
          ))}
        </div>
      </nav>

      <Modal open={picking != null} onClose={() => setPicking(null)} title={t('avTitle')}>
        {picking != null && (
          <div className="space-y-4">
            <AvatarPicker value={picking} onChange={setPicking} grownName={l.name} />
            <Btn className="w-full" onClick={savePicture}>
              {t('save')}
            </Btn>
          </div>
        )}
      </Modal>
      {/* الشهادة بس، من غير هدايا */}
      <Celebrate learner={l} teacher={d.teacher?.display_name} rewards={{ ...d.rewards, stickers: [] }} certs={d.certs} />
      <SurahSheet n={openSurah} progress={d.progress} sessions={d.sessions} onClose={() => setOpenSurah(null)} />
    </div>
  )
}
