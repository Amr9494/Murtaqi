export type Role = 'owner' | 'teacher' | 'family'

export interface Profile {
  id: string
  username: string
  display_name: string
  role: Role
  status: 'pending' | 'active' | 'rejected'
  requested_teacher_id: string | null
  parent_pin: string | null
  created_at: string
}

export interface Learner {
  id: string
  family_id: string
  teacher_id: string | null
  name: string
  avatar: string
  world: string
  juz_worlds: Record<string, string>
  direction: 'desc' | 'asc'
  status: 'pending' | 'active'
  created_at: string
}

export interface Session {
  id: string
  learner_id: string
  teacher_id: string | null
  session_date: string
  kind: 'new' | 'review'
  surah: number
  from_ayah: number
  to_ayah: number
  score: number | null
  mistakes: number
  tajweed_mistakes: number
  teacher_note: string | null
  created_at: string
}

export interface SurahStatus {
  learner_id: string
  surah: number
  status: 'in_progress' | 'memorized'
  updated_at?: string
}

export interface LearnerSticker {
  id: string
  learner_id: string
  sticker: string
  created_at: string
}

export interface Note {
  id: string
  learner_id: string
  session_id: string | null
  author_id: string | null
  author_name: string | null
  author_role: string | null
  body: string
  created_at: string
}

export interface TajweedLesson {
  id: string
  position: number
  title_ar: string
  title_en: string
  summary_ar: string | null
  summary_en: string | null
  verses: string | null
}

export interface TajweedQuestion {
  id: string
  lesson_id: string
  prompt: string
  audio_url: string | null
  choices: string[]
  answer: number
  explain: string | null
}

export interface TajweedProgress {
  learner_id: string
  lesson_id: string
  best_score: number
  attempts: number
  verses_done: boolean
}
