import { useEffect, useRef, type ReactNode } from 'react'
import { Box } from './Box'

/** Modal in a double-line box; Esc, the button or a click outside closes it. */
export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const confirmRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const dialog = ref.current
    if (dialog && !dialog.open) dialog.showModal()
    // showModal() focuses the first focusable (often a link); the button is what Enter should hit.
    confirmRef.current?.focus()
  }, [])

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: backdrop click; Esc is handled by <dialog> itself
    <dialog
      ref={ref}
      aria-label={title}
      onClose={onClose}
      onClick={(event) => event.target === event.currentTarget && ref.current?.close()}
      className="m-auto w-[calc(100%-3rem)] max-w-md bg-transparent p-0 text-[#f6f6f6] backdrop:bg-black/60"
    >
      <Box double title={title} className="mt-3 bg-black px-6 pt-6 pb-4">
        <div className="text-sm leading-relaxed">{children}</div>
        <form method="dialog" className="mt-4 text-center">
          <button ref={confirmRef} type="submit" className="cursor-pointer px-2 hover:bg-ansi-cyan hover:text-black focus-visible:bg-ansi-cyan focus-visible:text-black focus-visible:outline-none">
            [ 确定 ]
          </button>
        </form>
      </Box>
    </dialog>
  )
}
