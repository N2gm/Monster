import gsap from 'gsap'

const hexToRgb = (hex: string) => {
  const n = parseInt(hex.replace('#', ''), 16)
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 }
}

const state = { r: 157, g: 255, b: 30, ir: 5, ig: 6, ib: 5 }
let current = '#9dff1e'
const listeners = new Set<(hex: string) => void>()

/** Theme Interpolation: tween every accent-driven surface to a flavor color. */
export function setTheme(hex: string, ink = '#050605') {
  if (hex === current) return
  current = hex
  const c = hexToRgb(hex)
  const i = hexToRgb(ink)
  gsap.to(state, {
    r: c.r,
    g: c.g,
    b: c.b,
    ir: i.r,
    ig: i.g,
    ib: i.b,
    duration: 0.9,
    ease: 'power2.out',
    overwrite: true,
    onUpdate: () => {
      const root = document.documentElement.style
      root.setProperty('--accent', `${state.r | 0} ${state.g | 0} ${state.b | 0}`)
      root.setProperty('--accent-ink', `${state.ir | 0} ${state.ig | 0} ${state.ib | 0}`)
    },
  })
  listeners.forEach((l) => l(hex))
}

export const getThemeRgb = () => state
export const onTheme = (fn: (hex: string) => void) => {
  listeners.add(fn)
  return () => listeners.delete(fn)
}
export const currentTheme = () => current

/* ---------- active flavor store (shared by Flavors / Stats) ---------- */
let activeId = 'original'
const activeSubs = new Set<() => void>()
export function setActiveFlavor(id: string) {
  if (id === activeId) return
  activeId = id
  activeSubs.forEach((s) => s())
}
export const getActiveFlavor = () => activeId
export const subscribeActiveFlavor = (fn: () => void) => {
  activeSubs.add(fn)
  return () => {
    activeSubs.delete(fn)
  }
}
