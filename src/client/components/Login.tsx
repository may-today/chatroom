import { useState, type FormEvent } from 'react'
import { LIMITS, type ChatUser } from '../../shared/protocol'
import { savedName, type ConnectionStatus } from '../lib/chat-client'
import { PlayController } from './PlayController'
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
    <form className="px-4" onSubmit={handleSubmit}>
      <PlayController />
      <p>
        <label htmlFor="name">
          <span>请输入代号（试用请输入'</span>
          <span className="text-ansi-cyan">guest</span>
          <span>'）：</span>
        </label>
        <input
          id="name"
          type="text"
          className="bg-transparent focus:outline-none caret-sky-500 w-[240px]"
          value={name}
          onChange={(e) => setName(e.currentTarget.value)}
          // biome-ignore lint/a11y/noAutofocus: terminal-style prompt, typing is the only action
          autoFocus
          required
          maxLength={LIMITS.nameMaxLength}
          autoComplete="off"
          enterKeyHint="done"
          readOnly={locked}
        />
      </p>
      {status === 'connecting' && !user && <p className="text-zinc-500">连接中…</p>}
      {user && (
        <p>
          <span>代号为 </span>
          <Username user={user} />
        </p>
      )}
      {status === 'rejected' && rejection && <p className="text-ansi-red">{rejection}</p>}
    </form>
  )
}
