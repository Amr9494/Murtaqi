import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { supabase } from '../lib/supabase'
import { SURAHS, surah, surahName } from '../lib/quran'
import { useI18n, type TKey } from '../lib/i18n'
import { useAuth } from '../lib/auth'
import type { Learner, Note, Session, SurahStatus } from '../lib/types'
import { computeProgress, groupSessions, starsFor, daysSince, type SurahProgress } from '../lib/progress'
import { fetchRewards, NO_REWARDS } from '../lib/data'
import SurahGrid from './SurahGrid'
import { StickerPicker, giveSticker } from './Stickers'
import { Btn, Stars, Empty, formatDate, ProgressBar, Modal } from './ui'

// ---------------- نموذج تسجيل حلقة (للمدرس) ----------------
export function SessionForm({
  learner,
  initial,
  onDone
}: {
  learner: Learner
  initial?: Partial<Session>
  onDone: () => void
}) {
  const { t, lang } = useI18n()
  const today = new Date().toISOString().slice(0, 10)
  const [f, setF] = useState({
    session_date: initial?.session_date ?? today,
    kind: (initial?.kind ?? 'new') as 'new' | 'review',
    surah: initial?.surah ?? 114,
    from_ayah: initial?.from_ayah ?? 1,
    to_ayah: initial?.to_ayah ?? surah(initial?.surah ?? 114).ayahs,
    score: initial?.score ?? 8,
    mistakes: initial?.mistakes ?? 0,
    tajweed_mistakes: initial?.tajweed_mistakes ?? 0,
    teacher_note: initial?.teacher_note ?? ''
  })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [rewards, setRewards] = useState(NO_REWARDS)
  const [sticker, setSticker] = useState<string | null>(null)
  useEffect(() => {
    if (initial?.id) return
    fetchRewards(learner.id).then(setRewards)
    Promise.all([
      supabase.from('sessions').select('*').eq('learner_id', learner.id),
      supabase.from('surah_status').select('*').eq('learner_id', learner.id)
    ]).then(([s, st]) => {
      const p = computeProgress((s.data as Session[]) ?? [], (st.data as SurahStatus[]) ?? [])
      setMemorized([...p.values()].filter((x) => x.memorized).map((x) => x.n))
    })
  }, [learner.id, initial?.id])
  // أكتر من سورة في نفس الحلقة: كل سورة كاملة، وأخطاءها لوحدها
  const [memorized, setMemorized] = useState<number[]>([])
  const [multi, setMulti] = useState(!initial?.id && initial?.kind === 'review')
  const [picked, setPicked] = useState<Set<number>>(() => new Set(initial?.surah ? [initial.surah] : []))
  const [slips, setSlips] = useState<Record<number, { mistakes: number; tajweed_mistakes: number }>>({})
  const list = useMemo(() => [...picked].sort((a, b) => (learner.direction === 'desc' ? b - a : a - b)), [picked, learner.direction])
  const slip = (n: number, k: 'mistakes' | 'tajweed_mistakes', d: number) =>
    setSlips((o) => {
      const cur = o[n] ?? { mistakes: 0, tajweed_mistakes: 0 }
      return { ...o, [n]: { ...cur, [k]: Math.max(0, cur[k] + d) } }
    })
  const max = surah(f.surah).ayahs
  const set = (p: Partial<typeof f>) => setF((o) => ({ ...o, ...p }))

  const save = async () => {
    setBusy(true)
    setErr(null)
    const row = {
      ...f,
      from_ayah: Math.min(Math.max(1, f.from_ayah), max),
      to_ayah: Math.min(Math.max(f.from_ayah, f.to_ayah), max),
      teacher_note: f.teacher_note.trim() || null,
      learner_id: learner.id
    }
    const rows = list.map((n, i) => ({
      ...row,
      surah: n,
      from_ayah: 1,
      to_ayah: surah(n).ayahs,
      mistakes: slips[n]?.mistakes ?? 0,
      tajweed_mistakes: slips[n]?.tajweed_mistakes ?? 0,
      teacher_note: i === 0 ? row.teacher_note : null
    }))
    const res = initial?.id
      ? await supabase.from('sessions').update(row).eq('id', initial.id)
      : await supabase.from('sessions').insert(multi ? rows : row)
    if (res.error) {
      setBusy(false)
      return setErr(res.error.message)
    }
    if (sticker && (await giveSticker(learner.id, sticker, rewards.wish))) alert(t('stickerFail'))
    setBusy(false)
    onDone()
  }

  const remove = async () => {
    if (!initial?.id || !confirm(t('confirmDelete'))) return
    await supabase.from('sessions').delete().eq('id', initial.id)
    onDone()
  }

  const num = (k: 'from_ayah' | 'to_ayah' | 'mistakes' | 'tajweed_mistakes', label: TKey, maxV?: number) => (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold text-slate-700">{t(label)}</span>
      <div className="flex items-center gap-1">
        <button type="button" className="h-10 w-10 rounded-xl bg-slate-100 text-lg font-bold" onClick={() => set({ [k]: Math.max(k.includes('ayah') ? 1 : 0, f[k] - 1) })}>
          −
        </button>
        <input
          type="number"
          inputMode="numeric"
          value={f[k]}
          min={0}
          max={maxV}
          onChange={(e) => set({ [k]: Number(e.target.value) || 0 })}
          className="h-10 w-full min-w-0 rounded-xl border border-slate-200 text-center font-bold"
        />
        <button type="button" className="h-10 w-10 rounded-xl bg-slate-100 text-lg font-bold" onClick={() => set({ [k]: Math.min(maxV ?? 999, f[k] + 1) })}>
          +
        </button>
      </div>
    </label>
  )

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2">
        {(['new', 'review'] as const).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => {
              set({ kind: k })
              if (!initial?.id && k !== f.kind) setMulti(k === 'review')
            }}
            className={`rounded-2xl py-3 font-bold ${f.kind === k ? (k === 'new' ? 'bg-emerald-600 text-white' : 'bg-sky-600 text-white') : 'bg-slate-100 text-slate-600'}`}
          >
            {k === 'new' ? '🌱 ' + t('newHifz') : '🔁 ' + t('review')}
          </button>
        ))}
      </div>
      {!initial?.id && (
        <div className="grid grid-cols-2 gap-1 rounded-2xl bg-slate-100 p-1 text-sm font-bold">
          {[false, true].map((m) => (
            <button key={String(m)} type="button" aria-pressed={multi === m} onClick={() => setMulti(m)} className={`rounded-xl py-2 ${multi === m ? 'bg-white text-indigo-700 shadow' : 'text-slate-500'}`}>
              {t(m ? 'manySurahs' : 'oneSurah')}
            </button>
          ))}
        </div>
      )}
      <div className="grid grid-cols-2 gap-3">
        <label className={multi ? 'col-span-2 block' : 'block'}>
          <span className="mb-1 block text-sm font-semibold text-slate-700">{t('date')}</span>
          <input type="date" value={f.session_date} onChange={(e) => set({ session_date: e.target.value })} className="h-10 w-full rounded-xl border border-slate-200 px-2" />
        </label>
        {!multi && (
          <>
            <label className="block">
              <span className="mb-1 block text-sm font-semibold text-slate-700">{t('surahWord')}</span>
              <select
                value={f.surah}
                onChange={(e) => {
                  const n = Number(e.target.value)
                  set({ surah: n, from_ayah: 1, to_ayah: surah(n).ayahs })
                }}
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-2"
              >
                {[...SURAHS].reverse().map((s) => (
                  <option key={s.n} value={s.n}>
                    {s.n}. {lang === 'ar' ? s.ar : s.en} ({s.ayahs})
                  </option>
                ))}
              </select>
            </label>
            {num('from_ayah', 'from', max)}
            {num('to_ayah', 'to', max)}
          </>
        )}
      </div>
      {multi && (
        <>
          <SurahGrid
            direction={learner.direction}
            picked={picked}
            onChange={setPicked}
            extra={
              memorized.length > 0 && (
                <Btn type="button" variant="soft" className="flex-1" onClick={() => setPicked(new Set(memorized))}>
                  🏆 {t('allMemorized', { n: memorized.length })}
                </Btn>
              )
            }
          />
          {list.length > 0 && (
            <div className="rounded-2xl border border-slate-100 p-2">
              <div className="mb-1 flex items-center justify-between px-1 text-sm font-extrabold">
                <span>{t('pickedSurahs', { n: list.length })}</span>
                <button type="button" onClick={() => setPicked(new Set())} className="text-rose-600">
                  {t('clearAll')}
                </button>
              </div>
              <div className="grid grid-cols-[1fr_auto_auto] items-center gap-x-3 gap-y-1 px-1 text-xs text-slate-500">
                <span />
                <span className="w-[92px] text-center">{t('mistakes')}</span>
                <span className="w-[92px] text-center">{t('tajweedMistakes')}</span>
              </div>
              <div className="max-h-56 space-y-1 overflow-y-auto">
                {list.map((n) => (
                  <div key={n} className="grid grid-cols-[1fr_auto_auto] items-center gap-x-3 rounded-xl bg-slate-50 px-2 py-1">
                    <span className="truncate text-sm font-bold">{surahName(n, lang)}</span>
                    {(['mistakes', 'tajweed_mistakes'] as const).map((k) => {
                      const v = slips[n]?.[k] ?? 0
                      const name = `${surahName(n, lang)} · ${t(k === 'mistakes' ? 'mistakes' : 'tajweedMistakes')}`
                      return (
                        <span key={k} className="flex w-[92px] items-center justify-between">
                          <button type="button" aria-label={`− ${name}`} disabled={!v} onClick={() => slip(n, k, -1)} className="h-8 w-8 rounded-lg bg-white font-bold shadow-sm disabled:opacity-30">
                            −
                          </button>
                          <b className={v ? 'text-rose-600' : 'text-slate-400'}>{v}</b>
                          <button type="button" aria-label={`+ ${name}`} onClick={() => slip(n, k, 1)} className="h-8 w-8 rounded-lg bg-white font-bold shadow-sm">
                            +
                          </button>
                        </span>
                      )
                    })}
                  </div>
                ))}
              </div>
            </div>
          )}
          {f.kind === 'new' && list.length > 0 && <p className="rounded-xl bg-amber-50 p-2 text-sm text-amber-800">{t('newManyHint')}</p>}
        </>
      )}
      <div>
        <div className="mb-1 flex items-center justify-between text-sm font-semibold text-slate-700">
          <span>{t('score')}</span>
          <span className="flex items-center gap-2">
            <Stars n={starsFor(f.score)} /> <b className="text-lg text-indigo-700">{f.score}/10</b>
          </span>
        </div>
        <input type="range" min={0} max={10} value={f.score} onChange={(e) => set({ score: Number(e.target.value) })} className="w-full accent-indigo-600" />
      </div>
      {!multi && (
        <div className="grid grid-cols-2 gap-3">
          {num('mistakes', 'mistakes')}
          {num('tajweed_mistakes', 'tajweedMistakes')}
        </div>
      )}
      <label className="block">
        <span className="mb-1 block text-sm font-semibold text-slate-700">{t('teacherNote')}</span>
        <textarea
          value={f.teacher_note}
          onChange={(e) => set({ teacher_note: e.target.value })}
          rows={2}
          className="w-full rounded-xl border border-slate-200 p-2"
        />
      </label>
      {rewards.ready && (
        <div>
          <span className="mb-1 block text-sm font-semibold text-slate-700">🎁 {t('stickerGive')}</span>
          <StickerPicker rewards={rewards} value={sticker} onChange={setSticker} />
        </div>
      )}
      {err && <p className="text-sm text-rose-600">{err}</p>}
      <div className="flex gap-2">
        <Btn onClick={save} disabled={busy || (multi && !list.length)} className="flex-1">
          {multi && list.length > 1 ? t('saveMany', { n: list.length }) : t('save')}
        </Btn>
        {initial?.id && (
          <Btn variant="danger" onClick={remove}>
            {t('delete')}
          </Btn>
        )}
      </div>
    </div>
  )
}

// ---------------- قائمة الحلقات ----------------
export function SessionList(p: { sessions: Session[]; onEdit?: (s: Session) => void; onDeleteMany?: (ids: string[]) => void; limit?: number }) {
  const { t, lang } = useI18n()
  const groups = groupSessions(p.sessions).slice(0, p.limit)
  if (!groups.length) return <Empty>{t('noSessions')}</Empty>
  return (
    <div className="space-y-2">
      {groups.map((g) => {
        if (g.length === 1) return <SessionRows key={g[0].id} sessions={g} onEdit={p.onEdit} />
        const slips = g.reduce((a, s) => a + s.mistakes + s.tajweed_mistakes, 0)
        const note = g.find((s) => s.teacher_note)?.teacher_note
        return (
          <details key={g[0].id} className="rounded-2xl border border-slate-100 bg-white p-3">
            <summary className="cursor-pointer list-none">
              <div className="flex items-center gap-3">
                <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl text-lg ${g[0].kind === 'new' ? 'bg-emerald-50' : 'bg-sky-50'}`}>{g[0].kind === 'new' ? '🌱' : '🔁'}</span>
                <div className="min-w-0 flex-1">
                  <div className="font-bold">
                    {g[0].kind === 'new' ? t('newHifz') : t('review')} · {t('surahsN', { n: g.length })} <span className="text-slate-400">▾</span>
                  </div>
                  <div className="truncate text-xs text-slate-500">
                    {formatDate(g[0].session_date, lang)} · {g.map((s) => surahName(s.surah, lang)).join(lang === 'ar' ? '، ' : ', ')}
                  </div>
                  {slips > 0 && (
                    <div className="text-xs text-rose-500">
                      {slips} {t('stumblesShort')}
                    </div>
                  )}
                </div>
                <div className="text-end">
                  <Stars n={starsFor(g[0].score)} size={13} />
                  {g[0].score != null && <div className="text-sm font-bold text-indigo-700">{g[0].score}/10</div>}
                </div>
              </div>
              {note && <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">💬 {note}</p>}
            </summary>
            <div className="mt-3 space-y-2">
              <SessionRows sessions={g} onEdit={p.onEdit} />
              {p.onDeleteMany && (
                <Btn variant="danger" className="w-full text-sm" onClick={() => confirm(t('confirmDelete')) && p.onDeleteMany!(g.map((s) => s.id))}>
                  {t('deleteSession')}
                </Btn>
              )}
            </div>
          </details>
        )
      })}
    </div>
  )
}

function SessionRows({ sessions: list, onEdit }: { sessions: Session[]; onEdit?: (s: Session) => void }) {
  const { t, lang } = useI18n()
  return (
    <ul className="space-y-2">
      {list.map((s) => (
        <li
          key={s.id}
          onClick={() => onEdit?.(s)}
          className={`rounded-2xl border border-slate-100 bg-white p-3 ${onEdit ? 'cursor-pointer hover:border-indigo-200' : ''}`}
        >
          <div className="flex items-center gap-3">
            <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl text-lg ${s.kind === 'new' ? 'bg-emerald-50' : 'bg-sky-50'}`}>
              {s.kind === 'new' ? '🌱' : '🔁'}
            </span>
            <div className="min-w-0 flex-1">
              <div className="font-bold">
                {surahName(s.surah, lang)} <span className="text-sm font-medium text-slate-500">({s.from_ayah}–{s.to_ayah})</span>
              </div>
              <div className="text-xs text-slate-500">
                {formatDate(s.session_date, lang)} · {s.kind === 'new' ? t('newHifz') : t('review')}
                {s.mistakes + s.tajweed_mistakes > 0 && (
                  <span className="text-rose-500">
                    {' '}
                    · {s.mistakes + s.tajweed_mistakes} {t('stumblesShort')}
                  </span>
                )}
              </div>
            </div>
            <div className="text-end">
              <Stars n={starsFor(s.score)} size={13} />
              {s.score != null && <div className="text-sm font-bold text-indigo-700">{s.score}/10</div>}
            </div>
          </div>
          {s.teacher_note && <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">💬 {s.teacher_note}</p>}
        </li>
      ))}
    </ul>
  )
}

// ---------------- الملاحظات ----------------
export function NotesThread({ learnerId, notes, onChange }: { learnerId: string; notes: Note[]; onChange: () => void }) {
  const { t, lang } = useI18n()
  const { profile } = useAuth()
  const [body, setBody] = useState('')
  const [busy, setBusy] = useState(false)
  const quick = t('quickReplies').split('|')

  const send = async (text: string) => {
    if (!text.trim() || !profile) return
    setBusy(true)
    await supabase.from('notes').insert({
      learner_id: learnerId,
      body: text.trim(),
      author_id: profile.id,
      author_name: profile.display_name,
      author_role: profile.role === 'family' ? 'parent' : 'teacher'
    })
    setBody('')
    setBusy(false)
    onChange()
  }

  const del = async (id: string) => {
    if (!confirm(t('confirmDelete'))) return
    await supabase.from('notes').delete().eq('id', id)
    onChange()
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5">
        {quick.map((q) => (
          <button key={q} onClick={() => send(q)} disabled={busy} className="rounded-full bg-slate-100 px-3 py-1 text-sm hover:bg-indigo-100">
            {q}
          </button>
        ))}
      </div>
      <div className="flex gap-2">
        <input
          value={body}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && send(body)}
          placeholder={t('writeNote')}
          className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-2"
        />
        <Btn onClick={() => send(body)} disabled={busy || !body.trim()}>
          {t('send')}
        </Btn>
      </div>
      <ul className="space-y-2">
        {notes.map((n) => {
          const mine = n.author_id === profile?.id
          return (
            <li key={n.id} className={`rounded-2xl p-3 ${n.author_role === 'teacher' ? 'bg-indigo-50' : 'bg-emerald-50'}`}>
              <div className="mb-1 flex items-center justify-between text-xs text-slate-500">
                <span className="font-bold text-slate-700">
                  {n.author_role === 'teacher' ? '👨‍🏫' : '👪'} {n.author_name}
                </span>
                <span className="flex items-center gap-2">
                  {formatDate(n.created_at.slice(0, 10), lang)}
                  {mine && (
                    <button onClick={() => del(n.id)} className="text-rose-400">
                      ✕
                    </button>
                  )}
                </span>
              </div>
              <p className="whitespace-pre-wrap">{n.body}</p>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

// ---------------- تفاصيل سورة (لما تدوس على محطة) ----------------
export function SurahSheet({
  n,
  progress,
  sessions,
  onClose,
  teacherActions
}: {
  n: number | null
  progress: Map<number, SurahProgress>
  sessions: Session[]
  onClose: () => void
  teacherActions?: (n: number, p: SurahProgress) => ReactNode
}) {
  const { t, lang } = useI18n()
  if (n == null) return null
  const s = surah(n)
  const p = progress.get(n)!
  const list = sessions.filter((x) => x.surah === n)
  const d = daysSince(p.lastReview)
  return (
    <Modal open onClose={onClose} title={`${s.n}. ${lang === 'ar' ? 'سورة ' + s.ar : s.en}`}>
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-2xl bg-emerald-50 p-2">
            <div className="text-xl font-extrabold text-emerald-700">
              {p.covered}/{s.ayahs}
            </div>
            <div className="text-xs text-slate-500">{t('ayahs')}</div>
          </div>
          <div className="rounded-2xl bg-rose-50 p-2">
            <div className="text-xl font-extrabold text-rose-600">{p.stumbles}</div>
            <div className="text-xs text-slate-500">{t('stumbles')}</div>
          </div>
          <div className="rounded-2xl bg-sky-50 p-2">
            <div className="text-sm font-extrabold text-sky-700">{d == null ? '—' : d === 0 ? t('today') : t('daysAgo', { n: d })}</div>
            <div className="text-xs text-slate-500">{t('lastReview')}</div>
          </div>
        </div>
        <div>
          <div className="mb-1 flex justify-between text-sm">
            <span>{t('surahProgress')}</span>
            <b>{p.memorized ? '🏆 ' + t('memorized') : p.percent + '%'}</b>
          </div>
          <ProgressBar value={p.percent} color={p.memorized ? '#f59e0b' : '#10b981'} h={10} />
        </div>
        {teacherActions?.(n, p)}
        <SessionList sessions={list} />
      </div>
    </Modal>
  )
}
