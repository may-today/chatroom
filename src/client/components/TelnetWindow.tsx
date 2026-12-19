import clsx from 'clsx'
import { useEffect, useState, type ReactNode } from 'react'

const CONTROL = 'flex items-center justify-center w-4 h-3.5 bg-win win-raised text-black text-[10px] leading-none'
const BOOTED_KEY = 'maydayland_booted'

interface TelnetWindowProps {
  menu?: ReactNode
  status: ReactNode
  /** Scanlines, vignette and glow over the terminal; the tube's power-on plays once per session. */
  crt: boolean
  children: ReactNode
}

/** A Win98-era Telnet client: the desktop and window chrome on wide screens, full-bleed on phones. */
export function TelnetWindow({ menu, status, crt, children }: TelnetWindowProps) {
  const [boot] = useState(() => sessionStorage.getItem(BOOTED_KEY) === null)
  useEffect(() => sessionStorage.setItem(BOOTED_KEY, '1'), [])

  return (
    <div className="flex h-svh w-screen bg-black sm:bg-desktop sm:p-6">
      <div className="mx-auto flex min-h-0 w-full max-w-6xl flex-col sm:bg-win sm:win-raised sm:p-[3px]">
        <div className="hidden sm:flex items-center justify-between gap-2 win-title px-1 py-[3px] text-white text-sm">
          <span className="truncate pl-1">CTerm — telnet://{location.hostname}:5525</span>
          <span aria-hidden="true" className="flex gap-0.5">
            <span className={CONTROL}>_</span>
            <span className={CONTROL}>□</span>
            <span className={`${CONTROL} ml-0.5`}>×</span>
          </span>
        </div>
        {menu}
        <div
          className={clsx(
            'relative flex min-h-0 flex-1 flex-col whitespace-pre-wrap bg-black sm:win-sunken sm:p-[2px]',
            crt && 'crt',
            crt && boot && 'crt-boot',
          )}
        >
          {children}
        </div>
        {status}
      </div>
    </div>
  )
}
