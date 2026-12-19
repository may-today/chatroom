import type { ReactNode } from 'react'

/**
 * Visible submit for a terminal prompt, so phones can continue without the keyboard's Enter.
 * Pressing it doesn't take focus from the input, so an open keyboard stays open.
 */
export function SubmitButton({ disabled, children }: { disabled: boolean; children: ReactNode }) {
  return (
    <button
      type="submit"
      disabled={disabled}
      onMouseDown={(event) => event.preventDefault()}
      className="min-h-11 shrink-0 cursor-pointer whitespace-nowrap px-1 text-ansi-cyan enabled:hover:bg-ansi-cyan enabled:hover:text-black focus-visible:bg-ansi-cyan focus-visible:text-black focus-visible:outline-none disabled:cursor-default disabled:opacity-40 sm:min-h-0"
    >
      [ {children} ]
    </button>
  )
}
