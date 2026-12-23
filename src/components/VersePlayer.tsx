import { useEffect, useRef, useState } from 'react'
import { useI18n } from '../lib/i18n'
import type { Verse } from '../lib/tuhfa'
import { Btn } from './ui'

const REPEATS = [1, 3, 5, 10]

/**
 * الأبيات والشيخ بيقرأها: دوسة على أي بيت تشغّله لوحده، أو زرار واحد يمشي الدرس كله،
 * والكلمة اللي بتتقال بتتلوّن في وقتها
 */
export default function VersePlayer({ verses, src }: { verses: Verse[]; src?: string }) {
  const { t } = useI18n()
  const audio = useRef<HTMLAudioElement>(null)
  const rows = useRef<(HTMLButtonElement | null)[]>([])
  const [now, setNow] = useState(-1)
  const [playing, setPlaying] = useState(false)
  const [mode, setMode] = useState<'all' | number>('all')
  const [repeat, setRepeat] = useState(1)
  const [slow, setSlow] = useState(false)
  const [error, setError] = useState(false)
  const left = useRef(0) // المرات اللي فاضلة

  const timed = !!src && verses.every((v) => v.times)
  const startOf = (i: number) => verses[i].times![0]
  const endOf = (i: number) => verses[i].times![verses[i].times!.length - 1]
  const from = timed ? startOf(mode === 'all' ? 0 : mode) : 0
  const to = timed ? endOf(mode === 'all' ? verses.length - 1 : mode) : 0
  const active = timed && now >= 0 ? verses.findIndex((_, i) => now >= startOf(i) - 0.05 && now < (i + 1 < verses.length ? startOf(i + 1) - 0.05 : endOf(i) + 1)) : -1

  const jump = (s: number) => {
    const a = audio.current
    if (!a) return
    a.currentTime = s
    setNow(s)
  }
  const play = (m: 'all' | number) => {
    const a = audio.current
    if (!a) return
    setError(false)
    setMode(m)
    left.current = repeat - 1
    const s = startOf(m === 'all' ? 0 : m)
    // على الآيفون الوقت ما بيتغيرش قبل ما الملف يبدأ يتحمّل
    if (a.readyState < 1) a.addEventListener('loadedmetadata', () => jump(s), { once: true })
    else jump(s)
    a.playbackRate = slow ? 0.75 : 1
    a.play().catch((e: Error) => {
      if (e.name !== 'AbortError') setError(true)
    })
  }
  const resume = () => {
    const a = audio.current
    if (!a) return
    if (now >= from && now < to - 0.2) a.play().catch(() => setError(true))
    else play('all')
  }

  useEffect(() => {
    if (!playing) return
    let id = 0
    const tick = () => {
      const a = audio.current
      if (!a) return
      if (a.currentTime >= to || a.ended) {
        if (left.current > 0) {
          left.current--
          jump(from)
          if (a.paused) a.play().catch(() => {})
        } else {
          a.pause()
          setNow(-1)
          return
        }
      } else setNow(a.currentTime)
      id = requestAnimationFrame(tick)
    }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [playing, from, to])

  useEffect(() => {
    if (playing && active >= 0) rows.current[active]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [active, playing])

  const half = (text: string, offset: number, i: number, className: string) => {
    const times = verses[i].times
    return (
      <span className={className}>
        {text.split(/\s+/).map((w, k) => {
          const s = i === active && times ? times[offset + k] : Infinity
          const next = times ? times[offset + k + 1] : Infinity
          const on = now >= s && now < next
          return (
            <span key={k}>
              <span className={`rounded-lg px-0.5 transition-colors duration-100 ${on ? 'bg-amber-300 text-slate-900' : now >= s ? 'text-emerald-600' : ''}`}>{w}</span>{' '}
            </span>
          )
        })}
      </span>
    )
  }

  return (
    <div className="space-y-3">
      {timed && (
        <>
          <audio ref={audio} src={src} preload="auto" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onError={() => setError(true)} />
          <div className="sticky top-2 z-20 flex flex-wrap items-center gap-2 rounded-2xl bg-white/95 p-2 shadow-md backdrop-blur">
            <Btn className="min-w-[9rem] flex-1 !py-3 text-lg" onClick={() => (playing ? audio.current?.pause() : resume())}>
              {playing ? '⏸ ' + t('pause') : '▶ ' + t('playAll')}
            </Btn>
            <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 text-sm font-bold" role="group" aria-label={t('repeat')}>
              🔁
              {REPEATS.map((n) => (
                <button
                  key={n}
                  aria-pressed={repeat === n}
                  onClick={() => {
                    setRepeat(n)
                    left.current = n - 1
                  }}
                  className={`h-9 min-w-9 rounded-lg ${repeat === n ? 'bg-indigo-600 text-white' : 'text-slate-600'}`}
                >
                  {n}
                </button>
              ))}
            </div>
            <button
              aria-pressed={slow}
              onClick={() => {
                if (audio.current) audio.current.playbackRate = slow ? 1 : 0.75
                setSlow(!slow)
              }}
              className={`h-11 rounded-xl px-3 text-sm font-bold ${slow ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600'}`}
            >
              🐢 {t('slow')}
            </button>
          </div>
          {error ? <p className="rounded-xl bg-rose-50 p-2 text-sm text-rose-700">{t('audioError')}</p> : <p className="text-sm text-slate-500">{t('verseTip')}</p>}
        </>
      )}
      <div className="space-y-3" dir="rtl">
        {verses.map((v, i) => {
          const on = i === active
          return (
            <button
              key={i}
              type="button"
              ref={(el) => {
                rows.current[i] = el
              }}
              disabled={!timed}
              onClick={() => (on && playing ? audio.current?.pause() : play(i))}
              className={`flex w-full scroll-mb-28 scroll-mt-28 items-center gap-3 rounded-2xl px-3 py-2 transition ${on ? 'bg-amber-100 shadow ring-2 ring-amber-400' : 'bg-amber-50/60 enabled:hover:bg-amber-100/70'}`}
            >
              {timed && (
                <span aria-hidden className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-emerald-600 text-white">
                  {on && playing ? '⏸' : '▶'}
                </span>
              )}
              <span className="grid min-w-0 flex-1 gap-1 font-quran text-xl leading-10 text-slate-800 sm:grid-cols-2 sm:gap-6">
                {half(v.a, 0, i, 'text-center sm:text-start')}
                {v.b && half(v.b, v.a.split(/\s+/).length, i, 'text-center sm:text-end')}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
