import type { ChatLine, NoticeTone } from '../lib/chat-client'
import { Username } from './Username'

const TONE_CLASS: Record<NoticeTone, string> = {
  info: 'text-ansi-cyan',
  success: 'text-ansi-green',
  warn: 'text-ansi-yellow',
  error: 'text-ansi-red',
}

interface MessageLogProps {
  lines: ChatLine[]
  hasMore: boolean
  loadingOlder: boolean
  onLoadOlder: () => void
}

export function MessageLog({ lines, hasMore, loadingOlder, onLoadOlder }: MessageLogProps) {
  return (
    <div className="px-3">
      {hasMore && (
        <button
          type="button"
          className="text-zinc-500 hover:text-zinc-300 cursor-pointer disabled:cursor-wait"
          disabled={loadingOlder}
          onClick={onLoadOlder}
        >
          {loadingOlder ? '[ 载入中… ]' : '[ ↑ 载入更早的消息 ]'}
        </button>
      )}
      {lines.map((line) =>
        line.kind === 'notice' ? (
          <p key={line.key} className={TONE_CLASS[line.tone]}>
            {line.text}
          </p>
        ) : (
          <p key={line.key}>
            <Username user={line.msg.user} />：{line.msg.text}
          </p>
        ),
      )}
    </div>
  )
}
