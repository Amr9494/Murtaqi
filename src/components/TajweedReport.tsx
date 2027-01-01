import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useI18n, lessonTitle } from '../lib/i18n'
import type { Rewards } from '../lib/data'
import type { TajweedLesson, TajweedProgress } from '../lib/types'
import {
  fetchTajweedExtras,
  NO_TAJWEED_EXTRAS,
  parseTajweedNote,
  setTajweedCheck,
  setTajweedHomework,
  tajweedRangeLabel,
  type TajweedExtras,
  type TajweedRange
} from '../lib/classroom'
import { lessonAudio, lessonVerses } from '../lib/tuhfa'
import { StickerPicker, giveSticker } from './Stickers'
import VersePlayer from './VersePlayer'
import { Btn, Field, Modal, ProgressBar, Spinner, formatDate } from './ui'

const verseSnippet = (v: { a: string; b: string }) => {
  const clean = (v.b ? `${v.a} — ${v.b}` : v.a).trim()
  return clean.length > 36 ? clean.slice(0, 36) + '…' : clean
}

/** قائمة اختيار أبواب التجويد مع إمكانية اختيار الباب كاملًا أو نطاق أبيات محدد */
export function TajweedLessonPicker({
  lessons,
  picked,
  ranges,
  checkedIds,
  onToggle,
  onRange
}: {
  lessons: TajweedLesson[]
  picked: Set<string>
  ranges: Record<string, TajweedRange | null>
  checkedIds: Set<string>
  onToggle: (lessonId: string) => void
  onRange: (lessonId: string, range: TajweedRange | null) => void
}) {
  const { t, lang } = useI18n()
  return (
    <div className="max-h-72 space-y-1.5 overflow-y-auto">
      {lessons.map((l) => {
        const on = picked.has(l.id)
        const verses = lessonVerses(l)
        const total = verses.length
        const range = ranges[l.id] ?? null
        const lbl = tajweedRangeLabel(range, total, lang)
        return (
          <div
            key={l.id}
            className={`rounded-xl border-2 transition ${on ? 'border-teal-500 bg-teal-50/70' : 'border-slate-200 bg-white'}`}
          >
            <button
              type="button"
              aria-pressed={on}
              onClick={() => onToggle(l.id)}
              className={`flex w-full items-center gap-2 px-3 py-2 text-start text-sm font-bold ${on ? 'text-teal-900' : 'text-slate-700'}`}
            >
              <span className="w-5 text-center">{on ? '✓' : l.position}</span>
              <span className="min-w-0 flex-1">
                <span>{lessonTitle(l, lang)}</span>
                {on && lbl && <span className="ms-1.5 inline-block rounded-full bg-teal-600 px-2 py-0.5 text-[11px] font-bold text-white">{lbl}</span>}
              </span>
              {total > 1 && <span className="shrink-0 text-[11px] font-semibold text-slate-400">{t('tjVersesCount', { n: total })}</span>}
              {checkedIds.has(l.id) && <span aria-label={t('tjApproved')}>✅</span>}
            </button>

            {on && total > 1 && (
              <div className="space-y-2 border-t border-teal-200/70 px-3 py-2">
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    aria-pressed={!range}
                    onClick={() => onRange(l.id, null)}
                    className={`flex-1 rounded-lg px-2.5 py-1 text-xs font-bold transition ${!range ? 'bg-teal-600 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200'}`}
                  >
                    {t('tjWholeChapter')} ({total})
                  </button>
                  <button
                    type="button"
                    aria-pressed={!!range}
                    onClick={() => onRange(l.id, range ?? { from: 1, to: Math.min(Math.ceil(total / 2), total) })}
                    className={`flex-1 rounded-lg px-2.5 py-1 text-xs font-bold transition ${range ? 'bg-teal-600 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200'}`}
                  >
                    {t('tjPickVerses')}
                  </button>
                </div>

                {range && (
                  <div className="grid grid-cols-2 gap-2">
                    <label className="block">
                      <span className="mb-0.5 block text-[11px] font-semibold text-teal-900">{t('tjFromVerse')}</span>
                      <select
                        value={range.from}
                        onChange={(e) => {
                          const from = Number(e.target.value)
                          onRange(l.id, { from, to: Math.max(from, range.to) })
                        }}
                        className="h-9 w-full rounded-lg border border-teal-200 bg-white px-2 text-xs font-semibold text-slate-800"
                      >
                        {verses.map((v, idx) => (
                          <option key={idx} value={idx + 1}>
                            {idx + 1} — {verseSnippet(v)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block">
                      <span className="mb-0.5 block text-[11px] font-semibold text-teal-900">{t('tjToVerse')}</span>
                      <select
                        value={range.to}
                        onChange={(e) => {
                          const to = Number(e.target.value)
                          onRange(l.id, { from: Math.min(range.from, to), to })
                        }}
                        className="h-9 w-full rounded-lg border border-teal-200 bg-white px-2 text-xs font-semibold text-slate-800"
                      >
                        {verses.map((v, idx) =>
                          idx + 1 >= range.from ? (
                            <option key={idx} value={idx + 1}>
                              {idx + 1} — {verseSnippet(v)}
                            </option>
                          ) : null
                        )}
                      </select>
                    </label>
                  </div>
                )}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

/** المدرس: يدي واجب تجويد، يسمّع الأبيات، يعتمد الحفظ، ويدي ملصق */
export default function TajweedReport({ learnerId, rewards, onChange }: { learnerId: string; rewards: Rewards; onChange: () => void }) {
  const { t, lang } = useI18n()
  const [lessons, setLessons] = useState<TajweedLesson[] | null>(null)
  const [progress, setProgress] = useState<TajweedProgress[]>([])
  const [extras, setExtras] = useState<TajweedExtras>(NO_TAJWEED_EXTRAS)
  const [open, setOpen] = useState<TajweedLesson | null>(null)
  const [hwModal, setHwModal] = useState(false)
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [ranges, setRanges] = useState<Record<string, TajweedRange | null>>({})
  const [note, setNote] = useState('')
  const [due, setDue] = useState('')
  const [gift, setGift] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)

  const load = useCallback(async () => {
    const [l, p, ex] = await Promise.all([
      supabase.from('tajweed_lessons').select('*').order('position'),
      supabase.from('tajweed_progress').select('*').eq('learner_id', learnerId),
      fetchTajweedExtras(learnerId)
    ])
    setLessons((l.data as TajweedLesson[]) ?? [])
    setProgress((p.data as TajweedProgress[]) ?? [])
    setExtras(ex)
  }, [learnerId])

  useEffect(() => {
    load()
  }, [load])

  if (!lessons) return <Spinner />
  const of = (id: string) => progress.find((p) => p.lesson_id === id)
  const isChecked = (id: string) => extras.checks.some((c) => c.lesson_id === id)
  const hwOf = (id: string) => extras.homework.find((h) => h.lesson_id === id)
  const done = extras.ready ? lessons.filter((l) => isChecked(l.id)).length : lessons.filter((l) => of(l.id)?.verses_done).length

  const openHwModal = () => {
    setPicked(new Set(extras.homework.map((h) => h.lesson_id)))
    setRanges(Object.fromEntries(extras.homework.map((h) => [h.lesson_id, parseTajweedNote(h.note).range])))
    setNote(parseTajweedNote(extras.homework[0]?.note).note)
    setDue(extras.homework[0]?.due_date ?? '')
    setHwModal(true)
  }

  const saveHw = async () => {
    setBusy(true)
    const error = await setTajweedHomework(learnerId, [...picked], note.trim() || null, due || null, ranges)
    setBusy(false)
    if (error) return alert(t('error'))
    setHwModal(false)
    load()
    onChange()
  }

  const toggleApprove = async (lessonId: string) => {
    setBusy(true)
    const error = await setTajweedCheck(learnerId, lessonId, !isChecked(lessonId))
    setBusy(false)
    if (error) return alert(t('error'))
    load()
    onChange()
  }

  const give = async () => {
    if (!gift) return
    setBusy(true)
    const error = await giveSticker(learnerId, gift, rewards.wish)
    setBusy(false)
    if (error) return alert(t('error'))
    setGift(null)
    setSent(true)
    onChange()
  }

  return (
    <div className="space-y-3">
      <div className="rounded-3xl bg-gradient-to-l from-teal-600 to-emerald-500 p-4 text-white">
        <div className="mb-2 flex justify-between font-extrabold">
          <span>📜 {t('tuhfaMemorized')}</span>
          <span dir="ltr">
            {done}/{lessons.length} {extras.ready ? `(${t('tjApprovedCount')})` : ''}
          </span>
        </div>
        <ProgressBar value={lessons.length ? (done / lessons.length) * 100 : 0} color="#fde047" bg="rgba(255,255,255,.3)" />
      </div>

      {extras.ready ? (
        <Btn variant="soft" className="w-full !py-3" onClick={openHwModal}>
          {t('tjHwSet')} {extras.homework.length > 0 ? `(${extras.homework.length})` : ''}
        </Btn>
      ) : (
        <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">{t('tjSetup')}</p>
      )}

      {lessons.map((l) => {
        const p = of(l.id)
        const checked = isChecked(l.id)
        const hw = hwOf(l.id)
        return (
          <button
            key={l.id}
            onClick={() => {
              setOpen(l)
              setGift(null)
              setSent(false)
            }}
            className={`flex w-full items-center gap-3 rounded-2xl bg-white p-3 text-start shadow-sm ${hw ? 'ring-2 ring-teal-300' : ''}`}
          >
            <span
              className={`grid h-10 w-10 shrink-0 place-items-center rounded-full font-extrabold ${
                checked ? 'bg-emerald-500 text-white' : p?.verses_done ? 'bg-amber-400 text-white' : hw ? 'bg-teal-100 text-teal-800' : 'bg-slate-100 text-slate-500'
              }`}
            >
              {checked ? '✓' : p?.verses_done ? '⏳' : hw ? '📌' : l.position}
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-1.5 font-bold">
                <span>{lessonTitle(l, lang)}</span>
                {hw && (() => {
                  const lbl = tajweedRangeLabel(parseTajweedNote(hw.note).range, lessonVerses(l).length, lang)
                  return <span className="rounded-full bg-teal-100 px-2 py-0.5 text-[11px] text-teal-800">📌 {lbl || t('tjHw')}</span>
                })()}
              </span>
              <span className="block text-xs text-slate-500">
                {checked ? `✅ ${t('tjApproved')}` : p?.verses_done ? `⏳ ${t('tjKidSays')}` : t('notMemorizedYet')}
                {hw?.due_date && ` · ${formatDate(hw.due_date, lang)}`}
                {p && p.attempts > 0 && ` · 🎮 ${p.best_score}%`}
              </span>
            </span>
            <span className="text-xl" aria-hidden>
              {rewards.ready ? '🎁' : '‹'}
            </span>
          </button>
        )
      })}

      <Modal open={!!open} onClose={() => setOpen(null)} title={open ? (lessonTitle(open, lang)) : ''}>
        {open && (
          <div className="space-y-4">
            <VersePlayer key={open.id} verses={lessonVerses(open)} src={lessonAudio(open)} />
            {extras.ready && (
              <Btn
                variant={isChecked(open.id) ? 'soft' : 'success'}
                className="w-full !py-3"
                disabled={busy}
                onClick={() => toggleApprove(open.id)}
              >
                {isChecked(open.id) ? t('tjUnapprove') : t('tjApprove')}
              </Btn>
            )}
            {rewards.ready && (
              <div className="space-y-2 rounded-2xl border border-slate-100 p-3">
                <div className="font-extrabold">🎁 {t('stickerGiveNow')}</div>
                <StickerPicker
                  rewards={rewards}
                  value={gift}
                  onChange={setGift}
                  givingWish={busy}
                  onGiveWish={async () => {
                    if (!rewards.wish) return
                    setBusy(true)
                    const error = await giveSticker(learnerId, rewards.wish, rewards.wish)
                    setBusy(false)
                    if (error) return alert(t('error'))
                    setGift(null)
                    setSent(true)
                    onChange()
                  }}
                />
                <Btn className="w-full" disabled={!gift || busy} onClick={give}>
                  {sent && !gift ? t('stickerSent') : t('stickerGiveNow')}
                </Btn>
              </div>
            )}
          </div>
        )}
      </Modal>

      <Modal open={hwModal} onClose={() => setHwModal(false)} title={t('tjHw')}>
        <div className="space-y-4">
          <div className="text-sm font-bold text-slate-700">{t('tjPickLessons')}</div>
          <TajweedLessonPicker
            lessons={lessons}
            picked={picked}
            ranges={ranges}
            checkedIds={new Set(extras.checks.map((c) => c.lesson_id))}
            onToggle={(id) =>
              setPicked((o) => {
                const n = new Set(o)
                n.has(id) ? n.delete(id) : n.add(id)
                return n
              })
            }
            onRange={(id, r) => setRanges((o) => ({ ...o, [id]: r }))}
          />
          <Field label={t('hwDue')}>
            <input type="date" value={due} onChange={(e) => setDue(e.target.value)} className="h-10 w-full rounded-xl border border-slate-200 px-3" />
          </Field>
          <Field label={t('generalNote')}>
            <input value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} className="h-10 w-full rounded-xl border border-slate-200 px-3" />
          </Field>
          <Btn className="w-full" disabled={busy} onClick={saveHw}>
            {t('save')}
          </Btn>
        </div>
      </Modal>
    </div>
  )
}
