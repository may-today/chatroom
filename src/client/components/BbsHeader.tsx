import { formatClock, useNow } from '../lib/time'

/** The reverse-video top line every BBS screen starts with. */
export function BbsHeader({ online, timeZone }: { online: number | null; timeZone: string | undefined }) {
  const now = useNow(1000)
  return (
    <header className="flex items-baseline justify-between gap-4 bg-bbs-bar px-3 py-0.5 sm:px-4">
      <span className="text-ansi-yellow">【透露聊天室】</span>
      <span className="hidden sm:inline">5525回到那一天 BBS 站</span>
      <span>
        在线 <span className="text-ansi-cyan">{online ?? '-'}</span> 人 <span className="ml-2">{formatClock(now, timeZone)}</span>
      </span>
    </header>
  )
}
