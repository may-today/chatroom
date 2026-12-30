import { useState } from 'react'

/**
 * The Christmas theme: festive window colors, a string of lights and a tree in the sidebar.
 * Off outside the holidays. The snow and the music are separate and stay.
 */
export const CHRISTMAS = false

const SNOW_KEY = 'maydayland_snow'

/** The snow preference: on by default, remembered across visits. */
export function useSnowSetting() {
  const [on, setOn] = useState(() => localStorage.getItem(SNOW_KEY) !== 'off')
  const toggle = () => {
    localStorage.setItem(SNOW_KEY, on ? 'off' : 'on')
    setOn(!on)
  }
  return { on, toggle }
}
