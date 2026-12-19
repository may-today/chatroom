import { StagedLines, type RevealLine } from './StagedLines'

/** The 5525's ASCII-art globe. */
const GLOBE: RevealLine[][] = [
  [
    { content: "           ::::::::::'.d$N.^''...:::db.^'::::::::::.     " },
    { content: "          .::::::::: *#' ::::::::'z$$$$$bo.'''::::::     " },
    { content: "          :::::::''..-:::::::: 'u$$$$$$$$$$$$bu ':::     " },
    { content: "         ::::::'.:::::::", tail: ":::'.ud$$$$$$$$$$$$$$$$$  :'     " },
  ],
  [
    { content: "         ::::: ::::::::' .ud$$$$$$$$$$$$$$$&eeuJ> :      " },
    { content: "       . '::::::::::: xd$$$$R'Lued$$$$$$$$$$$$$$>.:      " },
    { content: "     ::::.::::::::::. 9$$$$Fz$$$$$$$$$$$$$$$$F'' .:      " },
    { content: "    ::::::::::::::::::'$$", tail: "$$u$$$F' ''$$$$$$$$.ut  '::     " },
  ],
  [
    { content: "    :::::::::::::::::::'$$$$$FsKxL. 9$$$$$$$edNeo :::    " },
    { content: "    :::::::::::::::::::'$$$$$FsKxL. 9$$$$$$$edNeo :::    " },
    { content: "     ':::::::::::::::::: 4$$$$$b$euud$$$$$$$$$$$$$  : %%%" },
    { content: "%:%: '::: ::::::::", tail: ':::::: $$$$$$$$$$$$$$$$$$?$$$$$>  %%%% ' },
  ],
  [
    { content: '%%%%%     ::::::::::::: .$$$$$$$$$$$$$$$$I$u$$$$$> %%%%  ' },
    { content: "%%%%%%%:  ::::::::::::' d$$$$$$$$$$$$$$$R???'7$$F %%%%   " },
    { content: " % %%%%%%  ::::::::::'.$$$$$$$$$$$$$b.-m$$* d$$F %%%'    " },
    { content: '     %%%%%.  :::::::: t$$$$$$$$$', tail: "$$$$$$bu..o$$$'.%%'      " },
  ],
  [
    { content: "      '%%%%%%.   :::: '$$$$$$$$$$$$$$$$$$$$$F':%%        " },
    { content: "      's.'%%%%%%%%::.  $$$$$$$$o.''???$$R?F.:%%%         " },
    { content: "        '$eu  %%%%%%% '$$$$$$$$$$$$er /%%%%%%%/          " },
    { content: "          '?$$eu. %%% t$$$$$$$$$$$$$! %%%%%%%%           " },
  ],
]

export function Hero({ instant, onDone }: { instant: boolean; onDone: () => void }) {
  return (
    <StagedLines
      groups={GLOBE}
      instant={instant}
      onDone={onDone}
      // Phones: 57 mono columns ≈ 34.3em, so (viewport − px-4 padding) / 35 fits the widest line.
      className="px-4 font-mono text-[length:min(0.75rem,calc((100vw_-_2rem)/35))] sm:text-sm whitespace-pre text-center leading-snug!"
    />
  )
}
