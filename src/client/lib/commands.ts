import { useEffect, useEffectEvent } from 'react'

/** One action, reachable from the menu bar, the function-key bar and its key. */
export interface Command {
  /** `KeyboardEvent.key`, e.g. "F2". */
  key?: string
  label: string
  run: () => void
  disabled?: boolean
}

/**
 * Binds each enabled command's key. Capture phase, so a key that also counts as the
 * first interaction (which may start the music) acts before that listener.
 */
export function useHotkeys(commands: Command[]) {
  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return
    const command = commands.find((c) => c.key === event.key && !c.disabled)
    if (!command) return
    event.preventDefault()
    command.run()
  })
  useEffect(() => {
    const listener = (event: KeyboardEvent) => onKey(event)
    window.addEventListener('keydown', listener, { capture: true })
    return () => window.removeEventListener('keydown', listener, { capture: true })
  }, [])
}
