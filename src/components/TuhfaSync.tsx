import { useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useI18n } from '../lib/i18n'
import { TUHFA, TUHFA_VIDEO, lessonVerses } from '../lib/tuhfa'
import type { TajweedLesson } from '../lib/types'
import { useYouTube, videoLink } from './YouTube'
import { Btn } from './ui'

const DRAFT = `murtaqi.sync.${TUHFA_VIDEO}`
const REACTION = 0.2 // الإيد بتتأخر شوية عن الودن

interface Step {
  section: number
  verse: number
  kind: 'a' | 'b' | 'end'
  text: string
}

/** المالك يسمع مرة واحدة ويدوس مع بداية كل شطر، والتوقيت بيتحفظ لكل الدروس */
export default function TuhfaSync({ lessons, onSaved }: { lessons: TajweedLesson[]; onSaved: () => void }) {
  const { t } = useI18n()
  const { box, player, ready, playing, error } = useYouTube(TUHFA_VIDEO)

  const steps = useMemo(() => {
    const out: Step[] = []
    TUHFA.forEach((s, section) => {
      s.verses.forEach((v, verse) => {
        const [a, b] = v.split('*').map((x) => x.trim())
        out.push({ section, verse, kind: 'a', text: a }, { section, verse, kind: 'b', text: b })
      })
      // قبل ما الشيخ يقرأ عنوان جديد لازم نعرف البيت خلص إمتى
      if (TUHFA[section + 1]?.heading !== false) out.push({ section, verse: s.verses.length - 1, kind: 'end', text: t('syncEnd') })
    })
    return out
  }, [t])

  const [times, setTimes] = useState<(number | null)[]>(() => {
    try {
      const d = JSON.parse(localStorage.getItem(DRAFT) || 'null')
      if (Array.isArray(d) && d.length === steps.length) return d
    } catch {}
    return steps.map((s) => {
      const les = lessons.find((l) => l.title_ar === TUHFA[s.section].title)
      const v = les && lessonVerses(les)[s.verse]?.time
      return v ? v[s.kind === 'a' ? 0 : s.kind === 'b' ? 1 : 2] : null
    })
  })
  const [i, setI] = useState(() => Math.max(0, times.findIndex((x) => x == null)))
  const [msg, setMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const row = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    try {
      localStorage.setItem(DRAFT, JSON.stringify(times))
    } catch {}
  }, [times])
  useEffect(() => {
    row.current?.scrollIntoView({ block: 'nearest' })
  }, [i])

  const tap = () => {
    if (!player.current || !playing || i >= steps.length) return
    const at = Math.max(0, player.current.getCurrentTime() - REACTION)
    setTimes((o) => o.map((x, k) => (k === i ? Math.round(at * 100) / 100 : x)))
    setI(i + 1)
    setMsg(null)
  }
  // نرجع لخطوة ونسمع من قبلها بـ 3 ثواني
  const goTo = (k: number) => {
    const near = times[k] ?? times.slice(0, k).reverse().find((x) => x != null) ?? 0
    setI(k)
    player.current?.seekTo(Math.max(0, near - 3), true)
    player.current?.playVideo()
  }

  const tapRef = useRef(tap)
  tapRef.current = tap
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat) return
      e.preventDefault()
      tapRef.current()
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [])

  const done = times.filter((x) => x != null).length

  const save = async () => {
    const bad = times.findIndex((x, k) => x != null && k > 0 && times[k - 1] != null && x <= times[k - 1]!)
    if (bad > 0) {
      setMsg(t('syncOrder'))
      return goTo(bad - 1)
    }
    setBusy(true)
    let saved = 0
    let failed = 0
    for (let s = 0; s < TUHFA.length; s++) {
      const mine = steps.map((x, k) => ({ ...x, k })).filter((x) => x.section === s)
      const after = times[mine[mine.length - 1].k + 1]
      const lines = TUHFA[s].verses.map((text, v) => {
        const at = (kind: Step['kind']) => {
          const st = mine.find((x) => x.verse === v && x.kind === kind)
          return st ? times[st.k] : undefined
        }
        const end = at('end') ?? (v + 1 < TUHFA[s].verses.length ? times[mine.find((x) => x.verse === v + 1)!.k] : after)
        const n = [at('a'), at('b'), end]
        return n.every((x) => x != null) ? `${text} @ ${n.join(' ')}` : null
      })
      const lesson = lessons.find((l) => l.title_ar === TUHFA[s].title)
      if (!lesson || lines.some((l) => !l)) continue
      const { data, error: e } = await supabase.from('tajweed_lessons').update({ verses: lines.join('\n') }).eq('id', lesson.id).select('id')
      if (e || !data?.length) failed++
      else saved++
    }
    setBusy(false)
    setMsg(failed ? t('error') : t('syncSaved', { n: saved, all: TUHFA.length }))
    if (saved) onSaved()
  }

  const cur = steps[i]
  return (
    <div className="space-y-3">
      <p className="text-sm leading-6 text-slate-600">{t('syncHelp')}</p>
      {error && (
        <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">
          {t('videoError')}{' '}
          <a className="font-bold underline" href={videoLink(TUHFA_VIDEO)} target="_blank" rel="noreferrer">
            YouTube
          </a>
        </p>
      )}
      <div ref={box} className="mx-auto aspect-video w-full max-w-[320px] overflow-hidden rounded-xl bg-slate-900 [&_iframe]:h-full [&_iframe]:w-full" />
      <button
        type="button"
        disabled={!ready || !cur || !playing}
        onPointerDown={(e) => {
          e.preventDefault()
          tap()
        }}
        className="w-full touch-manipulation select-none rounded-3xl bg-emerald-600 p-4 text-center text-white shadow-lg active:bg-emerald-800 disabled:bg-slate-300"
      >
        <span className="block text-sm">{cur ? (cur.kind === 'end' ? t('syncTapEnd') : t('syncTap')) : '✓'}</span>
        <span className="block font-quran text-2xl leading-[1.9]">{cur?.text ?? t('syncDone')}</span>
      </button>
      <div className="flex items-center gap-2">
        <Btn variant="soft" disabled={i === 0} onClick={() => goTo(i - 1)}>
          ↩ {t('syncUndo')}
        </Btn>
        <span className="flex-1 text-center text-sm font-bold text-slate-500" dir="ltr">
          {done}/{steps.length}
        </span>
        <Btn disabled={busy || done === 0} onClick={save}>
          {busy ? '...' : t('save')}
        </Btn>
      </div>
      {msg && <p className="rounded-xl bg-indigo-50 p-2 text-center text-sm font-bold text-indigo-800">{msg}</p>}
      <div className="max-h-48 space-y-1 overflow-y-auto rounded-2xl bg-slate-50 p-2" dir="rtl">
        {steps.map((s, k) => (
          <button
            key={k}
            ref={k === i ? row : undefined}
            onClick={() => goTo(k)}
            className={`flex w-full items-center gap-2 rounded-lg px-2 py-1 text-start text-sm ${k === i ? 'bg-emerald-100 font-bold' : ''}`}
          >
            <span className="w-14 shrink-0 text-xs text-slate-400" dir="ltr">
              {times[k] == null ? '—' : times[k]!.toFixed(1)}
            </span>
            <span className="font-quran">{s.kind === 'end' ? '⏹ ' + s.text : s.text}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
