export type Danger = 'ball' | 'sign' | 'geyser' | 'meteor' | null
export interface Place { id: string; name: string; shape: 'hex' | 'square' | 'long'; gravity: number; /** 1 holds well, 0.1 is ice. */ grip: number; /** Turns per second of the floor. */ spin: number; danger: Danger; /** The danger comes every so many turns. */ every: number; hint: string }
export const PLACES: Place[] = [
  { id: 'roof', name: 'Rooftop', shape: 'square', gravity: 16, grip: 1, spin: 0, danger: 'ball', every: 2, hint: 'A wrecking ball will swing through the striped lane' },
  { id: 'ice', name: 'Thin Ice', shape: 'hex', gravity: 16, grip: 0.2, spin: 0, danger: null, every: 0, hint: 'Slippery: you keep sliding' },
  { id: 'forge', name: 'The Forge', shape: 'hex', gravity: 16, grip: 1, spin: 0, danger: 'geyser', every: 1, hint: 'Fire shoots up from the orange rings' },
  { id: 'train', name: 'Night Train', shape: 'long', gravity: 16, grip: 1, spin: 0, danger: 'sign', every: 2, hint: 'Low sign coming: Brace or Dash to get under it' },
  { id: 'fair', name: 'Carousel', shape: 'hex', gravity: 16, grip: 1, spin: 0.075, danger: null, every: 0, hint: 'The floor turns while you move' },
  { id: 'moon', name: 'Moon Base', shape: 'hex', gravity: 6, grip: 0.8, spin: 0, danger: 'meteor', every: 1, hint: 'Low gravity. Meteors land in the rings' },
]
export const place = (id: string) => PLACES.find((p) => p.id === id) ?? PLACES[0]
