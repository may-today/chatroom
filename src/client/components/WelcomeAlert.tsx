import { useEffect, useState } from 'react'

const SEEN_KEY = 'maydayland_alert'

/** Room notice dialog, shown once per browser session. */
export function WelcomeAlert({ message }: { message: string }) {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    if (sessionStorage.getItem(SEEN_KEY)) return
    const timer = setTimeout(() => {
      setVisible(true)
      sessionStorage.setItem(SEEN_KEY, '1')
    }, 1500)
    return () => clearTimeout(timer)
  }, [])

  if (!visible) return null
  return (
    <div className="absolute inset-0 flex items-center justify-center bg-black/50 z-20">
      <div className="flex flex-col items-center space-y-4 px-6 py-4 max-w-md m-6 border border-zinc-800 bg-zinc-950 rounded-md z-30">
        <h1 className="text-center">「透露」聊天室须知</h1>
        <p className="text-sm">{message}</p>
        <button
          type="button"
          className="inline-block bg-zinc-800 border border-zinc-600 px-4 py-1 cursor-pointer hover:bg-zinc-700"
          onClick={() => setVisible(false)}
        >
          我知道了
        </button>
      </div>
    </div>
  )
}
