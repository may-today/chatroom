import { useEffect, useState, type FormEvent } from 'react'
import { LIMITS, type ChatUser } from '../../shared/protocol'
import type { ConnectionStatus } from '../lib/chat-client'
import { Username } from './Username'

interface SendBoxProps {
  user: ChatUser
  status: ConnectionStatus
  roomOpen: boolean
  cooldownUntil: number
  onSend: (text: string) => boolean
}

export function SendBox({ user, status, roomOpen, cooldownUntil, onSend }: SendBoxProps) {
  const [text, setText] = useState('')
  const [now, setNow] = useState(Date.now)
  const remaining = Math.max(0, Math.ceil((cooldownUntil - now) / 1000))
  const disabled = !roomOpen || status !== 'open'

  useEffect(() => {
    setNow(Date.now())
    if (cooldownUntil <= Date.now()) return
    const timer = setInterval(() => {
      const t = Date.now()
      setNow(t)
      if (t >= cooldownUntil) clearInterval(timer)
    }, 250)
    return () => clearInterval(timer)
  }, [cooldownUntil])

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (disabled || remaining > 0 || !text.trim()) return
    if (onSend(text)) setText('')
  }

  return (
    <form className="flex sm:items-center flex-col sm:flex-row px-4 py-2 border-t border-zinc-700 bg-black" onSubmit={handleSubmit}>
      <label htmlFor="text" className="mr-10 sm:mr-2">
        <Username user={user} />
        <span className="text-ansi-white ml-2">$</span>
        {remaining > 0 && <span className="ml-2 px-1 border border-zinc-700 text-sm">{remaining}s</span>}
      </label>
      <input
        id="text"
        type="text"
        className="flex-1 bg-transparent focus:outline-none caret-sky-500 mr-10 placeholder:text-zinc-600"
        value={text}
        onChange={(e) => setText(e.currentTarget.value)}
        // biome-ignore lint/a11y/noAutofocus: the input is the terminal prompt
        autoFocus
        required
        maxLength={LIMITS.messageMaxLength}
        autoComplete="off"
        enterKeyHint="send"
        readOnly={disabled}
        placeholder={!roomOpen ? '「透露」聊天室打烊中' : status !== 'open' ? '连接中…' : '请输入消息...'}
      />
    </form>
  )
}
