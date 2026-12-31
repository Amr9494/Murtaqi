import Avatar, { ARCHETYPES, GROWN_ARCHETYPES, OTHER_ARCHETYPES, COLORS, SKINS, archInfo, parseAvatar } from './Avatar'
import { WORLDS } from '../lib/worlds'
import { useI18n, nameOf } from '../lib/i18n'
import { initialAvatar, isChosen, markChosen } from '../lib/age'

const GRID = 'grid grid-cols-5 gap-2 sm:grid-cols-6'

/** grownName: اسم الطالب الكبير، فتظهر له صور الكبار وأول حرف من اسمه، والشخصيات العادية تحتها */
export function AvatarPicker({ value, onChange, grownName }: { value: string; onChange: (v: string) => void; grownName?: string }) {
  const { t, lang } = useI18n()
  const grown = grownName !== undefined
  const initial = grown && !isChosen(value)
  const { arch, color, skin } = parseAvatar(value)
  const set = (a = arch, c = color, s = skin) => onChange(markChosen(`${a}-${c}-${s}`, grown))
  const info = archInfo(arch)
  const tile = (a: string) => (
    <button
      key={a}
      type="button"
      data-av={a}
      onClick={() => set(a)}
      className={`rounded-full transition ${!initial && a === arch ? 'scale-105 ring-4 ring-indigo-400' : 'hover:scale-105'}`}
      title={nameOf(archInfo(a), lang)}
    >
      <Avatar id={`${a}-${color}-${skin}`} size={56} className="mx-auto" />
    </button>
  )

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3 rounded-2xl bg-indigo-50 p-3">
        <Avatar id={initial ? initialAvatar(grownName) : value} size={84} className={grown ? '' : 'animate-float'} />
        <div className="flex-1 space-y-2">
          <div className="font-bold text-indigo-900">{initial ? t('avInitial') : nameOf(info, lang)}</div>
          {!initial && <div className="flex flex-wrap gap-1.5">
            {COLORS.map((c, i) => (
              <button
                key={c}
                type="button"
                onClick={() => set(arch, i)}
                className={`h-7 w-7 rounded-full border-2 ${i === color ? 'border-slate-900 scale-110' : 'border-white'}`}
                style={{ background: c }}
                aria-label={`color ${i}`}
              />
            ))}
          </div>}
          {!initial && info.human && (
            <div className="flex flex-wrap gap-1.5">
              {SKINS.map((c, i) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => set(arch, color, i)}
                  className={`h-6 w-6 rounded-full border-2 ${i === skin ? 'border-slate-900 scale-110' : 'border-white'}`}
                  style={{ background: c }}
                  aria-label={`skin ${i}`}
                />
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="max-h-72 overflow-y-auto p-1">
        <div className={GRID}>
          {grown && (
            <button type="button" data-av="initial" onClick={() => onChange(markChosen(value, false))} className={`rounded-full transition ${initial ? 'scale-105 ring-4 ring-indigo-400' : ''}`} title={t('avInitial')}>
              <Avatar id={initialAvatar(grownName)} size={56} className="mx-auto" />
            </button>
          )}
          {(grown ? GROWN_ARCHETYPES : ARCHETYPES).map(tile)}
        </div>
        {grown && (
          <details className="mt-3">
            <summary className="cursor-pointer py-1 text-sm font-bold text-slate-600">{t('avMore')}</summary>
            <div className={`mt-2 ${GRID}`}>{OTHER_ARCHETYPES.map(tile)}</div>
          </details>
        )}
      </div>
    </div>
  )
}

export function WorldPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { lang } = useI18n()
  return (
    <div className="grid grid-cols-3 gap-2">
      {WORLDS.map((w) => (
        <button
          key={w.id}
          type="button"
          onClick={() => onChange(w.id)}
          className={`relative h-20 overflow-hidden rounded-2xl text-center font-bold transition ${
            value === w.id ? 'ring-4 ring-indigo-500 scale-[1.03]' : 'opacity-90 hover:opacity-100'
          }`}
          style={{ background: w.bg, color: w.dark ? '#fff' : '#1f2937' }}
        >
          <div className="text-2xl">{w.icon}</div>
          <div className="text-sm">{nameOf(w, lang)}</div>
        </button>
      ))}
    </div>
  )
}
