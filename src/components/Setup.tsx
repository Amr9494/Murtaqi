import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { createLocalAudioTrack, type LocalAudioTrack } from 'livekit-client'
import { useAuth } from '../lib/auth'
import { useI18n } from '../lib/i18n'
import {
  BROWSER_NAME, canPromptInstall, detectDevice, isInstalled, isStandalone, micProblem, onInstallChange, OS_NAME, promptInstall, savedMic, saveMic, type MicProblem
} from '../lib/device'
import { currentSubscription, enablePush, pushSupported, PUSH_CHANGED, syncPush, testPush, type PushResult } from '../lib/push'
import { canInstall, installSteps, micSteps, notifDeniedSteps, notifHelpSteps, notifUnsupportedSteps } from '../lib/setupText'
import { playAttentionBell } from '../lib/liveRoom'
import { Btn, Modal } from './ui'

const OPEN = 'murtaqi-open-setup'
export type SetupPart = 'install' | 'notif' | 'mic'
/** يفتح دليل «جهّز جهازك» من أي مكان، على الجزء المطلوب */
export const openSetup = (part?: SetupPart) => window.dispatchEvent(new CustomEvent(OPEN, { detail: part }))

const device = detectDevice()

function useSetupState() {
  const [, tick] = useState(0)
  const [subscribed, setSubscribed] = useState<boolean | null>(null)
  useEffect(() => {
    const again = () => {
      tick((n) => n + 1)
      currentSubscription()
        .then((s) => setSubscribed(!!s))
        .catch(() => setSubscribed(false))
    }
    again()
    const off = onInstallChange(again)
    window.addEventListener(PUSH_CHANGED, again)
    window.addEventListener('focus', again) // رجع من إعدادات الجهاز
    return () => {
      off()
      window.removeEventListener(PUSH_CHANGED, again)
      window.removeEventListener('focus', again)
    }
  }, [])
  const installed = isInstalled()
  const perm = pushSupported() ? Notification.permission : null
  return { installed, perm, notifOn: perm === 'granted' && subscribed === true, loading: subscribed === null }
}

/** الشريط المنوّر: بيظهر مع كل فتح لحد ما التطبيق يتثبّت والإشعارات تتفعّل */
export function SetupBanner() {
  const { t } = useI18n()
  const { profile } = useAuth()
  const loc = useLocation()
  const s = useSetupState()
  const [hidden, setHidden] = useState(false)
  const needInstall = !s.installed && canInstall(device)
  const needNotif = !!profile && !s.notifOn
  if (hidden || s.loading || (!needInstall && !needNotif) || /\/live$|\/tajweed\//.test(loc.pathname)) return null

  const go = () => (needInstall && canPromptInstall() ? void promptInstall() : openSetup(needInstall ? 'install' : 'notif'))
  return (
    <div data-setup-banner className="bg-amber-300 px-3 py-2 text-amber-950">
      <div className="mx-auto flex max-w-3xl items-center gap-2">
        <div className="min-w-0 flex-1 text-sm font-bold leading-5">{t(needInstall ? 'setupBannerInstall' : 'setupBannerNotif')}</div>
        <button type="button" onClick={go} className="animate-glow shrink-0 rounded-xl bg-indigo-700 px-3.5 py-2 text-sm font-extrabold text-white motion-reduce:animate-none">
          {needInstall ? `📲 ${t('install')}` : `🔔 ${t('notifEnable')}`}
        </button>
        <button type="button" onClick={() => setHidden(true)} aria-label={t('close')} className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-bold hover:bg-amber-400">
          ✕
        </button>
      </div>
    </div>
  )
}

/** زرار صغير دايم في الشريط العلوي يفتح الدليل */
export function SetupButton() {
  const { t } = useI18n()
  return (
    <button type="button" onClick={() => openSetup()} title={t('setupTitle')} aria-label={t('setupTitle')} className="rounded-lg bg-slate-100 px-2 py-1 text-sm">
      🔔
    </button>
  )
}

function Steps({ items }: { items: string[] }) {
  return (
    <ol className="space-y-1.5">
      {items.map((x, i) => (
        <li key={x} className="flex gap-2 text-sm leading-6">
          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-indigo-100 text-xs font-extrabold text-indigo-800">{i + 1}</span>
          <span className="min-w-0 break-words">{x}</span>
        </li>
      ))}
    </ol>
  )
}

function Part({ id, icon, title, done, children }: { id: SetupPart; icon: string; title: string; done?: boolean; children: ReactNode }) {
  const { t } = useI18n()
  return (
    <section data-setup={id} className={`space-y-2.5 rounded-2xl border p-3.5 ${done ? 'border-emerald-200 bg-emerald-50/60' : 'border-slate-200'}`}>
      <h4 className="flex items-center gap-2 font-extrabold text-slate-800">
        <span>{icon}</span>
        <span className="flex-1">{title}</span>
        {done && <span className="text-sm text-emerald-700">✓ {t('setupDone')}</span>}
      </h4>
      {children}
    </section>
  )
}

function InstallPart({ installed }: { installed: boolean }) {
  const { t, lang } = useI18n()
  return (
    <Part id="install" icon="📲" title={t('install')} done={installed}>
      {installed ? (
        !isStandalone() && <p className="text-sm text-slate-600">{t('setupUseIcon')}</p>
      ) : canPromptInstall() ? (
        <Btn onClick={() => void promptInstall()}>{t('install')}</Btn>
      ) : (
        <Steps items={installSteps(device, lang)} />
      )}
    </Part>
  )
}

function NotifPart({ on, perm }: { on: boolean; perm: NotificationPermission | null }) {
  const { t, lang } = useI18n()
  const [busy, setBusy] = useState(false)
  const [res, setRes] = useState<PushResult | null>(null)
  const [test, setTest] = useState<'ok' | 'fail' | null>(null)
  const needsInstall = device.os === 'ios' && !isStandalone() && device.browser !== 'inapp'

  const enable = async () => {
    setBusy(true)
    setRes(await enablePush(lang))
    setBusy(false)
  }
  const sendTest = async () => {
    setBusy(true)
    setTest((await testPush()) ? 'ok' : 'fail')
    setBusy(false)
  }

  return (
    <Part id="notif" icon="🔔" title={t('setupNotif')} done={on}>
      {needsInstall ? (
        <p className="text-sm leading-6 text-slate-700">{t('setupNotifIos')}</p>
      ) : perm === null ? (
        <Steps items={notifUnsupportedSteps(device, lang)} />
      ) : perm === 'denied' ? (
        <>
          <p className="text-sm font-bold text-rose-700">{t('setupNotifDenied')}</p>
          <Steps items={notifDeniedSteps(device, isStandalone(), lang)} />
        </>
      ) : on ? (
        <>
          <Btn variant="soft" disabled={busy} onClick={sendTest}>
            {t('setupTestNotif')}
          </Btn>
          {test && <p className={`text-sm leading-6 ${test === 'ok' ? 'text-emerald-800' : 'text-rose-700'}`}>{t(test === 'ok' ? 'setupTestSent' : 'setupTestFail')}</p>}
        </>
      ) : (
        <>
          <p className="text-sm leading-6 text-slate-600">{t('setupNotifWhy')}</p>
          <Btn disabled={busy} onClick={enable}>
            {t(busy ? 'loading' : 'notifEnable')}
          </Btn>
          {(res === 'dismissed' || res === 'timeout' || res === 'blocked') && (
            <div className="space-y-2 rounded-xl bg-amber-50 p-3 text-amber-950">
              <p className="text-sm font-bold leading-6 text-rose-700">
                {t(res === 'dismissed' ? 'setupNotifDismissed' : res === 'timeout' ? 'setupNotifTimeout' : 'setupNotifBlocked')}
              </p>
              <Steps items={notifHelpSteps(device, isStandalone(), res, lang)} />
            </div>
          )}
          {res === 'setup' && <p className="text-sm text-amber-800">{t('setupNotifSql')}</p>}
          {res === 'error' && <p className="text-sm text-rose-700">{t('err_server_error')}</p>}
        </>
      )}
    </Part>
  )
}

/** تجربة الميكروفون: مؤشر بيتحرك مع الصوت، ولو فيه مشكلة يقول سببها وخطوات حلها */
function MicPart() {
  const { t, lang } = useI18n()
  const track = useRef<LocalAudioTrack | null>(null)
  const alive = useRef(true)
  const [state, setState] = useState<'idle' | 'asking' | 'listening' | 'heard' | 'silent' | MicProblem>('idle')
  const [level, setLevel] = useState(0)
  const [mics, setMics] = useState<MediaDeviceInfo[]>([])
  const [mic, setMic] = useState(savedMic() ?? '')
  const stopMeter = useRef<() => void>(() => {})

  const stop = () => {
    stopMeter.current()
    stopMeter.current = () => {}
    track.current?.stop()
    track.current = null
    setLevel(0)
  }
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      stop()
    }
  }, [])

  const start = async (deviceId = mic) => {
    stop()
    setState('asking')
    try {
      const tr = await createLocalAudioTrack(deviceId ? { deviceId: { ideal: deviceId } } : undefined)
      if (!alive.current) return tr.stop()
      track.current = tr
      setState('listening')
      setMics((await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audioinput' && d.deviceId))
      setMic(deviceId || tr.mediaStreamTrack.getSettings().deviceId || '')
      const ctx = new AudioContext()
      void ctx.resume()
      const an = ctx.createAnalyser()
      an.fftSize = 4096
      ctx.createMediaStreamSource(new MediaStream([tr.mediaStreamTrack])).connect(an)
      const buf = new Float32Array(an.fftSize)
      const began = Date.now()
      let loud = 0
      const timer = setInterval(() => {
        an.getFloatTimeDomainData(buf)
        const rms = Math.sqrt(buf.reduce((a, b) => a + b * b, 0) / buf.length)
        setLevel(Math.min(100, rms * 500))
        if (rms > 0.015) loud++
        if (loud >= 3) setState('heard')
        else if (Date.now() - began > 6000) setState('silent')
      }, 100)
      stopMeter.current = () => {
        clearInterval(timer)
        void ctx.close()
      }
    } catch (e) {
      if (alive.current) setState(micProblem(e))
    }
  }

  const on = state === 'listening' || state === 'heard' || state === 'silent'
  const problem = state === 'denied' || state === 'busy' || state === 'none' || state === 'silent' ? state : null
  return (
    <Part id="mic" icon="🎤" title={t('setupMic')} done={state === 'heard'}>
      <p className="text-sm leading-6 text-slate-600">{t(state === 'asking' ? 'setupMicAsk' : on ? 'setupMicTalk' : 'setupMicWhy')}</p>
      {on && (
        <div className="h-3 overflow-hidden rounded-full bg-slate-200" role="meter" aria-valuenow={Math.round(level)} aria-valuemin={0} aria-valuemax={100} aria-label={t('setupMic')}>
          <div className="h-full bg-emerald-500 transition-[width] duration-100" style={{ width: `${level}%` }} />
        </div>
      )}
      {problem && <Steps items={micSteps(device, problem, lang)} />}
      {on && mics.length > 1 && (
        <select
          aria-label={t('setupMicPick')}
          value={mic}
          onChange={(e) => {
            setMic(e.target.value)
            saveMic(e.target.value)
            void start(e.target.value)
          }}
          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
        >
          {mics.map((m, i) => (
            <option key={m.deviceId} value={m.deviceId}>
              {m.label || `${t('setupMic')} ${i + 1}`}
            </option>
          ))}
        </select>
      )}
      <div className="flex flex-wrap gap-2">
        {on ? (
          <Btn
            variant="soft"
            onClick={() => {
              stop()
              setState('idle')
            }}
          >
            {t('setupStop')}
          </Btn>
        ) : (
          <Btn disabled={state === 'asking'} onClick={() => start()}>
            {t(problem ? 'liveRetry' : 'setupMicTest')}
          </Btn>
        )}
        <Btn variant="soft" onClick={playAttentionBell}>
          🔊 {t('setupSpeaker')}
        </Btn>
      </div>
    </Part>
  )
}

/** يتحط مرة واحدة في App: الدليل نفسه + تجديد اشتراك الإشعارات مع كل فتح */
export function SetupGuide() {
  const { t, lang } = useI18n()
  const { profile } = useAuth()
  const s = useSetupState()
  const [open, setOpen] = useState(false)
  const [first, setFirst] = useState<SetupPart | undefined>()

  useEffect(() => {
    const h = (e: Event) => {
      setFirst((e as CustomEvent<SetupPart | undefined>).detail)
      setOpen(true)
    }
    window.addEventListener(OPEN, h)
    return () => window.removeEventListener(OPEN, h)
  }, [])

  const uid = profile?.id
  useEffect(() => {
    if (!uid || !pushSupported() || Notification.permission !== 'granted') return
    void syncPush(lang).then(() => window.dispatchEvent(new Event(PUSH_CHANGED)))
  }, [uid, lang])

  const parts: Record<SetupPart, ReactNode> = {
    install: <InstallPart key="install" installed={s.installed} />,
    notif: profile && <NotifPart key="notif" on={s.notifOn} perm={s.perm} />,
    mic: <MicPart key="mic" />
  }
  const order = (['install', 'notif', 'mic'] as SetupPart[]).sort((a, b) => Number(b === first) - Number(a === first))
  const where = [BROWSER_NAME[device.browser], OS_NAME[device.os]].filter(Boolean).join(' · ')
  return (
    <Modal open={open} onClose={() => setOpen(false)} title={t('setupTitle')}>
      <div className="space-y-3">
        {where && (
          <p className="text-sm text-slate-500">
            {t('setupDevice')} <bdi>{where}</bdi>
          </p>
        )}
        {order.map((k) => parts[k])}
      </div>
    </Modal>
  )
}
