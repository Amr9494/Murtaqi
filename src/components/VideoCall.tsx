import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import {
  ConnectionState,
  Room,
  RoomEvent,
  Track,
  type LocalVideoTrack,
  type RemoteParticipant,
  type RemoteTrack
} from 'livekit-client'
import { useI18n } from '../lib/i18n'
import { itemKey, parseItem, type Item } from '../lib/mushaf'
import { playAttentionBell, playSoftAck, requestLiveKitToken } from '../lib/liveRoom'
import { micProblem, savedMic, type MicProblem } from '../lib/device'
import { openSetup } from './Setup'
import { Btn } from './ui'

interface PeerView {
  sid: string
  identity: string
  name: string
  video: RemoteTrack | null
  audio: RemoteTrack | null
  speaking: boolean
}

function MediaTile({
  peer,
  full,
  small,
  onAudioBlocked
}: {
  peer: PeerView
  full: boolean
  small: boolean
  onAudioBlocked?: () => void
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)

  useEffect(() => {
    const el = videoRef.current
    const tr = peer.video
    if (!el || !tr) return
    tr.attach(el)
    return () => {
      tr.detach(el)
    }
  }, [peer.video])

  useEffect(() => {
    const el = audioRef.current
    const tr = peer.audio
    if (!el || !tr) return
    el.muted = false
    el.volume = 1
    tr.attach(el)
    el.play().catch(() => onAudioBlocked?.())
    return () => {
      tr.detach(el)
    }
  }, [peer.audio])

  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden rounded-2xl bg-slate-800 h-full min-h-0 w-full ${peer.speaking ? 'ring-2 ring-emerald-400' : ''}`}
    >
      {peer.video ? (
        <video ref={videoRef} autoPlay playsInline className={`absolute inset-0 h-full w-full ${full ? 'object-contain' : 'object-cover'}`} />
      ) : small ? (
        <div className="text-xl font-extrabold">{[...peer.name.trim()][0] ?? '•'}</div>
      ) : (
        <div className="flex flex-col items-center gap-2 text-slate-300">
          <div className="grid h-20 w-20 place-items-center rounded-full bg-indigo-600/80 text-3xl font-extrabold text-white">
            {[...peer.name.trim()][0] ?? '•'}
          </div>
          <div className="text-sm font-bold">{peer.name}</div>
        </div>
      )}
      <audio ref={audioRef} autoPlay />
      {!small && (
        <div className="absolute bottom-2 start-2 rounded-full bg-black/55 px-2.5 py-0.5 text-xs font-bold text-white backdrop-blur">
          {peer.name}
        </div>
      )}
    </div>
  )
}

/** pending = مستنيين المستخدم يسمح، silent = شغال بس مفيش صوت طالع منه */
type MicState = 'pending' | 'on' | 'off' | 'silent' | MicProblem
const MIC_STATES: MicState[] = ['pending', 'on', 'off', 'silent', 'denied', 'busy', 'none']

/** مكوّن مكالمة الفيديو والصوت المدمج بـ LiveKit */
export default function VideoCall({
  hostId,
  learnerId,
  emptyLabel,
  banner,
  canAlert = false,
  extraControls,
  onPeers,
  onReady,
  compact = false,
  share,
  shareScroll,
  shareMark,
  onShareSeen,
  onShared,
  onSharedScroll,
  onSharedMark,
  board,
  boardReady,
  onLeave
}: {
  hostId: string
  learnerId?: string
  emptyLabel: string
  banner?: ReactNode
  /** زرار «نبّه الطالب» للمدرس/المساعد: يبعت صوت وتنبيه مرئي فوري للطالب */
  canAlert?: boolean
  extraControls?: ReactNode
  /** مين متصل بالمكالمة فعلاً دلوقتي (identity) */
  onPeers?: (identities: string[]) => void
  onReady?: (connected: boolean) => void
  /** على الموبايل: فيديو أصغر عشان المصحف يظهر تحته */
  compact?: boolean
  /** المدرس: اللي معروض للطالب من المصحف (null = مفيش مشاركة، undefined = الصفحة دي ما بتشاركش) */
  share?: Item | null
  /** المدرس: موضع التمرير في المصحف حاليًا لمزامنة التمرير مع الطالب */
  shareScroll?: { ayah: number; ratio: number } | null
  /** المدرس: آخر كلمة تم تظليلها لإرسالها فورًا للطالب */
  shareMark?: { surah: number; ayah: number; wordIndex: number; kind: 'hifz' | 'tajweed' | 'tashkeel' | null; ts: number } | null
  /** المدرس: الطالب أكّد إن الآيات ظهرت عنده فعلاً */
  onShareSeen?: (key: string) => void
  /** الطالب: المدرس شارك المصحف أو وقّفه */
  onShared?: (at: Item | null) => void
  /** الطالب: المدرس مرّر المصحف لموضع معين */
  onSharedScroll?: (pos: { ayah: number; ratio: number }) => void
  /** الطالب: المدرس ظلّل أو مسح كلمة في المصحف */
  onSharedMark?: (mark: { surah: number; ayah: number; wordIndex: number; kind: 'hifz' | 'tajweed' | 'tashkeel' | null; ts: number }) => void
  /** الطالب: المصحف اللي بيظهر مكان الفيديو الكبير */
  board?: ReactNode
  /** الطالب: مفتاح اللي ظهر عنده فعلاً، بيرجع للمدرس كتأكيد */
  boardReady?: string | null
  onLeave?: () => void
}) {
  const { t } = useI18n()
  const roomRef = useRef<Room | null>(null)
  const localVideoRef = useRef<HTMLVideoElement | null>(null)
  const alertTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const [state, setState] = useState<'connecting' | 'connected' | 'not_configured' | 'error'>('connecting')
  const [errMsg, setErrMsg] = useState<string | null>(null)
  const [mic, setMic] = useState<MicState>('pending')
  const micOn = mic === 'on' || mic === 'silent'
  /** حالة الصوت عند كل واحد في المكالمة: المايك بتاعه، وهل هو سامع */
  const [peerAv, setPeerAv] = useState<Record<string, { mic: MicState; hears: boolean }>>({})
  const [camOn, setCamOn] = useState(true)
  const [facing, setFacing] = useState<'user' | 'environment'>('user')
  const [audioBlocked, setAudioBlocked] = useState(false)
  const [localVideo, setLocalVideo] = useState<LocalVideoTrack | null>(null)
  const [peers, setPeers] = useState<PeerView[]>([])
  const [retryKey, setRetryKey] = useState(0)
  const [alertFlash, setAlertFlash] = useState(false)
  const [alertSent, setAlertSent] = useState(false)

  // طلب الإذن مفتوح ومحدش رد عليه
  const [slowMic, setSlowMic] = useState(false)
  useEffect(() => {
    setSlowMic(false)
    if (mic !== 'pending' || state !== 'connected') return
    const timer = setTimeout(() => setSlowMic(true), 2500)
    return () => clearTimeout(timer)
  }, [mic, state])

  // المايك مفتوح بس مفيش أي إشارة طالعة منه من أول ما اتفتح (مكتوم من السماعة أو مايك غلط)
  useEffect(() => {
    if (!micOn) return
    const tr = roomRef.current?.localParticipant.getTrackPublication(Track.Source.Microphone)?.track?.mediaStreamTrack
    if (!tr) return
    let ctx: AudioContext
    try {
      ctx = new AudioContext()
    } catch {
      return
    }
    void ctx.resume()
    const an = ctx.createAnalyser()
    an.fftSize = 8192 // حوالي 170 مللي ثانية
    ctx.createMediaStreamSource(new MediaStream([tr])).connect(an)
    const buf = new Float32Array(an.fftSize)
    let quiet = 0
    const timer = setInterval(() => {
      if (ctx.state !== 'running') return
      an.getFloatTimeDomainData(buf)
      if (buf.some((x) => Math.abs(x) > 0.0001)) {
        setMic((m) => (m === 'silent' ? 'on' : m))
        stop()
      } else if (++quiet === 50) setMic((m) => (m === 'on' ? 'silent' : m)) // 8 ثواني تقريبًا
    }, 160)
    let stopped = false
    const stop = () => {
      if (stopped) return
      stopped = true
      clearInterval(timer)
      void ctx.close()
    }
    return stop
  }, [micOn])

  const onPeersRef = useRef(onPeers)
  onPeersRef.current = onPeers
  const onReadyRef = useRef(onReady)
  onReadyRef.current = onReady
  const connected = state === 'connected'
  useEffect(() => {
    onReadyRef.current?.(connected)
  }, [connected])
  const peerIds = state === 'connected' ? peers.map((p) => p.identity).sort().join() : ''
  useEffect(() => {
    onPeersRef.current?.(peerIds ? peerIds.split(',') : [])
  }, [peerIds])

  const send = async (msg: object) => {
    const r = roomRef.current
    if (!r || r.state !== ConnectionState.Connected) return
    try {
      await r.localParticipant.publishData(new TextEncoder().encode(JSON.stringify(msg)), { reliable: true })
    } catch {
      // الرسالة بتتبعت تاني لوحدها بعد ثواني
    }
  }

  // المدرس بيعيد إرسال الحالة كل كام ثانية، عشان اللي دخل متأخر أو النت قطع عنده يلحقها
  const shares = share !== undefined
  const shareKey = share ? itemKey(share) : ''
  const shareScrollRef = useRef(shareScroll)
  shareScrollRef.current = shareScroll
  useEffect(() => {
    if (!shares || !peerIds) return
    const push = () => send({ type: 'mushaf', at: share ?? null, scroll: share ? shareScrollRef.current ?? null : null })
    push()
    const timer = setInterval(push, 3000)
    return () => clearInterval(timer)
  }, [shares, shareKey, peerIds])

  useEffect(() => {
    if (!shares || !share || !peerIds || !shareScroll) return
    send({ type: 'mushaf-scroll', ayah: shareScroll.ayah, ratio: shareScroll.ratio })
  }, [shares, shareKey, peerIds, shareScroll])

  useEffect(() => {
    if (!shares || !share || !peerIds || !shareMark) return
    send({ type: 'mushaf-mark', ...shareMark })
  }, [shares, shareKey, peerIds, shareMark])

  const cb = useRef({ onShareSeen, onShared, onSharedScroll, onSharedMark, boardReady })
  cb.current = { onShareSeen, onShared, onSharedScroll, onSharedMark, boardReady }
  const sharedKey = useRef('')
  useEffect(() => {
    if (boardReady) send({ type: 'mushaf-seen', key: boardReady })
  }, [boardReady])

  // كل طرف بيقول للتاني لو المايك بتاعه مش شغال أو مش سامع، عشان المشكلة تبان فورًا
  useEffect(() => {
    if (!peerIds) return
    const push = () => {
      checkSound()
      send({ type: 'av', mic, hears: !audioBlocked })
    }
    push()
    const timer = setInterval(push, 3000)
    return () => clearInterval(timer)
  }, [peerIds, mic, audioBlocked])

  // ارتفاع المكالمة = اللي فاضل من الشاشة تحتها، عشان الزراير تفضل باينة مهما كان مقاس الكاميرا
  const card = useRef<HTMLDivElement | null>(null)
  const [top, setTop] = useState(140)
  const hasPeers = peers.length > 0
  useLayoutEffect(() => {
    const measure = () => card.current && setTop(Math.round(card.current.getBoundingClientRect().top + window.scrollY))
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [state, hasPeers, compact])

  /** فتح المايك، ولو فشل نعرف السبب ونقوله بدل ما نسكت */
  const openMic = async (r: Room, again = true) => {
    setMic('pending')
    try {
      const pub = await r.localParticipant.setMicrophoneEnabled(true)
      if (roomRef.current === r) setMic(pub ? 'on' : 'busy')
    } catch (e) {
      if (roomRef.current !== r) return
      // مش من الجهاز نفسه (النت قطع لحظة مثلًا): نجرب مرة تانية لوحدنا
      if (again && !(e instanceof DOMException)) {
        await new Promise((ok) => setTimeout(ok, 1500))
        if (roomRef.current === r) await openMic(r, false)
      } else setMic(micProblem(e))
    }
  }

  /** لو أي صوت واقف فعلًا (المتصفح منعه، أو مكالمة تليفون قطعته) نظهر زرار التشغيل */
  const checkSound = () => {
    const stuck = [...(card.current?.querySelectorAll('audio') ?? [])].some((a) => a.srcObject && a.paused)
    if (stuck) setAudioBlocked(true)
  }

  const syncPeers = (room: Room) => {
    const next: PeerView[] = []
    room.remoteParticipants.forEach((p: RemoteParticipant) => {
      let video: RemoteTrack | null = null
      let audio: RemoteTrack | null = null
      p.trackPublications.forEach((pub) => {
        if (!pub.isSubscribed || !pub.track || pub.isMuted) return
        if (pub.kind === Track.Kind.Video) video = pub.track
        if (pub.kind === Track.Kind.Audio) audio = pub.track
      })
      next.push({ sid: p.sid, identity: p.identity, name: p.name || p.identity, video, audio, speaking: p.isSpeaking })
    })
    setPeers(next)
  }

  useEffect(() => {
    const el = localVideoRef.current
    if (!el || !localVideo) return
    localVideo.attach(el)
    return () => {
      localVideo.detach(el)
    }
  }, [localVideo])

  useEffect(() => {
    let cancelled = false
    let room: Room | null = null
    setState('connecting')
    setErrMsg(null)
    setPeers([])
    setLocalVideo(null)
    setAudioBlocked(false)
    setMic('pending')
    setPeerAv({})

    ;(async () => {
      const res = await requestLiveKitToken(hostId, learnerId)
      if (cancelled) return
      if (res.error || !res.url || !res.token) {
        if (res.error === 'livekit_not_configured') {
          setState('not_configured')
        } else {
          setErrMsg(res.error || 'error')
          setState('error')
        }
        return
      }

      room = new Room({ adaptiveStream: true, dynacast: true, audioCaptureDefaults: savedMic() ? { deviceId: { ideal: savedMic() } } : undefined })
      roomRef.current = room

      const refresh = () => !cancelled && room && syncPeers(room)
      room
        .on(RoomEvent.ParticipantConnected, refresh)
        .on(RoomEvent.ParticipantDisconnected, refresh)
        .on(RoomEvent.TrackSubscribed, refresh)
        .on(RoomEvent.TrackUnsubscribed, refresh)
        .on(RoomEvent.TrackMuted, refresh)
        .on(RoomEvent.TrackUnmuted, refresh)
        .on(RoomEvent.ActiveSpeakersChanged, refresh)
        .on(RoomEvent.DataReceived, (payload, from) => {
          if (cancelled) return
          try {
            const msg = JSON.parse(new TextDecoder().decode(payload))
            if (msg?.type === 'mushaf' && cb.current.onShared && from?.identity === `u:${hostId}`) {
              const at = parseItem(msg.at)
              const key = at ? itemKey(at) : ''
              if (key !== sharedKey.current) {
                sharedKey.current = key
                cb.current.onShared(at)
              } else if (key && cb.current.boardReady === key) {
                send({ type: 'mushaf-seen', key })
              }
              if (at && msg.scroll && typeof msg.scroll.ratio === 'number') {
                cb.current.onSharedScroll?.({ ayah: Number(msg.scroll.ayah) || at.from, ratio: msg.scroll.ratio })
              }
            }
            if (msg?.type === 'mushaf-scroll' && from?.identity === `u:${hostId}` && typeof msg.ratio === 'number') {
              cb.current.onSharedScroll?.({ ayah: Number(msg.ayah) || 1, ratio: msg.ratio })
            }
            if (
              msg?.type === 'mushaf-mark' &&
              from?.identity === `u:${hostId}` &&
              Number.isInteger(msg.surah) &&
              Number.isInteger(msg.ayah) &&
              Number.isInteger(msg.wordIndex)
            ) {
              cb.current.onSharedMark?.({
                surah: msg.surah,
                ayah: msg.ayah,
                wordIndex: msg.wordIndex,
                kind: msg.kind ?? null,
                ts: Number(msg.ts) || Date.now()
              })
            }
            if (msg?.type === 'mushaf-seen' && typeof msg.key === 'string') cb.current.onShareSeen?.(msg.key)
            if (msg?.type === 'av' && from && MIC_STATES.includes(msg.mic)) {
              const id = from.identity
              const next = { mic: msg.mic as MicState, hears: msg.hears !== false }
              setPeerAv((o) => (o[id]?.mic === next.mic && o[id]?.hears === next.hears ? o : { ...o, [id]: next }))
            }
            if (msg?.type === 'attention') {
              playAttentionBell()
              try {
                navigator.vibrate?.([180, 80, 180])
              } catch {}
              setAlertFlash(true)
              if (alertTimer.current) clearTimeout(alertTimer.current)
              alertTimer.current = setTimeout(() => setAlertFlash(false), 4500)
            }
          } catch {}
        })
        .on(RoomEvent.AudioPlaybackStatusChanged, () => {
          if (!cancelled && room) setAudioBlocked(!room.canPlaybackAudio)
        })
        .on(RoomEvent.ConnectionStateChanged, (s) => {
          if (cancelled) return
          if (s === ConnectionState.Connected) setState('connected')
          else if (s === ConnectionState.Connecting || s === ConnectionState.Reconnecting) setState('connecting')
        })

      try {
        await room.connect(res.url, res.token)
        if (cancelled) {
          room.disconnect()
          return
        }
        setState('connected')
        setAudioBlocked(!room.canPlaybackAudio)
        syncPeers(room)

        // فتح المايك والكاميرا (لو الكاميرا مش متاحة أو مرفوضة، نكمّل صوت بس)
        await openMic(room)
        if (cancelled) return
        try {
          await room.localParticipant.setCameraEnabled(true, { facingMode: 'user' })
          const pub = [...room.localParticipant.videoTrackPublications.values()][0]
          setLocalVideo((pub?.track as LocalVideoTrack) ?? null)
          setCamOn(Boolean(pub?.track))
        } catch {
          setCamOn(false)
        }
      } catch (e) {
        if (!cancelled) {
          setErrMsg(e instanceof Error ? e.message : 'connect_failed')
          setState('error')
        }
      }
    })()

    return () => {
      cancelled = true
      if (alertTimer.current) clearTimeout(alertTimer.current)
      if (room) {
        room.disconnect()
        roomRef.current = null
      }
    }
  }, [hostId, learnerId, retryKey])

  const sendAlert = async () => {
    const r = roomRef.current
    if (!r || state !== 'connected') return
    try {
      const data = new TextEncoder().encode(JSON.stringify({ type: 'attention', ts: Date.now() }))
      await r.localParticipant.publishData(data, { reliable: true })
      playSoftAck()
      setAlertSent(true)
      setTimeout(() => setAlertSent(false), 1500)
    } catch {}
  }

  const toggleMic = async () => {
    const r = roomRef.current
    if (!r) return
    if (!micOn) return void openMic(r)
    try {
      await r.localParticipant.setMicrophoneEnabled(false)
      setMic('off')
    } catch {}
  }

  const toggleCam = async () => {
    const r = roomRef.current
    if (!r) return
    const next = !camOn
    try {
      await r.localParticipant.setCameraEnabled(next, next ? { facingMode: facing } : undefined)
      const pub = [...r.localParticipant.videoTrackPublications.values()][0]
      setLocalVideo(next ? ((pub?.track as LocalVideoTrack) ?? null) : null)
      setCamOn(next && Boolean(pub?.track))
    } catch {}
  }

  const flipCam = async () => {
    const r = roomRef.current
    if (!r || !camOn) return
    const next = facing === 'user' ? 'environment' : 'user'
    setFacing(next)
    try {
      const pub = [...r.localParticipant.videoTrackPublications.values()][0]
      const tr = pub?.track as LocalVideoTrack | undefined
      if (tr) await tr.restartTrack({ facingMode: next })
    } catch {}
  }

  if (state === 'not_configured') {
    return (
      <div className="rounded-3xl border-2 border-amber-200 bg-amber-50 p-5 text-start text-amber-950">
        <div className="text-lg font-extrabold">🎥 {t('liveNotConfiguredTitle')}</div>
        <p className="mt-1 text-sm leading-6">{t('liveNotConfiguredDesc')}</p>
        <div className="mt-3 rounded-xl bg-white/80 p-3 font-mono text-xs text-slate-700" dir="ltr">
          LIVEKIT_URL=wss://your-project.livekit.cloud
          <br />
          LIVEKIT_API_KEY=...
          <br />
          LIVEKIT_API_SECRET=...
        </div>
      </div>
    )
  }

  const unlockAudio = async () => {
    try {
      await roomRef.current?.startAudio()
    } catch {}
    // الزرار ما يختفيش إلا لما كل الأصوات تشتغل فعلًا
    const played = await Promise.all(
      [...(card.current?.querySelectorAll('audio') ?? [])]
        .filter((a) => a.srcObject)
        .map((a) => {
          a.muted = false
          return a.play().then(() => true, () => false)
        })
    )
    if (played.every(Boolean) && roomRef.current?.canPlaybackAudio !== false) setAudioBlocked(false)
  }

  return (
    <div
      ref={card}
      data-call
      onClickCapture={() => {
        if (audioBlocked) void unlockAudio()
      }}
      style={!compact && (hasPeers || board) ? { height: `calc(100dvh - ${top + 12}px)` } : undefined}
      className={`relative flex flex-col overflow-hidden rounded-3xl bg-slate-900 text-white shadow-lg transition ${
        compact ? 'lg:h-[78vh] lg:min-h-[340px]' : hasPeers || board ? `min-h-[250px] ${board ? '' : 'max-h-[720px]'}` : 'min-h-[360px] sm:min-h-[440px]'
      } ${
        alertFlash ? 'ring-4 ring-amber-400' : ''
      }`}
    >
      {/* الشريط العلوي */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-950/60 px-4 py-2.5 text-xs">
        <div className="flex items-center gap-2">
          <span className={`h-2.5 w-2.5 rounded-full ${state === 'connected' ? 'bg-emerald-400' : state === 'connecting' ? 'animate-pulse bg-amber-400' : 'bg-rose-500'}`} />
          <span className="font-bold">
            {state === 'connected' ? t('liveConnected') : state === 'connecting' ? t('liveConnecting') : t('error')}
          </span>
        </div>
        {banner}
      </div>

      {/* تنبيه تفعيل الصوت في Safari/الموبايل لو المتصفح وقفه */}
      {audioBlocked && (
        <button
          type="button"
          className="bg-amber-400 px-4 py-2 text-center text-sm font-extrabold text-slate-950"
        >
          🔊 {t('liveTapAudio')}
        </button>
      )}

      {/* المايك بتاعي مش شغال: السبب وخطوات الحل */}
      {state === 'connected' && (mic === 'denied' || mic === 'busy' || mic === 'none' || mic === 'silent' || slowMic) && (
        <div data-mic-problem={mic} className="flex flex-wrap items-center justify-center gap-2 bg-rose-600 px-4 py-2 text-sm font-extrabold text-white">
          <span>🎤 {t(mic === 'pending' ? 'micPending' : mic === 'silent' ? 'micSilent' : mic === 'busy' ? 'micBusy' : mic === 'none' ? 'micNone' : 'micDenied')}</span>
          {mic !== 'pending' && mic !== 'silent' && (
            <button type="button" onClick={toggleMic} className="rounded-xl bg-white px-3 py-1 text-rose-700">
              {t('liveRetry')}
            </button>
          )}
          <button type="button" onClick={() => openSetup('mic')} className="rounded-xl bg-white/20 px-3 py-1">
            {t('micHow')}
          </button>
        </div>
      )}

      {/* مشكلة صوت عند الطرف التاني */}
      {peers.map((p) => {
        const av = peerAv[p.identity]
        if (!av || (av.hears && av.mic === 'on')) return null
        return (
          <div key={p.sid} data-peer-problem className="bg-sky-100 px-4 py-1.5 text-center text-sm font-bold text-sky-950">
            {!av.hears && <div>🔈 {t('peerDeaf', { name: p.name })}</div>}
            {av.mic !== 'on' && <div>🔇 {t(av.mic === 'off' ? 'peerMuted' : 'peerMicBroken', { name: p.name })}</div>}
          </div>
        )
      })}

      {/* مساحة الفيديو */}
      <div className={`relative flex min-h-0 justify-center ${board ? 'flex-1 flex-col gap-2 p-2' : `items-center p-3 ${compact ? 'h-48 md:h-64 lg:h-auto lg:flex-1' : 'flex-1'}`}`}>
        {/* تنبيه مرئي قوي للطالب لما المدرس يدوس «نبّه الطالب» */}
        {alertFlash && (
          <button
            type="button"
            onClick={() => setAlertFlash(false)}
            className="absolute inset-x-4 top-4 z-30 animate-bounce rounded-2xl border-2 border-amber-300 bg-amber-400 px-4 py-3 text-center text-base font-extrabold text-slate-950 shadow-2xl"
          >
            {t('liveAlertBanner')}
          </button>
        )}

        {state === 'error' ? (
          <div className="space-y-3 text-center">
            <div className="text-3xl">⚠️</div>
            <p className="text-sm text-rose-300">{errMsg === 'not_admitted' ? t('liveNotAdmitted') : t('liveConnectError')}</p>
            <Btn variant="soft" onClick={() => setRetryKey((k) => k + 1)}>
              {t('liveRetry')}
            </Btn>
          </div>
        ) : peers.length === 0 ? (
          <div className="space-y-2 self-start px-3 pt-1 text-center text-slate-300 sm:self-center sm:py-12">
            <div className="text-4xl">🎥</div>
            <div className="text-sm font-bold">{state === 'connecting' ? t('liveConnecting') : emptyLabel}</div>
          </div>
        ) : (
          <div className={`grid min-h-0 gap-2 ${board ? 'h-14 w-24 shrink-0 sm:h-20 sm:w-36' : 'h-full w-full'} ${peers.length > 1 && !board ? 'auto-rows-fr grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'}`}>
            {peers.map((p) => (
              // وقت المصحف: صورة المدرس بس، والباقي صوتهم شغال
              <div key={p.sid} className={board && p.identity !== `u:${hostId}` ? 'hidden' : 'h-full min-h-0'}>
                <MediaTile peer={p} full={peers.length === 1 && !board} small={!!board} onAudioBlocked={() => setAudioBlocked(true)} />
              </div>
            ))}
          </div>
        )}

        {/* صورتك الصغيرة (PiP) */}
        {camOn && localVideo && (
          <div className={`absolute end-3 z-20 overflow-hidden rounded-2xl border-2 border-white/30 bg-slate-800 shadow-lg ${board ? 'top-2 h-14 w-24 sm:h-20 sm:w-36' : `bottom-3 ${compact ? 'h-16 w-20 lg:h-28 lg:w-40' : 'h-24 w-32 sm:h-28 sm:w-40'}`}`}>
            <video ref={localVideoRef} autoPlay playsInline muted className={`h-full w-full object-cover ${facing === 'user' ? 'scale-x-[-1]' : ''}`} />
          </div>
        )}
        {board && <div className="min-h-0 flex-1 overflow-hidden rounded-2xl text-slate-900">{board}</div>}
      </div>

      {/* أزرار التحكم */}
      <div className="flex flex-wrap items-center justify-center gap-2 bg-slate-950/75 px-3 py-3">
        <button
          type="button"
          onClick={toggleMic}
          className={`flex h-11 items-center gap-1.5 rounded-2xl px-4 text-sm font-bold transition active:scale-95 ${
            micOn ? 'bg-slate-700 text-white hover:bg-slate-600' : 'bg-rose-600 text-white'
          }`}
        >
          <span>{micOn ? '🎤' : '🔇'}</span>
          <span className="hidden sm:inline">{t(micOn ? 'liveMicOn' : 'liveMicOff')}</span>
        </button>

        <button
          type="button"
          onClick={toggleCam}
          className={`flex h-11 items-center gap-1.5 rounded-2xl px-4 text-sm font-bold transition active:scale-95 ${
            camOn ? 'bg-slate-700 text-white hover:bg-slate-600' : 'bg-rose-600 text-white'
          }`}
        >
          <span>{camOn ? '📹' : '🚫'}</span>
          <span className="hidden sm:inline">{t(camOn ? 'liveCamOn' : 'liveCamOff')}</span>
        </button>

        {camOn && (
          <button
            type="button"
            onClick={flipCam}
            title={t('liveFlipCam')}
            className="grid h-11 w-11 place-items-center rounded-2xl bg-slate-700 text-lg text-white hover:bg-slate-600 active:scale-95"
          >
            🔄
          </button>
        )}

        {canAlert && (
          <button
            type="button"
            disabled={state !== 'connected'}
            onClick={sendAlert}
            className={`flex h-11 items-center gap-1.5 rounded-2xl px-4 text-sm font-extrabold transition active:scale-95 disabled:opacity-40 ${
              alertSent ? 'bg-emerald-500 text-white' : 'bg-amber-400 text-slate-950 hover:bg-amber-300'
            }`}
          >
            <span>🔔</span>
            <span>{t(alertSent ? 'liveAlertSent' : 'liveAlertBtn')}</span>
          </button>
        )}

        {extraControls}

        {onLeave && (
          <button
            type="button"
            onClick={onLeave}
            className="flex h-11 items-center gap-1.5 rounded-2xl bg-rose-600 px-4 text-sm font-extrabold text-white hover:bg-rose-700 active:scale-95"
          >
            <span>🚪</span>
            <span>{t('liveLeave')}</span>
          </button>
        )}
      </div>
    </div>
  )
}
