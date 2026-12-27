/** What a player looks like. Every field is a number into one of these lists. */
export const COLORS = ['#ff5a4e', '#ff9d2e', '#ffd84a', '#8be04e', '#2fd6a3', '#38b6ff', '#5b6bff', '#a45bff', '#ff62c0', '#f4efe6', '#8b8f9c', '#2a2c38']
export const GLOWS = ['#ffffff', '#ff4d3d', '#ff9a1f', '#ffe14a', '#9dff3c', '#2dffb3', '#36d3ff', '#5a7bff', '#b35cff', '#ff4fc3']
export const LISTS = {
  body: ['Stick', 'Noodle', 'Chunky', 'Blocks', 'Beads', 'Bones'],
  head: ['Ball', 'Cube', 'TV', 'Bulb', 'Bucket', 'Gem', 'Donut', 'Egg', 'Pumpkin', 'Skull'],
  face: ['Dots', 'Angry', 'Happy', 'Tired', 'Cyclops', 'Dead inside', 'Visor', 'Worried', 'Wink'],
  hat: ['None', 'Top hat', 'Party hat', 'Traffic cone', 'Crown', 'Cowboy', 'Propeller', 'Duck', 'Viking', 'Mushroom', 'Chef', 'Halo', 'Plunger', 'Sombrero', 'Candle', 'Bucket', 'Pizza', 'Shark fin', 'Cactus', 'Tiny house'],
  finish: ['Matte', 'Candy', 'Chrome'],
  blood: ['Red', 'Slime', 'Gold', 'Confetti', 'Oil', 'Lava', 'Bubblegum'],
  dance: ['Hands up', 'The wave', 'Disco', 'The robot', 'Air drums'],
} as const
export interface Look { color: number; glow: number; body: number; head: number; face: number; hat: number; finish: number; blood: number; dance: number }
export const SIZES: Record<keyof Look, number> = { color: COLORS.length, glow: GLOWS.length, body: LISTS.body.length, head: LISTS.head.length, face: LISTS.face.length, hat: LISTS.hat.length, finish: LISTS.finish.length, blood: LISTS.blood.length, dance: LISTS.dance.length }
const KEYS = Object.keys(SIZES) as (keyof Look)[]
export function random(): Look { const l = Object.fromEntries(KEYS.map((k) => [k, Math.floor(Math.random() * SIZES[k])])) as unknown as Look; if (!l.hat) l.hat = 1 + Math.floor(Math.random() * (SIZES.hat - 1)); return l }
export function tidyLook(x: unknown): Look { const o = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>, r = random(); for (const k of KEYS) { const v = o[k]; if (Number.isInteger(v) && (v as number) >= 0 && (v as number) < SIZES[k]) r[k] = v as number } return r }
