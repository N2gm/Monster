/**
 * Tiny frame-shared channel between the hero and the navbar.
 * `water(x)` returns the liquid band [top, bottom] in viewport px at column x, or null when no
 * liquid can reach the bar. The navbar samples it every frame to "submerge" along the waterline.
 */
export const navSync = {
  water: null as null | ((x: number) => [number, number]),
}
