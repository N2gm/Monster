import type { SVGProps } from 'react'

type P = SVGProps<SVGSVGElement>
const base = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' } as const

export const IconArrow = (p: P) => (
  <svg {...base} {...p}>
    <path d="M4 12h15M13 6l6 6-6 6" />
  </svg>
)
export const IconClose = (p: P) => (
  <svg {...base} {...p}>
    <path d="M5 5l14 14M19 5L5 19" />
  </svg>
)
export const IconYoutube = (p: P) => (
  <svg {...base} {...p}>
    <path d="M3 8.5c0-1.7 1.2-3 2.9-3.1C8 5.2 10 5.1 12 5.1s4 .1 6.1.3C19.8 5.5 21 6.8 21 8.5v7c0 1.7-1.2 3-2.9 3.1-2.1.2-4.1.3-6.1.3s-4-.1-6.1-.3C4.2 18.5 3 17.2 3 15.5z" />
    <path d="M10 9.2l5 2.8-5 2.8z" fill="currentColor" stroke="none" />
  </svg>
)
export const IconInstagram = (p: P) => (
  <svg {...base} {...p}>
    <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
    <circle cx="12" cy="12" r="4" />
    <circle cx="17.2" cy="6.8" r="0.9" fill="currentColor" stroke="none" />
  </svg>
)
export const IconX = (p: P) => (
  <svg {...base} {...p}>
    <path d="M4 4l16 16M20 4L4 20" strokeWidth={1.4} />
  </svg>
)
export const IconTiktok = (p: P) => (
  <svg {...base} {...p}>
    <path d="M14 3.5v11.2a3.8 3.8 0 1 1-3.8-3.8" />
    <path d="M14 3.5c.5 2.6 2.4 4.4 5 4.6" />
  </svg>
)

export const SOCIALS = [
  { name: 'YouTube', Icon: IconYoutube, href: '#' },
  { name: 'Instagram', Icon: IconInstagram, href: '#' },
  { name: 'X', Icon: IconX, href: '#' },
  { name: 'TikTok', Icon: IconTiktok, href: '#' },
]
