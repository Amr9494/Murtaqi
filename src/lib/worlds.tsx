import type { ReactNode } from 'react'

export interface World {
  id: string
  ar: string
  en: string
  icon: string
  bg: string // CSS background
  dark: boolean // النص فاتح ولا غامق
  path: string // لون طريق الرحلة
  node: string // لون المحطة اللي لسه
  done: string // لون المحطة المحفوظة
  stationAr: string // اسم المحطة (كوكب، جزيرة...)
  stationEn: string
  decor: (h: number) => ReactNode
}

// مولّد أرقام ثابت عشان الزينة ما تتغيرش كل مرة
function rand(seed: number) {
  let s = seed
  return () => {
    s = (s * 9301 + 49297) % 233280
    return s / 233280
  }
}

const stars = (h: number) => {
  const r = rand(7)
  return Array.from({ length: Math.round(h / 12) }, (_, i) => (
    <circle key={i} cx={`${r() * 100}%`} cy={r() * h} r={r() * 1.6 + 0.4} fill="#fff" opacity={r() * 0.7 + 0.3} />
  ))
}

const bubbles = (h: number) => {
  const r = rand(3)
  return Array.from({ length: Math.round(h / 40) }, (_, i) => (
    <circle key={i} cx={`${r() * 100}%`} cy={r() * h} r={r() * 8 + 3} fill="none" stroke="#fff" strokeOpacity={0.35} strokeWidth={1.5} />
  ))
}

const dunes = (h: number) => {
  const r = rand(11)
  return Array.from({ length: Math.round(h / 160) }, (_, i) => {
    const y = i * 160 + 80
    const x = r() * 60
    return (
      <g key={i} opacity={0.35}>
        <ellipse cx={`${x + 20}%`} cy={y} rx="90" ry="18" fill="#f59e0b" />
        <text x={`${(x + 60) % 95}%`} y={y - 30} fontSize="22">
          {i % 3 === 0 ? '🌴' : i % 3 === 1 ? '🐪' : '🌵'}
        </text>
      </g>
    )
  })
}

const leaves = (h: number) => {
  const r = rand(5)
  const icons = ['🌿', '🍃', '🌳', '🦋', '🍄', '🌼']
  return Array.from({ length: Math.round(h / 70) }, (_, i) => (
    <text key={i} x={`${r() * 92}%`} y={r() * h} fontSize={14 + r() * 12} opacity={0.55}>
      {icons[i % icons.length]}
    </text>
  ))
}

const crystals = (h: number) => {
  const r = rand(9)
  const cols = ['#a78bfa', '#22d3ee', '#f472b6', '#34d399']
  return Array.from({ length: Math.round(h / 55) }, (_, i) => {
    const x = r() * 95
    const y = r() * h
    const s = 6 + r() * 10
    return (
      <svg key={i} x={`${x}%`} y={y} overflow="visible">
        <polygon points={`0,${-s} ${s * 0.5},0 0,${s} ${-s * 0.5},0`} fill={cols[i % 4]} opacity={0.5} />
      </svg>
    )
  })
}

const clouds = (h: number) => {
  const r = rand(13)
  return Array.from({ length: Math.round(h / 90) }, (_, i) => (
    <text key={i} x={`${r() * 90}%`} y={r() * h} fontSize={20 + r() * 20} opacity={0.7}>
      {i % 5 === 0 ? '🎈' : i % 7 === 0 ? '🕊️' : '☁️'}
    </text>
  ))
}

export const WORLDS: World[] = [
  {
    id: 'space', ar: 'الفضاء', en: 'Space', icon: '🚀',
    bg: 'linear-gradient(180deg,#0b1026 0%,#1e1b4b 50%,#312e81 100%)', dark: true,
    path: '#818cf8', node: '#475569', done: '#fbbf24', stationAr: 'كوكب', stationEn: 'Planet', decor: stars
  },
  {
    id: 'ocean', ar: 'البحر', en: 'Ocean', icon: '🐠',
    bg: 'linear-gradient(180deg,#38bdf8 0%,#0284c7 45%,#0c4a6e 100%)', dark: true,
    path: '#e0f2fe', node: '#0369a1', done: '#fde047', stationAr: 'جزيرة', stationEn: 'Island', decor: bubbles
  },
  {
    id: 'desert', ar: 'الصحراء', en: 'Desert', icon: '🐪',
    bg: 'linear-gradient(180deg,#fde68a 0%,#fbbf24 50%,#d97706 100%)', dark: false,
    path: '#92400e', node: '#b45309', done: '#16a34a', stationAr: 'واحة', stationEn: 'Oasis', decor: dunes
  },
  {
    id: 'forest', ar: 'الغابة', en: 'Forest', icon: '🌳',
    bg: 'linear-gradient(180deg,#bbf7d0 0%,#4ade80 45%,#166534 100%)', dark: false,
    path: '#14532d', node: '#15803d', done: '#f59e0b', stationAr: 'شجرة', stationEn: 'Tree', decor: leaves
  },
  {
    id: 'cave', ar: 'تحت الأرض', en: 'Underground', icon: '💎',
    bg: 'linear-gradient(180deg,#44403c 0%,#292524 50%,#1c1917 100%)', dark: true,
    path: '#a78bfa', node: '#57534e', done: '#22d3ee', stationAr: 'كنز', stationEn: 'Treasure', decor: crystals
  },
  {
    id: 'sky', ar: 'السماء', en: 'Sky', icon: '🎈',
    bg: 'linear-gradient(180deg,#e0f2fe 0%,#bae6fd 50%,#7dd3fc 100%)', dark: false,
    path: '#0ea5e9', node: '#93c5fd', done: '#f43f5e', stationAr: 'سحابة', stationEn: 'Cloud', decor: clouds
  }
]

export const world = (id: string | undefined) => WORLDS.find((w) => w.id === id) ?? WORLDS[0]
