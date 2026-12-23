import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useI18n } from '../lib/i18n'
import { STICKER_COUNT, STICKER_GROUPS } from '../lib/stickers'
import type { Rewards } from '../lib/data'
import Avatar from './Avatar'
import { Btn, ProgressBar } from './ui'

/** شكل الملصق نفسه: حرف أبيض حواليه زي الملصقات الحقيقية */
export function Sticker({ id, size = 52, off = false }: { id: string; size?: number; off?: boolean }) {
  return (
    <span
      className={`grid shrink-0 place-items-center ${off ? 'opacity-25 grayscale' : ''}`}
      style={{
        width: size,
        height: size,
        fontSize: size * 0.72,
        lineHeight: 1,
        filter: off ? undefined : 'drop-shadow(1.5px 0 0 #fff) drop-shadow(-1.5px 0 0 #fff) drop-shadow(0 1.5px 0 #fff) drop-shadow(0 -1.5px 0 #fff) drop-shadow(0 2px 3px rgba(0,0,0,.28))'
      }}
      aria-hidden
    >
      {id.startsWith('av:') ? <Avatar id={id.slice(3)} size={size * 0.86} /> : id}
    </span>
  )
}

/** المدرس يختار ملصق: لو الطفل طالب واحد بيظهر فوق */
export function StickerPicker({ rewards, value, onChange }: { rewards: Rewards; value: string | null; onChange: (s: string | null) => void }) {
  const { t, lang } = useI18n()
  const [g, setG] = useState(STICKER_GROUPS[0].id)
  const owned = new Set(rewards.stickers.map((s) => s.sticker))
  const cell = (s: string) => (
    <button
      key={s}
      type="button"
      aria-pressed={value === s}
      onClick={() => onChange(value === s ? null : s)}
      className={`relative grid place-items-center rounded-xl py-1.5 transition ${value === s ? 'scale-105 bg-indigo-100 ring-2 ring-indigo-500' : 'bg-slate-50'}`}
    >
      <Sticker id={s} size={40} />
      {owned.has(s) && <span className="absolute end-0.5 top-0.5 rounded-full bg-emerald-500 px-1 text-[9px] font-bold text-white">✓</span>}
    </button>
  )
  return (
    <div className="space-y-2">
      {rewards.wish && (
        <button
          type="button"
          onClick={() => onChange(rewards.wish)}
          className={`flex w-full items-center gap-3 rounded-2xl p-2 text-start ${value === rewards.wish ? 'bg-indigo-100 ring-2 ring-indigo-500' : 'bg-amber-50'}`}
        >
          <Sticker id={rewards.wish} size={44} />
          <span className="flex-1 text-sm font-bold text-amber-900">🙋 {t('wishTeacher')}</span>
        </button>
      )}
      <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
        {STICKER_GROUPS.map((x) => (
          <button
            key={x.id}
            type="button"
            onClick={() => setG(x.id)}
            className={`shrink-0 rounded-full px-3 py-1 text-sm font-bold ${g === x.id ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600'}`}
          >
            {x.icon} {lang === 'ar' ? x.ar : x.en}
          </button>
        ))}
      </div>
      <div className="grid max-h-44 grid-cols-6 gap-1.5 overflow-y-auto p-0.5 sm:grid-cols-8">{STICKER_GROUPS.find((x) => x.id === g)!.items.map(cell)}</div>
    </div>
  )
}

/** بيسجّل الملصق، ولو هو اللي الطفل طالبه بيقفل الطلب */
export async function giveSticker(learnerId: string, sticker: string, wish: string | null) {
  const { error } = await supabase.from('learner_stickers').insert({ learner_id: learnerId, sticker })
  if (!error && wish === sticker) await supabase.from('sticker_wishes').delete().eq('learner_id', learnerId)
  return error
}

/** ألبوم الطفل: اللي معاه ملوّن، واللي لسه باهت ويقدر يطلبه */
export function StickerAlbum({ learnerId, rewards, onChange, canWish = false }: { learnerId: string; rewards: Rewards; onChange: () => void; canWish?: boolean }) {
  const { t, lang } = useI18n()
  const [pick, setPick] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState(false)
  useEffect(() => setErr(false), [pick])

  const count = new Map<string, number>()
  for (const s of rewards.stickers) count.set(s.sticker, (count.get(s.sticker) ?? 0) + 1)

  const ask = async () => {
    if (!pick) return
    setBusy(true)
    const { error } = await supabase.from('sticker_wishes').upsert({ learner_id: learnerId, sticker: pick, created_at: new Date().toISOString() })
    setBusy(false)
    if (error) return setErr(true)
    setPick(null)
    onChange()
  }

  return (
    <div className="space-y-4">
      <div className="rounded-3xl bg-gradient-to-l from-fuchsia-100 to-indigo-100 p-4">
        <div className="mb-2 flex items-center justify-between font-extrabold text-indigo-900">
          <span>
            🎁 {t('stickerAlbum')} · {rewards.stickers.length}
          </span>
          <span dir="ltr">
            {count.size}/{STICKER_COUNT}
          </span>
        </div>
        <ProgressBar value={(count.size / STICKER_COUNT) * 100} color="#d946ef" bg="#fff" h={10} />
        {rewards.wish && (
          <div className="mt-3 flex items-center gap-2 rounded-2xl bg-white/70 p-2 text-sm font-bold text-indigo-900">
            <Sticker id={rewards.wish} size={36} /> {t(canWish ? 'wishSent' : 'wishTeacher')}
          </div>
        )}
      </div>
      {STICKER_GROUPS.map((g) => (
        <section key={g.id} className="rounded-3xl bg-white p-3 shadow-sm">
          <h3 className="mb-2 flex justify-between font-extrabold">
            <span>
              {g.icon} {lang === 'ar' ? g.ar : g.en}
            </span>
            <span className="text-sm text-slate-400" dir="ltr">
              {g.items.filter((s) => count.has(s)).length}/{g.items.length}
            </span>
          </h3>
          <div className="grid grid-cols-5 gap-2 sm:grid-cols-8">
            {/* الملصق المتكرر بينزل جنب نفسه بعدد المرات */}
            {g.items.flatMap((s) => Array.from({ length: Math.max(1, count.get(s) ?? 0) }, (_, copy) => ({ s, copy }))).map(({ s, copy }, i) => {
              const n = count.get(s) ?? 0
              return (
                <button
                  key={`${s}-${copy}`}
                  type="button"
                  disabled={!canWish}
                  onClick={() => setPick(s)}
                  className={`relative grid place-items-center rounded-2xl py-1.5 transition active:scale-90 ${n ? 'bg-amber-50' : 'bg-slate-50'}`}
                  style={n ? { transform: `rotate(${(i % 3) * 4 - 4}deg)` } : undefined}
                >
                  <Sticker id={s} size={50} off={!n} />
                </button>
              )
            })}
          </div>
        </section>
      ))}
      {pick && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/60 p-6" onClick={() => setPick(null)}>
          <div className="w-full max-w-xs animate-pop space-y-4 rounded-3xl bg-white p-6 text-center" onClick={(ev) => ev.stopPropagation()}>
            <div className="flex animate-float justify-center">
              <Sticker id={pick} size={130} />
            </div>
            <p className="text-lg font-extrabold">{t(rewards.wish === pick ? 'wishSent' : count.has(pick) ? 'stickerMine' : 'stickerWant')}</p>
            {err && <p className="text-sm text-rose-600">{t('error')}</p>}
            {rewards.wish !== pick && (
              <Btn className="w-full !py-3" disabled={busy} onClick={ask}>
                🙋 {t(count.has(pick) ? 'askAgain' : 'askTeacher')}
              </Btn>
            )}
            <Btn variant="ghost" className="w-full" onClick={() => setPick(null)}>
              {t('close')}
            </Btn>
          </div>
        </div>
      )}
    </div>
  )
}
