import clsx from 'clsx'
import type { Command } from '../lib/commands'

/** Bottom function-key line. Phones have no F-keys: touch buttons in the lobby, nothing in the room, where the menus cover it. */
export function FnKeyBar({ commands, inRoom }: { commands: Command[]; inRoom: boolean }) {
  return (
    <nav aria-label="功能键" className={clsx('order-2 gap-1 px-2 sm:order-4 sm:flex sm:gap-5 sm:px-4 sm:py-1', inRoom ? 'hidden' : 'flex')}>
      {commands.map((command) => (
        <button
          key={command.label}
          type="button"
          disabled={command.disabled}
          className="flex min-h-11 flex-1 items-center justify-center gap-1.5 cursor-pointer enabled:hover:text-ansi-yellow disabled:cursor-default disabled:opacity-40 sm:min-h-0 sm:flex-none"
          onClick={command.run}
        >
          {command.key && <kbd className="hidden bg-ansi-cyan px-1 font-bbs text-black sm:inline">{command.key}</kbd>}
          <span>{command.label}</span>
        </button>
      ))}
    </nav>
  )
}
