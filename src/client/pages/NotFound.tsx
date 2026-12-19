import { useEffect } from 'react'
import { TelnetWindow } from '../components/TelnetWindow'
import { useCrtSetting } from '../lib/crt'

const MODIFIERS: Record<string, true> = { Shift: true, Control: true, Alt: true, Meta: true, CapsLock: true }

/** A telnet session that failed to reach a board; any key goes back to the room. */
export function NotFound() {
  const crt = useCrtSetting()
  const host = location.hostname

  useEffect(() => {
    const back = (event: KeyboardEvent) => {
      if (!MODIFIERS[event.key] && !event.ctrlKey && !event.metaKey) location.assign('/')
    }
    window.addEventListener('keydown', back)
    return () => window.removeEventListener('keydown', back)
  }, [])

  return (
    <TelnetWindow
      crt={crt.on}
      status={
        <div className="flex bg-win px-0.5 pt-[3px] pb-0.5 text-xs text-black sm:text-sm">
          <span className="win-inset px-2 py-0.5">
            <span className="text-[#c00000]">○</span> 连接失败
          </span>
        </div>
      }
    >
      <main className="flex-1 overflow-y-auto px-4 pt-2">
        <p className="text-zinc-500">Trying {host}...</p>
        <p>
          telnet: Unable to connect to remote host: <span className="text-ansi-red">找不到版面</span>{' '}
          <span className="text-ansi-yellow">{location.pathname}</span>
        </p>
        <p className="text-zinc-500">Connection closed by foreign host.</p>
        <p className="mt-4">
          <a className="text-ansi-cyan hover:underline" href="/">
            [ 按任意键回到「透露」聊天室 ]
          </a>
        </p>
      </main>
    </TelnetWindow>
  )
}
