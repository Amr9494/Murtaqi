import { lazy, Suspense, useEffect, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useI18n, localeOf, nameOf } from '../lib/i18n'
import { isTeacherish, useAuth } from '../lib/auth'
import { useLearnerData } from '../lib/data'
import { currentRank, groupScore, groupSessions, type Badge } from '../lib/progress'
import type { Session } from '../lib/types'
import { fetchAllMarks } from '../lib/mushafMarks'
import { surahName } from '../lib/quran'
import { world as getWorld } from '../lib/worlds'
import Avatar from '../components/Avatar'
import JourneyMap from '../components/JourneyMap'
import { SessionForm, SessionList, SurahSheet, TeacherMessage } from '../components/Sessions'
import { AvatarPicker, WorldPicker } from '../components/Pickers'
import { Btn, Empty, Modal, ProgressBar, Spinner, LangToggle } from '../components/ui'
import { StickerAlbum } from '../components/Stickers'
import { CertificateList } from '../components/Certificates'
import { HomeworkCard } from '../components/Homework'
import { NextSessionCard } from '../components/Calendar'
import { Stat } from './Family'
import { DemoBar } from '../components/Explore'
import { isDemo } from '../lib/demo'
import Celebrate from '../components/Celebrate'
import { clearWorlds, GrownContext, isGrown, StarsOnlyContext, useGrown } from '../lib/age'
import StudentHome from './Student'
import TajweedJourney from './Tajweed'
import TafsirTab from '../components/TafsirTab'
import { TourButton, useTourAction } from '../components/Tour'

const LearnerMushafMarks = lazy(() => import('../components/Mushaf').then((m) => ({ default: m.LearnerMushafMarks })))

type Tab = 'journey' | 'review' | 'tafsir' | 'tajweed' | 'rewards' | 'me'

export default function KidHome() {
  const { id } = useParams()
  const [sp] = useSearchParams()
  const { t, lang } = useI18n()
  const nav = useNavigate()
  const d = useLearnerData(id)
  const initialTab = (['journey', 'review', 'tafsir', 'tajweed', 'rewards', 'me'] as const).includes(sp.get('tab') as Tab)
    ? (sp.get('tab') as Tab)
    : 'journey'
  const [tab, setTab] = useState<Tab>(initialTab)
  const [openMushaf, setOpenMushaf] = useState(false)
  const [openSurah, setOpenSurah] = useState<number | null>(null)
  const [worldFor, setWorldFor] = useState<number | null>(null)

  useTourAction('kid', (sub) => {
    if ((['journey', 'review', 'tafsir', 'tajweed', 'rewards', 'me'] as const).includes(sub as Tab)) {
      setOpenMushaf(false)
      setTab(sub as Tab)
    }
  })

  if (d.loading) return <Spinner />
  if (!d.learner) return <Empty>{t('error')}</Empty>
  const l = d.learner
  if (isGrown(l))
    return (
      <GrownContext.Provider value>
        <StarsOnlyContext.Provider value>
          <StudentHome d={d} />
        </StarsOnlyContext.Provider>
      </GrownContext.Provider>
    )
  const w = getWorld(l.world)
  const rank = currentRank(d.sessions, d.homework.list)
  const lvlPct = ((d.stats.xp - d.stats.prevLevelXp) / (d.stats.nextLevelXp - d.stats.prevLevelXp)) * 100

  const saveLearner = async (patch: Partial<typeof l>) => {
    d.setLearner({ ...l, ...patch })
    await supabase.from('learners').update(patch).eq('id', l.id)
  }

  const tabs: { k: Tab; icon: string; label: string }[] = [
    { k: 'journey', icon: '🗺️', label: t('journey') },
    { k: 'review', icon: '📒', label: t('sessionsTab') },
    { k: 'tafsir', icon: '💡', label: t('tafsir') },
    { k: 'tajweed', icon: '🎧', label: t('tajweed') },
    { k: 'rewards', icon: '🎁', label: t('rewards') },
    { k: 'me', icon: '⭐', label: t('me') }
  ]

  return (
    <div className="min-h-screen bg-slate-50 pb-24">
      {/* الهيدر */}
      <header className="relative overflow-hidden px-4 pb-6 pt-4" style={{ background: w.bg, color: w.dark ? '#fff' : '#1f2937' }}>
        <svg className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>
          {w.decor(220)}
        </svg>
        <div className="relative mx-auto max-w-3xl">
          <div className="flex items-center justify-between gap-2">
            <button onClick={() => nav(isDemo(l.id) ? '/' : '/family')} className="rounded-full bg-black/15 px-3 py-1 text-sm font-bold backdrop-blur">
              ↩ {t(isDemo(l.id) ? 'back' : 'exitKid')}
            </button>
            <div className="flex items-center gap-2">
              <TourButton kind="kid" autoPrompt light={w.dark} />
              <LangToggle light={w.dark} />
            </div>
          </div>
          <div className="mt-3 flex items-center gap-3">
            <button onClick={() => setTab('me')} className="rounded-full bg-white p-1 shadow-xl">
              <Avatar id={l.avatar} size={76} className="animate-float" />
            </button>
            <div className="flex-1">
              <div className="text-sm opacity-80">{t('hello')}</div>
              <div className="text-3xl font-extrabold leading-tight">{l.name}</div>
              <div className="mt-1 flex items-center gap-2 text-sm font-bold">
                <span className="rounded-full bg-white/25 px-2 py-0.5">
                  {t('level')} {d.stats.level}
                </span>
                <span className="rounded-full bg-white/25 px-2 py-0.5">⭐ {d.stats.stars}</span>
                <span className="rounded-full bg-white/25 px-2 py-0.5">📖 {d.stats.memorized}</span>
              </div>
              <div className="mt-2 max-w-[220px]">
                <ProgressBar value={lvlPct} color="#fde047" bg="rgba(255,255,255,.3)" h={7} />
              </div>
            </div>
          </div>
        </div>
      </header>
      {isDemo(l.id) && (
        <div className="px-4 pt-4">
          <DemoBar kid onReset={d.reload} />
        </div>
      )}

      <main className="mx-auto max-w-3xl px-4 pt-4">
        {tab === 'journey' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Stat label={t('surahsMemorized')} value={`${d.stats.memorized}`} />
              <Stat label={t('ayahsMemorized')} value={`${d.stats.ayahsMemorized}`} />
              <Stat label={t('avgScore')} value={d.stats.avg == null ? '—' : d.stats.avg.toFixed(1)} />
              <Stat label={t('sessionsCount')} value={`${d.stats.sessions}`} />
            </div>
            <div data-tour="k-next">
              <NextSessionCard learnerId={l.id} teacherId={l.teacher_id} />
            </div>
            <TeacherMessage notes={d.notes} to="student" />
            <MushafButton learnerId={l.id} onOpen={() => { setOpenMushaf(true); setTab('review') }} />
            {d.homework.list.map((h) => (
              <HomeworkCard key={h.kind + h.surahs.join()} hw={h} data={d.homework} canTick onChange={d.reload} />
            ))}
            <div className="flex items-center gap-3 rounded-3xl bg-gradient-to-l from-amber-100 to-amber-50 p-4">
              <div className="text-4xl">🏔️</div>
              <div className="flex-1">
                <div className="text-xs font-bold text-amber-700">{t('myRank')}</div>
                <div className="text-lg font-extrabold text-amber-900">
                  {rank ? `${lang === 'ar' ? 'سورة ' : ''}${surahName(rank.surah.n, lang)} · ${t('ayah')} ${rank.ayah}` : '—'}
                </div>
                <div className="font-quran text-sm text-amber-800/80">«اقرأ وارتقِ ورتّل»</div>
              </div>
            </div>
            <JourneyMap learner={l} progress={d.progress} onSurah={setOpenSurah} onChangeWorld={setWorldFor} />
          </div>
        )}

        {tab === 'review' && <ReviewTab d={d} initialMushaf={openMushaf} />}

        {tab === 'tafsir' && <TafsirTab d={d} />}

        {tab === 'tajweed' && <TajweedJourney learnerId={l.id} />}

        {tab === 'rewards' && (
          <div className="space-y-4">
            {d.certs.length > 0 && (
              <details open={d.certs.length <= 4} className="rounded-3xl bg-white p-4 shadow-sm">
                <summary className="cursor-pointer text-lg font-extrabold">
                  📜 {t('certificates')} ({d.certs.length})
                </summary>
                <div className="mt-3">
                  <CertificateList certs={d.certs} learner={l} teacher={d.teacher?.display_name} certName={d.rewards.certName} canEdit onSaved={d.reload} />
                </div>
              </details>
            )}
            {d.rewards.ready ? <StickerAlbum learnerId={l.id} rewards={d.rewards} onChange={d.reload} canWish /> : <Empty>{t('rewardsSetup')}</Empty>}
          </div>
        )}

        {tab === 'me' && (
          <div className="space-y-5">
            <Badges badges={d.stats.badges} />
            <section className="rounded-3xl bg-white p-4 shadow-sm">
              <h2 className="mb-3 text-lg font-extrabold">{t('chooseAvatar')}</h2>
              <AvatarPicker value={l.avatar} onChange={(avatar) => saveLearner({ avatar })} />
            </section>
            <section className="rounded-3xl bg-white p-4 shadow-sm">
              <h2 className="mb-3 text-lg font-extrabold">{t('chooseWorld')}</h2>
              <WorldPicker value={l.world} onChange={(world) => saveLearner({ world, juz_worlds: clearWorlds(l) })} />
            </section>
          </div>
        )}
      </main>

      {/* التنقل السفلي */}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-100 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
        <div className="mx-auto grid max-w-3xl grid-cols-6">
          {tabs.map((x) => (
            <button key={x.k} data-tour={`k-tab-${x.k}`} onClick={() => { setOpenMushaf(false); setTab(x.k) }} className={`flex flex-col items-center py-2 text-[11px] font-bold sm:text-xs ${tab === x.k ? 'text-indigo-700' : 'text-slate-400'}`}>
              <span className={`text-xl transition sm:text-2xl ${tab === x.k ? 'scale-125' : ''}`}>{x.icon}</span>
              {x.label}
            </button>
          ))}
        </div>
      </nav>

      <Celebrate learner={l} teacher={d.teacher?.display_name} rewards={d.rewards} certs={d.certs} />
      <SurahSheet n={openSurah} progress={d.progress} sessions={d.sessions} onClose={() => setOpenSurah(null)} />
      <Modal open={worldFor != null} onClose={() => setWorldFor(null)} title={`${t('chooseWorld')} · ${t('juz')} ${worldFor}`}>
        <WorldPicker
          value={l.juz_worlds?.[String(worldFor)] ?? l.world}
          onChange={(v) => {
            saveLearner({ juz_worlds: { ...(l.juz_worlds ?? {}), [String(worldFor)]: v } })
            setWorldFor(null)
          }}
        />
      </Modal>
    </div>
  )
}

/** أوسمة الإنجاز (أول سورة، 100 آية…) */
export function Badges({ badges }: { badges: Badge[] }) {
  const { t, lang } = useI18n()
  return (
    <section data-badges className="rounded-3xl bg-white p-4 shadow-sm">
      <h2 className="mb-3 text-lg font-extrabold">{t('badges')}</h2>
      <div className="grid grid-cols-4 gap-3">
        {badges.map((b) => (
          <div key={b.id} className={`flex flex-col items-center text-center ${b.earned ? '' : 'opacity-30 grayscale'}`}>
            <div className="grid h-14 w-14 place-items-center rounded-2xl bg-amber-50 text-3xl">{b.icon}</div>
            <div className="mt-1 text-xs font-bold">{nameOf(b, lang)}</div>
          </div>
        ))}
      </div>
    </section>
  )
}

/** باب المصحف من أول صفحة، وعليه عدد الكلمات اللي المدرس ظللها */
export function MushafButton({ learnerId, onOpen }: { learnerId: string; onOpen: () => void }) {
  const { t } = useI18n()
  const grown = useGrown()
  const [n, setN] = useState(0)
  useEffect(() => {
    fetchAllMarks(learnerId).then((r) => setN(r.list.length))
  }, [learnerId])
  return (
    <button type="button" data-open-mushaf onClick={onOpen} className="flex w-full items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-start">
      {!grown && <span className="text-3xl">📖</span>}
      <span className="min-w-0 flex-1">
        <span className="block font-extrabold">{t('mushafMine')}</span>
        <span className="block text-sm text-slate-500">{n ? t('mushafMineMarks', { n }) : t('mushafMineEmpty')}</span>
      </span>
      <span aria-hidden className="text-xl text-slate-400 ltr:rotate-180">
        ‹
      </span>
    </button>
  )
}

export function ReviewTab({ d, initialMushaf = false }: { d: ReturnType<typeof useLearnerData>; initialMushaf?: boolean; onSurah?: (n: number) => void }) {
  const { t, lang } = useI18n()
  const { profile } = useAuth()
  const grown = useGrown()
  const canEdit = isTeacherish(profile)
  const [showMushaf, setShowMushaf] = useState(initialMushaf)
  const [kind, setKind] = useState<'all' | 'new' | 'review'>('all')
  const [month, setMonth] = useState<string>('all')
  const [editing, setEditing] = useState<Session | null>(null)

  useEffect(() => {
    if (initialMushaf) setShowMushaf(true)
  }, [initialMushaf])

  const months = [...new Set(d.sessions.map((s) => s.session_date.slice(0, 7)))].sort((a, b) => b.localeCompare(a))
  const monthLabel = (ym: string) => {
    const [y, m] = ym.split('-').map(Number)
    return new Date(y, m - 1, 1).toLocaleDateString(localeOf(lang), { month: 'long', year: 'numeric' })
  }

  const totalSessions = groupSessions(d.sessions).length
  const byMonth = month === 'all' ? d.sessions : d.sessions.filter((s) => s.session_date.startsWith(month))
  const allGroups = groupSessions(byMonth)
  const newCount = groupSessions(byMonth.filter((s) => s.kind === 'new')).length
  const revCount = groupSessions(byMonth.filter((s) => s.kind === 'review')).length
  const filtered = kind === 'all' ? byMonth : byMonth.filter((s) => s.kind === kind)
  const filteredGroups = groupSessions(filtered)
  const groupScores = filteredGroups.map(groupScore).filter((x): x is number => x != null)
  const avg = groupScores.length ? groupScores.reduce((sum, x) => sum + x, 0) / groupScores.length : null

  return (
    <div className="space-y-4">
      {d.learner && (
        showMushaf ? (
          <section className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-extrabold">{!grown && '📖 '}{t('mushafMine')}</h2>
              <button
                type="button"
                onClick={() => setShowMushaf(false)}
                className="rounded-xl bg-slate-200/80 px-3 py-1 text-xs font-bold text-slate-700 hover:bg-slate-200"
              >
                ✕ {t('close')}
              </button>
            </div>
            <Suspense fallback={<Spinner />}>
              <LearnerMushafMarks learnerId={d.learner.id} start={currentRank(d.sessions, d.homework.list)?.surah.n} />
            </Suspense>
          </section>
        ) : (
          <MushafButton learnerId={d.learner.id} onOpen={() => setShowMushaf(true)} />
        )
      )}

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-extrabold">{!grown && '📒 '}{t('sessionsTab')}</h2>
          {months.length > 0 && (
            <select
              aria-label={t('allMonths')}
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-sm font-bold text-slate-700 outline-none focus:border-indigo-400"
            >
              <option value="all">{t('allMonths')} ({totalSessions})</option>
              {months.map((ym) => (
                <option key={ym} value={ym}>
                  {monthLabel(ym)} ({groupSessions(d.sessions.filter((s) => s.session_date.startsWith(ym))).length})
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {([
            ['all', t('allSessions'), allGroups.length],
            ['new', `${!grown ? '🌱 ' : ''}${t('newHifz')}`, newCount],
            ['review', `${!grown ? '🔁 ' : ''}${t('review')}`, revCount]
          ] as const).map(([k, label, count]) => (
            <button
              key={k}
              type="button"
              aria-pressed={kind === k}
              onClick={() => setKind(k)}
              className={`rounded-full px-3.5 py-1.5 text-sm font-bold transition ${
                kind === k ? 'bg-indigo-600 text-white shadow-sm' : 'bg-white text-slate-600 ring-1 ring-slate-200'
              }`}
            >
              {label} <span className="opacity-80" dir="ltr">({count})</span>
            </button>
          ))}
        </div>

        {filteredGroups.length > 0 && (
          <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-white px-4 py-2.5 text-sm font-bold text-slate-700 shadow-sm ring-1 ring-slate-100">
            <span>
              {t('sessionsCount')}: <b className="text-indigo-700" dir="ltr">{filteredGroups.length}</b>
            </span>
            {avg != null && (
              <span>
                · {t('avgScore')}: <b className="text-emerald-700" dir="ltr">{avg.toFixed(1)}/10</b>
              </span>
            )}
          </div>
        )}

        {filteredGroups.length === 0 ? (
          <Empty>{t('noSessionsMatch')}</Empty>
        ) : (
          <SessionList
            sessions={filtered}
            plans={d.plans}
            onEdit={canEdit ? (s) => setEditing(s) : undefined}
            onDeleteMany={
              canEdit
                ? async (ids) => {
                    await supabase.from('sessions').delete().in('id', ids)
                    d.reload()
                  }
                : undefined
            }
          />
        )}
      </section>

      {canEdit && d.learner && (
        <Modal open={!!editing} onClose={() => setEditing(null)} title={t('editSession')}>
          {editing && (
            <SessionForm
              learner={d.learner}
              initial={editing}
              onDone={() => {
                setEditing(null)
                d.reload()
              }}
            />
          )}
        </Modal>
      )}
    </div>
  )
}
