import clsx from 'clsx'
import { LIMITS } from '../../shared/protocol'
import type { Command } from '../lib/commands'

/** Phones only (wider screens have the F-key): a chip set into the top border of the prompt pane, refilling while it cools down. */
export function FireworkButton({ command, ready }: { command: Command; ready: boolean }) {
  return (
    <button
      type="button"
      disabled={command.disabled}
      className="group absolute top-0 right-2 z-10 flex min-h-11 -translate-y-1/2 cursor-pointer items-center bg-transparent disabled:cursor-default sm:hidden"
      // Keeps the focus, and with it the on-screen keyboard, in the message input.
      onMouseDown={(event) => event.preventDefault()}
      onClick={command.run}
    >
      <span
        className={clsx(
          'relative flex items-center gap-1.5 overflow-hidden border-x-4 border-black px-2.5 py-1 text-sm leading-tight',
          command.disabled ? 'bg-zinc-800 text-zinc-400' : 'bg-ansi-yellow text-black group-active:bg-white',
        )}
      >
        {!ready && (
          <span
            aria-hidden="true"
            className="firework-refill absolute inset-0 origin-left bg-ansi-yellow/35"
            style={{ animationDuration: `${LIMITS.fireworkCooldownMs}ms` }}
          />
        )}
        <svg aria-hidden="true" viewBox="0 0 11 11" shapeRendering="crispEdges" className="relative size-[11px]" fill="currentColor">
          <path d="M5 0h1v3H5zM5 8h1v3H5zM0 5h3v1H0zM8 5h3v1H8zM1 1h1v1H1zM2 2h1v1H2zM9 1h1v1H9zM8 2h1v1H8zM1 9h1v1H1zM2 8h1v1H2zM9 9h1v1H9zM8 8h1v1H8zM5 5h1v1H5z" />
        </svg>
        <span className="relative">{command.label}</span>
      </span>
    </button>
  )
}
