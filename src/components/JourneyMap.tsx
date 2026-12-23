import { useEffect, useMemo, useRef, useState } from 'react'
import { surahsByJuz } from '../lib/quran'
import type { SurahProgress } from '../lib/progress'
import { world as getWorld } from '../lib/worlds'
import { useI18n } from '../lib/i18n'
import { learnerAvatar } from '../lib/age'
import Avatar from './Avatar'
import type { Learner } from '../lib/types'

interface Props {
  learner: Learner
  progress: Map<number, SurahProgress>
  onSurah: (n: number) => void
  onChangeWorld?: (juz: number) => void
}

const TOP = 88 // مكان العنوان فوق الخريطة
const ROW = 86 // المسافة بين كل صف والتاني

/** عدد السور في الصف: كل ما الجزء فيه سور أكتر، الصف بيشيل أكتر */
const perRow = (n: number, wide: boolean) => (n <= 6 ? 3 : wide ? (n <= 12 ? 6 : 9) : n <= 12 ? 4 : 5)

export default function JourneyMap({ learner, progress, onSurah, onChangeWorld }: Props) {
  const { t, lang } = useI18n()
  const groups = useMemo(() => surahsByJuz(learner.direction), [learner.direction])

  // المحطة الحالية = أول سورة مش محفوظة بالترتيب
  const ordered = groups.flatMap((g) => g.surahs)
  const current = ordered.find((s) => !progress.get(s.n)?.memorized)
  const currentJuz = groups.find((g) => g.surahs.some((s) => s.n === current?.n))?.juz ?? groups[0].juz
  const [juz, setJuz] = useState(currentJuz)

  const group = groups.find((g) => g.juz === juz) ?? groups[0]
  const w = getWorld(learner.juz_worlds?.[String(juz)] ?? learner.world)

  // الشاشة العريضة بتشيل سور أكتر في الصف
  const box = useRef<HTMLDivElement>(null)
  const [wide, setWide] = useState(false)
  useEffect(() => {
    if (!box.current) return
    const ro = new ResizeObserver(([e]) => setWide(e.contentRect.width >= 600))
    ro.observe(box.current)
    return () => ro.disconnect()
  }, [])

  // الطريق بيمشي أفقي، وفي آخر الصف ينزل ويرجع من الناحية التانية
  const W = wide ? 648 : 360
  const cols = perRow(group.surahs.length, wide)
  const cell = W / cols
  const r = cols === 5 ? 21 : 24
  const rtl = lang === 'ar'
  const H = TOP + (Math.ceil(group.surahs.length / cols) - 1) * ROW + 62
  const pts = group.surahs.map((_, i) => {
    const row = Math.floor(i / cols)
    const col = row % 2 === 0 ? i % cols : cols - 1 - (i % cols)
    return { x: (rtl ? cols - 1 - col : col) * cell + cell / 2, y: TOP + row * ROW }
  })
  const pathD = pts
    .map((p, i) => {
      if (i === 0) return `M${p.x} ${p.y}`
      if (i % cols !== 0) return `L${p.x} ${p.y}`
      const out = p.x + (p.x > W / 2 ? 1 : -1) * Math.min(cell / 2, 40)
      return `C${out} ${p.y - ROW} ${out} ${p.y} ${p.x} ${p.y}`
    })
    .join(' ')
  const txt = w.dark ? '#fff' : '#1f2937'

  return (
    <div>
      {/* اختيار الجزء */}
      <div className="no-scrollbar -mx-1 mb-3 flex gap-2 overflow-x-auto px-1 pb-1">
        {groups.map((g) => {
          const done = g.surahs.filter((s) => progress.get(s.n)?.memorized).length
          const gw = getWorld(learner.juz_worlds?.[String(g.juz)] ?? learner.world)
          return (
            <button
              key={g.juz}
              onClick={() => setJuz(g.juz)}
              className={`flex min-w-[64px] flex-col items-center rounded-2xl px-2 py-1.5 text-xs font-bold transition ${
                g.juz === juz ? 'scale-105 bg-white text-indigo-700 shadow-md ring-2 ring-indigo-400' : 'bg-white/70 text-slate-600'
              }`}
            >
              <span className="text-base">{done === g.surahs.length ? '🏆' : gw.icon}</span>
              <span>
                {t('juz')} {g.juz}
              </span>
              <span className="text-[10px] font-medium opacity-70">
                {done}/{g.surahs.length}
              </span>
            </button>
          )
        })}
      </div>

      <div ref={box} className="relative overflow-hidden rounded-3xl shadow-lg" style={{ background: w.bg }}>
        <div className="absolute inset-x-0 top-0 z-10 flex items-center justify-between p-3" style={{ color: txt }}>
          <span className="rounded-full bg-black/15 px-3 py-1 text-sm font-bold backdrop-blur">
            {w.icon} {t('juz')} {juz} · {lang === 'ar' ? w.ar : w.en}
          </span>
          {onChangeWorld && (
            <button onClick={() => onChangeWorld(juz)} className="rounded-full bg-white/80 px-3 py-1 text-sm font-bold text-slate-700 shadow">
              🎨 {t('changeWorld')}
            </button>
          )}
        </div>
        <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: 'block' }} direction="ltr">
          <g>{w.decor(H)}</g>
          <path d={pathD} stroke={w.path} strokeWidth={12} fill="none" strokeLinecap="round" opacity={0.35} />
          <path d={pathD} stroke={w.path} strokeWidth={4} strokeDasharray="2 12" fill="none" strokeLinecap="round" />
          {group.surahs.map((s, i) => {
            const p = progress.get(s.n)!
            const { x, y } = pts[i]
            const name = lang === 'ar' ? s.ar : s.en
            const labelW = cell - 6
            const isCur = current?.n === s.n
            const circ = 2 * Math.PI * (r + 4)
            const fill = p.memorized ? w.done : w.node
            return (
              <g key={s.n} onClick={() => onSurah(s.n)} style={{ cursor: 'pointer' }}>
                <circle cx={x} cy={y + 4} r={r} fill="#000" opacity={0.18} />
                <circle cx={x} cy={y} r={r} fill={fill} opacity={p.started || p.memorized ? 1 : 0.65} stroke="#fff" strokeWidth={3} />
                {!p.memorized && p.percent > 0 && (
                  <circle
                    cx={x}
                    cy={y}
                    r={r + 4}
                    fill="none"
                    stroke={w.done}
                    strokeWidth={4}
                    strokeLinecap="round"
                    strokeDasharray={`${(p.percent / 100) * circ} ${circ}`}
                    transform={`rotate(-90 ${x} ${y})`}
                  />
                )}
                <text x={x} y={y + 6} textAnchor="middle" fontSize={16} fontWeight={800} fill={p.memorized ? '#1f2937' : '#fff'}>
                  {p.memorized ? '★' : s.n}
                </text>
                <rect x={x - labelW / 2} y={y + r + 5} width={labelW} height={19} rx={9.5} fill={w.dark ? 'rgba(0,0,0,.35)' : 'rgba(255,255,255,.75)'} />
                <text x={x} y={y + r + 18.5} textAnchor="middle" fontSize={Math.min(12, (labelW - 6) / (name.length * 0.56))} fontWeight={700} fill={txt}>
                  {name}
                </text>
                {p.stumbles > 0 && (
                  <g>
                    <circle cx={x - r + 2} cy={y - r + 4} r={9} fill="#f43f5e" stroke="#fff" strokeWidth={2} />
                    <text x={x - r + 2} y={y - r + 7.5} textAnchor="middle" fontSize={9} fontWeight={800} fill="#fff">
                      {p.stumbles > 99 ? '99+' : p.stumbles}
                    </text>
                  </g>
                )}
                {isCur && (
                  <g>
                    <animateTransform attributeName="transform" type="translate" values="0 0;0 -6;0 0" dur="2.4s" repeatCount="indefinite" />
                    <g transform={`translate(${x - 6} ${y - r - 18})`}>
                      <circle cx={16} cy={16} r={18} fill="#fff" />
                      <Avatar id={learnerAvatar(learner)} size={32} />
                    </g>
                  </g>
                )}
              </g>
            )
          })}
        </svg>
      </div>
    </div>
  )
}
