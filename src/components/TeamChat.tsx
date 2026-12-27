import { useEffect, useRef, useState } from 'react'
import { useI18n, localeOf } from '../lib/i18n'
import type { Team } from '../lib/team'

/** شات خاص بين المدرسين. بيفتح فوق أي حاجة (المكالمة أو شاشة التسميع) من غير ما يقطعها */
export default function TeamChat({ team, meId, openWith, onOpen }: { team: Team; meId: string; openWith: string | null; onOpen: (id: string | null) => void }) {
  const { t, lang } = useI18n()
  const [listOpen, setListOpen] = useState(false)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState(false)
  const endRef = useRef<HTMLDivElement | null>(null)
  const { toast, clearToast, markRead } = team
  const who = team.members.find((m) => m.id === openWith)
  const chat = openWith ? team.messages.filter((m) => m.sender_id === openWith || m.recipient_id === openWith) : []
  const unread = Object.values(team.unread).reduce((a, b) => a + b, 0)
  const unreadHere = openWith ? team.unread[openWith] ?? 0 : 0

  useEffect(() => {
    if (openWith && unreadHere) markRead(openWith)
  }, [openWith, unreadHere, markRead])
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' })
  }, [openWith, chat.length])
  useEffect(() => {
    if (!toast) return
    if (toast.sender_id === openWith) return clearToast()
    const id = setTimeout(clearToast, 9000)
    return () => clearTimeout(id)
  }, [toast?.id, openWith])
  useEffect(() => setErr(false), [openWith])

  if (!team.ready || !team.members.length) return null

  const open = (id: string) => {
    clearToast()
    setListOpen(false)
    onOpen(id)
  }
  const submit = async () => {
    if (!text.trim() || !openWith || busy) return
    setBusy(true)
    setErr(false)
    const error = await team.send(openWith, text)
    setBusy(false)
    if (error) return setErr(true)
    setText('')
  }

  return (
    <>
      {toast && toast.sender_id !== openWith && (
        <button
          type="button"
          onClick={() => open(toast.sender_id)}
          className="fixed inset-x-3 top-3 z-[70] mx-auto flex max-w-md items-center gap-3 rounded-2xl bg-slate-900 p-3 text-start text-white shadow-2xl"
        >
          <span className="text-2xl">💬</span>
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-bold text-slate-300">{team.members.find((m) => m.id === toast.sender_id)?.display_name}</span>
            <span className="line-clamp-2 text-sm font-semibold">{toast.body}</span>
          </span>
          <span className="shrink-0 text-xs font-bold text-amber-300">{t('chatReply')}</span>
        </button>
      )}

      {who ? (
        <section role="dialog" aria-label={t('chatWith', { name: who.display_name })} className="fixed bottom-3 end-3 z-[60] flex h-[min(420px,65vh)] w-[min(360px,calc(100vw-24px))] flex-col overflow-hidden rounded-3xl bg-white shadow-2xl ring-1 ring-slate-200">
          <header className="flex items-center gap-2 bg-slate-900 px-4 py-2.5 text-white">
            <span className={`h-2.5 w-2.5 rounded-full ${who.live ? 'bg-emerald-400' : 'bg-slate-500'}`} />
            <div className="min-w-0 flex-1">
              <div className="truncate font-extrabold">{who.display_name}</div>
              <div className="text-[11px] text-slate-300">🔒 {t('chatPrivate')}</div>
            </div>
            <button type="button" onClick={() => onOpen(null)} aria-label={t('close')} className="grid h-8 w-8 place-items-center rounded-full bg-white/15">
              ✕
            </button>
          </header>
          <div className="flex-1 space-y-1.5 overflow-y-auto bg-slate-50 p-3">
            {!chat.length && <p className="pt-8 text-center text-sm text-slate-500">{t('chatEmpty')}</p>}
            {chat.map((m) => {
              const mine = m.sender_id === meId
              return (
                <div key={m.id} className={`flex ${mine ? 'justify-start' : 'justify-end'}`}>
                  <div className={`max-w-[80%] rounded-2xl px-3 py-1.5 text-sm ${mine ? 'bg-indigo-600 text-white' : 'bg-white text-slate-800 shadow-sm'}`}>
                    <div className="whitespace-pre-wrap break-words" dir="auto">
                      {m.body}
                    </div>
                    <div className={`text-[10px] ${mine ? 'text-indigo-200' : 'text-slate-500'}`}>
                      {new Date(m.created_at).toLocaleTimeString(localeOf(lang, 'en-US'), { hour: 'numeric', minute: '2-digit' })}
                      {mine && (m.read_at ? ' ✓✓' : ' ✓')}
                    </div>
                  </div>
                </div>
              )
            })}
            <div ref={endRef} />
          </div>
          {err && <p className="px-3 pt-1 text-xs font-semibold text-rose-600">{t('chatFail')}</p>}
          <form
            className="flex gap-2 p-2"
            onSubmit={(e) => {
              e.preventDefault()
              submit()
            }}
          >
            <input value={text} maxLength={1000} onChange={(e) => setText(e.target.value)} placeholder={t('chatPh')} aria-label={t('chatPh')} className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-2" />
            <button type="submit" disabled={busy || !text.trim()} className="rounded-xl bg-indigo-600 px-4 text-sm font-bold text-white disabled:opacity-40">
              {t('chatSend')}
            </button>
          </form>
        </section>
      ) : (
        <div className="fixed bottom-4 end-4 z-[60] flex flex-col items-end gap-2">
          {listOpen && (
            <div className="w-60 space-y-1 rounded-2xl bg-white p-2 shadow-2xl ring-1 ring-slate-200">
              {team.members.map((m) => (
                <button key={m.id} type="button" onClick={() => open(m.id)} className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-start font-bold hover:bg-slate-50">
                  <span className={`h-2.5 w-2.5 rounded-full ${m.live ? 'bg-emerald-500' : 'bg-slate-300'}`} />
                  <span className="min-w-0 flex-1 truncate">{m.display_name}</span>
                  {!!team.unread[m.id] && <span className="rounded-full bg-rose-600 px-2 text-xs text-white">{team.unread[m.id]}</span>}
                </button>
              ))}
            </div>
          )}
          <button
            type="button"
            aria-label={t('chatTitle')}
            onClick={() => (team.members.length === 1 ? open(team.members[0].id) : setListOpen(!listOpen))}
            className="relative grid h-14 w-14 place-items-center rounded-full bg-slate-900 text-2xl shadow-xl active:scale-95"
          >
            💬
            {unread > 0 && <span className="absolute -end-1 -top-1 min-w-6 rounded-full bg-rose-600 px-1.5 text-center text-xs font-extrabold leading-6 text-white">{unread}</span>}
          </button>
        </div>
      )}
    </>
  )
}
