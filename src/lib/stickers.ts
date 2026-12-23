import { ARCHETYPES } from '../components/Avatar'

export interface StickerGroup {
  id: string
  ar: string
  en: string
  icon: string
  items: string[]
}

// كل ملصق: إيموجي، أو شخصية من شخصيات التطبيق (av:...)
const e = (s: string) => s.split(' ')

export const STICKER_GROUPS: StickerGroup[] = [
  { id: 'cars', ar: 'عربيات', en: 'Vehicles', icon: '🏎️', items: e('🏎️ 🚗 🚓 🚒 🚑 🚌 🚜 🚚 🏍️ 🚲 🚂 ✈️ 🚁 🚀 ⛵ 🛸') },
  { id: 'stars', ar: 'نجوم وفضا', en: 'Stars & space', icon: '🌟', items: e('🌟 ⭐ 💫 ✨ 🌙 ☀️ 🌈 ☄️ ⚡ 🌍 🔥 ❄️') },
  { id: 'heroes', ar: 'شخصيات', en: 'Characters', icon: '🦸', items: ARCHETYPES.map((a, i) => `av:${a}-${(i * 3) % 8}-${i % 5}`) },
  { id: 'awards', ar: 'جوايز', en: 'Awards', icon: '🏆', items: e('🏆 🥇 🏅 🎖️ 👑 💎 🎈 🎉 🎨 🧩 🪁 💪') },
  { id: 'animals', ar: 'حيوانات', en: 'Animals', icon: '🦁', items: e('🦁 🐯 🐱 🐰 🐼 🦊 🐢 🐬 🦋 🐝 🦄 🦖 🐪 🦅 🐧 🐠') },
  { id: 'sports', ar: 'رياضة', en: 'Sports', icon: '⚽', items: e('⚽ 🏀 🎾 🏐 🏓 🥋 🏹 🎯 🛹 🥅 🏊 🚴') },
  { id: 'islamic', ar: 'إسلامي', en: 'Islamic', icon: '🕌', items: e('🕌 📖 🤲 📿 🏮 🌴') },
  { id: 'sweets', ar: 'أكل وحلويات', en: 'Treats', icon: '🍦', items: e('🍦 🍩 🍪 🍫 🍭 🧁 🍉 🍓 🍎 🍌 🍕 🍿') }
]

export const STICKER_COUNT = STICKER_GROUPS.reduce((a, g) => a + g.items.length, 0)
