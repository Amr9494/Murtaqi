import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useI18n } from '../lib/i18n'
import { Btn } from './ui'

// الرابط العام: ثابت عشان المشاركة تبعت الصح حتى لو التطبيق مفتوح من رابط Vercel داخلي
const PUBLIC_URL = 'https://murtaqi-three.vercel.app'

/** كارت كود المدرس: نسخ، مشاركة (واتساب)، وتغيير الكود */
export default function TeacherCode({ teacherId, compact = false }: { teacherId: string; compact?: boolean }) {
  const { t } = useI18n()
  const [code, setCode] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    supabase
      .from('teacher_codes')
      .select('code')
      .eq('teacher_id', teacherId)
      .maybeSingle()
      .then(({ data }) => setCode(data?.code ?? null))
  }, [teacherId])

  const regenerate = async () => {
    if (!confirm(t('newCodeWarn'))) return
    const { data } = await supabase.rpc('regenerate_teacher_code', { p_teacher: teacherId })
    if (data) setCode(data as string)
  }
  const copy = async () => {
    if (!code) return
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {}
  }
  const share = async () => {
    if (!code) return
    const text = t('shareMsg', { url: PUBLIC_URL, code })
    if (navigator.share) {
      try {
        await navigator.share({ text })
        return
      } catch {}
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank')
  }

  if (compact)
    return (
      <span className="inline-flex items-center gap-1">
        <code className="rounded-lg bg-slate-100 px-2 py-0.5 font-mono font-bold tracking-widest" dir="ltr">
          {code ?? '—'}
        </code>
        <button onClick={regenerate} className="text-sm" title={t('newCode')}>
          🔄
        </button>
      </span>
    )

  return (
    <div className="rounded-2xl bg-gradient-to-l from-indigo-600 to-violet-600 p-4 text-white shadow">
      <div className="text-sm opacity-80">{t('myCode')}</div>
      <div className="my-1 flex flex-wrap items-center gap-2">
        <code className="font-mono text-4xl font-extrabold tracking-[.25em]" dir="ltr">
          {code ?? '······'}
        </code>
        <div className="flex-1" />
        <Btn variant="soft" className="!py-1.5" onClick={copy}>
          {copied ? t('copied') : '📋 ' + t('copy')}
        </Btn>
        <Btn variant="soft" className="!py-1.5" onClick={share}>
          📤 {t('share')}
        </Btn>
        <button onClick={regenerate} className="rounded-xl bg-white/15 px-3 py-1.5 text-sm">
          🔄 {t('newCode')}
        </button>
      </div>
      <p className="text-sm opacity-90">{t('codeShareHint')}</p>
    </div>
  )
}
