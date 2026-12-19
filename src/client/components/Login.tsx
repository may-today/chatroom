import { useState, type FormEvent } from 'react'
import { LIMITS, type ChatUser } from '../../shared/protocol'
import { savedName, type ConnectionStatus } from '../lib/chat-client'
import { SubmitButton } from './SubmitButton'
import { Username } from './Username'

interface LoginProps {
  status: ConnectionStatus
  user: ChatUser | null
  rejection: string | null
  onSubmit: (name: string) => void
}

export function Login({ status, user, rejection, onSubmit }: LoginProps) {
  const [name, setName] = useState(savedName)
  const locked = status === 'connecting' || status === 'open' || status === 'reconnecting'

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    const trimmed = name.trim()
    if (trimmed && !locked) onSubmit(trimmed)
  }

  return (
    <form className="px-4 py-2" onSubmit={handleSubmit}>
      <div className="flex flex-wrap items-center">
        <label htmlFor="name">
          <span>请输入代号（试用请输入'</span>
          <span className="text-ansi-cyan">guest</span>
          <span>'）：</span>
        </label>
        <span className="flex min-w-0 max-w-full items-center gap-2">
          <input
            id="name"
            type="text"
            className="w-[240px] min-w-0 bg-transparent caret-sky-500 focus:outline-none"
            value={name}
            onChange={(e) => setName(e.currentTarget.value)}
            // biome-ignore lint/a11y/noAutofocus: terminal-style prompt, typing is the only action
            autoFocus
            required
            maxLength={LIMITS.nameMaxLength}
            autoComplete="off"
            enterKeyHint="go"
            readOnly={locked}
          />
          <SubmitButton disabled={locked || !name.trim()}>进站</SubmitButton>
        </span>
      </div>
      {status === 'connecting' && !user && <p className="text-zinc-500">连接中…</p>}
      {user && (
        <>
          <p>
            <span>代号为 </span>
            <Username user={user} />
          </p>
          <p className="text-ansi-green">正在进入「透露」聊天室…</p>
        </>
      )}
      {status === 'rejected' && rejection && <p className="text-ansi-red">{rejection}</p>}
    </form>
  )
}
