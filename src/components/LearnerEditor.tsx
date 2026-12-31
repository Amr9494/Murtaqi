import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useI18n } from '../lib/i18n'
import { useAuth } from '../lib/auth'
import { fetchActiveTeachers } from '../lib/data'
import type { Learner, Profile } from '../lib/types'
import { AvatarPicker, WorldPicker } from './Pickers'
import { Btn, Field } from './ui'
import { ARCHETYPES } from './Avatar'
import { GROWN_AGE, learnerAge, learnerLook, withMeta, type Look } from '../lib/age'

const randomAvatar = () => `${ARCHETYPES[Math.floor(Math.random() * ARCHETYPES.length)]}-${Math.floor(Math.random() * 8)}-${Math.floor(Math.random() * 5)}`

export default function LearnerEditor({ learner, onDone }: { learner?: Learner; onDone: () => void }) {
  const { t } = useI18n()
  const { profile } = useAuth()
  const [teachers, setTeachers] = useState<Profile[]>([])
  const [step, setStep] = useState(0)
  const [f, setF] = useState({
    name: learner?.name ?? '',
    avatar: learner?.avatar ?? randomAvatar(),
    world: learner?.world ?? 'space',
    teacher_id: learner?.teacher_id ?? profile?.requested_teacher_id ?? '',
    direction: learner?.direction ?? 'desc'
  })
  const [age, setAge] = useState(learnerAge(learner)?.toString() ?? '')
  const [look, setLook] = useState<Look>(learnerLook(learner))
  const years = Number(age)
  // الطفل القديم ممكن يتعدّل من غير سن، والجديد لازم
  const ageOk = age === '' ? !!learner : Number.isInteger(years) && years >= 3 && years <= 99
  const grown = look === 'auto' ? years >= GROWN_AGE : look === 'grown'
  const ready = !!f.name.trim() && ageOk
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    fetchActiveTeachers().then(setTeachers)
  }, [])

  const save = async () => {
    if (!ready || !profile) return
    setBusy(true)
    setErr(null)
    const row = { ...f, name: f.name.trim(), teacher_id: f.teacher_id || null, juz_worlds: withMeta(learner?.juz_worlds, years || null, look) }
    const res = learner
      ? await supabase.from('learners').update(row).eq('id', learner.id)
      : await supabase.from('learners').insert({ ...row, family_id: profile.id })
    setBusy(false)
    if (res.error) return setErr(res.error.message)
    onDone()
  }

  const remove = async () => {
    if (!learner || !confirm(t('confirmDelete'))) return
    await supabase.from('learners').delete().eq('id', learner.id)
    onDone()
  }

  const allSteps = [
    <div key="0" className="space-y-4">
      <Field label={t('childName')} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoFocus />
      <Field label={t('age')} type="number" inputMode="numeric" min={3} max={99} value={age} onChange={(e) => setAge(e.target.value)} dir="ltr" />
      {(years >= 3 || look !== 'auto') && <p className="rounded-xl bg-indigo-50 p-3 text-sm leading-6 text-indigo-900">{t(grown ? 'lookGrownHint' : 'lookKidHint')}</p>}
      <details className="rounded-2xl border border-slate-100 p-3">
        <summary className="cursor-pointer text-sm font-bold text-slate-600">⚙️ {t('moreOptions')}</summary>
        <div className="mt-3 space-y-4">
      <label className="block">
        <span className="mb-1 block text-sm font-semibold text-slate-700">{t('lookLabel')}</span>
        <select value={look} onChange={(e) => setLook(e.target.value as Look)} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5">
          <option value="auto">{t('lookAuto')}</option>
          <option value="kid">{t('lookKid')}</option>
          <option value="grown">{t('lookGrown')}</option>
        </select>
      </label>
      <label className="block">
        <span className="mb-1 block text-sm font-semibold text-slate-700">{t('chooseTeacher')}</span>
        <select
          value={f.teacher_id}
          onChange={(e) => setF({ ...f, teacher_id: e.target.value })}
          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5"
        >
          <option value="">{t('noTeacher')}</option>
          {teachers.map((tc) => (
            <option key={tc.id} value={tc.id}>
              {tc.display_name}
            </option>
          ))}
        </select>
      </label>
      <label className="block">
        <span className="mb-1 block text-sm font-semibold text-slate-700">{t('direction')}</span>
        <select
          value={f.direction}
          onChange={(e) => setF({ ...f, direction: e.target.value as 'desc' | 'asc' })}
          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5"
        >
          <option value="desc">{t('dirDesc')}</option>
          <option value="asc">{t('dirAsc')}</option>
        </select>
      </label>
        </div>
      </details>
    </div>,
    <div key="1">
      <h4 className="mb-2 font-bold">{t(grown ? 'avTitle' : 'chooseAvatar')}</h4>
      <AvatarPicker value={f.avatar} onChange={(avatar) => setF({ ...f, avatar })} grownName={grown ? f.name : undefined} />
    </div>,
    <div key="2">
      <h4 className="mb-2 font-bold">{t('chooseWorld')}</h4>
      <WorldPicker value={f.world} onChange={(world) => setF({ ...f, world })} />
    </div>
  ]

  // الكبار بيختاروا صورة بس، من غير عالم
  const steps = grown ? allSteps.slice(0, 2) : allSteps

  return (
    <div className="space-y-4">
      <div className={`flex justify-center gap-1.5 ${steps.length === 1 ? 'hidden' : ''}`}>
        {steps.map((_, i) => (
          <span key={i} className={`h-2 rounded-full transition-all ${i === step ? 'w-8 bg-indigo-600' : 'w-2 bg-slate-200'}`} />
        ))}
      </div>
      {steps[step]}
      {err && <p className="text-sm text-rose-600">{err}</p>}
      <div className="flex gap-2">
        {step > 0 && (
          <Btn variant="ghost" onClick={() => setStep(step - 1)}>
            {t('back')}
          </Btn>
        )}
        {step < steps.length - 1 ? (
          <Btn className="flex-1" disabled={!ready} onClick={() => setStep(step + 1)}>
            {t('next')}
          </Btn>
        ) : (
          <Btn className="flex-1" disabled={busy || !ready} onClick={save}>
            {t('save')}
          </Btn>
        )}
        {learner && step === 0 && (
          <Btn variant="danger" onClick={remove}>
            {t('delete')}
          </Btn>
        )}
      </div>
    </div>
  )
}
