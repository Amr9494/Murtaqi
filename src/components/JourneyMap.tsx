import { useMemo, useState } from 'react'
import { surahsByJuz } from '../lib/quran'
import type { SurahProgress } from '../lib/progress'
import { world as getWorld } from '../lib/worlds'
import { useI18n } from '../lib/i18n'
import Avatar from './Avatar'
import type { Learner } from '../lib/types'

interface Props {
  learner: Learner
  progress: Map<number, SurahProgress>
  onSurah: (n: number) => void
  onChangeWorld?: (juz: number) => void
}

const W = 360
const GAP = 118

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
  const H = group.surahs.length * GAP + 90
  const xs = [0.5, 0.78, 0.5, 0.22]
  const pts = group.surahs.map((_, i) => ({ x: xs[i % 4] * W, y: 70 + i * GAP }))
  const pathD = pts
    .map((p, i) => (i === 0 ? `M${p.x} ${p.y}` : `C${pts[i - 1].x} ${pts[i - 1].y + GAP / 2} ${p.x} ${p.y - GAP / 2} ${p.x} ${p.y}`))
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

      <div className="relative overflow-hidden rounded-3xl shadow-lg" style={{ background: w.bg }}>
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
          <path d={pathD} stroke={w.path} strokeWidth={14} fill="none" strokeLinecap="round" opacity={0.35} transform="translate(0 30)" />
          <path d={pathD} stroke={w.path} strokeWidth={4} strokeDasharray="2 12" fill="none" strokeLinecap="round" transform="translate(0 30)" />
          {group.surahs.map((s, i) => {
            const p = progress.get(s.n)!
            const { x } = pts[i]
            const y = pts[i].y + 30
            const isCur = current?.n === s.n
            const r = 30
            const circ = 2 * Math.PI * (r + 5)
            const fill = p.memorized ? w.done : w.node
            return (
              <g key={s.n} onClick={() => onSurah(s.n)} style={{ cursor: 'pointer' }}>
                <circle cx={x} cy={y + 4} r={r} fill="#000" opacity={0.18} />
                <circle cx={x} cy={y} r={r} fill={fill} opacity={p.started || p.memorized ? 1 : 0.65} stroke="#fff" strokeWidth={3} />
                {!p.memorized && p.percent > 0 && (
                  <circle
                    cx={x}
                    cy={y}
                    r={r + 5}
                    fill="none"
                    stroke={w.done}
                    strokeWidth={5}
                    strokeLinecap="round"
                    strokeDasharray={`${(p.percent / 100) * circ} ${circ}`}
                    transform={`rotate(-90 ${x} ${y})`}
                  />
                )}
                <text x={x} y={y + 7} textAnchor="middle" fontSize={20} fontWeight={800} fill={p.memorized ? '#1f2937' : '#fff'}>
                  {p.memorized ? '★' : s.n}
                </text>
                <rect x={x - 46} y={y + r + 6} width={92} height={22} rx={11} fill={w.dark ? 'rgba(0,0,0,.35)' : 'rgba(255,255,255,.75)'} />
                <text x={x} y={y + r + 22} textAnchor="middle" fontSize={13} fontWeight={700} fill={txt}>
                  {lang === 'ar' ? s.ar : s.en}
                </text>
                {p.stumbles > 0 && (
                  <g>
                    <circle cx={x - r + 2} cy={y - r + 4} r={11} fill="#f43f5e" stroke="#fff" strokeWidth={2} />
                    <text x={x - r + 2} y={y - r + 8.5} textAnchor="middle" fontSize={11} fontWeight={800} fill="#fff">
                      {p.stumbles > 99 ? '99+' : p.stumbles}
                    </text>
                  </g>
                )}
                {isCur && (
                  <g>
                    <animateTransform attributeName="transform" type="translate" values="0 0;0 -6;0 0" dur="2.4s" repeatCount="indefinite" />
                    <g transform={`translate(${x + (x > W / 2 ? -96 : 40)} ${y - 46})`}>
                      <circle cx={28} cy={28} r={30} fill="#fff" />
                      <Avatar id={learner.avatar} size={56} />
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
