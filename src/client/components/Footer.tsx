import { Info } from 'lucide-react'
import { useState } from 'react'

const LINK = 'text-sky-200'

export function Footer() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        type="button"
        aria-label="关于"
        className="absolute bottom-2 right-2 z-10 flex items-center justify-center w-7 h-7 bg-transparent border border-zinc-800 rounded-md transition-colors hover:bg-zinc-900 cursor-pointer"
        onClick={() => setOpen(!open)}
      >
        <Info size={12} className="opacity-60" />
      </button>
      {open && (
        <>
          <button
            type="button"
            aria-label="关闭"
            className="absolute inset-0 bg-black/50 z-20 cursor-default"
            onClick={() => setOpen(false)}
          />
          <div className="absolute bottom-10 right-2 flex flex-col space-y-2 px-4 py-2 border border-zinc-800 bg-zinc-950 rounded-md text-xs z-30">
            <h1>「透露」聊天室</h1>
            <div>
              <p>
                制作:{' '}
                <a className={LINK} target="_blank" rel="noreferrer" href="https://ddiu.io">
                  Diu
                </a>
              </p>
              <p>
                源代码:{' '}
                <a className={LINK} target="_blank" rel="noreferrer" href="https://github.com/may-today/mayday.land">
                  may-today/mayday.land
                </a>
              </p>
            </div>
            <div>
              <p>
                《透露》8bit改编:{' '}
                <a className={LINK} target="_blank" rel="noreferrer" href="https://miugrey.com.cn">
                  miuGrey
                </a>
              </p>
              <p>部分ascii字符画来自: ringomango</p>
              <p>字体: Cubic-11</p>
            </div>
          </div>
        </>
      )}
    </>
  )
}
