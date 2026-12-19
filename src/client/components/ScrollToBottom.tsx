import clsx from 'clsx'

/** Sits on the chat pane's bottom border, mirroring its title: ┤ ↓ 3 条新消息 ├ */
export function ScrollToBottom({ unread, onClick }: { unread: number; onClick: () => void }) {
  return (
    <button
      type="button"
      className={clsx(
        'absolute bottom-0 left-1/2 z-10 -translate-x-1/2 translate-y-1/2 cursor-pointer whitespace-nowrap bg-black px-1 text-sm leading-none hover:text-white',
        unread > 0 ? 'text-ansi-yellow' : 'text-zinc-400',
      )}
      onClick={onClick}
    >
      ┤ {unread > 0 ? `↓ ${unread} 条新消息` : '↓ 回到底部'} ├
    </button>
  )
}
