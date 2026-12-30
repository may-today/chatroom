import { useState } from 'react'

const FIREWORKS_KEY = 'maydayland_fireworks'

/** Whether to show fireworks on this screen: on by default, remembered across visits. */
export function useFireworksSetting() {
  const [on, setOn] = useState(() => localStorage.getItem(FIREWORKS_KEY) !== 'off')
  const toggle = () => {
    localStorage.setItem(FIREWORKS_KEY, on ? 'off' : 'on')
    setOn(!on)
  }
  return { on, toggle }
}
