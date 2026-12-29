import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useI18n, lessonTitle } from '../lib/i18n'
import type { Rewards } from '../lib/data'
import type { TajweedLesson, TajweedProgress } from '../lib/types'
import { fetchTajweedExtras, NO_TAJWEED_EXTRAS, setTajweedCheck, setTajweedHomework, type TajweedExtras } from '../lib/classroom'
import { lessonAudio, lessonVerses } from '../lib/tuhfa'
import { StickerPicker, giveSticker } from './Stickers'
import VersePlayer from './VersePlayer'
import { Btn, Field, Modal, ProgressBar, Spinner, formatDate } from './ui'

/** المدرس: يدي واجب تجويد، يسمّع الأبيات، يعتمد الحفظ، ويدي ملصق */
export default function TajweedReport({ learnerId, rewards, onChange }: { learnerId: string; rewards: Rewards; onChange: () => void }) {
  const { t, lang } = useI18n()
  const [lessons, setLessons] = useState<TajweedLesson[] | null>(null)
  const [progress, setProgress] = useState<TajweedProgress[]>([])
  const [extras, setExtras] = useState<TajweedExtras>(NO_TAJWEED_EXTRAS)
  const [open, setOpen] = useState<TajweedLesson | null>(null)
  const [hwModal, setHwModal] = useState(false)
  const [picked, setPicked] = useState<Set<string>>(new Set())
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
    setNote(extras.homework[0]?.note ?? '')
    setDue(extras.homework[0]?.due_date ?? '')
    setHwModal(true)
  }

  const saveHw = async () => {
    setBusy(true)
    const error = await setTajweedHomework(learnerId, [...picked], note.trim() || null, due || null)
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
                {hw && <span className="rounded-full bg-teal-100 px-2 py-0.5 text-[11px] text-teal-800">📌 {t('tjHw')}</span>}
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
          <div className="max-h-64 space-y-1.5 overflow-y-auto">
            {lessons.map((l) => {
              const on = picked.has(l.id)
              const checked = isChecked(l.id)
              return (
                <button
                  key={l.id}
                  type="button"
                  onClick={() =>
                    setPicked((o) => {
                      const n = new Set(o)
                      on ? n.delete(l.id) : n.add(l.id)
                      return n
                    })
                  }
                  className={`flex w-full items-center gap-2 rounded-xl border-2 px-3 py-2 text-start text-sm font-bold ${
                    on ? 'border-teal-500 bg-teal-50 text-teal-900' : 'border-slate-200 bg-white text-slate-700'
                  }`}
                >
                  <span className="w-5 text-center">{on ? '✓' : l.position}</span>
                  <span className="flex-1">{lessonTitle(l, lang)}</span>
                  {checked && <span className="text-xs text-emerald-600">✅</span>}
                </button>
              )
            })}
          </div>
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
