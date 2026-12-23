import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useI18n } from '../lib/i18n'
import type { Rewards } from '../lib/data'
import type { TajweedLesson, TajweedProgress } from '../lib/types'
import { lessonAudio, lessonVerses } from '../lib/tuhfa'
import { StickerPicker, giveSticker } from './Stickers'
import VersePlayer from './VersePlayer'
import { Btn, Modal, ProgressBar, Spinner } from './ui'

/** المدرس: الطالب حفظ أنهي دروس من التحفة، يفتح الأبيات يسمّعله، ويديله ملصق */
export default function TajweedReport({ learnerId, rewards, onChange }: { learnerId: string; rewards: Rewards; onChange: () => void }) {
  const { t, lang } = useI18n()
  const [lessons, setLessons] = useState<TajweedLesson[] | null>(null)
  const [progress, setProgress] = useState<TajweedProgress[]>([])
  const [open, setOpen] = useState<TajweedLesson | null>(null)
  const [gift, setGift] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)

  useEffect(() => {
    Promise.all([
      supabase.from('tajweed_lessons').select('*').order('position'),
      supabase.from('tajweed_progress').select('*').eq('learner_id', learnerId)
    ]).then(([l, p]) => {
      setLessons((l.data as TajweedLesson[]) ?? [])
      setProgress((p.data as TajweedProgress[]) ?? [])
    })
  }, [learnerId])

  if (!lessons) return <Spinner />
  const of = (id: string) => progress.find((p) => p.lesson_id === id)
  const done = lessons.filter((l) => of(l.id)?.verses_done).length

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
            {done}/{lessons.length}
          </span>
        </div>
        <ProgressBar value={lessons.length ? (done / lessons.length) * 100 : 0} color="#fde047" bg="rgba(255,255,255,.3)" />
      </div>
      {lessons.map((l) => {
        const p = of(l.id)
        return (
          <button
            key={l.id}
            onClick={() => {
              setOpen(l)
              setGift(null)
              setSent(false)
            }}
            className="flex w-full items-center gap-3 rounded-2xl bg-white p-3 text-start shadow-sm"
          >
            <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full font-extrabold ${p?.verses_done ? 'bg-emerald-500 text-white' : 'bg-slate-100 text-slate-500'}`}>
              {p?.verses_done ? '✓' : l.position}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-bold">{lang === 'ar' ? l.title_ar : l.title_en}</span>
              <span className="block text-xs text-slate-500">
                {t(p?.verses_done ? 'saysMemorized' : 'notMemorizedYet')}
                {p && p.attempts > 0 && ` · 🎮 ${p.best_score}%`}
              </span>
            </span>
            <span className="text-xl" aria-hidden>
              {rewards.ready ? '🎁' : '‹'}
            </span>
          </button>
        )
      })}
      <Modal open={!!open} onClose={() => setOpen(null)} title={open ? (lang === 'ar' ? open.title_ar : open.title_en) : ''}>
        {open && (
          <div className="space-y-4">
            <VersePlayer key={open.id} verses={lessonVerses(open)} src={lessonAudio(open)} />
            {rewards.ready && (
              <div className="space-y-2 rounded-2xl border border-slate-100 p-3">
                <div className="font-extrabold">🎁 {t('stickerGiveNow')}</div>
                <StickerPicker rewards={rewards} value={gift} onChange={setGift} />
                <Btn className="w-full" disabled={!gift || busy} onClick={give}>
                  {sent && !gift ? t('stickerSent') : t('stickerGiveNow')}
                </Btn>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  )
}
