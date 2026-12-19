import clsx from 'clsx'

export function ScrollToBottom({ unread, onClick }: { unread: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      className={clsx(
        'px-4 py-1 border-t border-zinc-700 text-center cursor-pointer transition-colors',
        unread ? 'bg-cyan-900 hover:bg-cyan-800' : 'bg-black hover:bg-zinc-800',
      )}
      onClick={onClick}
    >
      {unread ? '有新消息，滚动到底部' : '滚动到底部'}
    </button>
  )
}
