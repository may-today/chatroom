import { CHRISTMAS } from './holiday'

interface Track {
  src: string
  title: string
  /** Evens out loudness between recordings: the element volume at full player volume. */
  level: number
}

const TOULOU: Track = { src: '/assets/chat.mp3', title: '透露 - 五月天', level: 1 }
const CHRISTMAS_NIGHT: Track = { src: '/assets/christmas.mp3', title: '聖誕夜驚魂 - 五月天', level: 0.5 }
/** The room's tracks (all 8-bit), played in turn and looped. */
const PLAYLIST = CHRISTMAS ? [CHRISTMAS_NIGHT, TOULOU] : [TOULOU]

/** Set to 'off' when someone pauses the music, so it stays quiet on their next visit. */
const MUTED_KEY = 'maydayland_music'
const VOLUME_KEY = 'maydayland_volume'
/** Past this point "previous" restarts the track instead of leaving it. */
const RESTART_AFTER_S = 3

function savedVolume(): number {
  const saved = Number.parseFloat(localStorage.getItem(VOLUME_KEY) ?? '')
  return saved >= 0 && saved <= 1 ? saved : 1
}

/** The room's music player: a looping playlist that sounds only while someone is in the room. */
class BackgroundMusic {
  private el: HTMLAudioElement | null = null
  private context: AudioContext | null = null
  private analyser: AnalyserNode | null = null
  private track = 0
  /** Whether music should sound; the track may still be downloading. */
  private on = false
  private level = savedVolume()
  /** Downloaded tracks as blob URLs, by playlist index. */
  private readonly loaded = new Map<number, string>()
  private readonly listeners = new Set<() => void>()

  readonly hasPlaylist = PLAYLIST.length > 1
  /** False on iOS, where only the hardware buttons change the volume. */
  readonly canSetVolume = Object.assign(new Audio(), { volume: 0.5 }).volume === 0.5

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  isPlaying = () => this.on
  title = () => PLAYLIST[this.track].title
  volume = () => this.level
  /** Whole seconds into the current track. */
  position = () => Math.floor(this.el?.currentTime ?? 0)
  /** Whole seconds, or 0 until the track has loaded. */
  duration = () => Math.floor(this.el?.duration || 0)

  /** Fills `out` with frequency levels (0–255, low to high); false when there is nothing to show. */
  readSpectrum(out: Uint8Array<ArrayBuffer>): boolean {
    if (!this.analyser || !this.on) return false
    this.analyser.getByteFrequencyData(out)
    return true
  }

  /** Starts the music on entering the room, unless this visitor turned it off. */
  autoplay() {
    if (localStorage.getItem(MUTED_KEY) === 'off') {
      if (!this.el) this.load(this.track)
    } else this.play()
  }

  /** Silences the music on leaving the room, without remembering it as turned off. */
  stop() {
    this.on = false
    this.el?.pause()
    this.emit()
  }

  toggle() {
    localStorage.setItem(MUTED_KEY, this.on ? 'off' : 'on')
    if (this.on) this.stop()
    else this.play()
  }

  next() {
    this.load((this.track + 1) % PLAYLIST.length)
  }

  previous() {
    if (this.position() >= RESTART_AFTER_S) this.seek(0)
    else this.load((this.track + PLAYLIST.length - 1) % PLAYLIST.length)
  }

  seek(seconds: number) {
    if (!this.el) return
    this.el.currentTime = seconds
    this.emit()
  }

  setVolume(volume: number) {
    this.level = volume
    localStorage.setItem(VOLUME_KEY, String(volume))
    this.applyVolume()
    this.emit()
  }

  private play() {
    this.on = true
    this.emit()
    if (!this.el) return this.load(this.track)
    const el = this.el
    this.connectAnalyser(el)
    if (!el.src) return // load() plays it once it arrives.
    el.play().catch((error: DOMException) => {
      // Autoplay blocked or unplayable: show it as paused. An AbortError only means a track change or pause cut in.
      if (error.name !== 'AbortError') this.stop()
    })
  }

  /**
   * Downloads the whole track before playing it. Cloudflare's static assets ignore Range requests,
   * and without those a streamed file cannot seek (and Safari may refuse to play it).
   */
  private load(index: number) {
    this.track = index
    const el = this.audio()
    el.pause()
    el.removeAttribute('src')
    el.load()
    this.applyVolume()
    this.emit()
    this.download(index).then((url) => {
      if (this.track !== index || el.src) return
      el.src = url
      if (this.on) this.play()
    })
  }

  private async download(index: number): Promise<string> {
    const { src } = PLAYLIST[index]
    const cached = this.loaded.get(index)
    if (cached) return cached
    try {
      const response = await fetch(src)
      if (!response.ok) return src
      const url = URL.createObjectURL(await response.blob())
      this.loaded.set(index, url)
      return url
    } catch {
      return src // Let the element try, and retry the download next time.
    }
  }

  private applyVolume() {
    if (this.el) this.el.volume = this.level * PLAYLIST[this.track].level
  }

  private emit = () => {
    for (const listener of this.listeners) listener()
  }

  /**
   * Routes the element through Web Audio for the spectrum. Only once the context is confirmed running:
   * a media element wired into a suspended context plays silently, and the wiring cannot be undone.
   */
  private connectAnalyser(el: HTMLAudioElement) {
    if (this.analyser) return
    try {
      this.context ??= new AudioContext()
    } catch {
      return // No Web Audio: the music plays, the spectrum stays flat.
    }
    const context = this.context
    context.resume().then(
      () => {
        if (context.state !== 'running' || this.analyser) return
        const analyser = context.createAnalyser()
        analyser.fftSize = 64
        analyser.smoothingTimeConstant = 0.75
        context.createMediaElementSource(el).connect(analyser).connect(context.destination)
        this.analyser = analyser
      },
      () => {},
    )
  }

  private audio(): HTMLAudioElement {
    if (!this.el) {
      const el = new Audio()
      el.addEventListener('timeupdate', this.emit)
      el.addEventListener('durationchange', this.emit)
      el.addEventListener('ended', () => this.next())
      this.el = el
    }
    return this.el
  }
}

export const bgm = new BackgroundMusic()
