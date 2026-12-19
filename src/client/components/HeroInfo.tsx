import { StagedLines, type RevealLine } from './StagedLines'

const MONO_CYAN = 'font-mono text-ansi-cyan'

/** The MAYDAY mark in `#`s, as on the MV's BBS screen. */
export const MAYDAY_LOGO = [
  '      #      ',
  '#    # #    #',
  '# ## #  # ###',
  '#   ##  ##  #',
  '#   # ## #  #',
  '# ##  ##  ###',
]

/** The BBS welcome banner beside the globe. */
const BANNER: RevealLine[][] = [
  [
    { content: MAYDAY_LOGO[0], className: 'font-mono' },
    { content: MAYDAY_LOGO[1], className: 'font-mono' },
    { content: MAYDAY_LOGO[2], className: 'font-mono' },
    { content: MAYDAY_LOGO[3].slice(0, 6), tail: MAYDAY_LOGO[3].slice(6), className: 'font-mono' },
  ],
  [
    { content: MAYDAY_LOGO[4], className: 'font-mono' },
    { content: MAYDAY_LOGO[5], className: 'font-mono' },
    { content: ' ' },
    { content: '欢 迎 光 临', className: 'text-ansi-red' },
  ],
  [
    { content: '5525回到那一天 BBS 站', className: 'text-ansi-cyan' },
    { content: 'Welcome to #5525 LIVE TOUR', className: 'text-ansi-yellow' },
    { content: ' ', className: 'text-ansi-cyan text-loading' },
    { content: 'Since 1997', tail: '.3.29', className: 'text-ansi-green' },
  ],
  [
    {
      content: (
        <>
          本站开放 <span className="text-ansi-yellow">5521-5525</span> 等五个port
        </>
      ),
    },
    { content: '欢迎多加利用' },
    { content: ' ' },
  ],
  [
    { content: '       ┌—————┐     ┌————┐   ', className: MONO_CYAN },
    { content: '┌————┐ |┌———┐|     |    |   ', className: MONO_CYAN },
    { content: '|    └—┘└———┘└——┐  |     \\  ', className: MONO_CYAN },
    { content: '|               |  |      \\ ', className: MONO_CYAN },
    { content: '|               └——┘       \\', className: MONO_CYAN },
  ],
]

export function HeroInfo({ instant }: { instant: boolean }) {
  return <StagedLines groups={BANNER} instant={instant} className="px-4 text-sm whitespace-pre text-center leading-snug!" />
}
