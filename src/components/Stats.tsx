import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { FLAVORS, STAT_ROWS } from '../data/flavors'
import { getActiveFlavor, subscribeActiveFlavor } from '../lib/theme'
import { reducedMotion } from '../lib/motion'

const CHARS = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-/·'

function FlapChar({ target, delay, run }: { target: string; delay: number; run: number }) {
  const [state, setState] = useState({ cur: ' ', prev: ' ', n: 0 })
  const curRef = useRef(' ')
  useEffect(() => {
    if (!run) return
    if (reducedMotion) {
      curRef.current = target
      setState((s) => ({ cur: target, prev: target, n: s.n }))
      return
    }
    let count = 0
    const total = 4 + Math.floor(Math.random() * 7)
    let to: ReturnType<typeof setTimeout>
    const step = () => {
      count++
      const next = count >= total ? target : CHARS[1 + Math.floor(Math.random() * (CHARS.length - 1))]
      const prev = curRef.current
      curRef.current = next
      setState((s) => ({ cur: next, prev, n: s.n + 1 }))
      if (count < total) to = setTimeout(step, 62)
    }
    to = setTimeout(step, delay)
    return () => clearTimeout(to)
  }, [target, run, delay])
  return (
    <span className="flap" aria-hidden="true">
      <span className="ft">
        <i>{state.cur}</i>
      </span>
      <span className="fb">
        <i>{state.cur}</i>
      </span>
      {state.n > 0 && (
        <span key={state.n} className="ff">
          <i>{state.prev}</i>
        </span>
      )}
    </span>
  )
}

function FlapText({ text, len, run, base = 0, align = 'left' }: { text: string; len: number; run: number; base?: number; align?: 'left' | 'right' }) {
  const t = text.toUpperCase().slice(0, len)
  const padded = align === 'right' ? t.padStart(len, ' ') : t.padEnd(len, ' ')
  return (
    <span className="inline-flex whitespace-pre" aria-label={text}>
      {Array.from(padded).map((c, i) => (
        <FlapChar key={i} target={c} delay={base + i * 45} run={run} />
      ))}
    </span>
  )
}

/** Split-Flap Display + CRT Effect */
export function Stats() {
  const id = useSyncExternalStore(subscribeActiveFlavor, getActiveFlavor)
  const f = FLAVORS.find((x) => x.id === id) ?? FLAVORS[0]
  const boardRef = useRef<HTMLDivElement>(null)
  const [run, setRun] = useState(0)
  const seen = useRef(false)

  useEffect(() => {
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          seen.current = true
          setRun((r) => r + 1)
        }
      },
      { threshold: 0.35 },
    )
    io.observe(boardRef.current!)
    return () => io.disconnect()
  }, [])

  const marquee = `LABEL READOUT · ${f.name.toUpperCase()} · VALUES SETTLE ON WHAT IS PRINTED ON THE CAN · UNREADABLE FIELDS STAY BLANK AND FLAGGED FOR VERIFICATION · NO ESTIMATES · `

  return (
    <section className="edge-tear relative -mt-12 bg-[#0c0e0b] px-5 pb-24 pt-32 md:px-[5vw] md:pb-32 md:pt-44" aria-label="Label readout">
      <div className="mx-auto grid max-w-[1400px] gap-12 md:grid-cols-[0.8fr_1.2fr] md:items-end">
        <div>
          <p className="eyebrow accent-text">05 — Label readout</p>
          <h2 className="mt-4 font-display text-[clamp(48px,6vw,104px)] uppercase leading-[0.86] text-ink">
            By the
            <br />
            numbers
          </h2>
          <p className="mt-6 max-w-[38ch] text-[15px] leading-relaxed text-white/60">
            Every field flips until it lands on what is printed on the can. If we can't read it on the label, it stays blank and gets flagged — no guesses.
          </p>
        </div>

        <div ref={boardRef} className="cut-md relative overflow-x-auto bg-[#050605] p-4 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.06)] md:p-7">
          <div className="mb-4 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.24em] text-white/40">
            <span>Board · {String(FLAVORS.indexOf(f) + 1).padStart(2, '0')}</span>
            <span className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 animate-pulse accent-bg" /> Live
            </span>
          </div>
          <div className="text-[clamp(13px,1.9vw,30px)]">
            <div className="mb-3 flex items-center gap-[0.5em] border-b border-white/5 pb-3">
              <span className="w-[5.5em] font-mono text-[0.42em] uppercase tracking-[0.2em] text-white/40">Flavor</span>
              <FlapText text={f.name} len={18} run={run} />
            </div>
            {STAT_ROWS.map((r, i) => {
              const v = f.stats[r.key]
              return (
                <div key={r.key} className="flex items-center gap-[0.5em] py-[0.18em]">
                  <FlapText text={r.label} len={8} run={run} base={120 + i * 90} />
                  <span className="w-[0.4em]" />
                  <FlapText text={v == null ? '---' : String(v)} len={4} run={run} base={260 + i * 90} align="right" />
                  <span className="w-[4.8em] pl-[0.3em] font-mono text-[0.38em] uppercase tracking-[0.16em] text-white/40">{r.unit}</span>
                  <span className={v == null ? 'accent-text [&_.flap]:text-[rgb(var(--accent))]' : ''}>
                    <FlapText text={v == null ? 'VERIFY' : 'ON CAN'} len={6} run={run} base={400 + i * 90} />
                  </span>
                </div>
              )
            })}
          </div>
          <div className="crt mt-6 h-10 md:h-12">
            <div className="crt-text flex h-full w-max items-center whitespace-nowrap font-mono text-[12px] uppercase tracking-[0.3em] [animation:marquee_28s_linear_infinite] md:text-[13px]">
              <span className="pr-8">{marquee}</span>
              <span className="pr-8">{marquee}</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
