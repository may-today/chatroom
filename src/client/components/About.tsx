const LINK = 'text-ansi-cyan hover:underline'

export function About() {
  return (
    <div className="space-y-3">
      <div>
        <p>
          制作：
          <a className={LINK} target="_blank" rel="noreferrer" href="https://ddiu.io">
            Diu
          </a>
        </p>
        <p>
          源代码：
          <a className={LINK} target="_blank" rel="noreferrer" href="https://github.com/may-today/mayday.land">
            may-today/mayday.land
          </a>
        </p>
      </div>
      <div>
        <p>
          《透露》8bit 改编：
          <a className={LINK} target="_blank" rel="noreferrer" href="https://miugrey.com.cn">
            miuGrey
          </a>
        </p>
        <p>部分 ASCII 字符画来自：ringomango</p>
        <p>字体：Cubic-11</p>
      </div>
    </div>
  )
}
