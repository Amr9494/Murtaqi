import { supabase } from './supabase'
import { isDemo } from './demo'
import type { TKey } from './i18n'

/** أنواع تلوين الكلمات في المصحف: أحمر حفظ، أزرق تجويد، بني تشكيل */
export type MarkKind = 'hifz' | 'tajweed' | 'tashkeel'

export interface MushafMark {
  id: string
  learner_id: string
  surah: number
  ayah: number
  word_index: number
  kind: MarkKind
  created_at: string
}

export const MARK_KINDS: MarkKind[] = ['hifz', 'tajweed', 'tashkeel']

export const MARK_STYLE: Record<
  MarkKind,
  {
    key: TKey
    dot: string
    word: string
    pill: string
    pillOn: string
    badge: string
  }
> = {
  hifz: {
    key: 'markHifz',
    dot: '#e11d48',
    word: 'bg-rose-200/90 text-rose-950 ring-1 ring-rose-400/70',
    pill: 'border-rose-200 bg-rose-50 text-rose-800 hover:bg-rose-100',
    pillOn: 'border-rose-600 bg-rose-600 text-white shadow-sm',
    badge: 'bg-rose-100 text-rose-800'
  },
  tajweed: {
    key: 'markTajweed',
    dot: '#0284c7',
    word: 'bg-sky-200/90 text-sky-950 ring-1 ring-sky-400/70',
    pill: 'border-sky-200 bg-sky-50 text-sky-800 hover:bg-sky-100',
    pillOn: 'border-sky-600 bg-sky-600 text-white shadow-sm',
    badge: 'bg-sky-100 text-sky-800'
  },
  tashkeel: {
    key: 'markTashkeel',
    dot: '#92400e',
    word: 'bg-amber-800/20 text-amber-950 ring-1 ring-amber-800/50',
    pill: 'border-amber-800/30 bg-amber-900/5 text-amber-950 hover:bg-amber-900/10',
    pillOn: 'border-amber-800 bg-amber-800 text-white shadow-sm',
    badge: 'bg-amber-900/10 text-amber-950'
  }
}

export const wordKey = (ayah: number, wordIndex: number) => `${ayah}:${wordIndex}`

/** فصل كلمات الآية عن رقم الآية الملتصق بآخرها بمسافة غير قابلة للكسر (\u00a0) */
export function splitAyahWords(text: string): { words: string[]; end: string } {
  const idx = text.lastIndexOf('\u00a0')
  const body = idx >= 0 ? text.slice(0, idx) : text
  const end = idx >= 0 ? text.slice(idx) : ''
  return { words: body.split(' '), end }
}

const isMissingTable = (err: { code?: string; message?: string } | null) =>
  Boolean(err && (err.code === '42P01' || err.code === 'PGRST205' || err.message?.includes('mushaf_marks')))

export async function fetchSurahMarks(learnerId: string, surah: number): Promise<{ marks: Map<string, MarkKind>; ready: boolean }> {
  if (isDemo(learnerId)) return { marks: new Map(), ready: true }
  const { data, error } = await supabase
    .from('mushaf_marks')
    .select('ayah, word_index, kind')
    .eq('learner_id', learnerId)
    .eq('surah', surah)
  if (error) return { marks: new Map(), ready: !isMissingTable(error) }
  const marks = new Map<string, MarkKind>()
  for (const r of (data as Pick<MushafMark, 'ayah' | 'word_index' | 'kind'>[]) ?? []) {
    marks.set(wordKey(r.ayah, r.word_index), r.kind)
  }
  return { marks, ready: true }
}

export async function fetchAllMarks(learnerId: string): Promise<{ list: MushafMark[]; ready: boolean }> {
  if (isDemo(learnerId)) return { list: [], ready: true }
  const { data, error } = await supabase
    .from('mushaf_marks')
    .select('*')
    .eq('learner_id', learnerId)
    .order('surah', { ascending: true })
    .order('ayah', { ascending: true })
    .order('word_index', { ascending: true })
  if (error) return { list: [], ready: !isMissingTable(error) }
  return { list: (data as MushafMark[]) ?? [], ready: true }
}

export async function setWordMark(learnerId: string, surah: number, ayah: number, wordIndex: number, kind: MarkKind) {
  if (isDemo(learnerId)) return null
  const { error } = await supabase
    .from('mushaf_marks')
    .upsert(
      { learner_id: learnerId, surah, ayah, word_index: wordIndex, kind },
      { onConflict: 'learner_id,surah,ayah,word_index' }
    )
  return error
}

export async function clearWordMark(learnerId: string, surah: number, ayah: number, wordIndex: number) {
  if (isDemo(learnerId)) return null
  const { error } = await supabase
    .from('mushaf_marks')
    .delete()
    .eq('learner_id', learnerId)
    .eq('surah', surah)
    .eq('ayah', ayah)
    .eq('word_index', wordIndex)
  return error
}

/** تجميع العلامات حسب السورة عشان الطالب والمدرس يشوفوا السور اللي فيها ملاحظات بسرعة */
export interface SurahMarkSummary {
  surah: number
  firstAyah: number
  total: number
  counts: Record<MarkKind, number>
}

export function groupMarksBySurah(list: MushafMark[]): SurahMarkSummary[] {
  const map = new Map<number, SurahMarkSummary>()
  for (const m of list) {
    let g = map.get(m.surah)
    if (!g) {
      g = { surah: m.surah, firstAyah: m.ayah, total: 0, counts: { hifz: 0, tajweed: 0, tashkeel: 0 } }
      map.set(m.surah, g)
    }
    if (m.ayah < g.firstAyah) g.firstAyah = m.ayah
    g.total++
    g.counts[m.kind]++
  }
  return [...map.values()]
}
