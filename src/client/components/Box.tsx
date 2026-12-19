import clsx from 'clsx'
import type { ReactNode } from 'react'

/** A box-drawn pane with its title set into the top border: ┤ 标题 ├ */
export function Box({ title, className, children }: { title: string; className?: string; children: ReactNode }) {
  return (
    <section className={clsx('relative border border-ansi-cyan/60', className)}>
      <h2 className="absolute top-0 left-3 -translate-y-1/2 bg-black px-1 text-sm leading-none text-ansi-cyan">
        ┤ {title} ├
      </h2>
      {children}
    </section>
  )
}
