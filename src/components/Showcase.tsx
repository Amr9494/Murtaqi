import { useEffect, useState, type ReactNode } from 'react'
import { useI18n, type Lang } from '../lib/i18n'
import { TUHFA } from '../lib/tuhfa'
import Avatar from './Avatar'
import { Sticker } from './Stickers'

const TICK = 420
const KID = 'hero-0-2'
const pop = (on: boolean) => `transition duration-500 ${on ? 'scale-100 opacity-100' : 'scale-50 opacity-0'}`

// ---- 1) الخريطة: الشخصية بتمشي والسور بتنوّر ----
const STOPS = ['الناس', 'الفلق', 'الإخلاص', 'المسد', 'النصر', 'الكافرون', 'الكوثر', 'الماعون']
const STOPS_EN = ['An-Nas', 'Al-Falaq', 'Al-Ikhlas', 'Al-Masad', 'An-Nasr', 'Al-Kafirun', 'Al-Kawthar', "Al-Ma'un"]
function MapScene({ step, lang }: { step: number; lang: Lang }) {
  const at = (i: number) => {
    const col = i < 4 ? i : 7 - i
    return { x: lang === 'ar' ? 285 - col * 75 : 60 + col * 75, y: i < 4 ? 92 : 190 }
  }
  const cur = Math.min(7, Math.floor(step / 1.4))
  const me = at(cur)
  const d = [0, 1, 2, 3].map((i) => at(i)).map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`).join(' ') + ` C${lang === 'ar' ? 15 : 330} 92 ${lang === 'ar' ? 15 : 330} 190 ${at(4).x} 190 L${at(7).x} 190`
  return (
    <svg viewBox="0 0 345 250" className="h-full w-full" style={{ background: 'linear-gradient(180deg,#0b1026,#312e81)' }}>
      {Array.from({ length: 34 }, (_, i) => (
        <circle key={i} cx={((i * 0.7549) % 1) * 345} cy={((i * 0.5698) % 1) * 250} r={0.6 + (i % 3) * 0.5} fill="#fff" opacity={0.3 + (i % 4) * 0.15} />
      ))}
      <path d={d} stroke="#818cf8" strokeWidth={10} fill="none" opacity={0.35} strokeLinecap="round" />
      <path d={d} stroke="#c7d2fe" strokeWidth={3} strokeDasharray="1 10" fill="none" strokeLinecap="round" />
      {STOPS.map((s, i) => {
        const p = at(i)
        const done = i < cur
        return (
          <g key={s}>
            <circle cx={p.x} cy={p.y} r={21} fill={done ? '#fbbf24' : '#475569'} stroke="#fff" strokeWidth={3} style={{ transition: 'fill .4s' }} />
            <text x={p.x} y={p.y + 6} textAnchor="middle" fontSize={16} fontWeight={800} fill={done ? '#1f2937' : '#fff'}>
              {done ? '★' : 114 - i}
            </text>
            <text x={p.x} y={p.y + 39} textAnchor="middle" fontSize={12} fontWeight={700} fill="#fff">
              {lang === 'ar' ? s : STOPS_EN[i]}
            </text>
          </g>
        )
      })}
      <g style={{ transform: `translate(${me.x - 19}px, ${me.y - 58}px)`, transition: 'transform .45s ease-in-out' }}>
        <circle cx={19} cy={19} r={21} fill="#fff" />
        <Avatar id={KID} size={38} />
      </g>
    </svg>
  )
}

// ---- 2) التحفة: الكلام بيتلوّن مع القراءة ----
const LINES = TUHFA[0].verses.slice(0, 2).map((v) => v.replace(' * ', ' ').split(' '))
function VerseScene({ step }: { step: number }) {
  let n = 0
  return (
    <div className="flex h-full flex-col justify-center gap-3 bg-gradient-to-b from-emerald-50 to-white p-4" dir="rtl">
      {LINES.map((words, i) => (
        <div key={i} className="flex items-center gap-3 rounded-2xl bg-amber-50 px-3 py-2 shadow-sm">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-emerald-600 text-sm text-white">▶</span>
          <span className="flex-1 text-center font-quran text-lg leading-9 text-slate-800">
            {words.map((w) => {
              const k = n++
              return (
                <span key={k}>
                  <span className={`rounded-lg px-0.5 transition-colors ${k === step ? 'bg-amber-300' : k < step ? 'text-emerald-600' : ''}`}>{w}</span>{' '}
                </span>
              )
            })}
          </span>
        </div>
      ))}
    </div>
  )
}

// ---- 3) هدية من المدرس ----
const ALBUM = ['🏎️', '🚀', '🦁', '⚽', '👑', '🦖', '🍦', '🌟']
function GiftScene({ step, label }: { step: number; label: string }) {
  const open = step >= 4
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 bg-gradient-to-b from-fuchsia-100 to-indigo-100 p-4">
      <div className="text-lg font-extrabold text-indigo-900">{label}</div>
      <div className="grid h-24 place-items-center">
        {open ? (
          <span className="animate-pop">
            <Sticker id="🏎️" size={92} />
          </span>
        ) : (
          <span className="animate-wiggle text-7xl leading-none">🎁</span>
        )}
      </div>
      <div className="grid grid-cols-8 gap-1.5">
        {ALBUM.map((s, i) => (
          <span key={s} className={`rounded-xl bg-white/80 p-1 ${pop(step >= 6 + i * 0.6)}`}>
            <Sticker id={s} size={28} />
          </span>
        ))}
      </div>
    </div>
  )
}

// ---- 4) الشهادة ----
function CertScene({ step, lang }: { step: number; lang: Lang }) {
  return (
    <div className="relative grid h-full place-items-center overflow-hidden bg-gradient-to-b from-indigo-950 to-violet-900 p-5">
      {Array.from({ length: 22 }, (_, i) => (
        <span
          key={i}
          className="absolute -top-3 h-2.5 w-1.5 animate-fall rounded-sm motion-reduce:hidden"
          style={{ left: `${(i * 37) % 100}%`, background: ['#f43f5e', '#fbbf24', '#22c55e', '#38bdf8'][i % 4], animationDelay: `${0.5 + (i % 9) * 0.2}s` }}
        />
      ))}
      <div className={`w-full max-w-[300px] rounded-xl border-4 border-double border-amber-500 bg-amber-50 p-3 text-center text-teal-800 shadow-2xl ${pop(step >= 1)}`}>
        <div className="text-2xl">🌟</div>
        <div className="text-xl font-extrabold">{{ ar: 'شهادة تقدير', en: 'Certificate', fi: 'Kunniakirja' }[lang]}</div>
        <div className="text-xs opacity-70">{{ ar: 'تُهدى هذه الشهادة إلى', en: 'Proudly presented to', fi: 'Tämän kunniakirjan saa' }[lang]}</div>
        <div className="text-2xl font-extrabold text-slate-800">{lang === 'ar' ? 'يوسف' : 'Yusuf'}</div>
        <div className="text-xs opacity-70">{{ ar: 'لإتمام حفظ', en: 'for memorizing', fi: 'Ulkoa opittu osuus:' }[lang]}</div>
        <div className="text-lg font-extrabold">{{ ar: 'سورة الملك', en: 'Surah Al-Mulk', fi: 'Suura Al-Mulk' }[lang]}</div>
      </div>
    </div>
  )
}

// ---- 5) المتابعة ----
function FollowScene({ step, lang }: { step: number; lang: Lang }) {
  const rows: [string, string, number][] = [
    ['hero-0-2', lang === 'ar' ? 'يوسف' : 'Yusuf', 85],
    ['hijab-5-1', lang === 'ar' ? 'مريم' : 'Maryam', 62],
    ['astronaut-1-2', lang === 'ar' ? 'عمر' : 'Omar', 40]
  ]
  return (
    <div className="flex h-full flex-col justify-center gap-2 bg-slate-50 p-4 text-slate-800">
      {rows.map(([id, name, pct], i) => (
        <div key={id} className={`flex items-center gap-3 rounded-2xl bg-white p-2 shadow-sm ${pop(step >= i)}`}>
          <Avatar id={id} size={40} />
          <div className="flex-1">
            <div className="text-sm font-bold">{name}</div>
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-200">
              <div className="h-full rounded-full bg-emerald-500 transition-all duration-1000" style={{ width: step > i + 1 ? `${pct}%` : 0 }} />
            </div>
          </div>
          <span className="text-sm">⭐⭐⭐</span>
        </div>
      ))}
      <div className={`rounded-2xl bg-amber-100 p-2.5 text-sm font-semibold text-amber-900 ${pop(step >= 6)}`}>💬 {{ ar: 'المدرس: ما شاء الله، حفظ ممتاز النهارده!', en: 'Teacher: excellent memorization today!', fi: 'Opettaja: Ma sha Allah, upeasti opittu tänään!' }[lang]}</div>
    </div>
  )
}

/** عرض متحرك في الصفحة الرئيسية: اللي داخل لأول مرة يشوف إيه اللي بيحصل جوه */
export default function Showcase() {
  const { t, lang } = useI18n()
  const [scene, setScene] = useState(0)
  const [step, setStep] = useState(0)
  const [paused, setPaused] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)

  const scenes: { title: string; len: number; view: ReactNode }[] = [
    { title: t('show1'), len: 13, view: <MapScene step={step} lang={lang} /> },
    { title: t('show2'), len: 18, view: <VerseScene step={step} /> },
    { title: t('show3'), len: 15, view: <GiftScene step={step} label={t('giftTitle')} /> },
    { title: t('show4'), len: 11, view: <CertScene step={step} lang={lang} /> },
    { title: t('show5'), len: 13, view: <FollowScene step={step} lang={lang} /> }
  ]
  const len = scenes[scene].len

  useEffect(() => {
    if (paused) return
    const id = setTimeout(() => {
      if (step + 1 < len) setStep(step + 1)
      else {
        setStep(0)
        setScene((scene + 1) % 5)
      }
    }, TICK)
    return () => clearTimeout(id)
  }, [step, scene, paused, len])

  const show = (i: number) => {
    setScene(i)
    // لو العرض واقف، بنوري آخر المشهد كامل
    setStep(paused ? scenes[i].len - 1 : 0)
  }

  return (
    <section aria-label={t('showTitle')} className="overflow-hidden rounded-3xl bg-white/10 p-2 shadow-2xl ring-1 ring-white/20 backdrop-blur">
      <div key={scene} className="h-[250px] animate-pop overflow-hidden rounded-2xl" aria-hidden>
        {scenes[scene].view}
      </div>
      <div className="flex items-center gap-2 px-2 pb-1 pt-2 text-white">
        <p className="min-h-[3rem] flex-1 text-base font-bold leading-6">{scenes[scene].title}</p>
        <button
          type="button"
          onClick={() => setPaused(!paused)}
          aria-label={t(paused ? 'showPlay' : 'pause')}
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/15 text-sm"
        >
          {paused ? '▶' : '⏸'}
        </button>
      </div>
      <div className="flex gap-1.5 px-2 pb-1">
        {scenes.map((s, i) => (
          <button key={i} type="button" onClick={() => show(i)} aria-label={s.title} aria-current={i === scene} className="flex-1 py-2">
            <span className="block h-1.5 overflow-hidden rounded-full bg-white/25">
              <span className="block h-full rounded-full bg-white transition-all duration-300" style={{ width: i < scene ? '100%' : i === scene ? `${((step + 1) / len) * 100}%` : 0 }} />
            </span>
          </button>
        ))}
      </div>
    </section>
  )
}
