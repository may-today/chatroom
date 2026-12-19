import { NAME_COLOR_COUNT, type ChatUser } from '../../shared/protocol'

const NAME_COLORS = [
  'text-ansi-red',
  'text-ansi-green',
  'text-ansi-yellow',
  'text-ansi-blue',
  'text-ansi-magenta',
  'text-ansi-cyan',
  'text-blue-300',
  'text-violet-300',
  'text-pink-300',
  'text-emerald-300',
  'text-orange-300',
  'text-lime-300',
] as const satisfies { length: typeof NAME_COLOR_COUNT }

export function Username({ user }: { user: ChatUser }) {
  return (
    <span className={NAME_COLORS[user.color] ?? 'text-ansi-white'}>
      {user.name}
      <span className="opacity-65">#{user.suffix}</span>
    </span>
  )
}
