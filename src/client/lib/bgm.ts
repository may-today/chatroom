const TRACKS = {
  login: '/assets/login.mp3',
  loginFinished: '/assets/login_finished.mp3',
  chat: '/assets/chat.mp3',
} as const

/** Background music: login loop → (after joining) login jingle once → chat loop. */
class BackgroundMusic {
  private el: HTMLAudioElement | null = null
  private started = false
  private joined = false
  private readonly listeners = new Set<() => void>()

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  isPlaying = () => this.el !== null && !this.el.paused

  toggle() {
    this.started = true
    const el = this.audio()
    if (el.paused) play(el)
    else el.pause()
  }

  /** Browsers block autoplay, so the login loop starts on the first click anywhere. */
  startIfIdle() {
    if (this.started) return
    this.started = true
    play(this.audio())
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
      play(el)
    }
    play(el)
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

/** play() rejects when autoplay is blocked; the element then stays paused and the UI shows it. */
function play(el: HTMLAudioElement) {
  el.play().catch(() => {})
}

export const bgm = new BackgroundMusic()
