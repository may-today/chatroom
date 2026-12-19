import { formatClock, formatDuration, useNow } from '../lib/time'
import { Box } from './Box'

/** 3×5 block digits for the countdown. */
const GLYPHS: Record<string, string[]> = {
  '0': ['███', '█ █', '█ █', '█ █', '███'],
  '1': [' █ ', '██ ', ' █ ', ' █ ', '███'],
  '2': ['███', '  █', '███', '█  ', '███'],
  '3': ['███', '  █', '███', '  █', '███'],
  '4': ['█ █', '█ █', '███', '  █', '  █'],
  '5': ['███', '█  ', '███', '  █', '███'],
  '6': ['███', '█  ', '███', '█ █', '███'],
  '7': ['███', '  █', '  █', '  █', '  █'],
  '8': ['███', '█ █', '███', '█ █', '███'],
  '9': ['███', '█ █', '███', '  █', '███'],
  ':': [' ', '▪', ' ', '▪', ' '],
}

interface ClosedScreenProps {
  nextChange: number | null
  hours: string | null | undefined
  timeZone: string | undefined
}

/** Shown in place of the prompt (lobby) or over the log (room) while the room is closed. */
export function ClosedScreen({ nextChange, hours, timeZone }: ClosedScreenProps) {
  const now = useNow(1000)
  const left = formatDuration((nextChange ?? now) - now)

  return (
    <Box double title="本站打烊中" className="m-auto w-fit max-w-full bg-black px-5 pt-6 pb-4 text-center">
      {nextChange !== null && (
        <>
          <pre aria-hidden="true" className="font-mono text-lg leading-none text-ansi-yellow sm:text-2xl">
            {GLYPHS['0'].map((_, row) => [...left].map((c) => GLYPHS[c][row]).join(' ')).join('\n')}
          </pre>
          <p className="mt-3">
            距离 {formatClock(nextChange, timeZone)} 开站<span className="sr-only">，还有 {left}</span>
          </p>
        </>
      )}
      <div className="mt-2 text-sm text-zinc-400">
        {hours && <p>每天 {hours} 营业 · 打烊时清空全部留言</p>}
        <p>
          等不及？在终端里试试 <code className="text-ansi-cyan">curl {location.origin}/toulou</code>
        </p>
      </div>
    </Box>
  )
}
