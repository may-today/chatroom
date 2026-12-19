import { useEffect, useEffectEvent, useState, type ReactNode } from 'react'

export interface RevealLine {
  content: ReactNode
  /** Typed out one stage later than `content`, like a terminal still printing the line. */
  tail?: string
  className?: string
}

const STAGE_MS = 500

/** Prints `groups` one per stage (500ms apart), then calls `onDone`. */
export function StagedLines({ groups, className, onDone }: { groups: RevealLine[][]; className: string; onDone: () => void }) {
  const [stage, setStage] = useState(0)
  const done = useEffectEvent(onDone)

  useEffect(() => {
    const timers = groups.map((_, i) => setTimeout(() => setStage(i + 1), STAGE_MS * (i + 1)))
    return () => timers.forEach(clearTimeout)
  }, [groups])

  useEffect(() => {
    if (stage === groups.length) done()
  }, [stage, groups.length])

  return (
    <div className={className}>
      <p className="text-transparent">{'  ******************************  '}</p>
      {groups.slice(0, stage).map((group, i) =>
        group.map((line, j) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: static art, lines repeat verbatim
          <p key={`${i}-${j}`} className={line.className}>
            {line.content}
            {line.tail && <span className={stage > i + 1 ? undefined : 'text-transparent'}>{line.tail}</span>}
          </p>
        )),
      )}
    </div>
  )
}
