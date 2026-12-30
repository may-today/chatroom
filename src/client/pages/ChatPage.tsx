import { useEffect, useState, useSyncExternalStore } from 'react'
import { About } from '../components/About'
import { BbsHeader } from '../components/BbsHeader'
import { Dialog } from '../components/Dialog'
import { Fireworks } from '../components/Fireworks'
import { FnKeyBar } from '../components/FnKeyBar'
import { type Menu, MenuBar } from '../components/MenuBar'
import { Room } from '../components/Room'
import { StationInfo } from '../components/Sidebar'
import { Splash } from '../components/Splash'
import { StatusBar } from '../components/StatusBar'
import { TelnetWindow } from '../components/TelnetWindow'
import { bgm } from '../lib/bgm'
import { chatClient } from '../lib/chat-client'
import { type Command, useHotkeys } from '../lib/commands'
import { useCrtSetting } from '../lib/crt'
import { useFireworksSetting } from '../lib/fireworks'
import { CHRISTMAS, useSnowSetting } from '../lib/holiday'
import { Lights, Snow } from '../components/Christmas'

/** How long "正在进入…" stays on the splash after the server accepts the name. */
const ENTER_DELAY_MS = 1200
const NOTICE_DELAY_MS = 600
const NOTICE_SEEN_KEY = 'maydayland_alert'
const LOBBY_REFRESH_MS = 30_000
/** Slack after an open/close switch before asking the server, for clock skew. */
const SWITCH_GRACE_MS = 1000

export function ChatPage() {
  const state = useSyncExternalStore(chatClient.subscribe, chatClient.getSnapshot)
  const playing = useSyncExternalStore(bgm.subscribe, bgm.isPlaying)
  const crt = useCrtSetting()
  const snow = useSnowSetting()
  const fireworks = useFireworksSetting()
  const [entered, setEntered] = useState(false)
  const [dialog, setDialog] = useState<'notice' | 'about' | 'info' | null>(null)
  const { user } = state
  const joined = user !== null
  const inRoom = joined && entered

  useEffect(() => {
    if (!inRoom) return
    // A browser that blocks this first attempt allows it on the next click or key press.
    const start = () => bgm.autoplay()
    start()
    document.addEventListener('click', start, { once: true })
    document.addEventListener('keydown', start, { once: true })
    return () => {
      document.removeEventListener('click', start)
      document.removeEventListener('keydown', start)
      bgm.stop()
    }
  }, [inRoom])

  useEffect(() => {
    if (joined) return
    void chatClient.refreshLobby()
    const timer = setInterval(() => void chatClient.refreshLobby(), LOBBY_REFRESH_MS)
    return () => clearInterval(timer)
  }, [joined])

  useEffect(() => {
    // The lobby has no socket to announce the switch, so ask right after it instead of waiting for the poll.
    if (joined || state.nextChange === null) return
    const delay = Math.max(0, state.nextChange - Date.now()) + SWITCH_GRACE_MS
    const timer = setTimeout(() => void chatClient.refreshLobby(), delay)
    return () => clearTimeout(timer)
  }, [joined, state.nextChange])

  useEffect(() => {
    if (!joined) {
      setEntered(false)
      return
    }
    const timer = setTimeout(() => setEntered(true), ENTER_DELAY_MS)
    return () => clearTimeout(timer)
  }, [joined])

  useEffect(() => {
    if (!inRoom || !state.welcomeNotice || sessionStorage.getItem(NOTICE_SEEN_KEY)) return
    const timer = setTimeout(() => {
      sessionStorage.setItem(NOTICE_SEEN_KEY, '1')
      setDialog('notice')
    }, NOTICE_DELAY_MS)
    return () => clearTimeout(timer)
  }, [inRoom, state.welcomeNotice])

  const notice: Command = { key: 'F1', label: '须知', run: () => setDialog('notice'), disabled: !state.welcomeNotice }
  const about: Command = { key: inRoom ? undefined : 'F1', label: '关于本站', run: () => setDialog('about') }
  const music: Command = { key: 'F2', label: playing ? '暂停' : '播放', run: () => bgm.toggle() }
  const previousTrack: Command = { label: '上一首', run: () => bgm.previous() }
  const nextTrack: Command = { label: '下一首', run: () => bgm.next() }
  const older: Command = {
    key: 'F3',
    label: '更早消息',
    run: () => void chatClient.loadOlder(),
    disabled: !state.hasMore || state.loadingOlder,
  }
  const firework: Command = {
    key: 'F4',
    label: '放烟花',
    run: () => chatClient.launchFirework(),
    disabled: !fireworks.on || !state.fireworkReady || !state.roomOpen || state.status !== 'open',
  }
  const redial: Command = { key: 'F5', label: '重拨', run: () => chatClient.redial(), disabled: state.status !== 'reconnecting' }
  const leave: Command = { key: 'F10', label: '离站', run: () => chatClient.leave(), disabled: !joined }
  const crtToggle: Command = { label: crt.on ? '关闭 CRT 效果' : '开启 CRT 效果', run: crt.toggle }
  const snowToggle: Command = { label: snow.on ? '关闭下雪' : '开启下雪', run: snow.toggle }
  const fireworksToggle: Command = { label: fireworks.on ? '关闭烟花' : '开启烟花', run: fireworks.toggle }

  const fnKeys = inRoom ? [notice, music, older, firework, redial, leave] : [about]
  useHotkeys(fnKeys)
  const menus: Menu[] = [
    { label: '连接', accessKey: 'C', items: [redial, leave] },
    { label: '查看', accessKey: 'V', items: CHRISTMAS ? [crtToggle, snowToggle, fireworksToggle] : [crtToggle, fireworksToggle] },
    // The login screen is silent, so the music controls come with the room.
    ...(inRoom ? [{ label: '音乐', accessKey: 'M', items: bgm.hasPlaylist ? [music, previousTrack, nextTrack] : [music] }] : []),
    { label: '帮助', accessKey: 'H', items: inRoom ? [notice, about] : [about] },
  ]

  return (
    <TelnetWindow
      crt={crt.on}
      menu={<MenuBar menus={menus} />}
      status={
        <StatusBar
          status={state.status}
          connectedAt={state.connectedAt}
          online={state.online}
          hours={state.schedule?.hours}
          playing={playing}
          onToggleMusic={inRoom ? music.run : undefined}
        />
      }
    >
      <BbsHeader online={state.online} timeZone={state.schedule?.timeZone} onInfo={inRoom ? () => setDialog('info') : undefined} />
      {CHRISTMAS && <Lights />}
      {CHRISTMAS && snow.on && <Snow />}
      {inRoom && fireworks.on && <Fireworks me={user} />}
      {inRoom ? <Room state={state} user={user} playing={playing} firework={fireworks.on ? firework : null} /> : <Splash state={state} onLogin={(name) => chatClient.connect(name)} />}
      <FnKeyBar commands={fnKeys} inRoom={inRoom} />
      {dialog === 'notice' && state.welcomeNotice && (
        <Dialog title="「透露」聊天室须知" onClose={() => setDialog(null)}>
          <p>{state.welcomeNotice}</p>
        </Dialog>
      )}
      {dialog === 'info' && inRoom && (
        <Dialog title="站台资讯" onClose={() => setDialog(null)}>
          <div className="flex flex-col gap-5 pt-2">
            <StationInfo state={state} playing={playing} />
          </div>
        </Dialog>
      )}
      {dialog === 'about' && (
        <Dialog title="关于「透露」聊天室" onClose={() => setDialog(null)}>
          <About />
        </Dialog>
      )}
    </TelnetWindow>
  )
}
