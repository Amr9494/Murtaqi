import { useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { APP_NAME, useI18n, type Lang, localeOf } from '../lib/i18n'
import { surah, surahName } from '../lib/quran'
import type { Cert } from '../lib/certificates'
import type { Learner } from '../lib/types'
import { learnerAvatar } from '../lib/age'
import Avatar from './Avatar'
import { Btn, Empty, Modal } from './ui'

const W = 1600
const H = 1130

const JUZ_AR: Record<number, string> = {
  30: 'جزء عمّ',
  29: 'جزء تبارك',
  28: 'جزء قد سمع',
  27: 'جزء الذاريات',
  26: 'جزء الأحقاف'
}

export const juzLabel = (n: number, lang: Lang) =>
  lang === 'ar' ? JUZ_AR[n] ?? `الجزء ${n}` : `Juz ${n}`

export const certTitle = (c: Cert, lang: Lang) =>
  c.kind === 'surah'
    ? { ar: 'سورة ', en: 'Surah ', fi: 'Suura ' }[lang] + surahName(c.n, lang)
    : lang === 'ar'
      ? `${juzLabel(c.n, 'ar')} كاملاً`
      : lang === 'fi'
        ? `koko juz ${c.n}`
        : `the whole of Juz ${c.n}`

const longDate = (d: string, lang: Lang) =>
  new Date(d + 'T00:00:00').toLocaleDateString(localeOf(lang), { day: 'numeric', month: 'long', year: 'numeric' })

/** نجمة ثمانية */
function star8(g: CanvasRenderingContext2D, x: number, y: number, r: number) {
  g.beginPath()
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8
    const k = i % 2 ? r * 0.76 : r
    g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * k, y + Math.sin(a) * k)
  }
  g.closePath()
}

interface Spec {
  cert: Cert
  name: string
  teacher?: string
  lang: Lang
  avatar: HTMLImageElement | null
}

function draw(canvas: HTMLCanvasElement, { cert, name, teacher, lang, avatar }: Spec) {
  const g = canvas.getContext('2d')!
  const ar = lang === 'ar'
  const L = (a: string, e: string, f: string) => ({ ar: a, en: e, fi: f })[lang]
  const big = cert.kind === 'juz'
  const c = big
    ? { ink: '#fff7e0', soft: '#ddd6fe', main: '#fbbf24', line: '#fbbf24', edge: '#1e1b4b' }
    : { ink: '#134e4a', soft: '#57786f', main: '#0f766e', line: '#d4a72c', edge: '#0f766e' }
  g.clearRect(0, 0, W, H)
  g.textAlign = 'center'
  g.direction = ar ? 'rtl' : 'ltr'

  // الخلفية
  const bg = big ? g.createLinearGradient(0, 0, W, H) : g.createRadialGradient(W / 2, H / 2, 100, W / 2, H / 2, 950)
  bg.addColorStop(0, big ? '#1e1b4b' : '#ffffff')
  if (big) bg.addColorStop(0.5, '#4c1d95')
  bg.addColorStop(1, big ? '#1e1b4b' : '#fdf3d6')
  g.fillStyle = bg
  g.fillRect(0, 0, W, H)
  for (let i = 0; i < (big ? 90 : 34); i++) {
    const x = ((i * 0.7549) % 1) * W
    const y = ((i * 0.5698) % 1) * H
    g.globalAlpha = big ? 0.15 + (i % 5) * 0.12 : 0.07
    g.fillStyle = c.main
    if (big) {
      g.beginPath()
      g.arc(x, y, 2 + (i % 4), 0, 7)
    } else star8(g, x, y, 16 + (i % 3) * 8)
    g.fill()
  }
  g.globalAlpha = 1

  // الإطار
  g.strokeStyle = c.edge
  g.lineWidth = 36
  g.strokeRect(18, 18, W - 36, H - 36)
  g.strokeStyle = c.line
  g.lineWidth = 6
  g.strokeRect(50, 50, W - 100, H - 100)
  g.lineWidth = 2
  g.strokeRect(66, 66, W - 132, H - 132)
  for (const [x, y] of [[62, 62], [W - 62, 62], [62, H - 62], [W - 62, H - 62]]) {
    star8(g, x, y, 52)
    g.fillStyle = c.edge
    g.fill()
    g.lineWidth = 5
    g.stroke()
    star8(g, x, y, 24)
    g.fillStyle = c.line
    g.fill()
  }

  const text = (s: string, y: number, size: number, color: string, weight = 700, font = '"Baloo Bhaijaan 2"', max = W - 340, x = W / 2) => {
    let px = size
    do g.font = `${weight} ${px}px ${font}, system-ui, sans-serif`
    while (g.measureText(s).width > max && (px -= 3) > 20)
    g.fillStyle = color
    g.fillText(s, x, y)
    return g.measureText(s).width
  }

  text(big ? '👑' : '🌟', 178, 84, c.main)
  text(big ? L('شهادة إنجاز كبير', 'Grand Achievement', 'Suuri saavutus') : L('شهادة تقدير', 'Certificate', 'Kunniakirja'), 288, big ? 100 : 94, c.main, 800)
  text(L('مبارك! تُهدى هذه الشهادة إلى', 'Congratulations! Proudly presented to', 'Onnittelut! Tämän kunniakirjan saa'), 372, 42, c.soft, 600)
  const w = Math.max(420, text(name, 512, 124, c.ink, 800))
  g.strokeStyle = c.line
  g.lineWidth = 4
  g.beginPath()
  g.moveTo(W / 2 - w / 2 - 30, 556)
  g.lineTo(W / 2 + w / 2 + 30, 556)
  g.stroke()
  star8(g, W / 2, 556, 14)
  g.fillStyle = c.line
  g.fill()
  text(L('لإتمام حفظ', 'for memorizing', 'Ulkoa opittu osuus:'), 632, 44, c.soft, 600)
  text(certTitle(cert, lang), 742, big ? 104 : 96, c.main, 800)
  text(L('«اقرأ وارتقِ ورتّل»', '“Read, rise and recite”', '”Lue, kohoa ja resitoi”'), 822, 48, c.ink, 400, 'Amiri')

  // تحت: التاريخ، الشخصية، المدرس
  const side = (x: number, label: string, value: string) => {
    text(value, 962, 42, c.ink, 700, undefined, 400, x)
    g.strokeStyle = c.line
    g.lineWidth = 3
    g.beginPath()
    g.moveTo(x - 180, 984)
    g.lineTo(x + 180, 984)
    g.stroke()
    text(label, 1026, 32, c.soft, 600, undefined, 400, x)
  }
  side(ar ? W - 370 : 370, L('التاريخ', 'Date', 'Päivämäärä'), longDate(cert.date, lang))
  if (teacher) side(ar ? 370 : W - 370, L('المدرس', 'Teacher', 'Opettaja'), teacher)
  star8(g, W / 2, 932, 86)
  g.fillStyle = c.line
  g.fill()
  g.beginPath()
  g.arc(W / 2, 932, 64, 0, 7)
  g.fillStyle = '#fff'
  g.fill()
  if (avatar) g.drawImage(avatar, W / 2 - 59, 873, 118, 118)
  text(APP_NAME[lang], 1048, 28, c.soft, 700)
}

/** الشهادة نفسها: معاينة، وتعديل الاسم، وتنزيل/مشاركة كصورة */
export function CertificateView({
  cert,
  learner,
  teacher,
  certName,
  canEdit,
  onSaved
}: {
  cert: Cert
  learner: Learner
  teacher?: string
  certName: string | null
  canEdit?: boolean
  onSaved?: () => void
}) {
  const { t, lang } = useI18n()
  const canvas = useRef<HTMLCanvasElement>(null)
  const holder = useRef<HTMLSpanElement>(null)
  const [name, setName] = useState(certName ?? learner.name)
  const [msg, setMsg] = useState<'saved' | 'error' | null>(null)
  const shown = name.trim() || learner.name

  useEffect(() => {
    let live = true
    const run = async () => {
      const spec = { cert, name: shown, teacher, lang }
      await Promise.all(['600 40px "Baloo Bhaijaan 2"', '700 40px "Baloo Bhaijaan 2"', '800 40px "Baloo Bhaijaan 2"', '400 40px Amiri'].map((f) => document.fonts.load(f, 'شهادة abc'))).catch(() => {})
      const svg = holder.current?.querySelector('svg')
      const img = svg ? new Image() : null
      if (svg && img) {
        img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svg))
        await img.decode().catch(() => {})
      }
      if (live && canvas.current) draw(canvas.current, { ...spec, avatar: img?.naturalWidth ? img : null })
    }
    run()
    return () => {
      live = false
    }
  }, [cert, shown, teacher, lang, learner.avatar])

  const save = async () => {
    const { error } = await supabase.from('certificate_names').upsert({ learner_id: learner.id, name: shown, updated_at: new Date().toISOString() })
    setMsg(error ? 'error' : 'saved')
    if (!error) onSaved?.()
  }

  const share = (send: boolean) =>
    canvas.current?.toBlob(async (blob) => {
      if (!blob) return
      const file = new File([blob], `murtaqi-${cert.id}.png`, { type: 'image/png' })
      if (send && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] }).catch(() => {})
        return
      }
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = file.name
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 5000)
    }, 'image/png')

  return (
    <div className="space-y-3">
      <span ref={holder} className="hidden">
        <Avatar id={learnerAvatar(learner)} size={272} />
      </span>
      <canvas ref={canvas} width={W} height={H} role="img" aria-label={`${shown} · ${certTitle(cert, lang)}`} className="w-full rounded-2xl shadow-lg" />
      {canEdit && (
        <div>
          <span className="mb-1 block text-sm font-semibold text-slate-700">{t('certName')}</span>
          <div className="flex gap-2">
            <input
              value={name}
              maxLength={60}
              aria-label={t('certName')}
              onChange={(e) => {
                setName(e.target.value)
                setMsg(null)
              }}
              className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-indigo-400"
            />
            <Btn variant="soft" onClick={save} disabled={!name.trim()}>
              {msg === 'saved' ? t('saved') : t('save')}
            </Btn>
          </div>
          <span className={`mt-1 block text-xs ${msg === 'error' ? 'text-rose-600' : 'text-slate-500'}`}>{t(msg === 'error' ? 'error' : 'certNameHint')}</span>
        </div>
      )}
      <div className="flex gap-2">
        <Btn className="flex-1 !py-3" onClick={() => share(true)}>
          📤 {t('share')}
        </Btn>
        <Btn variant="soft" className="flex-1 !py-3" onClick={() => share(false)}>
          ⬇️ {t('download')}
        </Btn>
      </div>
    </div>
  )
}

export function CertificateList(p: { certs: Cert[]; learner: Learner; teacher?: string; certName: string | null; canEdit?: boolean; onSaved?: () => void }) {
  const { t, lang } = useI18n()
  const [open, setOpen] = useState<Cert | null>(null)
  const [expanded, setExpanded] = useState<Record<number, boolean>>({})
  if (!p.certs.length) return <Empty>{t('noCerts')}</Empty>

  const byJuz = new Map<number, { juzCert?: Cert; surahs: Cert[] }>()
  for (const c of p.certs) {
    const j = c.kind === 'juz' ? c.n : surah(c.n).juz
    const g = byJuz.get(j) ?? { surahs: [] }
    if (c.kind === 'juz') g.juzCert = c
    else g.surahs.push(c)
    byJuz.set(j, g)
  }

  const desc = p.learner.direction !== 'asc'
  const groups = [...byJuz.entries()]
    .sort(([a], [b]) => (desc ? b - a : a - b))
    .map(([juz, g]) => ({
      juz,
      juzCert: g.juzCert,
      surahs: g.surahs.sort((a, b) => (desc ? b.n - a.n : a.n - b.n))
    }))

  const toggle = (j: number) => setExpanded((o) => ({ ...o, [j]: !o[j] }))

  return (
    <>
      <div className="space-y-3">
        {groups.map(({ juz, juzCert, surahs }) => {
          const isOpen = Boolean(expanded[juz])
          return (
            <div key={juz} className="space-y-2 rounded-3xl border border-slate-100 bg-white p-3 shadow-sm">
              {juzCert ? (
                <button
                  type="button"
                  onClick={() => setOpen(juzCert)}
                  className="flex w-full items-center gap-3 rounded-2xl border-4 border-double border-amber-400 bg-gradient-to-br from-indigo-950 to-violet-800 p-3.5 text-start text-amber-300 transition active:scale-[0.98]"
                >
                  <span className="text-3xl">👑</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-base font-extrabold">{certTitle(juzCert, lang)}</span>
                    <span className="block text-xs opacity-75">{longDate(juzCert.date, lang)}</span>
                  </span>
                  <span className="text-lg opacity-80" aria-hidden>
                    📜
                  </span>
                </button>
              ) : (
                <div className="flex items-center justify-between px-1">
                  <div className="font-extrabold text-slate-800">📖 {juzLabel(juz, lang)}</div>
                  <span className="text-xs font-semibold text-slate-400">{surahs.length}</span>
                </div>
              )}

              {surahs.length > 0 && (
                <>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => toggle(juz)}
                    className="flex w-full items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-sm font-bold text-slate-700 transition hover:bg-slate-100"
                  >
                    <span>📜 {t('certSurahs', { n: surahs.length })}</span>
                    <span className="text-xs text-slate-500">{isOpen ? '▴' : '▾'}</span>
                  </button>
                  {isOpen && (
                    <div className="grid grid-cols-2 gap-2 pt-1 sm:grid-cols-4">
                      {surahs.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setOpen(c)}
                          className="rounded-2xl border-4 border-double border-amber-400 bg-amber-50 p-3 text-center text-teal-800 transition active:scale-95"
                        >
                          <div className="text-2xl">📜</div>
                          <div className="font-extrabold">{certTitle(c, lang)}</div>
                          <div className="text-xs opacity-70">{longDate(c.date, lang)}</div>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )
        })}
      </div>
      <Modal open={!!open} onClose={() => setOpen(null)} title={open ? certTitle(open, lang) : ''}>
        {open && <CertificateView {...p} cert={open} />}
      </Modal>
    </>
  )
}
