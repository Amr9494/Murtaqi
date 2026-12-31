// صور الكبار (15 وطالع): طبيعة وحيوانات ورموز بس. من غير أي صور بشر (طلب عبد الله)
import type { ReactNode } from 'react'

export type Draw = (c: string, skin: string) => ReactNode
export type Arch = { ar: string; en: string; human?: boolean; draw: Draw }

export function shade(hex: string, amt: number) {
  const n = parseInt(hex.slice(1), 16)
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v + amt)))
  const r = c((n >> 16) & 255)
  const g = c((n >> 8) & 255)
  const b = c(n & 255)
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`
}

const INK = '#1f2937'
const GOLD = '#e0b354'

// رمز جوه ميدالية بلون الطالب
const Medal = ({ c, children }: { c: string; children: ReactNode }) => (
  <>
    <circle cx={50} cy={50} r={48} fill={shade(c, -70)} />
    <circle cx={50} cy={50} r={42.5} fill="none" stroke={GOLD} strokeWidth={1.6} />
    {children}
  </>
)

export const GROWN: Record<string, Arch> = {
  gFalcon: {
    ar: 'الصقر', en: 'Falcon',
    draw: (c) => (
      <Medal c={c}>
        <path d="M28 86 C24 60 27 34 46 25 C60 19 74 28 76 42 C70 40 66 42 64 47 C62 60 72 70 72 86 Q50 96 28 86Z" fill="#8a6442" />
        <path d="M42 86 C40 70 46 58 56 50 C60 47 63 46 64 47 C62 60 72 70 72 86 Q58 93 42 90Z" fill="#f3e3c7" />
        <path d="M50 64 L53 68 L56 64 M58 72 L61 76 L64 72 M48 76 L51 80 L54 76" stroke="#8a6442" strokeWidth={2} fill="none" strokeLinecap="round" />
        <path d="M64 36 C74 34 81 40 78 51 C75 47 70 46 65 47Z" fill={GOLD} />
        <path d="M78 51 C80 46 79 41 75 38 L72 44Z" fill={INK} />
        <circle cx={58} cy={36} r={4.4} fill={GOLD} />
        <circle cx={58.6} cy={36} r={2.6} fill={INK} />
        <path d="M50 32 Q58 28 66 34" stroke="#553a24" strokeWidth={2.6} fill="none" strokeLinecap="round" />
        <path d="M57 42 Q56 48 59 52" stroke="#553a24" strokeWidth={3} fill="none" strokeLinecap="round" />
      </Medal>
    )
  },
  gHorse: {
    ar: 'الحصان', en: 'Horse',
    draw: (c) => (
      <Medal c={c}>
        <path d="M24 84 C24 58 32 34 52 24 L55 15 L61 25 C68 32 74 46 80 56 C82 61 78 67 72 66 C66 65 62 60 57 59 C56 70 62 78 66 85 Q46 96 24 84Z" fill="#e9dcc8" />
        <path d="M52 22 C34 27 20 48 22 80 C27 76 27 70 29 66 C30 68 31 69 33 70 C32 62 34 56 37 52 C38 54 40 55 42 55 C41 47 45 38 54 32Z" fill="#6b4a30" />
        <ellipse cx={60} cy={40} rx={2.2} ry={2.8} fill={INK} />
        <circle cx={75} cy={59} r={1.6} fill={INK} />
        <path d="M57 59 Q63 52 64 44" stroke="#c4ae8f" strokeWidth={2} fill="none" strokeLinecap="round" />
      </Medal>
    )
  },
  gMountain: {
    ar: 'الجبل', en: 'Mountain',
    draw: (c) => (
      <Medal c={c}>
        <circle cx={64} cy={33} r={8} fill={GOLD} />
        <path d="M12 72 L42 28 L58 52 L66 42 L88 72 Q74 91 50 91 Q26 91 12 72Z" fill="#94a3b8" />
        <path d="M42 28 L58 52 L66 42 L88 72 Q74 91 50 91 L46 60Z" fill="#64748b" />
        <path d="M42 28 L31 44 L38 42 L43 47 L47 41 L52 43Z" fill="#fff" />
        <path d="M14 74 Q34 64 52 74 T86 74 Q74 91 50 91 Q28 91 14 74Z" fill={shade(c, -30)} />
      </Medal>
    )
  },
  gPalm: {
    ar: 'النخلة', en: 'Palm tree',
    draw: (c) => (
      <Medal c={c}>
        <path d="M17 76 Q50 64 83 76 Q70 91 50 91 Q30 91 17 76Z" fill="#d9b77e" />
        <path d="M47 76 Q50 56 48 40 L53 40 Q55 58 55 76Z" fill="#8a6442" />
        <g fill="#4ade80">
          <path d="M50 41 C40 28 26 28 20 40 C32 36 40 38 50 41Z" />
          <path d="M50 41 C60 28 74 28 80 40 C68 36 60 38 50 41Z" />
          <path d="M50 41 C36 38 26 46 26 58 C34 48 42 44 50 41Z" />
          <path d="M50 41 C64 38 74 46 74 58 C66 48 58 44 50 41Z" />
          <path d="M50 41 C40 30 42 18 50 14 C58 18 60 30 50 41Z" />
        </g>
        <circle cx={46} cy={45} r={3} fill="#b45309" />
        <circle cx={55} cy={46} r={3} fill="#b45309" />
      </Medal>
    )
  },
  gLantern: {
    ar: 'القنديل', en: 'Lantern',
    draw: (c) => (
      <Medal c={c}>
        <circle cx={50} cy={54} r={27} fill="#fde68a" opacity={0.2} />
        <circle cx={50} cy={17} r={4} fill="none" stroke={GOLD} strokeWidth={2.4} />
        <path d="M36 36 Q38 24 50 21 Q62 24 64 36Z" fill={GOLD} />
        <path d="M34 38 L66 38 L62 72 L38 72Z" fill="#fff7d6" />
        <path d="M50 45 C57 53 56 63 50 64 C44 63 43 53 50 45Z" fill="#f59e0b" />
        <path d="M34 38 L66 38 L62 72 L38 72Z M45 38 L46 72 M55 38 L54 72" stroke={GOLD} strokeWidth={2.4} fill="none" strokeLinejoin="round" />
        <path d="M34 72 L66 72 L62 80 L38 80Z" fill={GOLD} />
      </Medal>
    )
  },
  gStar: {
    ar: 'زخرفة', en: 'Geometric star',
    draw: (c) => (
      <Medal c={c}>
        <g fill={shade(c, 20)} stroke={GOLD} strokeWidth={2.4} strokeLinejoin="round">
          <rect x={26} y={26} width={48} height={48} />
          <rect x={26} y={26} width={48} height={48} transform="rotate(45 50 50)" />
        </g>
        <g fill="none" stroke={GOLD} strokeWidth={1.8}>
          <rect x={36} y={36} width={28} height={28} />
          <rect x={36} y={36} width={28} height={28} transform="rotate(45 50 50)" />
        </g>
        <circle cx={50} cy={50} r={7} fill={GOLD} />
      </Medal>
    )
  },
  gSun: {
    ar: 'الشمس', en: 'Sun',
    draw: (c) => (
      <Medal c={c}>
        {Array.from({ length: 12 }, (_, i) => (
          <path key={i} d={i % 2 ? 'M46 27 L50 17 L54 27Z' : 'M45 28 L50 12 L55 28Z'} fill="#f59e0b" transform={`rotate(${i * 30} 50 50)`} />
        ))}
        <circle cx={50} cy={50} r={20} fill="#fcd34d" />
        <circle cx={50} cy={50} r={14.5} fill="#fde68a" />
      </Medal>
    )
  },
  gMoon: {
    ar: 'القمر', en: 'Moon',
    draw: (c) => (
      <Medal c={c}>
        <path d="M59 20 A31 31 0 1 0 78 65 A26 26 0 1 1 59 20Z" fill="#fde68a" />
        <path d="M68 33 L70.4 39.6 L77 42 L70.4 44.4 L68 51 L65.6 44.4 L59 42 L65.6 39.6Z" fill="#fff" />
        <circle cx={80} cy={56} r={1.8} fill="#fff" />
        <circle cx={60} cy={57} r={1.6} fill="#fff" />
        <circle cx={74} cy={25} r={1.6} fill="#fff" />
      </Medal>
    )
  },
  gSea: {
    ar: 'البحر', en: 'Sea',
    draw: (c) => (
      <Medal c={c}>
        <circle cx={50} cy={43} r={15} fill="#fcd34d" />
        <path d="M9.5 52 Q17 45 24 52 T38 52 T52 52 T66 52 T80 52 T90.5 52 Q88 91 50 91 Q12 91 9.5 52Z" fill="#7dd3fc" />
        <path d="M11 64 Q18 57 25 64 T39 64 T53 64 T67 64 T81 64 L88.5 64 Q82 91 50 91 Q18 91 11 64Z" fill="#38bdf8" />
        <path d="M17 76 Q24 69 31 76 T45 76 T59 76 T73 76 L82 76 Q70 91 50 91 Q30 91 17 76Z" fill="#0284c7" />
      </Medal>
    )
  },
  gShip: {
    ar: 'السفينة', en: 'Ship',
    draw: (c) => (
      <Medal c={c}>
        <path d="M49 17 L49 64" stroke="#8a6442" strokeWidth={3} strokeLinecap="round" />
        <path d="M46 22 Q43 44 23 57 L46 57Z" fill="#fff7e6" />
        <path d="M53 22 Q76 36 76 57 L53 57Z" fill="#f3e3c7" />
        <path d="M20 62 L80 62 Q76 76 66 78 L34 78 Q24 76 20 62Z" fill="#8a6442" />
        <path d="M20 62 L80 62 L79 66 L21 66Z" fill={GOLD} />
        <path d="M15 75 Q22 69 29 75 T43 75 T57 75 T71 75 T85 75 Q72 91 50 91 Q28 91 15 75Z" fill="#38bdf8" />
      </Medal>
    )
  },
  gTree: {
    ar: 'الشجرة', en: 'Tree',
    draw: (c) => (
      <Medal c={c}>
        <path d="M20 80 Q50 70 80 80 Q68 91 50 91 Q32 91 20 80Z" fill="#65a30d" />
        <path d="M45 80 Q48 66 46 52 L54 52 Q52 66 56 80Z" fill="#8a6442" />
        <path d="M49 62 L36 50 M51 60 L63 48" stroke="#8a6442" strokeWidth={3} strokeLinecap="round" />
        <g fill="#16a34a">
          <circle cx={33} cy={46} r={12} />
          <circle cx={67} cy={45} r={12} />
          <circle cx={50} cy={48} r={12} />
        </g>
        <g fill="#4ade80">
          <circle cx={41} cy={33} r={12} />
          <circle cx={59} cy={33} r={12} />
          <circle cx={50} cy={26} r={10} />
        </g>
      </Medal>
    )
  },
  gRose: {
    ar: 'الوردة', en: 'Rose',
    draw: (c) => (
      <Medal c={c}>
        <path d="M50 54 Q52 72 48 88" stroke="#16a34a" strokeWidth={3.4} fill="none" strokeLinecap="round" />
        <path d="M50 74 C58 60 70 62 74 65 C70 76 60 80 50 74Z M50 80 C42 68 32 69 27 72 C31 82 41 86 50 80Z" fill="#4ade80" />
        <path d="M28 34 C28 52 38 60 50 60 C62 60 72 52 72 34 C66 32 62 34 60 37 C58 28 54 22 50 18 C46 22 42 28 40 37 C38 34 34 32 28 34Z" fill="#fb7185" />
        <path d="M40 37 C40 48 45 54 50 60 C55 54 60 48 60 37 C56 32 53 30 50 27 C47 30 44 32 40 37Z" fill="#e11d48" />
        <path d="M45 40 Q50 34 55 40 Q54 47 50 50 Q46 47 45 40Z" fill="#fda4af" />
      </Medal>
    )
  },
  gFall: {
    ar: 'الشلال', en: 'Waterfall',
    draw: (c) => (
      <Medal c={c}>
        <path d="M11 38 Q18 28 38 30 L38 78 L16 74 Q8 56 11 38Z M89 38 Q82 28 62 30 L62 78 L84 74 Q92 56 89 38Z" fill="#64748b" />
        <path d="M11 38 Q18 28 38 30 L38 38 Q22 36 10 46Z M89 38 Q82 28 62 30 L62 38 Q78 36 90 46Z" fill="#4ade80" />
        <path d="M38 31 Q50 26 62 31 L62 78 L38 78Z" fill="#7dd3fc" />
        <path d="M44 34 L44 70 M50 38 L50 76 M56 33 L56 68" stroke="#fff" strokeWidth={2.4} strokeLinecap="round" />
        <path d="M15 74 Q30 68 50 74 T85 74 Q72 91 50 91 Q28 91 15 74Z" fill="#0284c7" />
        <g fill="#fff">
          <circle cx={38} cy={76} r={4.5} />
          <circle cx={46} cy={78} r={5} />
          <circle cx={55} cy={78} r={5} />
          <circle cx={62} cy={76} r={4.5} />
        </g>
      </Medal>
    )
  },
  gDesert: {
    ar: 'الصحراء', en: 'Desert',
    draw: (c) => (
      <Medal c={c}>
        <circle cx={35} cy={35} r={9} fill="#fcd34d" />
        <path d="M9 60 Q32 40 56 58 Q74 46 91 58 Q88 91 50 91 Q12 91 9 60Z" fill="#e8b96a" />
        <path d="M9 60 Q32 40 56 58 Q40 60 30 74 Q18 72 9 60Z" fill="#d19a48" />
        <path d="M13 72 Q40 60 60 74 Q76 64 88 70 Q78 91 50 91 Q24 91 13 72Z" fill="#f3d08f" />
        <path d="M71 62 L71 44 M71 55 Q64 55 64 48 M71 52 Q78 52 78 45" stroke="#15803d" strokeWidth={4.4} fill="none" strokeLinecap="round" />
      </Medal>
    )
  },
  gCompass: {
    ar: 'البوصلة', en: 'Compass',
    draw: (c) => (
      <Medal c={c}>
        <circle cx={50} cy={50} r={32} fill="#fff7e6" stroke={GOLD} strokeWidth={4} />
        <path d="M50 22 L50 27 M50 73 L50 78 M22 50 L27 50 M73 50 L78 50" stroke={INK} strokeWidth={2.4} strokeLinecap="round" />
        <path d="M66 32 L55 55 L45 45Z" fill="#dc2626" />
        <path d="M34 68 L45 45 L55 55Z" fill="#475569" />
        <circle cx={50} cy={50} r={3.4} fill={GOLD} />
      </Medal>
    )
  }
}
