/**
 * Single source of truth for every flavor shown on the site.
 *
 * NUMBERS POLICY: values are only filled in when they are legible on the can
 * artwork supplied for this concept. None of the label panels in the provided
 * mockup or 3D model are readable, so every nutrition field is `null` and
 * flagged with a comment. Do not replace a `null` with an estimate — confirm it
 * against the physical can/label first.
 */

export type FlavorStats = {
  /** mg per can */
  caffeineMg: number | null
  /** g per can */
  sugarG: number | null
  /** kcal per can */
  calories: number | null
  /** ml */
  sizeMl: number | null
  /** servings per can */
  servings: number | null
}

export type Flavor = {
  id: string
  name: string
  line: string
  color: string
  /** text color to use on top of `color` */
  onColor: string
  notes: string[]
  story: string
  stats: FlavorStats
}

const UNVERIFIED: FlavorStats = {
  caffeineMg: null, // TODO(verify): not legible on supplied can artwork — needs confirmation
  sugarG: null, // TODO(verify): not legible on supplied can artwork — needs confirmation
  calories: null, // TODO(verify): not legible on supplied can artwork — needs confirmation
  sizeMl: null, // TODO(verify): not legible on supplied can artwork — needs confirmation
  servings: null, // TODO(verify): not legible on supplied can artwork — needs confirmation
}

export const FLAVORS: Flavor[] = [
  {
    id: 'original',
    name: 'Original Green',
    line: 'Monster Energy',
    color: '#9dff1e',
    onColor: '#050605',
    notes: ['Citrus snap', 'Sweet tart', 'Full send'],
    story:
      'The one that started the noise. Black can, green claw, a sharp citrus bite that hits first and keeps going after the lights come up.',
    stats: { ...UNVERIFIED },
  },
  {
    id: 'ultra-white',
    name: 'Ultra White',
    line: 'Ultra',
    color: '#e6eef2',
    onColor: '#050605',
    notes: ['Light citrus', 'Crisp', 'Clean finish'],
    story:
      'Cold, bright and stripped back. A white can for long sessions where you want the lift without the weight hanging around.',
    stats: { ...UNVERIFIED },
  },
  {
    id: 'ultra-rosa',
    name: 'Ultra Rosá',
    line: 'Ultra',
    color: '#ff6fb1',
    onColor: '#160409',
    notes: ['Rose', 'Sparkling', 'Dry edge'],
    story:
      'Pink with teeth. Floral up front, dry and sparkling behind it — built for golden hour that turns into a very late night.',
    stats: { ...UNVERIFIED },
  },
  {
    id: 'mango-loco',
    name: 'Mango Loco',
    line: 'Juice',
    color: '#ffa62b',
    onColor: '#170a00',
    notes: ['Ripe mango', 'Tropical', 'Loud'],
    story:
      'Thick tropical heat in a can. Ripe mango and a wild streak of fruit that tastes like a festival stage at full volume.',
    stats: { ...UNVERIFIED },
  },
  {
    id: 'ultra-violet',
    name: 'Ultra Violet',
    line: 'Ultra',
    color: '#9a6bff',
    onColor: '#0b0418',
    notes: ['Grape fizz', 'Tart', 'Electric'],
    story:
      'Purple static. Tart grape energy with an electric fizz — the can you grab when the session is going into overtime.',
    stats: { ...UNVERIFIED },
  },
  {
    id: 'ultra-blue',
    name: 'Ultra Blue Hawaiian',
    line: 'Ultra',
    color: '#39b6ff',
    onColor: '#021018',
    notes: ['Pineapple', 'Coconut air', 'Cool'],
    story:
      'Ocean blue and ice cold. Pineapple and a breeze of coconut that keeps things smooth when everything else is moving fast.',
    stats: { ...UNVERIFIED },
  },
  {
    id: 'ultra-watermelon',
    name: 'Ultra Watermelon',
    line: 'Ultra',
    color: '#ff4d5e',
    onColor: '#180305',
    notes: ['Watermelon', 'Juicy', 'Bright'],
    story:
      'Red, juicy and straight to the point. Summer watermelon with a clean sparkle that cuts through the heat of the day.',
    stats: { ...UNVERIFIED },
  },
]

export const flavorById = (id: string) => FLAVORS.find((f) => f.id === id)

export const STAT_ROWS: { key: keyof FlavorStats; label: string; unit: string }[] = [
  { key: 'caffeineMg', label: 'Caffeine', unit: 'MG' },
  { key: 'sugarG', label: 'Sugar', unit: 'G' },
  { key: 'calories', label: 'Calories', unit: 'KCAL' },
  { key: 'sizeMl', label: 'Size', unit: 'ML' },
  { key: 'servings', label: 'Serving', unit: 'PER CAN' },
]
