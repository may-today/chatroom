import { useSyncExternalStore } from 'react'
import { bgm } from '../lib/bgm'
import type { ConnectionStatus } from '../lib/chat-client'
import { formatDuration, useNow } from '../lib/time'

const PANEL = 'win-inset px-2 py-0.5 truncate'

interface StatusBarProps {
  status: ConnectionStatus
  connectedAt: number | null
  online: number | null
  /** Opening hours text; null = always open, undefined = not loaded yet. */
  hours: string | null | undefined
  playing: boolean
  /** Undefined on the login screen, which has no music. */
  onToggleMusic: (() => void) | undefined
}

/** Window status bar: connection, port, terminal mode, online count, opening hours, and a music tray at the end. */
export function StatusBar({ status, connectedAt, online, hours, playing, onToggleMusic }: StatusBarProps) {
  const connected = status === 'open' && connectedAt !== null
  const now = useNow(connected ? 1000 : null)
  const track = useSyncExternalStore(bgm.subscribe, bgm.title)

  return (
    <div className="flex gap-[3px] bg-win px-0.5 pt-[3px] pb-0.5 text-xs sm:text-sm text-black">
      <span className={`${PANEL} min-w-36 sm:min-w-44`}>
        {connected ? (
          <>
            <span className="text-[#008000]">●</span> 已连接 {formatDuration(now - connectedAt)}
          </>
        ) : status === 'connecting' ? (
          '◌ 拨号中…'
        ) : status === 'reconnecting' ? (
          <>
            <span className="text-[#c00000]">◌</span> 断线，重拨中…
          </>
        ) : status === 'rejected' ? (
          <>
            <span className="text-[#c00000]">○</span> 连接被拒
          </>
        ) : (
          '○ 未连接'
        )}
      </span>
      <span className={`${PANEL} hidden sm:block`}>端口 5525</span>
      <span className={`${PANEL} hidden md:block`}>ANSI 彩色</span>
      <span className={PANEL}>在线 {online ?? '-'}</span>
      {hours !== undefined && <span className={`${PANEL} hidden sm:block flex-1`}>{hours === null ? '全天营业' : `营业 ${hours}`}</span>}
      {onToggleMusic && (
        <button
          type="button"
          aria-pressed={playing}
          title={playing ? '暂停音乐（F2）' : '播放音乐（F2）'}
          className={`${PANEL} ml-auto shrink-0 cursor-pointer hover:bg-white/40`}
          onClick={onToggleMusic}
        >
          ♪ <span className="hidden sm:inline">{track} · </span>
          {playing ? '播放中' : '已暂停'}
        </button>
      )}
    </div>
  )
}
