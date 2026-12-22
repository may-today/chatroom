import { useEffect, useRef } from 'react'
import { useMediaQuery } from '../lib/use-media-query'

/** Screen pixels per snow pixel: the canvas is drawn this much smaller and scaled up, blocky. */
const SNOW_PIXEL = 3
/** Snow pixels of screen area per flake. */
const SNOW_AREA_PER_FLAKE = 1400
/** A choppy frame rate, like an old game. */
const SNOW_FRAME_MS = 60
const SNOW_COLORS = ['#ffffff', '#dfe8ff', '#b8c8e8']

interface Flake {
  x: number
  y: number
  speed: number
  phase: number
  /** 0: one pixel, 1: a 2×2 block, 2: a plus. */
  shape: number
  color: string
}

/** Light pixel snow drifting down over the whole window; nothing under reduced motion. */
export function Snow() {
  const ref = useRef<HTMLCanvasElement>(null)
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)')

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx || reducedMotion) return
    let width = 0
    let height = 0
    let flakes: Flake[] = []
    const spawn = (y: number): Flake => ({
      x: Math.random() * width,
      y,
      speed: 0.2 + Math.random() * 0.4,
      phase: Math.random() * Math.PI * 2,
      shape: Math.random() < 0.6 ? 0 : Math.random() < 0.6 ? 1 : 2,
      color: SNOW_COLORS[Math.floor(Math.random() * SNOW_COLORS.length)],
    })
    const resize = () => {
      width = canvas.width = Math.ceil(innerWidth / SNOW_PIXEL)
      height = canvas.height = Math.ceil(innerHeight / SNOW_PIXEL)
      flakes = Array.from({ length: Math.round((width * height) / SNOW_AREA_PER_FLAKE) }, () => spawn(Math.random() * height))
    }
    resize()
    window.addEventListener('resize', resize)

    let last = 0
    let frame = requestAnimationFrame(tick)
    function tick(t: number) {
      frame = requestAnimationFrame(tick)
      if (!ctx || t - last < SNOW_FRAME_MS) return
      last = t
      ctx.clearRect(0, 0, width, height)
      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i]
        f.y += f.speed
        f.phase += 0.03
        if (f.y > height + 2) flakes[i] = spawn(-2)
        const x = Math.round(f.x + Math.sin(f.phase) * 3)
        const y = Math.round(f.y)
        ctx.fillStyle = f.color
        if (f.shape === 0) ctx.fillRect(x, y, 1, 1)
        else if (f.shape === 1) ctx.fillRect(x, y, 2, 2)
        else {
          ctx.fillRect(x - 1, y, 3, 1)
          ctx.fillRect(x, y - 1, 1, 3)
        }
      }
    }
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', resize)
      ctx.clearRect(0, 0, width, height)
    }
  }, [reducedMotion])

  return (
    <canvas ref={ref} aria-hidden="true" className="pointer-events-none fixed inset-0 z-10 h-full w-full opacity-60 [image-rendering:pixelated]" />
  )
}

/** Warm bulbs, like old incandescent fairy lights. */
const BULB_COLORS = ['text-[#ffb347]', 'text-[#ff7a5c]', 'text-[#ffe3a3]', 'text-[#9fd98a]']
const BULBS = 80
/** Each light starts its slow twinkle at its own point, so the string glimmers instead of flashing. */
const twinkle = (i: number) => ({ animationDelay: `${-((i * 1.37) % 4)}s` })

/** A string of softly twinkling bulbs under the BBS header. */
export function Lights() {
  return (
    <div aria-hidden="true" className="overflow-hidden whitespace-nowrap px-1 font-mono text-xs leading-tight text-zinc-700">
      {Array.from({ length: BULBS }, (_, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: a fixed row
        <span key={i}>
          ─
          <span className={`${BULB_COLORS[i % BULB_COLORS.length]} xmas-twinkle`} style={twinkle(i)}>
            ●
          </span>
        </span>
      ))}
    </div>
  )
}

/** The tree in ASCII: `*` needles, `o` and `@` ornaments that twinkle, a star, a trunk and two presents. */
const TREE = [
  '     ★     ',
  '     *     ',
  '    *o*    ',
  '   **@**   ',
  '  *o***o*  ',
  ' ***@*@*** ',
  '*o*******o*',
  '[+] ||| [+]',
]

const TREE_CHAR: Record<string, string> = {
  '★': 'text-[#ffd76a] xmas-twinkle',
  '*': 'text-ansi-green',
  o: 'text-[#ff7a5c] xmas-twinkle',
  '@': 'text-[#ffb347] xmas-twinkle',
  '|': 'text-[#b07040]',
  '+': 'text-ansi-yellow',
}
/** The presents' wrapping: red on the left, blue on the right. */
const wrap = (x: number) => (x < 5 ? 'text-ansi-red' : 'text-ansi-blue')

export function Tree() {
  return (
    <pre aria-hidden="true" className="font-mono leading-tight">
      {TREE.map((row, y) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: fixed art
        <span key={y} className="block">
          {[...row].map((ch, x) => {
            const color = ch === '[' || ch === ']' ? wrap(x) : TREE_CHAR[ch]
            return color ? (
              // biome-ignore lint/suspicious/noArrayIndexKey: fixed art
              <span key={x} className={color} style={color.includes('twinkle') ? twinkle(x * 7 + y * 3) : undefined}>
                {ch}
              </span>
            ) : (
              ch
            )
          })}
        </span>
      ))}
    </pre>
  )
}
