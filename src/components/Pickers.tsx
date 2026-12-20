import Avatar, { ARCHETYPES, COLORS, SKINS, archInfo, parseAvatar } from './Avatar'
import { WORLDS } from '../lib/worlds'
import { useI18n } from '../lib/i18n'

export function AvatarPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { lang } = useI18n()
  const { arch, color, skin } = parseAvatar(value)
  const set = (a = arch, c = color, s = skin) => onChange(`${a}-${c}-${s}`)
  const info = archInfo(arch)

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3 rounded-2xl bg-indigo-50 p-3">
        <Avatar id={value} size={84} className="animate-float" />
        <div className="flex-1 space-y-2">
          <div className="font-bold text-indigo-900">{lang === 'ar' ? info.ar : info.en}</div>
          <div className="flex flex-wrap gap-1.5">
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
          </div>
          {info.human && (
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
      <div className="grid max-h-64 grid-cols-5 gap-2 overflow-y-auto p-1 sm:grid-cols-6">
        {ARCHETYPES.map((a) => (
          <button
            key={a}
            type="button"
            onClick={() => set(a)}
            className={`rounded-full transition ${a === arch ? 'scale-105 ring-4 ring-indigo-400' : 'hover:scale-105'}`}
            title={lang === 'ar' ? archInfo(a).ar : archInfo(a).en}
          >
            <Avatar id={`${a}-${color}-${skin}`} size={56} className="mx-auto" />
          </button>
        ))}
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
          <div className="text-sm">{lang === 'ar' ? w.ar : w.en}</div>
        </button>
      ))}
    </div>
  )
}
