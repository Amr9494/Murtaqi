import { useEffect, useRef, useState } from 'react'

interface YTPlayer {
  playVideo(): void
  pauseVideo(): void
  seekTo(s: number, allowSeekAhead: boolean): void
  getCurrentTime(): number
  setPlaybackRate(r: number): void
  destroy(): void
}
interface YTApi {
  Player: new (
    el: HTMLElement,
    o: {
      host?: string
      videoId: string
      width: string
      height: string
      playerVars: Record<string, number>
      events: { onReady: () => void; onStateChange: (e: { data: number }) => void; onError: () => void }
    }
  ) => YTPlayer
}
declare global {
  interface Window {
    YT?: YTApi
    onYouTubeIframeAPIReady?: () => void
  }
}

let loading: Promise<YTApi> | null = null
function loadApi() {
  if (window.YT?.Player) return Promise.resolve(window.YT)
  loading ??= new Promise<YTApi>((resolve, reject) => {
    window.onYouTubeIframeAPIReady = () => resolve(window.YT!)
    const s = document.createElement('script')
    s.src = 'https://www.youtube.com/iframe_api'
    s.onerror = () => {
      loading = null
      reject(new Error('youtube'))
    }
    document.head.appendChild(s)
  })
  return loading
}

/** مشغّل يوتيوب الرسمي (الفيديو بيفضل ظاهر، والصوت بيتشغل من قناة صاحبه) */
export function useYouTube(videoId: string) {
  const box = useRef<HTMLDivElement>(null)
  const player = useRef<YTPlayer | null>(null)
  const [ready, setReady] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [error, setError] = useState(false)

  useEffect(() => {
    let live = true
    loadApi()
      .then((YT) => {
        if (!live || !box.current) return
        const el = document.createElement('div')
        box.current.replaceChildren(el)
        player.current = new YT.Player(el, {
          host: 'https://www.youtube-nocookie.com',
          videoId,
          width: '100%',
          height: '100%',
          playerVars: { playsinline: 1, rel: 0, cc_load_policy: 0 },
          events: {
            onReady: () => live && setReady(true),
            onStateChange: (e) => live && setPlaying(e.data === 1 || e.data === 3),
            onError: () => live && setError(true)
          }
        })
      })
      .catch(() => live && setError(true))
    return () => {
      live = false
      player.current?.destroy()
      player.current = null
    }
  }, [videoId])

  return { box, player, ready, playing, error }
}

export const videoLink = (id: string) => `https://www.youtube.com/watch?v=${id}`
