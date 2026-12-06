import type { SVGProps } from 'react'

/** Original three-slash claw-scratch mark drawn for this concept. */
export const CLAW_PATHS = [
  'M18 9 L33 5 L31 31 L37 27 L31 61 L36 58 L28 99 L16 134 L19 97 L12 101 L20 64 L13 67 L20 35 L14 38 Z',
  'M53 5 L71 1 L68 34 L75 29 L68 70 L74 67 L65 108 L55 139 L57 104 L49 108 L56 72 L48 76 L55 39 L48 43 Z',
  'M90 10 L107 7 L102 36 L109 32 L101 66 L107 63 L97 99 L85 129 L88 96 L80 100 L88 68 L81 71 L89 41 L82 44 Z',
]

export function ClawMark({ fill = 'currentColor', ...props }: SVGProps<SVGSVGElement> & { fill?: string }) {
  return (
    <svg viewBox="0 0 120 140" aria-hidden="true" {...props}>
      {CLAW_PATHS.map((d) => (
        <path key={d} d={d} fill={fill} />
      ))}
    </svg>
  )
}
