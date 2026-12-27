/** The eight moves. `max`: how far it can carry you, in metres. */
export const MOVES = [
  { id: 'shove', name: 'Shove', max: 2.6, tip: 'Both hands, big push. Best near an edge.' },
  { id: 'punch', name: 'Punch', max: 2.0, tip: 'Small push, big damage. Tears things off.' },
  { id: 'kick', name: 'Flying kick', max: 3.8, tip: 'Goes far and hits hard, but you land on your back.' },
  { id: 'slam', name: 'Body slam', max: 4.2, tip: 'Jump on a spot. Everyone around it goes flying.' },
  { id: 'suplex', name: 'Suplex', max: 2.0, tip: 'Grab someone and throw them behind you. Beats Brace.' },
  { id: 'dash', name: 'Dash', max: 4.6, tip: 'Low and fast. Nobody can grab you.' },
  { id: 'spin', name: 'Spin', max: 2.0, tip: 'Arms out. Hits everyone around you.' },
  { id: 'brace', name: 'Brace', max: 0, tip: 'Get low. Hits bounce back at them. Grabs don\'t.' },
] as const
export type Kind = (typeof MOVES)[number]['id']
/** Where to go is measured from where you stand. */
export interface Move { k: Kind; x: number; z: number }
export const maxOf = (k: Kind) => MOVES.find((m) => m.id === k)!.max
/** Makes a move from the network safe, and exactly the same number on every screen. */
export function tidyMove(m: unknown): Move | null {
  const o = m as Move | null
  if (!o || typeof o !== 'object' || !MOVES.some((x) => x.id === o.k) || !Number.isFinite(o.x) || !Number.isFinite(o.z)) return null
  const l = Math.sqrt(o.x * o.x + o.z * o.z), s = l > 6 ? 6 / l : 1
  return { k: o.k, x: Math.round(o.x * s * 100) / 100, z: Math.round(o.z * s * 100) / 100 }
}
