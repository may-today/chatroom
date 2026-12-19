import clsx from 'clsx'
import type { ReactNode } from 'react'

interface BoxProps {
  title: string
  /** Double-line frame with a centred title, for notices; the default is a single-line pane: ┤ 标题 ├ */
  double?: boolean
  className?: string
  children: ReactNode
}

/** A box-drawn frame with its title set into the top border. */
export function Box({ title, double = false, className, children }: BoxProps) {
  return (
    <section className={clsx('relative', double ? 'border-[6px] border-double border-ansi-cyan' : 'border border-ansi-cyan/60', className)}>
      <h2
        className={clsx(
          'absolute top-0 z-10 -translate-y-1/2 bg-black leading-none',
          double ? 'left-1/2 -translate-x-1/2 whitespace-nowrap px-2 text-ansi-yellow' : 'left-3 px-1 text-sm text-ansi-cyan',
        )}
      >
        {double ? title : `┤ ${title} ├`}
      </h2>
      {children}
    </section>
  )
}
