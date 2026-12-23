// شخصيات أصلية مرسومة بالكود (SVG) — مافيهاش أي حقوق ملكية لشخصيات معروفة
// الـ id بالشكل ده: "archetype-colorIndex-skinIndex"  مثال: "hero-2-1"
import type { ReactNode } from 'react'

export const COLORS = ['#ef4444', '#3b82f6', '#22c55e', '#a855f7', '#f59e0b', '#ec4899', '#14b8a6', '#f97316']
const BGS = ['#fee2e2', '#dbeafe', '#dcfce7', '#f3e8ff', '#fef3c7', '#fce7f3', '#ccfbf1', '#ffedd5']
export const SKINS = ['#ffdbb4', '#f1c27d', '#e0ac69', '#c68642', '#8d5524']
const DARK = '#1f2937'
const HAIR = '#3b2a20'

function shade(hex: string, amt: number) {
  const n = parseInt(hex.slice(1), 16)
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v + amt)))
  const r = c((n >> 16) & 255)
  const g = c((n >> 8) & 255)
  const b = c(n & 255)
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`
}

const starPts = (cx: number, cy: number, r: number) =>
  Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI / 5) * i - Math.PI / 2
    const rr = i % 2 ? r * 0.45 : r
    return `${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`
  }).join(' ')

// ---------- أجزاء مشتركة ----------
const Eyes = ({ y = 50, dx = 8, r = 3.2, color = DARK }: { y?: number; dx?: number; r?: number; color?: string }) => (
  <g>
    <circle cx={50 - dx} cy={y} r={r} fill={color} />
    <circle cx={50 + dx} cy={y} r={r} fill={color} />
    <circle cx={50 - dx + r * 0.35} cy={y - r * 0.35} r={r * 0.35} fill="#fff" />
    <circle cx={50 + dx + r * 0.35} cy={y - r * 0.35} r={r * 0.35} fill="#fff" />
  </g>
)
const Smile = ({ y = 59, w = 7, color = DARK }: { y?: number; w?: number; color?: string }) => (
  <path d={`M${50 - w} ${y} Q50 ${y + w * 0.9} ${50 + w} ${y}`} stroke={color} strokeWidth={2.4} fill="none" strokeLinecap="round" />
)
const Cheeks = ({ y = 57, dx = 13 }: { y?: number; dx?: number }) => (
  <g fill="#fb7185" opacity={0.35}>
    <circle cx={50 - dx} cy={y} r={3.5} />
    <circle cx={50 + dx} cy={y} r={3.5} />
  </g>
)
const Body = ({ color }: { color: string }) => <path d="M14 100 C16 80 32 72 50 72 C68 72 84 80 86 100Z" fill={color} />
const Head = ({ skin }: { skin: string }) => <circle cx={50} cy={48} r={21} fill={skin} />
const Face = () => (
  <>
    <Eyes />
    <Smile />
    <Cheeks />
  </>
)
const Hair = ({ color = HAIR }: { color?: string }) => (
  <path d="M29 47 C28 29 39 25 50 25 C62 25 72 30 71 47 C67 37 58 34 50 35 C42 34 33 38 29 47Z" fill={color} />
)

type Draw = (c: string, skin: string) => ReactNode

// ---------- الشخصيات ----------
const ARCH: Record<string, { ar: string; en: string; human?: boolean; draw: Draw }> = {
  hero: {
    ar: 'البطل الخارق', en: 'Super hero', human: true,
    draw: (c, s) => (
      <>
        <path d="M24 100 L32 70 L68 70 L76 100Z" fill={shade(c, -50)} />
        <Body color={c} />
        <polygon points={starPts(50, 88, 8)} fill="#fde047" />
        <Head skin={s} />
        <Hair />
        <rect x={31} y={43} width={38} height={13} rx={6.5} fill={shade(c, -30)} />
        <circle cx={42} cy={50} r={4.2} fill="#fff" />
        <circle cx={58} cy={50} r={4.2} fill="#fff" />
        <circle cx={42.5} cy={50} r={2.2} fill={DARK} />
        <circle cx={58.5} cy={50} r={2.2} fill={DARK} />
        <Smile />
      </>
    )
  },
  football: {
    ar: 'لاعب الكورة', en: 'Football star', human: true,
    draw: (c, s) => (
      <>
        <Body color={c} />
        <path d="M38 74 L38 100 M62 74 L62 100" stroke="#fff" strokeWidth={4} opacity={0.6} />
        <text x={50} y={96} textAnchor="middle" fontSize={15} fontWeight={800} fill="#fff" fontFamily="sans-serif">10</text>
        <Head skin={s} />
        <Hair />
        <path d="M29 41 Q50 33 71 41" stroke="#fff" strokeWidth={4} fill="none" />
        <Face />
        <g transform="translate(84 84)">
          <circle r={10} fill="#fff" stroke={DARK} strokeWidth={1.2} />
          <polygon points="0,-4 3.8,-1.2 2.4,3.2 -2.4,3.2 -3.8,-1.2" fill={DARK} />
        </g>
      </>
    )
  },
  astronaut: {
    ar: 'رائد الفضاء', en: 'Astronaut', human: true,
    draw: (c, s) => (
      <>
        <Body color="#e5e7eb" />
        <rect x={42} y={82} width={16} height={10} rx={2} fill={c} />
        <circle cx={46} cy={87} r={1.8} fill="#fff" />
        <circle cx={54} cy={87} r={1.8} fill="#fde047" />
        <Head skin={s} />
        <Face />
        <circle cx={50} cy={48} r={29} fill="#bae6fd" fillOpacity={0.3} stroke="#e5e7eb" strokeWidth={5} />
        <path d="M33 36 Q38 27 47 25" stroke="#fff" strokeWidth={3} fill="none" strokeLinecap="round" opacity={0.9} />
        <line x1={70} y1={24} x2={76} y2={14} stroke="#9ca3af" strokeWidth={2} />
        <circle cx={77} cy={13} r={3.5} fill={c} />
      </>
    )
  },
  ninja: {
    ar: 'النينجا', en: 'Ninja', human: true,
    draw: (c, s) => (
      <>
        <Body color={shade(c, -40)} />
        <path d="M70 40 Q84 36 88 46 M70 44 Q82 46 84 56" stroke={shade(c, -40)} strokeWidth={4} fill="none" strokeLinecap="round" />
        <circle cx={50} cy={48} r={22} fill={shade(c, -40)} />
        <rect x={31} y={42} width={38} height={14} rx={7} fill={s} />
        <Eyes y={49} r={3} />
        <path d="M38 41 L46 44 M62 41 L54 44" stroke={DARK} strokeWidth={2} strokeLinecap="round" />
      </>
    )
  },
  knight: {
    ar: 'الفارس', en: 'Knight', human: true,
    draw: (c, s) => (
      <>
        <Body color="#cbd5e1" />
        <path d="M38 74 L62 74 L60 100 L40 100Z" fill={c} />
        <polygon points={starPts(50, 88, 6)} fill="#fde047" />
        <Head skin={s} />
        <Face />
        <path d="M26 50 C25 22 75 22 74 50 L68 50 C66 37 34 37 32 50Z" fill="#94a3b8" />
        <rect x={47} y={22} width={6} height={18} fill="#94a3b8" />
        <path d="M50 24 C52 12 64 8 70 12 C62 14 56 18 54 26Z" fill={c} />
      </>
    )
  },
  explorer: {
    ar: 'المستكشف', en: 'Explorer', human: true,
    draw: (c, s) => (
      <>
        <Body color="#a3825a" />
        <path d="M36 74 Q50 84 64 74 L60 80 Q50 88 40 80Z" fill={c} />
        <Head skin={s} />
        <Hair />
        <Face />
        <ellipse cx={50} cy={33} rx={31} ry={6} fill="#d6b98c" />
        <path d="M34 33 C34 16 66 16 66 33Z" fill="#d6b98c" />
        <rect x={34} y={27} width={32} height={5} fill={c} />
      </>
    )
  },
  pilot: {
    ar: 'الطيار', en: 'Pilot', human: true,
    draw: (c, s) => (
      <>
        <Body color="#7c4a2d" />
        <path d="M32 76 Q50 70 68 76 L72 86 Q60 80 50 82 Z" fill="#fff" />
        <Head skin={s} />
        <Face />
        <path d="M28 52 C26 24 74 24 72 52 L68 52 C67 40 33 40 32 52Z" fill="#8b5a3c" />
        <circle cx={41} cy={37} r={6} fill="#bae6fd" stroke={c} strokeWidth={3} />
        <circle cx={59} cy={37} r={6} fill="#bae6fd" stroke={c} strokeWidth={3} />
        <line x1={47} y1={37} x2={53} y2={37} stroke={c} strokeWidth={3} />
      </>
    )
  },
  scientist: {
    ar: 'العالِم', en: 'Scientist', human: true,
    draw: (c, s) => (
      <>
        <Body color="#f8fafc" />
        <path d="M42 72 L50 86 L58 72Z" fill={c} />
        <circle cx={34} cy={30} r={8} fill={c} />
        <circle cx={50} cy={25} r={9} fill={c} />
        <circle cx={66} cy={30} r={8} fill={c} />
        <Head skin={s} />
        <circle cx={42} cy={50} r={6} fill="none" stroke={DARK} strokeWidth={2} />
        <circle cx={58} cy={50} r={6} fill="none" stroke={DARK} strokeWidth={2} />
        <line x1={48} y1={50} x2={52} y2={50} stroke={DARK} strokeWidth={2} />
        <Eyes r={2.4} />
        <Smile />
        <rect x={64} y={84} width={6} height={12} rx={2} fill="#22c55e" />
      </>
    )
  },
  gamer: {
    ar: 'المبرمج الصغير', en: 'Little coder', human: true,
    draw: (c, s) => (
      <>
        <Body color={c} />
        <text x={50} y={94} textAnchor="middle" fontSize={11} fontWeight={800} fill="#fff" fontFamily="monospace">{'</>'}</text>
        <Head skin={s} />
        <Hair />
        <path d="M29 38 C30 22 70 22 71 38Z" fill={shade(c, -30)} />
        <path d="M50 36 L80 38 L71 42 Z" fill={shade(c, -30)} />
        <Face />
        <path d="M27 50 C27 30 73 30 73 50" stroke={DARK} strokeWidth={3} fill="none" />
        <rect x={23} y={46} width={8} height={12} rx={4} fill={DARK} />
        <rect x={69} y={46} width={8} height={12} rx={4} fill={DARK} />
      </>
    )
  },
  hijab: {
    ar: 'البطلة', en: 'Heroine', human: true,
    draw: (c, s) => (
      <>
        <Body color={shade(c, -25)} />
        <path d="M26 54 C26 26 74 26 74 54 L78 80 Q50 92 22 80Z" fill={c} />
        <circle cx={50} cy={50} r={17.5} fill={s} />
        <Eyes y={50} dx={7} />
        <Smile y={58} w={6} />
        <Cheeks y={56} dx={11} />
        <g transform="translate(68 34)">
          {[0, 72, 144, 216, 288].map((a) => (
            <circle key={a} cx={5 * Math.cos((a * Math.PI) / 180)} cy={5 * Math.sin((a * Math.PI) / 180)} r={3.5} fill="#fde047" />
          ))}
          <circle r={2.5} fill="#f97316" />
        </g>
      </>
    )
  },
  hijabHero: {
    ar: 'البطلة الخارقة', en: 'Super heroine', human: true,
    draw: (c, s) => (
      <>
        <path d="M22 100 L30 70 L70 70 L78 100Z" fill={shade(c, -55)} />
        <Body color={shade(c, -20)} />
        <polygon points={starPts(50, 90, 7)} fill="#fde047" />
        <path d="M26 54 C26 26 74 26 74 54 L74 74 Q50 82 26 74Z" fill={c} />
        <circle cx={50} cy={50} r={17.5} fill={s} />
        <Eyes y={50} dx={7} />
        <Smile y={58} w={6} />
        <path d="M30 36 Q50 28 70 36" stroke="#fde047" strokeWidth={3} fill="none" />
      </>
    )
  },
  graduate: {
    ar: 'الحافظ الصغير', en: 'Little hafiz', human: true,
    draw: (c, s) => (
      <>
        <Body color="#fff" />
        <path d="M40 74 L50 84 L60 74" stroke={c} strokeWidth={3} fill="none" />
        <rect x={38} y={84} width={24} height={14} rx={2} fill="#16a34a" />
        <line x1={50} y1={84} x2={50} y2={98} stroke="#fde047" strokeWidth={1.5} />
        <Head skin={s} />
        <path d="M29 42 C30 24 70 24 71 42 Q50 36 29 42Z" fill={c} />
        <Face />
      </>
    )
  },
  // ---------- حيوانات ----------
  cat: {
    ar: 'القطة', en: 'Cat',
    draw: (c) => (
      <>
        <Body color={c} />
        <polygon points="30,38 34,16 48,30" fill={c} />
        <polygon points="70,38 66,16 52,30" fill={c} />
        <polygon points="34,33 36,22 44,30" fill="#fda4af" />
        <polygon points="66,33 64,22 56,30" fill="#fda4af" />
        <circle cx={50} cy={48} r={22} fill={c} />
        <ellipse cx={50} cy={57} rx={10} ry={7} fill="#fff" opacity={0.8} />
        <Eyes y={47} />
        <polygon points="47,53 53,53 50,56.5" fill="#fb7185" />
        <path d="M50 57 Q47 61 44 59 M50 57 Q53 61 56 59" stroke={DARK} strokeWidth={1.6} fill="none" />
        <path d="M30 53 L40 54 M30 58 L40 57 M70 53 L60 54 M70 58 L60 57" stroke={DARK} strokeWidth={1.2} opacity={0.6} />
      </>
    )
  },
  fox: {
    ar: 'الثعلب', en: 'Fox',
    draw: (c) => (
      <>
        <Body color={c} />
        <path d="M40 74 Q50 90 60 74Z" fill="#fff" />
        <polygon points="28,40 30,12 48,30" fill={c} />
        <polygon points="72,40 70,12 52,30" fill={c} />
        <polygon points="32,34 32,20 42,30" fill={DARK} opacity={0.7} />
        <polygon points="68,34 68,20 58,30" fill={DARK} opacity={0.7} />
        <path d="M28 46 C28 28 72 28 72 46 C72 58 60 68 50 70 C40 68 28 58 28 46Z" fill={c} />
        <path d="M28 48 C36 52 44 56 50 70 C56 56 64 52 72 48 C70 60 60 70 50 70 C40 70 30 60 28 48Z" fill="#fff" />
        <Eyes y={46} />
        <circle cx={50} cy={62} r={3} fill={DARK} />
      </>
    )
  },
  owl: {
    ar: 'البومة', en: 'Owl',
    draw: (c) => (
      <>
        <ellipse cx={50} cy={64} rx={32} ry={34} fill={c} />
        <ellipse cx={50} cy={76} rx={18} ry={18} fill="#fff" opacity={0.5} />
        <polygon points="24,38 26,20 38,32" fill={c} />
        <polygon points="76,38 74,20 62,32" fill={c} />
        <circle cx={39} cy={47} r={11} fill="#fff" />
        <circle cx={61} cy={47} r={11} fill="#fff" />
        <circle cx={40} cy={47} r={5.5} fill={DARK} />
        <circle cx={60} cy={47} r={5.5} fill={DARK} />
        <circle cx={42} cy={45} r={1.8} fill="#fff" />
        <circle cx={62} cy={45} r={1.8} fill="#fff" />
        <polygon points="46,56 54,56 50,63" fill="#f59e0b" />
      </>
    )
  },
  lion: {
    ar: 'الأسد', en: 'Lion',
    draw: (c) => (
      <>
        <Body color="#f6c26b" />
        {Array.from({ length: 12 }, (_, i) => {
          const a = (i / 12) * Math.PI * 2
          return <circle key={i} cx={50 + 24 * Math.cos(a)} cy={48 + 24 * Math.sin(a)} r={10} fill={c} />
        })}
        <circle cx={50} cy={48} r={20} fill="#f6c26b" />
        <ellipse cx={50} cy={56} rx={9} ry={6} fill="#fde68a" />
        <Eyes y={45} />
        <polygon points="46,52 54,52 50,56" fill="#7c2d12" />
        <path d="M50 56 Q47 60 44 58 M50 56 Q53 60 56 58" stroke={DARK} strokeWidth={1.6} fill="none" />
      </>
    )
  },
  bear: {
    ar: 'الدبدوب', en: 'Teddy',
    draw: (c) => (
      <>
        <Body color={c} />
        <circle cx={31} cy={30} r={9} fill={c} />
        <circle cx={69} cy={30} r={9} fill={c} />
        <circle cx={31} cy={30} r={4.5} fill="#fda4af" />
        <circle cx={69} cy={30} r={4.5} fill="#fda4af" />
        <circle cx={50} cy={48} r={22} fill={c} />
        <ellipse cx={50} cy={57} rx={10} ry={8} fill="#fef3c7" />
        <Eyes y={46} />
        <ellipse cx={50} cy={54} rx={3.5} ry={2.5} fill={DARK} />
        <Smile y={59} w={4} />
      </>
    )
  },
  bunny: {
    ar: 'الأرنب', en: 'Bunny',
    draw: (c) => (
      <>
        <Body color={c} />
        <ellipse cx={40} cy={18} rx={6} ry={16} fill={c} />
        <ellipse cx={60} cy={18} rx={6} ry={16} fill={c} />
        <ellipse cx={40} cy={19} rx={3} ry={11} fill="#fda4af" />
        <ellipse cx={60} cy={19} rx={3} ry={11} fill="#fda4af" />
        <circle cx={50} cy={50} r={21} fill={c} />
        <Eyes y={48} />
        <ellipse cx={50} cy={55} rx={3} ry={2} fill="#fb7185" />
        <rect x={47} y={59} width={6} height={5} rx={1} fill="#fff" stroke={DARK} strokeWidth={0.8} />
        <Cheeks y={56} dx={12} />
      </>
    )
  },
  penguin: {
    ar: 'البطريق', en: 'Penguin',
    draw: (c) => (
      <>
        <ellipse cx={50} cy={66} rx={32} ry={34} fill="#1e293b" />
        <ellipse cx={50} cy={70} rx={20} ry={26} fill="#fff" />
        <circle cx={50} cy={44} r={21} fill="#1e293b" />
        <path d="M33 46 C33 34 67 34 67 46 C67 56 58 62 50 62 C42 62 33 56 33 46Z" fill="#fff" />
        <Eyes y={46} />
        <polygon points="45,52 55,52 50,58" fill="#f59e0b" />
        <path d="M30 66 Q50 76 70 66 L70 72 Q50 82 30 72Z" fill={c} />
      </>
    )
  },
  dino: {
    ar: 'الديناصور', en: 'Dino',
    draw: (c) => (
      <>
        <Body color={c} />
        {[30, 40, 50, 60, 70].map((x, i) => (
          <polygon key={x} points={`${x - 5},${32 - (i === 2 ? 2 : 0)} ${x},${20 - (i === 2 ? 4 : 0)} ${x + 5},${32 - (i === 2 ? 2 : 0)}`} fill={shade(c, -40)} />
        ))}
        <rect x={27} y={28} width={46} height={42} rx={20} fill={c} />
        <Eyes y={46} />
        <circle cx={44} cy={58} r={1.4} fill={DARK} />
        <circle cx={56} cy={58} r={1.4} fill={DARK} />
        <path d="M38 62 Q50 70 62 62" stroke={DARK} strokeWidth={2.2} fill="none" strokeLinecap="round" />
        <circle cx={36} cy={36} r={3} fill={shade(c, 40)} />
      </>
    )
  },
  dragon: {
    ar: 'التنين اللطيف', en: 'Friendly dragon',
    draw: (c) => (
      <>
        <path d="M18 70 L6 46 L26 58Z M82 70 L94 46 L74 58Z" fill={shade(c, -35)} />
        <Body color={c} />
        <path d="M42 76 L58 76 L56 100 L44 100Z" fill="#fde68a" />
        <path d="M34 34 L28 16 L42 30Z M66 34 L72 16 L58 30Z" fill="#fde68a" />
        <circle cx={50} cy={48} r={22} fill={c} />
        <ellipse cx={50} cy={58} rx={12} ry={8} fill={shade(c, 35)} />
        <Eyes y={45} />
        <circle cx={46} cy={57} r={1.6} fill={DARK} />
        <circle cx={54} cy={57} r={1.6} fill={DARK} />
        <Smile y={61} w={5} />
      </>
    )
  },
  robot: {
    ar: 'الروبوت', en: 'Robot',
    draw: (c) => (
      <>
        <rect x={20} y={74} width={60} height={30} rx={10} fill="#94a3b8" />
        <circle cx={50} cy={88} r={6} fill={c} />
        <line x1={50} y1={22} x2={50} y2={12} stroke="#64748b" strokeWidth={3} />
        <circle cx={50} cy={10} r={4.5} fill={c} />
        <rect x={26} y={22} width={48} height={46} rx={12} fill="#cbd5e1" />
        <rect x={32} y={32} width={36} height={26} rx={8} fill="#1e293b" />
        <circle cx={42} cy={43} r={4} fill={c} />
        <circle cx={58} cy={43} r={4} fill={c} />
        <path d="M43 51 Q50 55 57 51" stroke={c} strokeWidth={2} fill="none" strokeLinecap="round" />
        <rect x={20} y={38} width={6} height={14} rx={3} fill="#94a3b8" />
        <rect x={74} y={38} width={6} height={14} rx={3} fill="#94a3b8" />
      </>
    )
  },
  // ---------- مخلوقات أصلية ----------
  flame: {
    ar: 'شُعلة', en: 'Flamey',
    draw: (c) => (
      <>
        <path d="M50 8 C58 20 70 22 66 36 C74 30 76 22 74 18 C84 30 84 44 78 52 L22 52 C16 40 20 28 30 22 C30 30 34 34 38 34 C34 22 42 14 50 8Z" fill="#fb923c" />
        <path d="M50 20 C55 28 62 30 60 40 L40 40 C38 32 44 26 50 20Z" fill="#fde047" />
        <ellipse cx={50} cy={66} rx={32} ry={30} fill={c} />
        <Eyes y={62} dx={10} r={4} />
        <Smile y={72} w={6} />
        <Cheeks y={70} dx={17} />
      </>
    )
  },
  sprout: {
    ar: 'بُرعم', en: 'Sprouty',
    draw: (c) => (
      <>
        <path d="M50 34 L50 20" stroke="#15803d" strokeWidth={3} />
        <path d="M50 22 C40 10 28 14 30 22 C38 26 46 26 50 22Z" fill="#22c55e" />
        <path d="M50 22 C60 8 74 12 72 20 C64 26 56 26 50 22Z" fill="#4ade80" />
        <circle cx={50} cy={64} r={32} fill={c} />
        <Eyes y={60} dx={10} r={4} />
        <Smile y={70} w={6} />
        <Cheeks y={68} dx={17} />
      </>
    )
  },
  droplet: {
    ar: 'قطرة', en: 'Droplet',
    draw: (c) => (
      <>
        <path d="M50 8 C62 30 82 46 82 66 C82 86 66 98 50 98 C34 98 18 86 18 66 C18 46 38 30 50 8Z" fill={c} />
        <path d="M34 54 C34 46 40 38 44 34" stroke="#fff" strokeWidth={4} fill="none" strokeLinecap="round" opacity={0.6} />
        <path d="M80 70 L94 62 L90 78Z" fill={shade(c, -30)} />
        <Eyes y={66} dx={10} r={4} />
        <Smile y={76} w={6} />
        <Cheeks y={74} dx={17} />
      </>
    )
  },
  cloud: {
    ar: 'غيمة', en: 'Cloudy',
    draw: (c) => (
      <>
        <g fill={shade(c, 70)}>
          <circle cx={30} cy={60} r={18} />
          <circle cx={50} cy={46} r={24} />
          <circle cx={72} cy={58} r={18} />
          <rect x={22} y={58} width={58} height={26} rx={13} />
        </g>
        <path d="M30 90 L36 86 L42 92 L48 86 L54 92 L60 86 L66 92 L72 86" stroke={c} strokeWidth={3} fill="none" strokeLinecap="round" />
        <Eyes y={60} dx={10} r={4} />
        <Smile y={70} w={6} />
        <Cheeks y={68} dx={18} />
      </>
    )
  },
  starling: {
    ar: 'نجمة', en: 'Starry',
    draw: (c) => (
      <>
        <polygon points={starPts(50, 56, 44)} fill={c} stroke={shade(c, -30)} strokeWidth={3} strokeLinejoin="round" />
        <Eyes y={54} dx={8} r={3.6} />
        <Smile y={63} w={5} />
        <Cheeks y={61} dx={14} />
      </>
    )
  },
  blob: {
    ar: 'هُلامي', en: 'Blobby',
    draw: (c) => (
      <>
        <path d="M18 92 C14 60 24 24 50 22 C76 24 86 60 82 92 C76 86 70 96 64 90 C58 98 52 90 46 96 C40 90 34 98 30 90 C26 96 20 90 18 92Z" fill={c} />
        <path d="M40 22 L36 8 L46 18Z M60 22 L64 8 L54 18Z" fill={shade(c, -30)} />
        <circle cx={50} cy={50} r={11} fill="#fff" />
        <circle cx={50} cy={50} r={6} fill={DARK} />
        <circle cx={52} cy={48} r={2} fill="#fff" />
        <Smile y={68} w={8} />
      </>
    )
  }
}

export const ARCHETYPES = Object.keys(ARCH)
export const archInfo = (k: string) => ARCH[k] ?? ARCH.hero

export function parseAvatar(id: string) {
  const [a, ci, si] = (id || 'hero-0-0').split('-')
  return {
    arch: ARCH[a] ? a : 'hero',
    color: Math.min(COLORS.length - 1, Math.max(0, Number(ci) || 0)),
    skin: Math.min(SKINS.length - 1, Math.max(0, Number(si) || 0))
  }
}

export default function Avatar({ id, size = 64, ring, className = '' }: { id: string; size?: number; ring?: string; className?: string }) {
  // الطلاب الكبار: أول حرف من الاسم
  if (id.startsWith('ini:'))
    return (
      <svg viewBox="0 0 100 100" width={size} height={size} className={className} style={{ borderRadius: '50%', boxShadow: ring ? `0 0 0 3px ${ring}` : undefined, flexShrink: 0 }} aria-hidden>
        <circle cx={50} cy={50} r={50} fill="#0f766e" />
        <text x={50} y={66} textAnchor="middle" fontSize={46} fontWeight={800} fill="#fff" fontFamily="'Baloo Bhaijaan 2', system-ui, sans-serif">
          {id.slice(4)}
        </text>
      </svg>
    )
  const { arch, color, skin } = parseAvatar(id)
  const def = ARCH[arch]
  const clipId = `av-${arch}-${color}-${skin}`
  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      className={className}
      style={{ borderRadius: '50%', boxShadow: ring ? `0 0 0 3px ${ring}` : undefined, flexShrink: 0 }}
      aria-hidden
    >
      <defs>
        <clipPath id={clipId}>
          <circle cx={50} cy={50} r={50} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        <rect width={100} height={100} fill={BGS[color]} />
        {def.draw(COLORS[color], SKINS[skin])}
      </g>
    </svg>
  )
}
