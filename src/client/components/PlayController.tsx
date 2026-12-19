import { Pause, Play } from 'lucide-react'
import { useSyncExternalStore } from 'react'
import { bgm } from '../lib/bgm'

export function PlayController() {
  const playing = useSyncExternalStore(bgm.subscribe, bgm.isPlaying)
  return (
    <button type="button" className="flex items-center gap-1 cursor-pointer" onClick={() => bgm.toggle()}>
      {playing ? <Play size={18} /> : <Pause size={18} />}
      <span>正在播放：透露 - 五月天</span>
    </button>
  )
}
