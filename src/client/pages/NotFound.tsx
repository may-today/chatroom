export function NotFound() {
  return (
    <main className="flex flex-col w-screen h-svh bg-black px-4 pt-2 whitespace-pre-wrap">
      <p>
        <span className="text-ansi-red">404</span> 找不到这个版面：<span className="text-ansi-yellow">{location.pathname}</span>
      </p>
      <p>
        <a className="text-ansi-cyan hover:underline" href="/">
          [ 回到「透露」聊天室 ]
        </a>
      </p>
    </main>
  )
}
