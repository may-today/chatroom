import { useState } from 'react'

const CRT_KEY = 'maydayland_crt'

/** The CRT effect preference: on by default, remembered across visits. */
export function useCrtSetting() {
  const [on, setOn] = useState(() => localStorage.getItem(CRT_KEY) !== 'off')
  const toggle = () => {
    localStorage.setItem(CRT_KEY, on ? 'off' : 'on')
    setOn(!on)
  }
  return { on, toggle }
}
