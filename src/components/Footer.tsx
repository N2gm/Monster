import { ClawMark } from './ClawMark'
import { TextRoll } from './TextRoll'
import { SOCIALS } from './icons'

/** Reveal Footer — fixed beneath the page on desktop, normal flow on mobile. */
export function Footer() {
  return (
    <footer className="relative z-0 overflow-hidden bg-[#030403] md:fixed md:inset-x-0 md:bottom-0 md:h-[var(--footer-h)]">
      <div className="absolute inset-x-0 top-0 h-px accent-bg shadow-[0_0_14px_rgb(var(--accent))]" />
      <div className="relative mx-auto flex h-full max-w-[1600px] flex-col px-6 pb-0 pt-14 md:px-[4vw] md:pt-20">
        <div className="flex flex-col gap-10 md:flex-row md:items-start md:justify-between">
          <div className="flex items-center gap-4">
            <ClawMark className="h-12 w-10 accent-text" />
            <div>
              <p className="font-display text-2xl tracking-wide text-ink">MONSTER ENERGY</p>
              <p className="mt-1 max-w-[42ch] text-sm text-white/50">Unofficial concept project. Not affiliated with Monster Energy.</p>
            </div>
          </div>
          <ul className="flex flex-wrap gap-x-8 gap-y-3">
            {SOCIALS.map((s) => (
              <li key={s.name}>
                <a href={s.href} className="roll-host font-ui text-[15px] font-medium uppercase tracking-[0.14em] text-white/75 hover:text-[rgb(var(--accent))]">
                  <TextRoll text={s.name} />
                </a>
              </li>
            ))}
          </ul>
        </div>
        <div className="mt-6 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.24em] text-white/30">
          <span>Concept · {new Date().getFullYear()}</span>
          <span>Unleash the beast</span>
        </div>
        <div className="relative mt-auto">
          <p
            className="select-none whitespace-nowrap text-center font-display uppercase leading-[0.78] text-ink/[0.92] [transform:translateY(18%)]"
            style={{ fontSize: 'clamp(110px, 26.5vw, 520px)', letterSpacing: '-0.01em' }}
            aria-hidden="true"
          >
            MONSTER
          </p>
        </div>
      </div>
      <ClawMark className="pointer-events-none absolute bottom-6 right-6 h-28 w-24 text-white opacity-[0.07] md:h-40 md:w-36" />
    </footer>
  )
}
