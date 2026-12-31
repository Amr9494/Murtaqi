import { createContext, useContext } from 'react'
import { isHumanless } from '../components/Avatar'
import type { Learner } from './types'

/** من السن ده وطالع: نجوم وصورة يختارها ولعبة التفسير زي الصغيرين، بس بتصميم هادي ومن غير ملصقات */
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

// الكبير اللي اختار صورته بنفسه بيتحط في آخر الـ id علامة، عشان الشخصية العشوائية القديمة ما تظهرش له
const CHOSEN = '-g'
/** صورة بشر أو صورة اتشالت = كأنه ما اختارش */
export const isChosen = (avatar: string) => avatar.endsWith(CHOSEN) && isHumanless(avatar.split('-')[0])
export const markChosen = (avatar: string, on = true) => (avatar.endsWith(CHOSEN) ? avatar.slice(0, -CHOSEN.length) : avatar) + (on ? CHOSEN : '')
export const initialAvatar = (name: string) => `ini:${[...name.trim()][0] ?? '•'}`

/** الكبار: الصورة اللي اختاروها، ولو لسه ما اختاروش يبقى أول حرف من الاسم */
export const learnerAvatar = (l: Pick<Learner, 'avatar' | 'name' | 'juz_worlds'>) => (isGrown(l) && !isChosen(l.avatar) ? initialAvatar(l.name) : l.avatar)

export const GrownContext = createContext(false)
/** الطالب الكبير في صفحته: النجوم مكان «10/10». المدرس وولي الأمر بيشوفوا الدرجة زي ما هي */
export const StarsOnlyContext = createContext(false)
export const useGrown = () => useContext(GrownContext)
