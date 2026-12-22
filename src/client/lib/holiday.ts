import { useState } from 'react'

/**
 * The Christmas theme: festive window colors, a string of lights, a tree in the sidebar and pixel snow.
 * Set to false after the holidays to switch all of it off.
 */
export const CHRISTMAS = true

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
