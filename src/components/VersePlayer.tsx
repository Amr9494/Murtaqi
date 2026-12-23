import { useEffect, useRef, useState } from 'react'
import { useI18n } from '../lib/i18n'
import { TUHFA_VIDEO, wordAt, type Verse } from '../lib/tuhfa'
import { useYouTube, videoLink } from './YouTube'
import { Btn } from './ui'

function Half({ text, word, className }: { text: string; word: number; className: string }) {
  return (
    <span className={className}>
      {text.split(/\s+/).map((w, i) => (
        <span key={i}>
          <span className={`rounded-lg px-0.5 transition-colors duration-150 ${i === word ? 'bg-amber-300 text-slate-900' : i < word ? 'text-emerald-600' : ''}`}>{w}</span>{' '}
        </span>
      ))}
    </span>
  )
}

/** الأبيات. لو متظبط عليها الصوت: الشيخ بيقرأ والكلام بيتلوّن، للدرس كله أو لبيت واحد بيتعاد */
export default function VersePlayer({ verses }: { verses: Verse[] }) {
  return verses.every((v) => v.time) ? <Timed verses={verses} /> : <List verses={verses} />
}

function List({ verses, now = -1, active = -1, onPick }: { verses: Verse[]; now?: number; active?: number; onPick?: (i: number) => void }) {
  const { t } = useI18n()
  const rows = useRef<(HTMLDivElement | null)[]>([])
  useEffect(() => {
    if (active >= 0) rows.current[active]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [active])
  return (
    <div className="space-y-3" dir="rtl">
      {verses.map((v, i) => {
        const on = i === active && !!v.time
        return (
          <div
            key={i}
            ref={(el) => {
              rows.current[i] = el
            }}
            className={`flex scroll-mt-72 items-center gap-2 rounded-2xl px-3 py-2 transition ${on ? 'bg-amber-100 shadow ring-2 ring-amber-400' : 'bg-amber-50/60'}`}
          >
            <div className="grid min-w-0 flex-1 gap-1 font-quran text-xl leading-10 text-slate-800 sm:grid-cols-2 sm:gap-6">
              <Half className="text-center sm:text-start" text={v.a} word={on ? wordAt(v.a, v.time![0], v.time![1], now) : -1} />
              {v.b && <Half className="text-center sm:text-end" text={v.b} word={on ? wordAt(v.b, v.time![1], v.time![2], now) : -1} />}
            </div>
            {onPick && (
              <button onClick={() => onPick(i)} aria-label={`${t('playVerse')} ${i + 1}`} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-emerald-600 text-white active:scale-90">
                {on ? '🔁' : '▶'}
              </button>
            )}
          </div>
        )
      })}
    </div>
  )
}

const REPEATS = [1, 3, 5, 10]

function Timed({ verses }: { verses: Verse[] }) {
  const { t } = useI18n()
  const { box, player, ready, playing, error } = useYouTube(TUHFA_VIDEO)
  const [now, setNow] = useState(-1)
  const [range, setRange] = useState<'all' | number>('all')
  const [repeat, setRepeat] = useState(1)
  const [slow, setSlow] = useState(false)
  const left = useRef(0) // المرات اللي فاضلة
  const seeking = useRef<{ to: number; at: number } | null>(null)

  const first = range === 'all' ? 0 : range
  const last = range === 'all' ? verses.length - 1 : range
  const start = verses[first].time![0]
  const end = verses[last].time![2]
  const active = verses.findIndex((v) => now >= v.time![0] - 0.05 && now < v.time![2])

  const jump = (to: number) => {
    seeking.current = { to, at: Date.now() }
    player.current?.seekTo(to, true)
    player.current?.playVideo()
    setNow(to)
  }
  const play = (r: 'all' | number) => {
    setRange(r)
    left.current = repeat - 1
    jump(verses[r === 'all' ? 0 : r].time![0])
  }

  useEffect(() => {
    if (!playing) return
    const id = setInterval(() => {
      const s = player.current?.getCurrentTime() ?? 0
      // بعد القفز، يوتيوب بيرجّع الوقت القديم للحظة
      if (seeking.current) {
        if (Math.abs(s - seeking.current.to) > 1 && Date.now() - seeking.current.at < 2500) return
        seeking.current = null
      }
      setNow(s)
      if (s < end) return
      if (left.current > 0) {
        left.current--
        jump(start)
      } else player.current?.pauseVideo()
    }, 80)
    return () => clearInterval(id)
  }, [playing, start, end])

  return (
    <div className="space-y-4">
      <div className="sticky top-0 z-20 -mx-2 space-y-2 rounded-2xl bg-white/95 p-2 shadow-sm backdrop-blur">
        {error ? (
          <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">
            {t('videoError')}{' '}
            <a className="font-bold underline" href={videoLink(TUHFA_VIDEO)} target="_blank" rel="noreferrer">
              YouTube
            </a>
          </p>
        ) : (
          <div ref={box} className="mx-auto aspect-video w-full max-w-[356px] overflow-hidden rounded-xl bg-slate-900 [&_iframe]:h-full [&_iframe]:w-full" />
        )}
        <div className="flex flex-wrap items-center gap-2">
          <Btn className="flex-1 !px-3" disabled={!ready || error} onClick={() => (playing ? player.current?.pauseVideo() : play('all'))}>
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
                className={`h-8 min-w-8 rounded-lg ${repeat === n ? 'bg-indigo-600 text-white' : 'text-slate-600'}`}
              >
                {n}
              </button>
            ))}
          </div>
          <button
            aria-pressed={slow}
            onClick={() => {
              player.current?.setPlaybackRate(slow ? 1 : 0.75)
              setSlow(!slow)
            }}
            className={`h-10 rounded-xl px-3 text-sm font-bold ${slow ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600'}`}
          >
            🐢 {t('slow')}
          </button>
        </div>
      </div>
      <p className="text-sm text-slate-500">{t('verseTip')}</p>
      <List verses={verses} now={now} active={active} onPick={ready && !error ? play : undefined} />
    </div>
  )
}
