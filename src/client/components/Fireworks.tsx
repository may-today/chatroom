import { useEffect, useRef, useState } from 'react'
import type { ChatUser, Firework, NAME_COLOR_COUNT } from '../../shared/protocol'
import { chatClient } from '../lib/chat-client'
import { useMediaQuery } from '../lib/use-media-query'
import { Username } from './Username'

/** Screen pixels per firework pixel, as for the snow. */
const PIXEL = 3
/** A choppy frame rate, like an old game. */
const FRAME_MS = 50
const LAUNCH_MS = 900
const BURST_MS = 2000
const SHOW_MS = LAUNCH_MS + BURST_MS
/** Burst progress of the single still frame shown under reduced motion. */
const STILL_PROGRESS = 0.4
/** Burst progress between the pixels of a spark's tail. */
const TAIL_STEP = 0.035
/** Fireworks of one batch go up this far apart. */
const STAGGER_MS = 50
/** Full-size bursts the sky holds; past that new ones shrink, so a crowd covers about the same area of chat. */
const SKY_CAPACITY = 6
const MIN_SCALE = 0.32
/** Bursts with a smaller radius (in firework pixels) draw half the sparks, one pixel each, so they don't clump into blobs. */
const SPARSE_RADIUS = 24
const GOLD = ['#ffd76a', '#a8642c'] as const
/** Bright and fading shade per name color, in the order of NAME_COLORS. */
const COLORS = [
  ['#ff6b6b', '#8f2f2f'],
  ['#5fe0a8', '#2a6b50'],
  ['#ffe070', '#8a6a20'],
  ['#6ea8ff', '#2f4f8f'],
  ['#d78bea', '#6b3f78'],
  ['#5fe6f0', '#2a6f78'],
  ['#93c5fd', '#3f5f8f'],
  ['#c4b5fd', '#5b4f90'],
  ['#ff9fd0', '#8f4068'],
  ['#6ee7b7', '#2f7058'],
  ['#ffb060', '#8f5520'],
  ['#bef264', '#5a7a28'],
] as const satisfies { length: typeof NAME_COLOR_COUNT }

type Shades = readonly [bright: string, fading: string]

interface Spark {
  /** Final offset from the centre, in burst radii. */
  x: number
  y: number
  /** Burst progress at which it goes out. */
  life: number
  shades: Shades
}

interface Show extends Firework {
  /** Burst size, 1 unless the sky is crowded. */
  scale: number
  start: number
  /** Where it bursts, as fractions of the window. */
  x: number
  y: number
  /** How far sparks fall by the end, in burst radii. */
  gravity: number
  /** Pixels in each spark's tail. */
  tail: number
  sparks: Spark[]
}

/** Shape and place follow from the seed, so all screens agree; `start` and `scale` are this screen's. */
function createShow({ user, seed }: Firework, start: number, scale: number): Show {
  const random = seededRandom(seed)
  const shades = COLORS[user.color] ?? GOLD
  const base = { user, seed, start, scale, x: 0.2 + random() * 0.6, y: 0.2 + random() * 0.25 }
  const spark = (angle: number, reach: number, color: Shades): Spark => ({
    x: Math.cos(angle) * reach,
    y: Math.sin(angle) * reach,
    life: 0.7 + random() * 0.3,
    shades: color,
  })
  const ring = (count: number, reach: number, color: Shades) =>
    Array.from({ length: count }, (_, i) => spark((i / count) * Math.PI * 2, reach, color))

  const shape = Math.floor(random() * 3)
  // Peony: a full ball of sparks.
  if (shape === 0) {
    const sparks = Array.from({ length: 64 }, () => spark(random() * Math.PI * 2, Math.sqrt(random()), random() < 0.2 ? GOLD : shades))
    return { ...base, gravity: 0.35, tail: 2, sparks }
  }
  // Double ring.
  if (shape === 1) return { ...base, gravity: 0.25, tail: 3, sparks: [...ring(32, 1, shades), ...ring(14, 0.45, GOLD)] }
  // Willow: long tails that droop.
  return { ...base, gravity: 0.9, tail: 6, sparks: [...ring(22, 0.95, shades), ...ring(12, 0.5, GOLD)] }
}

/** Mulberry32. */
function seededRandom(seed: number): () => number {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
  }
}

function drawRocket(ctx: CanvasRenderingContext2D, show: Show, progress: number) {
  const { width, height } = ctx.canvas
  const x = Math.round(show.x * width)
  const y = Math.round(height + (show.y * height - height) * (1 - (1 - progress) ** 2))
  ctx.fillStyle = GOLD[1]
  ctx.fillRect(x, y + 5, 1, 4)
  ctx.fillStyle = GOLD[0]
  ctx.fillRect(x, y + 2, 1, 3)
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(x, y, 1, 2)
}

function drawBurst(ctx: CanvasRenderingContext2D, show: Show, progress: number) {
  const { width, height } = ctx.canvas
  const radius = Math.min(width, height) * 0.27 * show.scale
  const sparse = radius < SPARSE_RADIUS
  for (const [index, { x, y, life, shades }] of show.sparks.entries()) {
    if (progress > life || (sparse && index % 2 === 1)) continue
    // Tail first, so the head stays on top.
    for (let i = show.tail; i >= 0; i--) {
      const t = progress - i * TAIL_STEP
      if (t < 0) continue
      const spread = 1 - (1 - t) ** 3
      const size = i === 0 && !sparse && progress < life * 0.6 ? 2 : 1
      ctx.fillStyle = i > 0 || progress > life * 0.8 ? shades[1] : progress < 0.1 ? '#ffffff' : shades[0]
      ctx.fillRect(
        Math.round(show.x * width + x * spread * radius),
        Math.round(show.y * height + (y * spread + show.gravity * t * t) * radius),
        size,
        size,
      )
    }
  }
}

/** The room's fireworks over the whole window, with the name of who set it off unless the sky is crowded; `me` always gets the full size and name. Reduced motion gets a still burst. */
export function Fireworks({ me }: { me: ChatUser }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [shows, setShows] = useState<Show[]>([])
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)')

  useEffect(
    () =>
      chatClient.onFireworks((fireworks) => {
        // A background tab would only save them up and show them late.
        if (document.hidden) return
        const now = performance.now()
        setShows((current) => {
          const flying = current.filter((s) => now < s.start + SHOW_MS)
          const scale = Math.max(MIN_SCALE, Math.min(1, Math.sqrt(SKY_CAPACITY / (flying.length + fireworks.length))))
          const added = fireworks.map((f, i) => {
            const mine = f.user.name === me.name && f.user.suffix === me.suffix
            return createShow(f, now + i * STAGGER_MS, mine ? 1 : scale)
          })
          return [...flying, ...added]
        })
      }),
    [me],
  )

  // Clears the sky once the last one is out; until then each arrival drops the finished ones.
  useEffect(() => {
    const last = shows.at(-1)
    if (!last) return
    const timer = setTimeout(() => setShows([]), last.start + SHOW_MS - performance.now())
    return () => clearTimeout(timer)
  }, [shows])

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx || shows.length === 0) return
    const draw = (now: number) => {
      // Also clears the canvas.
      canvas.width = Math.ceil(innerWidth / PIXEL)
      canvas.height = Math.ceil(innerHeight / PIXEL)
      for (const show of shows) {
        const age = now - show.start
        if (reducedMotion) drawBurst(ctx, show, STILL_PROGRESS)
        else if (age < 0) continue
        else if (age < LAUNCH_MS) drawRocket(ctx, show, age / LAUNCH_MS)
        else drawBurst(ctx, show, (age - LAUNCH_MS) / BURST_MS)
      }
    }
    draw(performance.now())
    if (reducedMotion) return () => ctx.clearRect(0, 0, canvas.width, canvas.height)

    let last = 0
    let frame = requestAnimationFrame(tick)
    function tick(t: number) {
      frame = requestAnimationFrame(tick)
      if (t - last < FRAME_MS) return
      last = t
      draw(t)
    }
    return () => {
      cancelAnimationFrame(frame)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
    }
  }, [shows, reducedMotion])

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
      <canvas ref={ref} className="h-full w-full [image-rendering:pixelated]" />
      {shows.filter((show) => show.scale === 1).map((show) => (
        <span
          key={show.seed}
          className="firework-label absolute max-w-[40vw] -translate-x-1/2 truncate bg-black/70 px-1 text-sm"
          style={{ left: `${show.x * 100}%`, top: `${show.y * 100}%`, animationDuration: `${SHOW_MS}ms` }}
        >
          <Username user={show.user} />
        </span>
      ))}
    </div>
  )
}
