/** Text Roll on Hover — each glyph rolls up to a duplicate of itself. Parent needs `.roll-host`. */
export function TextRoll({ text, className = '' }: { text: string; className?: string }) {
  return (
    <span className={`roll ${className}`} aria-label={text}>
      {Array.from(text).map((c, i) => (
        <span key={i} data-c={c} style={{ ['--i' as string]: i }} aria-hidden="true">
          {c}
        </span>
      ))}
    </span>
  )
}
