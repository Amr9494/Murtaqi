import { useEffect, useState } from 'react'
import { useI18n } from '../lib/i18n'
import type { Cert } from '../lib/certificates'
import type { Rewards } from '../lib/data'
import type { Learner } from '../lib/types'
import { CertificateView } from './Certificates'
import { Sticker } from './Stickers'
import { Btn } from './ui'

const COLORS = ['#f43f5e', '#fbbf24', '#22c55e', '#38bdf8', '#a855f7']

const Confetti = () => (
  <div className="pointer-events-none fixed inset-0 overflow-hidden motion-reduce:hidden" aria-hidden>
    {Array.from({ length: 44 }, (_, i) => (
      <span
        key={i}
        className="absolute -top-4 h-3 w-2 animate-fall rounded-sm"
        style={{ left: `${(i * 37) % 100}%`, background: COLORS[i % 5], animationDelay: `${(i % 11) * 0.16}s`, animationDuration: `${2.4 + (i % 5) * 0.4}s` }}
      />
    ))}
  </div>
)

const key = (id: string) => `murtaqi.seen.${id}`
function readSeen(id: string): { s: string[]; c: string[] } {
  try {
    return { s: [], c: [], ...JSON.parse(localStorage.getItem(key(id)) || '{}') }
  } catch {
    return { s: [], c: [] }
  }
}

/** أول ما الطفل يفتح: ملصق جديد جوه علبة هدية، وبعده الشهادة الجديدة */
export default function Celebrate({ learner, teacher, rewards, certs }: { learner: Learner; teacher?: string; rewards: Rewards; certs: Cert[] }) {
  const { t } = useI18n()
  const [seen] = useState(() => readSeen(learner.id))
  const [stickers] = useState(() => rewards.stickers.filter((x) => !seen.s.includes(x.id)))
  const [fresh] = useState(() => certs.filter((c) => !seen.c.includes(c.id)))
  const [opened, setOpened] = useState(false)
  const [step, setStep] = useState<'sticker' | 'cert' | null>(stickers.length ? 'sticker' : fresh.length ? 'cert' : null)

  // بنسجّل إنه شافهم بعد ما يخلّص، عشان لو قفل في النص الهدية تفضل مستنياه
  useEffect(() => {
    if (step) return
    try {
      localStorage.setItem(key(learner.id), JSON.stringify({ s: rewards.stickers.map((x) => x.id), c: certs.map((c) => c.id) }))
    } catch {}
  }, [step])

  if (!step) return null
  const cert = fresh.find((c) => c.kind === 'juz') ?? fresh[0]
  const next = () => setStep(step === 'sticker' && cert ? 'cert' : null)

  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-indigo-950/80 p-4">
      {(opened || step === 'cert') && <Confetti key={step} />}
      {step === 'sticker' ? (
        <div className="relative w-full max-w-sm animate-pop space-y-4 rounded-3xl bg-white p-6 text-center">
          <h2 className="text-2xl font-extrabold text-indigo-900">{t(opened ? 'stickerYours' : 'giftTitle')}</h2>
          {opened ? (
            <div className="flex max-h-[45vh] flex-wrap justify-center gap-3 overflow-y-auto py-3">
              {stickers.map((x) => (
                <span key={x.id} className="animate-pop">
                  <Sticker id={x.sticker} size={stickers.length > 1 ? 84 : 150} />
                </span>
              ))}
            </div>
          ) : (
            <button onClick={() => setOpened(true)} className="mx-auto block animate-wiggle text-[120px] leading-none" aria-label={t('giftOpen')}>
              🎁
            </button>
          )}
          <Btn className="w-full !py-3 text-lg" onClick={() => (opened ? next() : setOpened(true))}>
            {t(opened ? 'yay' : 'giftOpen')}
          </Btn>
        </div>
      ) : (
        <div className="relative w-full max-w-lg animate-pop space-y-3 rounded-3xl bg-white p-4">
          <h2 className="text-center text-2xl font-extrabold text-indigo-900">🎉 {t('certNew')}</h2>
          <CertificateView cert={cert} learner={learner} teacher={teacher} certName={rewards.certName} />
          {fresh.length > 1 && <p className="text-center text-sm text-slate-500">{t('certMore', { n: fresh.length })}</p>}
          <Btn variant="ghost" className="w-full" onClick={next}>
            {t('yay')}
          </Btn>
        </div>
      )}
    </div>
  )
}
