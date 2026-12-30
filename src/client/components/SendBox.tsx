import clsx from 'clsx'
import { useEffect, useState, type FormEvent } from 'react'
import { LIMITS, type ChatUser } from '../../shared/protocol'
import type { ConnectionStatus } from '../lib/chat-client'
import { SubmitButton } from './SubmitButton'
import { Username } from './Username'

const COOLDOWN_CELLS = 10

interface SendBoxProps {
  user: ChatUser
  status: ConnectionStatus
  rejection: string | null
  roomOpen: boolean
  cooldownUntil: number
  onSend: (text: string) => boolean
}

export function SendBox({ user, status, rejection, roomOpen, cooldownUntil, onSend }: SendBoxProps) {
  const [text, setText] = useState('')
  const [now, setNow] = useState(Date.now)
  const remaining = Math.max(0, Math.ceil((cooldownUntil - now) / 1000))
  const cooldownCells = Math.min(COOLDOWN_CELLS, Math.ceil(((cooldownUntil - now) / LIMITS.cooldownMs) * COOLDOWN_CELLS))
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
    <form className="flex flex-col px-3 pt-4 pb-2 sm:pt-3 sm:flex-row sm:items-center" onSubmit={handleSubmit}>
      <label htmlFor="text" className="sm:mr-2">
        <Username user={user} />
        <span className="text-ansi-white ml-2">$</span>
        {remaining > 0 && (
          <span className="ml-2 text-sm text-zinc-400">
            冷却 [<span className="font-mono text-ansi-yellow">{'■'.repeat(cooldownCells)}</span>
            <span className="font-mono text-zinc-600">{'□'.repeat(COOLDOWN_CELLS - cooldownCells)}</span>] {remaining}s
          </span>
        )}
      </label>
      <div className="flex flex-1 items-center gap-2">
        <input
          id="text"
          type="text"
          className="min-w-0 flex-1 bg-transparent focus:outline-none caret-sky-500 placeholder:text-zinc-600"
          value={text}
          onChange={(e) => setText(e.currentTarget.value)}
          // biome-ignore lint/a11y/noAutofocus: the input is the terminal prompt
          autoFocus
          required
          maxLength={LIMITS.messageMaxLength}
          autoComplete="off"
          enterKeyHint="send"
          readOnly={disabled}
          placeholder={
            status === 'rejected'
              ? (rejection ?? '连接被拒')
              : !roomOpen
                ? '「透露」聊天室打烊中'
                : status !== 'open'
                  ? '连接中…'
                  : '请输入消息...'
          }
        />
        {text.length > 0 && (
          <span className={clsx('shrink-0 text-sm', text.length >= LIMITS.messageMaxLength ? 'text-ansi-red' : 'text-zinc-500')}>
            {text.length}/{LIMITS.messageMaxLength}
          </span>
        )}
        <SubmitButton disabled={disabled || remaining > 0 || !text.trim()}>发送</SubmitButton>
      </div>
    </form>
  )
}
