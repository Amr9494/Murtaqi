import { createContext, useContext } from 'react'
import type { Learner } from './types'

/** من السن ده وطالع، الصفحة بتبقى هادية: من غير ملصقات ونجوم وشخصيات */
export const GROWN_AGE = 15
export type Look = 'auto' | 'kid' | 'grown'

// متخزنين جوه juz_worlds (json) جنب عوالم الأجزاء، عشان ما نحتاجش عمود جديد في قاعدة البيانات
const BORN = '_born'
const LOOK = '_look'
type HasMeta = Pick<Learner, 'juz_worlds'>

/** سنة الميلاد مش السن، عشان السن يزيد لوحده كل سنة */
export function learnerAge(l?: HasMeta | null): number | null {
  const born = Number(l?.juz_worlds?.[BORN])
  return born ? new Date().getFullYear() - born : null
}
export const learnerLook = (l?: HasMeta | null): Look => (l?.juz_worlds?.[LOOK] as Look) ?? 'auto'

export function isGrown(l?: HasMeta | null) {
  const look = learnerLook(l)
  return look === 'auto' ? (learnerAge(l) ?? 0) >= GROWN_AGE : look === 'grown'
}

export function withMeta(worlds: Record<string, string> | undefined, age: number | null, look: Look) {
  const next = { ...(worlds ?? {}) }
  delete next[BORN]
  delete next[LOOK]
  if (age) next[BORN] = String(new Date().getFullYear() - age)
  if (look !== 'auto') next[LOOK] = look
  return next
}
/** تغيير العالم بيمسح عوالم الأجزاء، بس السن والشكل بيفضلوا */
export const clearWorlds = (l: HasMeta) => Object.fromEntries(Object.entries(l.juz_worlds ?? {}).filter(([k]) => k.startsWith('_')))

/** الكبار: أول حرف من الاسم بدل الشخصية الكرتون */
export const learnerAvatar = (l: Learner) => (isGrown(l) ? `ini:${[...l.name.trim()][0] ?? '•'}` : l.avatar)

export const GrownContext = createContext(false)
export const useGrown = () => useContext(GrownContext)
