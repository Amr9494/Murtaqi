import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { useI18n, type Lang } from '../lib/i18n'
import { surahName } from '../lib/quran'
import { addDays, avgScore, buckets, daysBetween, insights, parseDay, toDay, toPoints, trendLine, weakSurahs, type Bucket, type Point } from '../lib/stats'
import type { Cert } from '../lib/certificates'
import type { Session } from '../lib/types'
import { SessionList } from './Sessions'
import { Empty } from './ui'

const NEW = '#059669'
const REVIEW = '#4f46e5'
const color = (k: Point['kind']) => (k === 'new' ? NEW : REVIEW)

const fmt = (d: string, lang: Lang, o: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) =>
  parseDay(d).toLocaleDateString(lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', o)
// الجراف نفسه من الشمال لليمين، بس «1 أبريل» لازم تتقري من اليمين
const rtl = (s: string, lang: Lang) => (lang === 'ar' ? `\u2067${s}\u2069` : s)
const one = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1))

function useWidth() {
  const ref = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(340)
  useEffect(() => {
    if (!ref.current) return
    const ro = new ResizeObserver(([e]) => setW(Math.max(240, e.contentRect.width)))
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [])
  return [ref, w] as const
}

function Marker({ kind, x, y, r = 4.5 }: { kind: Point['kind']; x: number; y: number; r?: number }) {
  // الشكل كمان مختلف، مش اللون بس
  return kind === 'new' ? (
    <circle cx={x} cy={y} r={r} fill={NEW} stroke="#fff" strokeWidth={1.5} />
  ) : (
    <rect x={x - r + 0.5} y={y - r + 0.5} width={r * 2 - 1} height={r * 2 - 1} rx={1.5} fill={REVIEW} stroke="#fff" strokeWidth={1.5} />
  )
}

// ---------------- درجة كل حلقة + خط المستوى ----------------
function ScoreChart({ points, from, to }: { points: Point[]; from: string; to: string }) {
  const { t, lang } = useI18n()
  const [ref, W] = useWidth()
  const [sel, setSel] = useState<number | null>(null)
  const scored = useMemo(() => points.filter((p) => p.score != null), [points])
  const trend = useMemo(() => trendLine(points), [points])
  useEffect(() => setSel(null), [points])

  const H = 230
  const L = 28
  const R = 14
  const T = 12
  const B = 28
  const span = Math.max(1, daysBetween(from, to))
  const x = (d: string) => L + (daysBetween(from, d) / span) * (W - L - R)
  const y = (v: number) => T + (1 - v / 10) * (H - T - B)
  const n = Math.max(2, Math.min(5, Math.floor(W / 110)))
  const ticks = Array.from({ length: n }, (_, i) => addDays(from, Math.round((span * i) / (n - 1))))

  const pick = (e: PointerEvent<SVGSVGElement>) => {
    const b = e.currentTarget.getBoundingClientRect()
    const px = e.clientX - b.left
    const py = e.clientY - b.top
    let best = 0
    let dist = Infinity
    scored.forEach((p, i) => {
      const d = Math.abs(x(p.date) - px) * 3 + Math.abs(y(p.score!) - py)
      if (d < dist) {
        dist = d
        best = i
      }
    })
    if (scored.length) setSel(best)
  }
  const key = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    e.preventDefault()
    const step = e.key === 'ArrowRight' ? 1 : -1
    setSel((s) => Math.max(0, Math.min(scored.length - 1, s == null ? scored.length - 1 : s + step)))
  }
  const p = sel == null ? null : scored[sel]

  return (
    <div>
      <div className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-xs font-semibold text-slate-600">
        <span className="flex items-center gap-1.5">
          <svg width="12" height="12"><Marker kind="new" x={6} y={6} /></svg>
          {t('newHifz')}
        </span>
        <span className="flex items-center gap-1.5">
          <svg width="12" height="12"><Marker kind="review" x={6} y={6} /></svg>
          {t('review')}
        </span>
        <span className="flex items-center gap-1.5">
          <svg width="18" height="12"><line x1="0" x2="18" y1="6" y2="6" stroke="#334155" strokeWidth="2.5" /></svg>
          {t('stTrend')}
        </span>
      </div>
      <div ref={ref} dir="ltr">
        <svg
          width={W}
          height={H}
          tabIndex={0}
          role="img"
          aria-label={t('stScores')}
          onPointerMove={(e) => e.pointerType === 'mouse' && pick(e)}
          onPointerDown={pick}
          onKeyDown={key}
          className="touch-pan-y rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-indigo-300"
        >
          {[0, 5, 10].map((v) => (
            <g key={v}>
              <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="#e2e8f0" />
              <text x={L - 8} y={y(v) + 4} textAnchor="end" fontSize={11} fill="#64748b">
                {v}
              </text>
            </g>
          ))}
          {ticks.map((d, i) => (
            <text key={i} x={x(d)} y={H - 8} textAnchor={i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'} fontSize={11} fill="#64748b">
              {rtl(fmt(d, lang, { day: 'numeric', month: 'short' }), lang)}
            </text>
          ))}
          {p && <line x1={x(p.date)} x2={x(p.date)} y1={T} y2={H - B} stroke="#94a3b8" strokeDasharray="3 3" />}
          <g opacity={scored.length > 40 ? 0.55 : 1}>
            {scored.map((q) => (
              <Marker key={q.id} kind={q.kind} x={x(q.date)} y={y(q.score!)} r={scored.length > 80 ? 3.5 : 4.5} />
            ))}
          </g>
          {trend.length > 1 && <path d={trend.map((q, i) => `${i ? 'L' : 'M'}${x(q.date)} ${y(q.value)}`).join(' ')} fill="none" stroke="#334155" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />}
          {p && <circle cx={x(p.date)} cy={y(p.score!)} r={9} fill="none" stroke={color(p.kind)} strokeWidth={2.5} />}
        </svg>
      </div>
      <div className="min-h-[3.75rem] rounded-xl bg-slate-50 px-3 py-2 text-sm" aria-live="polite">
        {p ? (
          <>
            <div className="flex justify-between font-bold">
              <span>
                {fmt(p.date, lang)} · {p.kind === 'new' ? t('newHifz') : t('review')}
              </span>
              <span dir="ltr">{one(p.score!)}/10</span>
            </div>
            <div className="truncate text-slate-600">
              {p.surahs.slice(0, 4).map((s) => surahName(s, lang)).join(lang === 'ar' ? '، ' : ', ')}
              {p.surahs.length > 4 && ` +${p.surahs.length - 4}`}
              {p.mistakes > 0 && ` · ${p.mistakes} ${t('stumblesShort')}`}
            </div>
          </>
        ) : (
          <span className="leading-10 text-slate-500">{t('stTap')}</span>
        )}
      </div>
    </div>
  )
}

// ---------------- أعمدة لكل شهر/أسبوع ----------------
function Bars({ title, list, unit, value }: { title: string; list: Bucket[]; unit: 'week' | 'month'; value: (ps: Point[]) => number }) {
  const { lang } = useI18n()
  const [ref, W] = useWidth()
  const [sel, setSel] = useState<number | null>(null)
  useEffect(() => setSel(null), [list])
  const vals = list.map((b) => value(b.points))
  const max = Math.max(1, ...vals)
  const top = vals.indexOf(Math.max(...vals))
  const H = 120
  const base = H - 22
  const cell = W / list.length
  const bw = Math.min(28, Math.max(2, cell - 4))
  const label = (s: string) => (unit === 'month' ? fmt(s, lang, { month: 'short' }) : fmt(s, lang, { day: 'numeric', month: 'short' }))
  const every = Math.ceil(list.length / Math.max(1, Math.floor(W / (unit === 'month' ? 44 : 58))))
  const show = sel ?? top

  return (
    <figure className="rounded-2xl border border-slate-100 bg-white p-3">
      <figcaption className="mb-1 flex justify-between gap-2 text-sm font-extrabold text-slate-800">
        <span>{title}</span>
        {sel != null && (
          <span className="font-semibold text-slate-500">
            {fmt(list[sel].start, lang, unit === 'month' ? { month: 'long', year: 'numeric' } : { day: 'numeric', month: 'short' })}: {vals[sel]}
          </span>
        )}
      </figcaption>
      <div ref={ref} dir="ltr">
        <svg width={W} height={H} role="img" aria-label={`${title}: ${list.map((b, i) => `${label(b.start)} ${vals[i]}`).join(', ')}`} onPointerLeave={() => setSel(null)}>
          <line x1={0} x2={W} y1={base} y2={base} stroke="#cbd5e1" />
          {list.map((b, i) => {
            const h = (vals[i] / max) * (base - 18)
            const cx = i * cell + cell / 2
            const r = Math.min(4, bw / 2, h)
            return (
              <g key={b.start} onPointerEnter={() => setSel(i)} onPointerDown={() => setSel(i)}>
                <rect x={i * cell} y={0} width={cell} height={H} fill="transparent" />
                {h > 0 && (
                  <path
                    d={`M${cx - bw / 2} ${base}V${base - h + r}Q${cx - bw / 2} ${base - h} ${cx - bw / 2 + r} ${base - h}H${cx + bw / 2 - r}Q${cx + bw / 2} ${base - h} ${cx + bw / 2} ${base - h + r}V${base}Z`}
                    fill="#4f46e5"
                    opacity={sel == null || sel === i ? 1 : 0.45}
                  />
                )}
                {i === show && vals[i] > 0 && (
                  <text x={Math.max(10, Math.min(W - 10, cx))} y={base - h - 5} textAnchor="middle" fontSize={12} fontWeight={700} fill="#1e293b">
                    {vals[i]}
                  </text>
                )}
                {i % every === 0 && (
                  <text x={Math.max(16, Math.min(W - 16, cx))} y={H - 6} textAnchor="middle" fontSize={11} fill="#64748b">
                    {rtl(label(b.start), lang)}
                  </text>
                )}
              </g>
            )
          })}
        </svg>
      </div>
    </figure>
  )
}

const PRESETS = [
  ['all', null],
  ['m1', 30],
  ['m3', 91],
  ['m6', 182],
  ['y1', 365]
] as const

/** إحصائيات الطالب في أي فترة: الدرجات، والمستوى، وفين وقع وفين زاد */
export default function StudentStats({ sessions, certs }: { sessions: Session[]; certs: Cert[] }) {
  const { t, lang } = useI18n()
  const all = useMemo(() => toPoints(sessions), [sessions])
  const today = toDay(new Date())
  const start = all[0]?.date ?? today
  const lastDay = all.length && all[all.length - 1].date > today ? all[all.length - 1].date : today
  const [preset, setPreset] = useState<string>('all')
  const [custom, setCustom] = useState({ from: start, to: lastDay })
  const [kind, setKind] = useState<'both' | 'new' | 'review'>('both')

  const days = PRESETS.find(([k]) => k === preset)?.[1]
  const range = preset === 'custom' ? custom : { from: days ? addDays(today, -days + 1) : start, to: lastDay }
  const from = range.from <= range.to ? range.from : range.to
  const to = range.from <= range.to ? range.to : range.from

  const { points, prev, rows } = useMemo(() => {
    const ok = (p: { date: string; kind: string }, a: string, b: string) => p.date >= a && p.date <= b && (kind === 'both' || p.kind === kind)
    const len = daysBetween(from, to) + 1
    return {
      points: all.filter((p) => ok(p, from, to)),
      prev: all.filter((p) => ok(p, addDays(from, -len), addDays(from, -1))),
      rows: sessions.filter((s) => ok({ date: s.session_date, kind: s.kind }, from, to))
    }
  }, [all, sessions, from, to, kind])
  const bars = useMemo(() => buckets(points, from, to), [points, from, to])

  if (!all.length) return <Empty>{t('noSessions')}</Empty>

  const avg = avgScore(points)
  const before = avgScore(prev)
  const diff = avg != null && before != null && prev.length >= 2 ? avg - before : null
  const ins = insights(points)
  const weak = weakSurahs(rows)
  const slips = points.reduce((a, p) => a + p.mistakes, 0)
  const memorized = certs.filter((c) => c.kind === 'surah' && c.date >= from && c.date <= to).length
  const change = ins.halves ? ins.halves.last - ins.halves.first : 0

  const notes: { icon: string; text: string }[] = []
  if (ins.halves)
    notes.push({
      icon: change >= 0.5 ? '📈' : change <= -0.5 ? '📉' : '➡️',
      text: t(change >= 0.5 ? 'stUp' : change <= -0.5 ? 'stDown' : 'stSame', { a: ins.halves.first.toFixed(1), b: ins.halves.last.toFixed(1) })
    })
  if (ins.drop) notes.push({ icon: '⚠️', text: t('stDrop', { d: fmt(ins.drop.date, lang), a: ins.drop.from.toFixed(1), b: ins.drop.to.toFixed(1) }) })
  if (ins.rise) notes.push({ icon: '🚀', text: t('stRise', { d: fmt(ins.rise.date, lang), a: ins.rise.from.toFixed(1), b: ins.rise.to.toFixed(1) }) })
  if (ins.gap) notes.push({ icon: '⏸️', text: t('stGap', { n: ins.gap.days, a: fmt(ins.gap.from, lang), b: fmt(ins.gap.to, lang) }) })
  if (weak.length) notes.push({ icon: '🔁', text: t('stWeak', { s: weak.map(([s, n]) => `${surahName(s, lang)} (${n})`).join(lang === 'ar' ? '، ' : ', ') }) })

  const chip = (on: boolean) => `shrink-0 rounded-full px-3 py-1.5 text-sm font-bold ${on ? 'bg-indigo-600 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200'}`
  const kpi = (label: string, value: string, sub?: string) => (
    <div className="rounded-2xl border border-slate-100 bg-white p-3">
      <div className="text-xs text-slate-500">{label}</div>
      <div className="text-2xl font-extrabold text-slate-800">{value}</div>
      {sub && <div className="text-xs font-semibold text-slate-600">{sub}</div>}
    </div>
  )

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <div className="no-scrollbar flex gap-2 overflow-x-auto p-0.5">
          {PRESETS.map(([k]) => (
            <button key={k} aria-pressed={preset === k} onClick={() => setPreset(k)} className={chip(preset === k)}>
              {t(`st_${k}`)}
            </button>
          ))}
          <button
            aria-pressed={preset === 'custom'}
            onClick={() => {
              setCustom({ from, to })
              setPreset('custom')
            }}
            className={chip(preset === 'custom')}
          >
            📅 {t('st_custom')}
          </button>
        </div>
        {preset === 'custom' && (
          <div className="grid grid-cols-2 gap-2">
            {(['from', 'to'] as const).map((k) => (
              <label key={k} className="text-sm font-semibold text-slate-700">
                {t(k === 'from' ? 'stFrom' : 'stTo')}
                <input
                  type="date"
                  value={custom[k]}
                  onChange={(e) => e.target.value && setCustom({ ...custom, [k]: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2"
                />
              </label>
            ))}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2">
          {(['both', 'new', 'review'] as const).map((k) => (
            <button key={k} aria-pressed={kind === k} onClick={() => setKind(k)} className={`${chip(kind === k)} !py-1 !text-xs`}>
              {t(k === 'both' ? 'stBoth' : k === 'new' ? 'newHifz' : 'review')}
            </button>
          ))}
          <span className="text-xs text-slate-500">
            {fmt(from, lang)} ← {fmt(to, lang)}
          </span>
        </div>
      </div>

      {!points.length ? (
        <Empty>{t('stEmpty')}</Empty>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {kpi(t('sessionsCount'), String(points.length))}
            {kpi(
              t('avgScore'),
              avg == null ? '—' : avg.toFixed(1),
              diff == null ? undefined : Math.abs(diff) < 0.05 ? t('stNoDiff') : t(diff > 0 ? 'stMore' : 'stLess', { n: Math.abs(diff).toFixed(1) })
            )}
            {kpi(t('stMemorized'), String(memorized))}
            {kpi(t('stSlips'), (slips / points.length).toFixed(1))}
          </div>

          <section className="rounded-2xl border border-slate-100 bg-white p-3">
            <h3 className="mb-2 font-extrabold">{t('stScores')}</h3>
            <ScoreChart points={points} from={from} to={to} />
          </section>

          {notes.length > 0 && (
            <section className="rounded-2xl bg-amber-50 p-4 text-amber-950">
              <h3 className="mb-2 font-extrabold">{t('stInsights')}</h3>
              <ul className="space-y-2 text-sm leading-6">
                {notes.map((x, i) => (
                  <li key={i} className="flex gap-2">
                    <span>{x.icon}</span>
                    <span>{x.text}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <div className="grid gap-3 sm:grid-cols-3">
            <Bars title={t(bars.unit === 'week' ? 'stPerWeek' : 'stPerMonth')} list={bars.list} unit={bars.unit} value={(ps) => ps.length} />
            {kind !== 'review' && <Bars title={t('stAyahs')} list={bars.list} unit={bars.unit} value={(ps) => ps.reduce((a, p) => a + p.newAyahs, 0)} />}
            <Bars title={t('stAllSlips')} list={bars.list} unit={bars.unit} value={(ps) => ps.reduce((a, p) => a + p.mistakes, 0)} />
          </div>

          <details className="rounded-2xl border border-slate-100 bg-white p-3">
            <summary className="cursor-pointer font-extrabold">
              📋 {t('stList')} ({points.length})
            </summary>
            <div className="mt-3">
              <SessionList sessions={rows} />
            </div>
          </details>
        </>
      )}
    </div>
  )
}
