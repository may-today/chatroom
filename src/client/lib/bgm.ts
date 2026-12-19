const TRACKS = {
  login: '/assets/login.mp3',
  loginFinished: '/assets/login_finished.mp3',
  chat: '/assets/chat.mp3',
} as const

/** Background music: login loop → (after joining) login jingle once → chat loop. */
class BackgroundMusic {
  private el: HTMLAudioElement | null = null
  private context: AudioContext | null = null
  private analyser: AnalyserNode | null = null
  private started = false
  private joined = false
  private readonly listeners = new Set<() => void>()

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  isPlaying = () => this.el !== null && !this.el.paused

  /** Fills `out` with frequency levels (0–255, low to high); false when there is nothing to show. */
  readSpectrum(out: Uint8Array<ArrayBuffer>): boolean {
    if (!this.analyser || !this.isPlaying()) return false
    this.analyser.getByteFrequencyData(out)
    return true
  }

  /** Seconds into the current track and its length (NaN until the metadata loads); null before any audio exists. */
  position(): { current: number; duration: number } | null {
    return this.el && { current: this.el.currentTime, duration: this.el.duration }
  }

  toggle() {
    this.started = true
    const el = this.audio()
    if (el.paused) this.play(el)
    else el.pause()
  }

  /** Browsers block autoplay, so the login loop starts on the first click anywhere. */
  startIfIdle() {
    if (this.started) return
    this.started = true
    this.play(this.audio())
  }

  playJoinSequence() {
    if (this.joined) return
    this.started = this.joined = true
    const el = this.audio()
    el.loop = false
    el.src = TRACKS.loginFinished
    el.onended = () => {
      el.onended = null
      el.src = TRACKS.chat
      el.loop = true
      this.play(el)
    }
    this.play(el)
  }

  /** play() rejects when autoplay is blocked; the element then stays paused and the UI shows it. */
  private play(el: HTMLAudioElement) {
    this.connectAnalyser(el)
    el.play().catch(() => {})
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
      const el = new Audio(TRACKS.login)
      el.loop = true
      const emit = () => {
        for (const listener of this.listeners) listener()
      }
      el.addEventListener('play', emit)
      el.addEventListener('pause', emit)
      this.el = el
    }
    return this.el
  }
}

export const bgm = new BackgroundMusic()
