import clsx from 'clsx'
import type { ChatUser } from '../../shared/protocol'
import type { ChatLine, NoticeTone } from '../lib/chat-client'
import { mentionsMe } from '../lib/mention'
import { formatClock } from '../lib/time'
import { Username } from './Username'

const TONE_CLASS: Record<NoticeTone, string> = {
  info: 'text-ansi-cyan',
  success: 'text-ansi-green',
  warn: 'text-ansi-yellow',
  error: 'text-ansi-red',
}

interface MessageLogProps {
  lines: ChatLine[]
  me: ChatUser
  timeZone: string | undefined
  hasMore: boolean
  loadingOlder: boolean
  onLoadOlder: () => void
}

export function MessageLog({ lines, me, timeZone, hasMore, loadingOlder, onLoadOlder }: MessageLogProps) {
  return (
    <div className="px-3">
      {hasMore && (
        <button
          type="button"
          className="text-zinc-500 hover:text-zinc-300 cursor-pointer disabled:cursor-wait"
          disabled={loadingOlder}
          onClick={onLoadOlder}
        >
          {loadingOlder ? (
            '[ 载入中… ]'
          ) : (
            <>
              [ ↑ 载入更早的消息<span className="hidden sm:inline"> · F3</span> ]
            </>
          )}
        </button>
      )}
      {lines.map((line) => {
        const time = <span className="text-zinc-500">[{formatClock(line.kind === 'chat' ? line.msg.ts : line.ts, timeZone)}] </span>
        return line.kind === 'notice' ? (
          <p key={line.key} className={TONE_CLASS[line.tone]}>
            {time}※ {line.text}
          </p>
        ) : (
          <p key={line.key} className={clsx(mentionsMe(line.msg, me) && '-mx-1 bg-ansi-yellow/15 px-1')}>
            {time}
            <Username user={line.msg.user} />：{line.msg.text}
          </p>
        )
      })}
    </div>
  )
}
