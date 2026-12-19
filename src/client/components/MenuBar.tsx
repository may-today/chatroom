import clsx from 'clsx'
import { useEffect, useEffectEvent, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import type { Command } from '../lib/commands'

export interface Menu {
  label: string
  /** Opens the menu with Alt + this letter. */
  accessKey: string
  items: Command[]
}

/** Win98 menu bar: click or Alt+letter opens a menu; arrows move, Esc closes. */
export function MenuBar({ menus }: { menus: Menu[] }) {
  const [open, setOpen] = useState<number | null>(null)
  const barRef = useRef<HTMLDivElement>(null)

  const onAccessKey = useEffectEvent((event: KeyboardEvent) => {
    if (!event.altKey || event.ctrlKey || event.metaKey) return
    const index = menus.findIndex((m) => event.code === `Key${m.accessKey}`)
    if (index < 0) return
    event.preventDefault()
    setOpen(index)
  })
  useEffect(() => {
    const listener = (event: KeyboardEvent) => onAccessKey(event)
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [])

  useEffect(() => {
    if (open === null) return
    const bar = barRef.current
    const first = bar?.querySelector<HTMLElement>('[role="menuitem"]:not(:disabled)') ?? bar?.querySelector<HTMLElement>('[role="menu"]')
    first?.focus()
    const close = (event: PointerEvent) => {
      if (!bar?.contains(event.target as Node)) setOpen(null)
    }
    document.addEventListener('pointerdown', close)
    return () => document.removeEventListener('pointerdown', close)
  }, [open])

  const handleMenuKey = (event: ReactKeyboardEvent<HTMLDivElement>, index: number) => {
    const items = [...event.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"]:not(:disabled)')]
    const at = items.indexOf(document.activeElement as HTMLElement)
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp': {
        const step = event.key === 'ArrowDown' ? 1 : -1
        // From the menu itself (nothing focused yet), Down goes to the first item and Up to the last.
        const from = at < 0 && step > 0 ? -1 : at < 0 ? 0 : at
        items[(from + step + items.length) % items.length]?.focus()
        break
      }
      case 'ArrowLeft':
      case 'ArrowRight':
        setOpen((index + (event.key === 'ArrowRight' ? 1 : menus.length - 1)) % menus.length)
        break
      case 'Escape':
        setOpen(null)
        barRef.current?.querySelectorAll<HTMLElement>('[aria-haspopup]')[index]?.focus()
        break
      case 'Tab':
        setOpen(null)
        return
      default:
        return
    }
    event.preventDefault()
  }

  return (
    <div ref={barRef} className="relative z-30 flex bg-win px-0.5 py-0.5 text-sm text-black">
      {menus.map((menu, i) => (
        <div key={menu.label} className="relative">
          <button
            type="button"
            aria-haspopup="menu"
            aria-expanded={open === i}
            className={clsx('px-2 py-1.5 sm:py-0.5 cursor-pointer', open === i ? 'win-inset' : 'hover:win-raised')}
            onClick={() => setOpen(open === i ? null : i)}
            onPointerEnter={() => open !== null && setOpen(i)}
          >
            {menu.label}(<span className="underline">{menu.accessKey}</span>)
          </button>
          {open === i && (
            <div
              role="menu"
              tabIndex={-1}
              aria-label={menu.label}
              className="absolute left-0 top-full min-w-44 bg-win win-raised p-[3px] outline-none"
              onKeyDown={(event) => handleMenuKey(event, i)}
            >
              {menu.items.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  role="menuitem"
                  disabled={item.disabled}
                  className="flex w-full justify-between gap-8 px-5 py-1.5 sm:py-1 text-left outline-none cursor-pointer enabled:hover:bg-win-select enabled:hover:text-white focus:bg-win-select focus:text-white disabled:cursor-default disabled:text-win-shadow disabled:[text-shadow:1px_1px_#fff]"
                  onClick={() => {
                    setOpen(null)
                    item.run()
                  }}
                >
                  <span>{item.label}</span>
                  {item.key && <span>{item.key}</span>}
                </button>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
