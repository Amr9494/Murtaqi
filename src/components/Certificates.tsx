import { useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { APP_NAME, useI18n, type Lang, localeOf } from '../lib/i18n'
import { surah, surahName } from '../lib/quran'
import type { Cert } from '../lib/certificates'
import type { Learner } from '../lib/types'
import { learnerAvatar } from '../lib/age'
import { jpegToA4Pdf } from '../lib/pdf'
import Avatar from './Avatar'
import { Btn, Empty, Modal } from './ui'

// مقاس A4 بالعرض بدقة عالية للطباعة (297mm × 210mm)
const W = 2480
const H = 1754
const LW = 1600
const LH = 1131
// الـ PDF بيترسم من جديد بدقة أعلى من الصورة: 400 نقطة في البوصة، ولو الجهاز ضعيف 300
// (آيفون أقصى مساحة عنده 4096×4096، فمينفعش أكبر من كده)
const PDF_SIZES = [
  [4677, 3307],
  [3508, 2480]
]

interface CertTheme {
  id: string
  ar: string
  en: string
  fi: string
  swatch: string
  dark: boolean
  bg0: string
  bgMid?: string
  bg1: string
  ink: string
  soft: string
  main: string
  line: string
  edge: string
}

const THEMES: CertTheme[] = [
  {
    id: 'purple',
    ar: 'بنفسجي ملكي',
    en: 'Royal Purple',
    fi: 'Violetti',
    swatch: '#4c1d95',
    dark: true,
    bg0: '#1e1b4b',
    bgMid: '#4c1d95',
    bg1: '#1e1b4b',
    ink: '#fff7e0',
    soft: '#ddd6fe',
    main: '#fbbf24',
    line: '#fbbf24',
    edge: '#1e1b4b'
  },
  {
    id: 'emerald',
    ar: 'أخضر زمردي',
    en: 'Emerald',
    fi: 'Smaragdi',
    swatch: '#065f46',
    dark: true,
    bg0: '#022c22',
    bgMid: '#065f46',
    bg1: '#022c22',
    ink: '#fefce8',
    soft: '#a7f3d0',
    main: '#fbbf24',
    line: '#f59e0b',
    edge: '#022c22'
  },
  {
    id: 'blue',
    ar: 'أزرق ملكي',
    en: 'Royal Blue',
    fi: 'Sininen',
    swatch: '#1e40af',
    dark: true,
    bg0: '#0f172a',
    bgMid: '#1e3a8a',
    bg1: '#0f172a',
    ink: '#f8fafc',
    soft: '#bfdbfe',
    main: '#fbbf24',
    line: '#fbbf24',
    edge: '#0f172a'
  },
  {
    id: 'crimson',
    ar: 'أحمر ياقوتي',
    en: 'Ruby Red',
    fi: 'Rubiini',
    swatch: '#881337',
    dark: true,
    bg0: '#4c0519',
    bgMid: '#881337',
    bg1: '#4c0519',
    ink: '#fff7ed',
    soft: '#fecdd3',
    main: '#fcd34d',
    line: '#f59e0b',
    edge: '#4c0519'
  },
  {
    id: 'beige',
    ar: 'بيج كلاسيكي',
    en: 'Classic Beige',
    fi: 'Beige',
    swatch: '#f5e6c8',
    dark: false,
    bg0: '#ffffff',
    bg1: '#f7e9cb',
    ink: '#134e4a',
    soft: '#57786f',
    main: '#0f766e',
    line: '#d4a72c',
    edge: '#0f766e'
  },
  {
    id: 'teal',
    ar: 'فيروزي',
    en: 'Teal',
    fi: 'Turkoosi',
    swatch: '#115e59',
    dark: true,
    bg0: '#042f2e',
    bgMid: '#115e59',
    bg1: '#042f2e',
    ink: '#f0fdfa',
    soft: '#99f6e4',
    main: '#fde047',
    line: '#facc15',
    edge: '#042f2e'
  },
  {
    id: 'rose',
    ar: 'وردي ناعم',
    en: 'Soft Rose',
    fi: 'Roosa',
    swatch: '#fce7f3',
    dark: false,
    bg0: '#ffffff',
    bg1: '#fce7f3',
    ink: '#831843',
    soft: '#9d174d',
    main: '#be185d',
    line: '#d4a72c',
    edge: '#9d174d'
  }
]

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

function hijriDateOf(d: string, lang: Lang) {
  const dt = new Date(d + 'T00:00:00')
  const loc = lang === 'ar' ? 'ar-SA-u-ca-islamic-umalqura' : `${localeOf(lang)}-u-ca-islamic-umalqura`
  try {
    return new Intl.DateTimeFormat(loc, { day: 'numeric', month: 'long', year: 'numeric' }).format(dt)
  } catch {
    try {
      return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-SA-u-ca-islamic' : 'en-US-u-ca-islamic', { day: 'numeric', month: 'long', year: 'numeric' }).format(dt)
    } catch {
      return ''
    }
  }
}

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
  hijri: string
  greg: string
  theme: CertTheme
  lang: Lang
  avatar: HTMLImageElement | null
}

function draw(canvas: HTMLCanvasElement, { cert, name, teacher, hijri, greg, theme: c, lang, avatar }: Spec) {
  const g = canvas.getContext('2d')
  if (!g) return
  const { width: W, height: H } = canvas
  const ar = lang === 'ar'
  const L = (a: string, e: string, f: string) => ({ ar: a, en: e, fi: f })[lang]
  const big = cert.kind === 'juz'

  g.save()
  g.clearRect(0, 0, W, H)
  g.scale(W / LW, H / LH)
  g.textAlign = 'center'
  g.direction = ar ? 'rtl' : 'ltr'

  // الخلفية
  const bg = c.dark ? g.createLinearGradient(0, 0, LW, LH) : g.createRadialGradient(LW / 2, LH / 2, 100, LW / 2, LH / 2, 950)
  bg.addColorStop(0, c.bg0)
  if (c.bgMid) bg.addColorStop(0.5, c.bgMid)
  bg.addColorStop(1, c.bg1)
  g.fillStyle = bg
  g.fillRect(0, 0, LW, LH)

  // زخرفة خلفية خفيفة
  for (let i = 0; i < (c.dark ? 90 : 34); i++) {
    const x = ((i * 0.7549) % 1) * LW
    const y = ((i * 0.5698) % 1) * LH
    g.globalAlpha = c.dark ? 0.14 + (i % 5) * 0.1 : 0.07
    g.fillStyle = c.main
    if (c.dark) {
      g.beginPath()
      g.arc(x, y, 2 + (i % 4), 0, 7)
    } else star8(g, x, y, 16 + (i % 3) * 8)
    g.fill()
  }
  g.globalAlpha = 1

  // الإطار
  g.strokeStyle = c.edge
  g.lineWidth = 36
  g.strokeRect(18, 18, LW - 36, LH - 36)
  g.strokeStyle = c.line
  g.lineWidth = 6
  g.strokeRect(50, 50, LW - 100, LH - 100)
  g.lineWidth = 2
  g.strokeRect(66, 66, LW - 132, LH - 132)
  for (const [x, y] of [[62, 62], [LW - 62, 62], [62, LH - 62], [LW - 62, LH - 62]]) {
    star8(g, x, y, 52)
    g.fillStyle = c.edge
    g.fill()
    g.lineWidth = 5
    g.stroke()
    star8(g, x, y, 24)
    g.fillStyle = c.line
    g.fill()
  }

  const text = (s: string, y: number, size: number, color: string, weight = 700, font = '"Baloo Bhaijaan 2"', max = LW - 340, x = LW / 2) => {
    let px = size
    do g.font = `${weight} ${px}px ${font}, system-ui, sans-serif`
    while (g.measureText(s).width > max && (px -= 3) > 18)
    g.fillStyle = color
    g.fillText(s, x, y)
    return g.measureText(s).width
  }

  // التاج ← تحت منه «اقرأ وارتقِ ورتّل» ← العنوان ← تُهدى هذه الشهادة إلى ← الاسم ← لإتمام حفظ
  text(big ? '👑' : '🌟', 148, 78, c.main)
  text(L('«اقرأ وارتقِ ورتّل»', '“Read, rise and recite”', '”Lue, kohoa ja resitoi”'), 214, 42, c.ink, 400, 'Amiri')
  text(big ? L('شهادة إنجاز كبير', 'Grand Achievement', 'Suuri saavutus') : L('شهادة تقدير', 'Certificate', 'Kunniakirja'), 320, big ? 96 : 90, c.main, 800)
  text(L('تُهدى هذه الشهادة إلى', 'Proudly presented to', 'Tämän kunniakirjan saa'), 398, 40, c.soft, 600)
  const w = Math.max(420, text(name, 526, 118, c.ink, 800))
  g.strokeStyle = c.line
  g.lineWidth = 4
  g.beginPath()
  g.moveTo(LW / 2 - w / 2 - 30, 568)
  g.lineTo(LW / 2 + w / 2 + 30, 568)
  g.stroke()
  star8(g, LW / 2, 568, 14)
  g.fillStyle = c.line
  g.fill()
  text(L('لإتمام حفظ', 'for memorizing', 'Ulkoa opittu osuus:'), 640, 42, c.soft, 600)
  text(certTitle(cert, lang), 744, big ? 98 : 92, c.main, 800)

  // تحت: العنوان فوق الخط، والقيمة تحت الخط (المدرس والتاريخ هجري وميلادي)، والشخصية في النص
  const sideHeader = (x: number, label: string) => {
    text(label, 886, 32, c.soft, 600, undefined, 420, x)
    g.strokeStyle = c.line
    g.lineWidth = 3
    g.beginPath()
    g.moveTo(x - 190, 908)
    g.lineTo(x + 190, 908)
    g.stroke()
  }

  const dateX = ar ? LW - 370 : 370
  const teacherX = ar ? 370 : LW - 370

  const hText = hijri.trim()
  const gText = greg.trim()
  if (hText || gText) {
    sideHeader(dateX, L('التاريخ', 'Date', 'Päivämäärä'))
    if (hText && gText) {
      text(hText, 954, 34, c.ink, 700, undefined, 420, dateX)
      text(gText, 998, 29, c.soft, 600, undefined, 420, dateX)
    } else {
      text(hText || gText, 964, 38, c.ink, 700, undefined, 420, dateX)
    }
  }

  if (teacher) {
    sideHeader(teacherX, L('المدرس', 'Teacher', 'Opettaja'))
    text(teacher, 964, 40, c.ink, 700, undefined, 420, teacherX)
  }

  star8(g, LW / 2, 932, 86)
  g.fillStyle = c.line
  g.fill()
  g.beginPath()
  g.arc(LW / 2, 932, 64, 0, 7)
  g.fillStyle = '#fff'
  g.fill()
  if (avatar) g.drawImage(avatar, LW / 2 - 59, 873, 118, 118)
  text(APP_NAME[lang], 1052, 28, c.soft, 700)

  g.restore()
}

const toBlob = (canvas: HTMLCanvasElement, type: string, quality?: number) =>
  new Promise<Blob | null>((done) => canvas.toBlob(done, type, quality))

async function certPdf(spec: Spec): Promise<Blob | null> {
  for (const [w, h] of PDF_SIZES) {
    const big = document.createElement('canvas')
    big.width = w
    big.height = h
    draw(big, spec)
    const jpeg = await toBlob(big, 'image/jpeg', 0.95)
    big.width = big.height = 0 // يفضّي الذاكرة على طول
    if (jpeg?.type === 'image/jpeg') return jpegToA4Pdf(jpeg, w, h)
  }
  return null
}

/** الشهادة نفسها: معاينة A4، اختيار الثيم، تعديل الاسم والتاريخ الهجري والميلادي، وتنزيل/مشاركة/طباعة A4 */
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
  const drawn = useRef<Spec | null>(null)
  const [format, setFormat] = useState<'image' | 'pdf'>('image')
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const [name, setName] = useState(certName ?? learner.name)
  const [themeId, setThemeId] = useState(() => (cert.kind === 'juz' ? 'purple' : 'beige'))
  const [hijri, setHijri] = useState(() => hijriDateOf(cert.date, lang))
  const [greg, setGreg] = useState(() => longDate(cert.date, lang))
  const [msg, setMsg] = useState<'saved' | 'error' | null>(null)
  const shown = name.trim() || learner.name
  const theme = THEMES.find((x) => x.id === themeId) ?? THEMES[0]

  useEffect(() => {
    setHijri(hijriDateOf(cert.date, lang))
    setGreg(longDate(cert.date, lang))
  }, [cert.date, lang])

  useEffect(() => {
    let live = true
    const run = async () => {
      const spec = { cert, name: shown, teacher, hijri, greg, theme, lang }
      await Promise.all(['600 40px "Baloo Bhaijaan 2"', '700 40px "Baloo Bhaijaan 2"', '800 40px "Baloo Bhaijaan 2"', '400 40px Amiri'].map((f) => document.fonts.load(f, 'شهادة abc'))).catch(() => {})
      const svg = holder.current?.querySelector('svg')
      const img = svg ? new Image() : null
      if (svg && img) {
        img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svg))
        await img.decode().catch(() => {})
      }
      if (live && canvas.current) {
        drawn.current = { ...spec, avatar: img?.naturalWidth ? img : null }
        draw(canvas.current, drawn.current)
      }
    }
    run()
    return () => {
      live = false
    }
  }, [cert, shown, teacher, hijri, greg, theme, lang, learner.avatar])

  const save = async () => {
    const { error } = await supabase.from('certificate_names').upsert({ learner_id: learner.id, name: shown, updated_at: new Date().toISOString() })
    setMsg(error ? 'error' : 'saved')
    if (!error) onSaved?.()
  }

  const share = async (send: boolean) => {
    if (!canvas.current || !drawn.current || busy) return
    setBusy(true)
    setFailed(false)
    try {
      const pdf = format === 'pdf'
      const blob = await (pdf ? certPdf(drawn.current) : toBlob(canvas.current, 'image/png'))
      if (!blob) return setFailed(true)
      const file = new File([blob], `murtaqi-${cert.id}-A4.${pdf ? 'pdf' : 'png'}`, { type: blob.type })
      if (send && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] }).catch(() => {})
        return
      }
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = file.name
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 5000)
    } catch {
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-3">
      <span ref={holder} className="hidden">
        <Avatar id={learnerAvatar(learner)} size={272} />
      </span>
      <canvas ref={canvas} width={W} height={H} role="img" aria-label={`${shown} · ${certTitle(cert, lang)}`} className="w-full rounded-2xl shadow-lg" />

      {/* اختيار الثيم (ألوان متناسقة جاهزة) */}
      <div>
        <span className="mb-1.5 block text-sm font-semibold text-slate-700">🎨 {t('certTheme')}</span>
        <div className="flex flex-wrap gap-1.5">
          {THEMES.map((th) => {
            const on = th.id === theme.id
            return (
              <button
                key={th.id}
                type="button"
                aria-pressed={on}
                onClick={() => setThemeId(th.id)}
                className={`flex shrink-0 items-center gap-1.5 rounded-full border-2 px-2.5 py-1 text-xs font-bold transition ${
                  on ? 'border-indigo-600 bg-indigo-50 text-indigo-900' : 'border-slate-200 bg-white text-slate-600'
                }`}
              >
                <span className="h-4 w-4 rounded-full border border-black/15" style={{ background: th.swatch }} />
                <span>{th[lang]}</span>
              </button>
            )
          })}
        </div>
      </div>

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

      {/* تعديل التاريخ الهجري والميلادي */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-slate-600">{t('certHijri')}</span>
          <input
            value={hijri}
            maxLength={40}
            onChange={(e) => setHijri(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3 py-1.5 text-sm outline-none focus:border-indigo-400"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-slate-600">{t('certGregorian')}</span>
          <input
            value={greg}
            maxLength={40}
            onChange={(e) => setGreg(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3 py-1.5 text-sm outline-none focus:border-indigo-400"
          />
        </label>
      </div>

      {/* نوع الملف: صورة أو PDF، للمشاركة وللتنزيل */}
      <div role="group" aria-label={t('certFormat')}>
        <span className="mb-1.5 block text-sm font-semibold text-slate-700">{t('certFormat')}</span>
        <div className="grid grid-cols-2 gap-2">
          {(['image', 'pdf'] as const).map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={format === f}
              disabled={busy}
              onClick={() => setFormat(f)}
              className={`rounded-xl border-2 px-3 py-2 text-center transition ${
                format === f ? 'border-indigo-600 bg-indigo-50 text-indigo-900' : 'border-slate-200 bg-white text-slate-600'
              }`}
            >
              <span className="block text-sm font-bold">{f === 'pdf' ? '📄 PDF' : `🖼️ ${t('certImage')}`}</span>
              <span className="block text-xs opacity-75">{t(f === 'pdf' ? 'certPdfHint' : 'certImageHint')}</span>
            </button>
          ))}
        </div>
      </div>

      {failed && <p role="alert" className="text-sm text-rose-600">{t('error')}</p>}

      <div className="flex gap-2">
        <Btn className="flex-1 !py-3" disabled={busy} onClick={() => share(true)}>
          📤 {t('share')}
        </Btn>
        <Btn variant="soft" className="flex-1 !py-3" disabled={busy} onClick={() => share(false)}>
          {busy ? '⏳' : '⬇️'} {t('download')} {format === 'pdf' ? 'PDF' : t('certImage')}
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
