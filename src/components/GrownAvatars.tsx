// صور الكبار (15 وطالع): نفس فكرة الشخصيات، بملامح هادية من غير خدود وعيون كرتون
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
const HAIR = '#2b1f18'
const GOLD = '#e0b354'

const Shoulders = ({ color }: { color: string }) => <path d="M10 100 C12 84 28 77 42 74 L58 74 C72 77 88 84 90 100Z" fill={color} />
const Head = ({ skin }: { skin: string }) => (
  <>
    <path d="M42 62 L58 62 L59 77 Q50 84 41 77Z" fill={skin} />
    <path d="M42 66 Q50 74 58 66 L58.5 71 Q50 78 41.5 71Z" fill="#000" opacity={0.12} />
    <ellipse cx={50} cy={47} rx={17} ry={21} fill={skin} />
  </>
)
const Brows = ({ y = 41 }: { y?: number }) => <path d={`M38.5 ${y + 1} Q42.5 ${y - 1.5} 46.5 ${y + 0.5} M53.5 ${y + 0.5} Q57.5 ${y - 1.5} 61.5 ${y + 1}`} stroke={HAIR} strokeWidth={1.8} fill="none" strokeLinecap="round" />
const Eyes = ({ y = 46 }: { y?: number }) => (
  <g fill={INK}>
    <ellipse cx={42.5} cy={y} rx={1.9} ry={2.1} />
    <ellipse cx={57.5} cy={y} rx={1.9} ry={2.1} />
  </g>
)
const Nose = () => <path d="M50 47 L48.5 53 Q50 54.2 51.5 53.5" stroke="#000" strokeOpacity={0.28} strokeWidth={1.5} fill="none" strokeLinecap="round" />
const Mouth = ({ y = 59 }: { y?: number }) => <path d={`M45 ${y} Q50 ${y + 3} 55 ${y}`} stroke="#7a3b2e" strokeWidth={1.8} fill="none" strokeLinecap="round" />
const Face = () => (
  <>
    <Brows />
    <Eyes />
    <Nose />
    <Mouth />
  </>
)
const Beard = ({ color = HAIR }: { color?: string }) => <path d="M33 46 C34 53 38 55 43 54.5 Q50 52.5 57 54.5 C62 55 66 53 67 46 C68.5 62 61 73 50 73 C39 73 31.5 62 33 46Z M44.5 58 Q50 56 55.5 58 Q50 63.5 44.5 58Z" fill={color} fillRule="evenodd" />
const ShortHair = ({ color = HAIR }: { color?: string }) => <path d="M32.5 46 C29 27 40 21 51 21 C63 21 70 29 67.5 46 C66 40 65 36 61 33.5 C53 36 42 35 38 33 C35 36 34 40 32.5 46Z" fill={color} />
const Glasses = () => (
  <g fill="none" stroke={INK} strokeWidth={1.8}>
    <rect x={36} y={41.5} width={12} height={9.5} rx={3.5} />
    <rect x={52} y={41.5} width={12} height={9.5} rx={3.5} />
    <path d="M48 45 Q50 43.5 52 45" />
  </g>
)
// حجاب: قماش حوالين الوش، و inner لون الطبقة اللي تحته
const Scarf = ({ c }: { c: string }) => (
  <>
    <path d="M50 17 C31 17 27 33 28 50 C28.5 62 25 72 18 82 Q50 97 82 82 C75 72 71.5 62 72 50 C73 33 69 17 50 17Z" fill={c} />
    <path d="M34 68 Q50 86 74 72 M30 77 Q52 93 79 79" stroke={shade(c, -30)} strokeWidth={2} fill="none" strokeLinecap="round" />
  </>
)
const VeilFace = ({ skin }: { skin: string }) => (
  <>
    <ellipse cx={50} cy={47.5} rx={15} ry={18.5} fill={skin} />
    <Face />
  </>
)
// رمز جوه ميدالية بلون الطالب
const Medal = ({ c, children }: { c: string; children: ReactNode }) => (
  <>
    <circle cx={50} cy={50} r={48} fill={shade(c, -70)} />
    <circle cx={50} cy={50} r={42.5} fill="none" stroke={GOLD} strokeWidth={1.6} />
    {children}
  </>
)

export const GROWN: Record<string, Arch> = {
  gBeard: {
    ar: 'رجل بلحية', en: 'Bearded man', human: true,
    draw: (c, s) => (
      <>
        <Shoulders color={c} />
        <Head skin={s} />
        <path d="M41 75 L50 84 L59 75 L63 79 L52 93 L50 88 L48 93 L37 79Z" fill={shade(c, -40)} />
        <ShortHair />
        <Beard />
        <Brows />
        <Eyes />
        <Nose />
      </>
    )
  },
  gKufi: {
    ar: 'رجل بطاقية', en: 'Man in a kufi', human: true,
    draw: (c, s) => (
      <>
        <Shoulders color="#f1f5f9" />
        <Head skin={s} />
        <path d="M41 75 Q50 83 59 75 L60 79 Q50 88 40 79Z" fill={c} />
        <path d="M50 85 L50 100" stroke={c} strokeWidth={2.4} />
        <Beard />
        <Brows />
        <Eyes />
        <Nose />
        <path d="M32.5 38 C31 22 40 17 50 17 C60 17 69 22 67.5 38 Q50 31 32.5 38Z" fill={c} />
        <path d="M32.5 38 Q50 31 67.5 38 L67.3 33 Q50 26 32.7 33Z" fill={shade(c, -40)} />
      </>
    )
  },
  gGhutra: {
    ar: 'رجل بغترة', en: 'Man in a ghutra', human: true,
    draw: (c, s) => (
      <>
        <Shoulders color={shade(c, -40)} />
        <path d="M50 15 C31 15 28 30 28 46 C28 62 24 76 19 88 L38 92 L42 70 L58 70 L62 92 L81 88 C76 76 72 62 72 46 C72 30 69 15 50 15Z" fill="#f8fafc" />
        <Head skin={s} />
        <Beard />
        <Brows />
        <Eyes />
        <Nose />
        <path d="M30 42 C30 22 38 16 50 16 C62 16 70 22 70 42 Q66 34 50 33 Q34 34 30 42Z" fill="#f8fafc" />
        <path d="M30 36 Q50 22 70 36 M30.5 32 Q50 18 69.5 32" stroke={INK} strokeWidth={2.8} fill="none" />
      </>
    )
  },
  gTurban: {
    ar: 'رجل بعمامة', en: 'Man in a turban', human: true,
    draw: (c, s) => (
      <>
        <Shoulders color={shade(c, -40)} />
        <path d="M42 74 L50 100 L58 74Z" fill="#f8fafc" />
        <Head skin={s} />
        <Beard color="#6b7280" />
        <Brows />
        <Eyes />
        <Nose />
        <path d="M29 38 C25 20 40 12 50 12 C60 12 75 20 71 38 Q50 27 29 38Z" fill="#f8fafc" />
        <path d="M30 34 Q46 28 64 16 M34 37 Q56 28 70 25 M29 28 Q40 25 52 13" stroke="#cbd5e1" strokeWidth={2} fill="none" strokeLinecap="round" />
        <path d="M44 17 Q50 9 56 17Z" fill={c} />
      </>
    )
  },
  gSuit: {
    ar: 'رجل بنظارة', en: 'Man with glasses', human: true,
    draw: (c, s) => (
      <>
        <Shoulders color={INK} />
        <path d="M40 75 L50 100 L60 75Z" fill="#f8fafc" />
        <Head skin={s} />
        <path d="M47 81 L53 81 L52 86 L55 100 L45 100 L48 86Z" fill={c} />
        <ShortHair />
        <Face />
        <Glasses />
      </>
    )
  },
  gHijab: {
    ar: 'سيدة بحجاب', en: 'Woman in a hijab', human: true,
    draw: (c, s) => (
      <>
        <Shoulders color={shade(c, -50)} />
        <Scarf c={c} />
        <VeilFace skin={s} />
      </>
    )
  },
  gHijabGlasses: {
    ar: 'سيدة بنظارة', en: 'Woman with glasses', human: true,
    draw: (c, s) => (
      <>
        <Shoulders color="#475569" />
        <Scarf c={c} />
        <path d="M34 44 C34 30 41 27 50 27 C59 27 66 30 66 44 Q62 31 50 31 Q38 31 34 44Z" fill={shade(c, -40)} />
        <VeilFace skin={s} />
        <Glasses />
      </>
    )
  },
  gKhimar: {
    ar: 'سيدة بخمار', en: 'Woman in a khimar', human: true,
    draw: (c, s) => (
      <>
        <path d="M50 15 C28 15 27 36 26 52 C25 70 14 84 10 100 L90 100 C86 84 75 70 74 52 C73 36 72 15 50 15Z" fill={shade(c, -40)} />
        <path d="M36 72 Q34 88 28 100 M64 72 Q66 88 72 100 M50 78 L50 100" stroke={shade(c, -70)} strokeWidth={2} fill="none" strokeLinecap="round" />
        <VeilFace skin={s} />
      </>
    )
  },
  gNiqab: {
    ar: 'سيدة بنقاب', en: 'Woman in a niqab', human: true,
    draw: (c, s) => (
      <>
        <path d="M50 15 C28 15 27 36 26 52 C25 70 14 84 10 100 L90 100 C86 84 75 70 74 52 C73 36 72 15 50 15Z" fill={INK} />
        <path d="M34 50 L66 50 L70 88 Q50 96 30 88Z" fill="#374151" />
        <path d="M34 42 Q50 34 66 42 L66 50 Q50 54 34 50Z" fill={s} />
        <Eyes />
        <path d="M38.5 41.5 Q42.5 39.5 46.5 41 M53.5 41 Q57.5 39.5 61.5 41.5" stroke={HAIR} strokeWidth={1.6} fill="none" strokeLinecap="round" />
        <path d="M30 34 Q50 22 70 34" stroke={c} strokeWidth={2.4} fill="none" />
      </>
    )
  },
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
  }
}
