import { formatClock, useNow } from '../lib/time'

interface BbsHeaderProps {
  online: number | null
  timeZone: string | undefined
  /** Opens the station-info drawer; the button shows only below lg, where the sidebar is hidden. */
  onInfo?: () => void
}

/** The reverse-video top line every BBS screen starts with. */
export function BbsHeader({ online, timeZone, onInfo }: BbsHeaderProps) {
  const now = useNow(1000)
  return (
    <header className="flex items-baseline justify-between gap-4 bg-bbs-bar px-3 py-0.5 sm:px-4">
      <span className="text-ansi-yellow">【透露聊天室】</span>
      <span className="hidden sm:inline">5525回到那一天 BBS 站</span>
      <span>
        在线 <span className="text-ansi-cyan">{online ?? '-'}</span> 人 <span className="ml-2">{formatClock(now, timeZone)}</span>
        {onInfo && (
          <button type="button" className="ml-3 cursor-pointer text-ansi-yellow hover:underline lg:hidden" onClick={onInfo}>
            [资讯]
          </button>
        )}
      </span>
    </header>
  )
}
