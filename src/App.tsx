import { useCallback, useEffect, useState } from 'react'
import { Loader } from './components/Loader'
import { Navbar, NAV } from './components/Navbar'
import { Hero } from './components/Hero'
import { Flavors } from './components/Flavors'
import { Turntable } from './components/Turntable'
import { Exploded } from './components/Exploded'
import { Stats } from './components/Stats'
import { Story } from './components/Story'
import { FindIt } from './components/FindIt'
import { Footer } from './components/Footer'
import { ScrollTrigger, initSmoothScroll, scrollToEl, scrollToY } from './lib/motion'
import { store } from './lib/assets'

export default function App() {
  const [loaded, setLoaded] = useState(false)
  const [revealed, setRevealed] = useState(false)
  const [loaderGone, setLoaderGone] = useState(false)
  const [active, setActive] = useState('home')

  useEffect(() => {
    history.scrollRestoration = 'manual'
    window.scrollTo(0, 0)
    const lenis = initSmoothScroll()
    lenis.stop()
    document.title = 'Monster Energy — Unleash the Beast (Concept)'
  }, [])

  // poll the asset store until the loader pipeline finishes, then mount the page under the loader
  useEffect(() => {
    if (loaded) return
    const id = setInterval(() => {
      if (store.can || store.fallback) {
        if (store.fallback || store.sequence.length) {
          setLoaded(true)
          clearInterval(id)
        }
      }
    }, 100)
    return () => clearInterval(id)
  }, [loaded])

  const onReveal = useCallback(() => {
    setRevealed(true)
  }, [])
  const onDone = useCallback(() => {
    setLoaderGone(true)
    import('./lib/motion').then(({ getLenis }) => getLenis()?.start())
    ScrollTrigger.refresh()
  }, [])

  useEffect(() => {
    if (!loaded) return
    const r = () => ScrollTrigger.refresh()
    const t = setTimeout(r, 80)
    document.fonts?.ready.then(r)
    return () => clearTimeout(t)
  }, [loaded])

  // active nav section = wrapper containing the viewport centre
  useEffect(() => {
    if (!loaded) return
    const on = () => {
      const mid = window.innerHeight / 2
      for (const n of NAV) {
        const el = document.querySelector(`[data-nav="${n.id}"]`)
        if (!el) continue
        const r = el.getBoundingClientRect()
        if (r.top <= mid && r.bottom > mid) {
          setActive(n.id)
          return
        }
      }
    }
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [loaded])

  const onNav = (id: string) => {
    if (id === 'home') return scrollToY(0)
    scrollToEl(document.querySelector(`[data-nav="${id}"]`))
  }

  return (
    <>
      {!loaderGone && <Loader onReveal={onReveal} onDone={onDone} />}
      <Navbar active={active} onNav={onNav} visible={revealed} />
      {loaded && (
        <>
          <main className="relative z-10 bg-void md:mb-[var(--footer-h)]">
            <div data-nav="home">
              <Hero start={revealed} />
            </div>
            <div data-nav="flavors" id="flavors-anchor">
              <Flavors ready={loaderGone} />
            </div>
            <div data-nav="inside">
              <Turntable />
              <Exploded />
              <Stats />
              <Story />
            </div>
            <div data-nav="find">
              <FindIt />
            </div>
          </main>
          <Footer />
        </>
      )}
      <div className="grain" aria-hidden="true" />
    </>
  )
}
