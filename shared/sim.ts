// The game itself. Every screen runs this by itself from the same seed and moves and must get the same result,
// so: only + - * / and Math.sqrt/abs/min/max/floor in here, no Math.sin or Math.random, and nothing from the drawing side.
import R from '@dimforge/rapier3d-deterministic-compat'
import { maxOf, type Kind, type Move } from './moves.ts'
import { place, type Place } from './places.ts'

export const DT = 1 / 120
export const ready = () => R.init()
export type V3 = [number, number, number]
type Q = [number, number, number, number]
export const PELVIS = 0, CHEST = 1, HEAD = 2, UARM_R = 3, FARM_R = 4, UARM_L = 5, FARM_L = 6, ULEG_R = 7, LLEG_R = 8, ULEG_L = 9, LLEG_L = 10, PARTS = 11
export const PARENT = [-1, 0, 1, 1, 3, 1, 5, 0, 7, 0, 9]
export const PART_NAMES = ['hips', 'body', 'head', 'arm', 'hand', 'arm', 'hand', 'leg', 'foot', 'leg', 'foot']
/** Rest position of each body, its mass, how hard it is to turn, where it joins its parent (from itself, from the parent). Right is on the minus x side. */
export const BODY: { at: V3; m: number; i: number; self: V3; par: V3 }[] = [
  { at: [0, 0.98, 0], m: 13, i: 0.3, self: [0, 0, 0], par: [0, 0, 0] },
  { at: [0, 1.3, 0], m: 17, i: 0.4, self: [0, -0.2, 0], par: [0, 0.12, 0] },
  { at: [0, 1.73, 0], m: 5, i: 0.07, self: [0, -0.2, 0], par: [0, 0.23, 0] },
  { at: [-0.25, 1.29, 0], m: 3, i: 0.05, self: [0, 0.15, 0], par: [-0.25, 0.14, 0] },
  { at: [-0.25, 0.98, 0], m: 2.4, i: 0.04, self: [0, 0.16, 0], par: [0, -0.15, 0] },
  { at: [0.25, 1.29, 0], m: 3, i: 0.05, self: [0, 0.15, 0], par: [0.25, 0.14, 0] },
  { at: [0.25, 0.98, 0], m: 2.4, i: 0.04, self: [0, 0.16, 0], par: [0, -0.15, 0] },
  { at: [-0.12, 0.7, 0], m: 6, i: 0.13, self: [0, 0.2, 0], par: [-0.12, -0.08, 0] },
  { at: [-0.12, 0.28, 0], m: 4.5, i: 0.11, self: [0, 0.22, 0], par: [0, -0.2, 0] },
  { at: [0.12, 0.7, 0], m: 6, i: 0.13, self: [0, 0.2, 0], par: [0.12, -0.08, 0] },
  { at: [0.12, 0.28, 0], m: 4.5, i: 0.11, self: [0, 0.22, 0], par: [0, -0.2, 0] },
]
const HAND: V3 = [0, -0.18, 0], FOOT: V3 = [0, -0.22, 0.06]
/** How much each joint takes before it tears. */
const TOUGH = [999, 78, 50, 34, 25, 34, 25, 46, 34, 46, 34]

export type How = 'fell' | 'beheaded' | 'halved'
export type Ev =
  | { k: 'go'; i: number; move: Kind }
  | { k: 'hit'; i: number; by: number; part: number; at: V3; dir: V3; pow: number }
  | { k: 'rip'; i: number; by: number; part: number; at: V3; dir: V3 }
  | { k: 'bounce'; i: number; at: V3 }
  | { k: 'grab'; i: number; by: number; at: V3 }
  | { k: 'throw'; i: number; by: number; at: V3 }
  | { k: 'quake'; i: number; at: V3 }
  | { k: 'out'; i: number; by: number; how: How; at: V3 }
  | { k: 'drop'; tiles: number[] }
  | { k: 'hatoff'; hat: number; at: V3 }
  | { k: 'haton'; hat: number; i: number; at: V3 }
  | { k: 'erupt'; at: V3 }
  | { k: 'meteor'; at: V3 }
  | { k: 'smash'; at: V3 }
interface Act { k: Kind; dx: number; dz: number; d: number; t: number; fired: boolean; landed: boolean; hit: number[]; hold: number; held: number }
export interface Fighter {
  i: number; tough: number[]; joined: boolean[]; dead: boolean; how: How | null; deadAt: number
  /** 1 stands firm, 0 is limp. */
  up: number; down: number; air: number; fx: number; fz: number; tx: number; tz: number; act: Act | null; stride: number; by: number; byTurn: number; bot: boolean
}
export interface Tile { x: number; z: number; on: boolean; next: boolean }
/** on: whose head it is on (-1: loose, -2: gone). */
export interface Hat { style: number; owner: number; on: number; level: number; free: number }
export interface Threat { k: 'ball' | 'sign' | 'geyser' | 'meteor'; x: number; z: number; dx: number; dz: number; spots: [number, number][]; hit: number[]; done: boolean }
interface Data {
  s: number; t: number; turn: number; turnT: number; phase: 'idle' | 'move' | 'drop'; dropT: number; over: boolean; winner: number; overAt: number; angle: number; turnSpeed: number
  f: Fighter[]; tiles: Tile[]; hats: Hat[]; threat: Threat | null; heart: [number, number]; lastOut: number; total: number
}

// ---- exact maths ----
const PI = 3.141592653589793
export function sin(x: number) { x = x / (2 * PI); x = (x - Math.floor(x + 0.5)) * 2 * PI; if (x > PI / 2) x = PI - x; else if (x < -PI / 2) x = -PI - x; const y = x * x; return x * (1 - (y / 6) * (1 - (y / 20) * (1 - (y / 42) * (1 - y / 72)))) }
export const cos = (x: number) => sin(x + PI / 2)
const len = (x: number, y: number, z: number) => Math.sqrt(x * x + y * y + z * z)
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v)
const mul = (a: Q, b: Q): Q => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]]
const rotY = (a: number): Q => [0, sin(a / 2), 0, cos(a / 2)]
const rotX = (a: number): Q => [sin(a / 2), 0, 0, cos(a / 2)]
const rotZ = (a: number): Q => [0, 0, sin(a / 2), cos(a / 2)]
export const turnV = (q: Q | { x: number; y: number; z: number; w: number }, v: V3): V3 => {
  const [x, y, z, w] = Array.isArray(q) ? q : [q.x, q.y, q.z, q.w], a = 2 * (y * v[2] - z * v[1]), b = 2 * (z * v[0] - x * v[2]), c = 2 * (x * v[1] - y * v[0])
  return [v[0] + w * a + y * c - z * b, v[1] + w * b + z * a - x * c, v[2] + w * c + x * b - y * a]
}
/** Shortest turn that makes a hanging limb point along d. */
function aim(d: V3): Q {
  const l = len(...d) || 1, x = d[0] / l, y = -d[1] / l, z = d[2] / l, w = 1 + y
  if (w < 0.001) return [1, 0, 0, 0]
  const n = Math.sqrt(z * z + x * x + w * w); return [-z / n, 0, x / n, w / n]
}
const facing = (x: number, z: number): Q => { const y = Math.sqrt(Math.max(0, (1 - z) / 2)); return [0, x < 0 ? -y : y, 0, Math.sqrt(Math.max(0, (1 + z) / 2))] }

// ---- poses: moment, right arm (upper, lower), left arm (upper, lower), twist, lean, how low. Directions as seen by the fighter, forward is +z. ----
type Pose = [number, V3, V3, V3, V3, number, number, number]
const REST: Pose = [0, [-0.55, -0.8, 0.25], [-0.1, 0.25, 0.95], [0.55, -0.8, 0.25], [0.1, 0.25, 0.95], 0, 0.1, 0.04]
const at = (t: number, p: Pose): Pose => [t, p[1], p[2], p[3], p[4], p[5], p[6], p[7]]
const POSES: Record<Kind, Pose[]> = {
  shove: [REST, [0.22, [-0.4, -0.5, -0.6], [0, 0.4, 0.9], [0.4, -0.5, -0.6], [0, 0.4, 0.9], 0, -0.1, 0.12], [0.36, [-0.2, 0.1, 1], [0.1, 0.1, 1], [0.2, 0.1, 1], [-0.1, 0.1, 1], 0, 0.38, 0.08], [0.72, [-0.2, 0.1, 1], [0.1, 0.1, 1], [0.2, 0.1, 1], [-0.1, 0.1, 1], 0, 0.38, 0.08], at(1.05, REST)],
  punch: [REST, [0.26, [-0.8, -0.1, -0.7], [-0.4, 0.5, -0.4], [0.3, -0.3, 0.8], [-0.4, 0.6, 0.6], -1.1, -0.05, 0.1], [0.38, [-0.05, 0.25, 1], [0.1, 0.22, 1], [0.6, -0.5, -0.5], [0.1, 0.3, 0.9], 0.9, 0.3, 0.05], [0.6, [0, 0.2, 1], [0.15, 0.2, 1], [0.6, -0.5, -0.5], [0.1, 0.3, 0.9], 1, 0.3, 0.05], at(1, REST)],
  kick: [REST, [0.28, [-0.7, -0.4, -0.5], [-0.3, 0.3, 0.6], [0.7, -0.4, -0.5], [0.3, 0.3, 0.6], 0.2, 0.3, 0.26], [0.42, [-0.9, 0.3, -0.4], [-0.8, 0.5, 0], [0.9, 0.3, -0.4], [0.8, 0.5, 0], 0, -0.7, 0], [0.95, [-0.9, 0.3, -0.4], [-0.8, 0.5, 0], [0.9, 0.3, -0.4], [0.8, 0.5, 0], 0, -0.7, 0], at(1.3, REST)],
  slam: [REST, [0.28, [-0.4, -0.8, -0.5], [-0.2, -0.4, -0.5], [0.4, -0.8, -0.5], [0.2, -0.4, -0.5], 0, 0.45, 0.32], [0.48, [-0.35, 1, 0.1], [0, 1, 0.1], [0.35, 1, 0.1], [0, 1, 0.1], 0, -0.25, 0], [0.86, [-0.35, 1, 0.1], [0.1, 0.9, -0.3], [0.35, 1, 0.1], [-0.1, 0.9, -0.3], 0, -0.2, 0], [1.04, [-0.3, -0.5, 0.8], [0, -0.9, 0.4], [0.3, -0.5, 0.8], [0, -0.9, 0.4], 0, 0.75, 0.3], at(1.5, REST)],
  suplex: [REST, [0.3, [-0.6, 0, 0.9], [-0.1, 0.1, 1], [0.6, 0, 0.9], [0.1, 0.1, 1], 0, 0.3, 0.14], [0.7, [-0.4, 0, 1], [0.5, 0, 0.8], [0.4, 0, 1], [-0.5, 0, 0.8], 0, 0.25, 0.1], at(1.1, REST)],
  dash: [REST, [0.12, [-0.5, -0.6, -0.7], [-0.2, -0.3, -0.9], [0.5, -0.6, -0.7], [0.2, -0.3, -0.9], 0, 0.95, 0.36], [1.7, [-0.5, -0.4, -0.9], [-0.2, -0.1, -1], [0.5, -0.4, -0.9], [0.2, -0.1, -1], 0, 1.05, 0.4], at(1.95, REST)],
  spin: [REST, [0.24, [-1, 0.05, 0], [-1, 0.05, 0], [1, 0.05, 0], [1, 0.05, 0], 0, 0.05, 0.1], [1.2, [-1, 0.1, 0], [-1, 0.1, 0], [1, 0.1, 0], [1, 0.1, 0], 0, 0.05, 0.08], at(1.5, REST)],
  brace: [REST, [0.14, [0.2, -0.2, 0.9], [0.7, 0.6, 0.3], [-0.2, -0.2, 0.9], [-0.7, 0.6, 0.3], 0, 0.5, 0.42], [1.7, [0.2, -0.2, 0.9], [0.7, 0.6, 0.3], [-0.2, -0.2, 0.9], [-0.7, 0.6, 0.3], 0, 0.5, 0.42], at(2, REST)],
}
const HOLDING: Pose[] = [[0, [-0.4, 0, 1], [0.5, 0, 0.8], [0.4, 0, 1], [-0.5, 0, 0.8], 0, 0.2, 0.2], [0.2, [-0.4, 0.3, 0.9], [0.5, 0.2, 0.7], [0.4, 0.3, 0.9], [-0.5, 0.2, 0.7], 0, -0.1, 0.1], [0.4, [-0.4, 0.9, -0.4], [0.2, 0.9, -0.5], [0.4, 0.9, -0.4], [-0.2, 0.9, -0.5], 0, -0.95, 0.1], [0.8, [-0.4, 0.9, -0.4], [0.2, 0.9, -0.5], [0.4, 0.9, -0.4], [-0.2, 0.9, -0.5], 0, -0.7, 0.1]]
const mix = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
function keyed(k: Pose[], t: number): Pose {
  for (let i = 1; i < k.length; i++) if (t <= k[i][0]) {
    const a = k[i - 1], b = k[i], u = clamp((t - a[0]) / (b[0] - a[0]), 0, 1), s = u * u * (3 - 2 * u), n = (j: 5 | 6 | 7) => a[j] + (b[j] - a[j]) * s
    return [t, mix(a[1], b[1], s), mix(a[2], b[2], s), mix(a[3], b[3], s), mix(a[4], b[4], s), n(5), n(6), n(7)]
  }
  return k[k.length - 1]
}
/** Winning moves. */
export const DANCES = 5
function dance(k: number, t: number): Pose {
  const s = sin(t * 9), c = cos(t * 9), h = sin(t * 4.5)
  if (k === 1) return [0, [-0.9, 0.05 + s * 0.35, 0.2], [-0.7, 0.5 - s * 0.7, 0.2], [0.9, 0.05 - s * 0.35, 0.2], [0.7, 0.5 + s * 0.7, 0.2], s * 0.35, 0.05, 0.05 + s * 0.04]
  if (k === 2) return [0, [-0.6, h > 0 ? 0.9 : -0.6, 0.3], [-0.5, h > 0 ? 1 : -0.4, 0.5], [0.7, -0.6, 0.1], [-0.5, -0.4, 0.5], h > 0 ? -0.6 : 0.5, 0.05, 0.05]
  if (k === 3) return [0, [-0.5, -0.3, 0.8], [0.6 * s, 0.5, 0.7], [0.5, -0.3, 0.8], [-0.6 * s, 0.5, 0.7], s * 0.9, 0.35, 0.15 + c * 0.08]
  if (k === 4) return [0, [-0.3, c * 0.8, 0.9], [0, c, 0.6], [0.3, -c * 0.8, 0.9], [0, -c, 0.6], c * 0.3, 0.12, 0.1 + s * 0.1]
  return [0, [-0.45, 0.9, 0.1], [-0.1, 1, 0.1], [0.5, 0.9 + s * 0.25, 0.1], [0.1, 1, 0.1], 0, 0.05, 0.04 + s * 0.05]
}

/** Ground moves: when it starts and stops carrying you. */
const RUN: Partial<Record<Kind, [number, number]>> = { shove: [0.2, 0.56], punch: [0.2, 0.46], suplex: [0.16, 0.55], dash: [0.08, 0.6], spin: [0.24, 1.05] }
/** When it can hit, how hard it pushes, how much it lifts, damage, how long they stay down. */
const HITS: Partial<Record<Kind, [number, number, number, number, number, number]>> = { shove: [0.28, 0.72, 6.2, 2, 10, 0.65], punch: [0.29, 0.6, 2.6, 1.8, 62, 0.5], kick: [0.36, 0.95, 4.2, 2.2, 32, 0.8], spin: [0.22, 1.2, 3.6, 2.2, 42, 0.55] }
const LENGTH: Record<Kind, number> = { shove: 1.05, punch: 1, kick: 1.3, slam: 1.5, suplex: 1.1, dash: 1.95, spin: 1.5, brace: 2 }
export const HEX = 1.08, SQUARE = 1.75, BALL = 0.85
const H3 = 1.7320508075688772
interface Strike { f: Fighter; o: Fighter; part: number; d: V3; push: number; lift: number; dmg: number; down: number; k: Kind }

export class Sim {
  world: R.World; b: R.RigidBody[][] = []; j: (R.ImpulseJoint | null)[][] = []; hatB: (R.RigidBody | null)[] = []; floor: R.RigidBody; tileC: (R.Collider | null)[] = []
  d: Data; place: Place; dances: number[]; ev: Ev[] = []; private solo = false
  get f() { return this.d.f }
  /** hats: the style each one wears, -1 for none. bots: who thinks for itself. */
  constructor(o: { n: number; seed: number; place: string; hats: number[]; bots: boolean[]; dances?: number[] } | Sim) {
    if (o instanceof Sim) {
      this.place = o.place; this.dances = o.dances; this.d = structuredClone(o.d); this.world = R.World.restoreSnapshot(o.world.takeSnapshot())!
      this.floor = this.world.getRigidBody(o.floor.handle); this.b = o.b.map((l) => l.map((x) => this.world.getRigidBody(x.handle)))
      this.j = o.j.map((l) => l.map((x) => (x ? this.world.getImpulseJoint(x.handle) : null))); this.hatB = o.hatB.map((x) => (x ? this.world.getRigidBody(x.handle) : null)); this.tileC = o.tileC.map((c) => (c ? this.world.getCollider(c.handle) : null)); return
    }
    this.place = place(o.place); this.dances = o.dances ?? []
    this.world = new R.World({ x: 0, y: -this.place.gravity, z: 0 }); this.world.timestep = DT; this.world.numSolverIterations = 6
    this.floor = this.world.createRigidBody(this.place.spin ? R.RigidBodyDesc.kinematicPositionBased() : R.RigidBodyDesc.fixed())
    this.d = { s: o.seed | 0, t: 0, turn: 0, turnT: 0, phase: 'idle', dropT: 0, over: false, winner: -1, overAt: 0, angle: 0, turnSpeed: 0, f: [], tiles: [], hats: [], threat: null, heart: [0, 0], lastOut: -1, total: 0 }
    this.lay(o.n)
    const ring = this.place.shape === 'long' ? 0 : o.n > 4 ? 4.2 : 2.6, spin = this.rnd() * 6.28
    for (let i = 0; i < o.n; i++) {
      let x: number, z: number
      if (this.place.shape === 'long') { x = i % 2 ? 1.2 : -1.2; z = (i - (o.n - 1) / 2) * (o.n > 4 ? 1.55 : 2.3) } else { const a = (i / o.n) * 2 * PI + (this.place.shape === 'square' ? PI / 4 : spin); x = sin(a) * ring; z = cos(a) * ring }
      this.add(i, x, z, o.bots[i])
    }
    o.hats.forEach((style, i) => { if (style >= 0) { this.d.hats.push({ style, owner: i, on: i, level: 0, free: 0 }); this.hatB.push(null) } })
    this.world.step(); this.warn()
  }
  free() { this.world.free() }
  rnd() { const d = this.d; d.s = (d.s + 0x6d2b79f5) | 0; let t = Math.imul(d.s ^ (d.s >>> 15), 1 | d.s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }

  // ---- floor ----
  private lay(n: number) {
    const big = n > 4, t = this.d.tiles, P = this.place
    if (P.shape === 'hex') { const N = big ? 4 : 3; for (let q = -N; q <= N; q++) for (let r = Math.max(-N, -q - N); r <= Math.min(N, -q + N); r++) t.push({ x: HEX * 1.5 * q, z: HEX * H3 * (r + q / 2), on: true, next: false }) }
    else { const w = P.shape === 'long' ? (big ? 4 : 3) : big ? 7 : 6, h = P.shape === 'long' ? 8 : w; for (let a = 0; a < w; a++) for (let b = 0; b < h; b++) t.push({ x: (a - (w - 1) / 2) * SQUARE, z: (b - (h - 1) / 2) * SQUARE, on: true, next: false }) }
    this.d.total = t.length
    const pts: number[] = []; for (const [x, z] of [[1, 0], [0.5, H3 / 2], [-0.5, H3 / 2], [-1, 0], [-0.5, -H3 / 2], [0.5, -H3 / 2]]) pts.push(x * HEX, 0, z * HEX, x * HEX, -0.6, z * HEX)
    for (const p of t) {
      const c = P.shape === 'hex' ? R.ColliderDesc.convexHull(new Float32Array(pts))!.setTranslation(p.x, 0, p.z) : R.ColliderDesc.cuboid(SQUARE / 2, 0.3, SQUARE / 2).setTranslation(p.x, -0.3, p.z)
      this.tileC.push(this.world.createCollider(c.setFriction(P.grip < 0.5 ? 0.16 : 0.9).setCollisionGroups(0x8000ffff | 0), this.floor))
    }
    // On the train the front stays, everywhere else a spot near the middle.
    this.d.heart = P.shape === 'long' ? [0, -4 + this.rnd() * 8] : [(this.rnd() - 0.5) * 3, (this.rnd() - 0.5) * 3]
  }
  /** World to floor, for the carousel. */
  local(x: number, z: number): [number, number] { const a = this.d.angle; if (!a) return [x, z]; const c = cos(-a), s = sin(-a); return [x * c + z * s, z * c - x * s] }
  outward(x: number, z: number): [number, number] { const a = this.d.angle; if (!a) return [x, z]; const c = cos(a), s = sin(a); return [x * c + z * s, z * c - x * s] }
  /** Which tile is under this spot (world), or -1. */
  tileAt(wx: number, wz: number, m = 0): number {
    const [x, z] = this.local(wx, wz), t = this.d.tiles; let best = -1, far = 99
    for (let i = 0; i < t.length; i++) {
      if (!t[i].on) continue
      const a = Math.abs(x - t[i].x), b = Math.abs(z - t[i].z)
      if (this.place.shape === 'hex' ? b <= (H3 / 2) * HEX + m && H3 * a + b <= H3 * HEX + m * 2 : a <= SQUARE / 2 + m && b <= SQUARE / 2 + m) { const l = a * a + b * b; if (l < far) { far = l; best = i } }
    }
    return best
  }
  private near(a: Tile, b: Tile) { return len(a.x - b.x, 0, a.z - b.z) < (this.place.shape === 'hex' ? HEX * 1.8 : SQUARE * 1.1) }
  private whole(l: Tile[]) { if (l.length < 2) return true; const seen = new Set([l[0]]), q = [l[0]]; while (q.length) { const a = q.pop()!; for (const b of l) if (!seen.has(b) && this.near(a, b)) { seen.add(b); q.push(b) } } return seen.size === l.length }
  /** Picks the tiles that fall at the end of the coming turn, and this turn's danger. */
  private warn() {
    const d = this.d, on = d.tiles.filter((t) => t.on), next = d.turn + 1
    const want = on.length <= 1 ? (this.rnd() < 0.5 ? 1 : 0) : Math.min(on.length - 1, Math.floor(d.total * (next === 1 ? 0.1 : 0.1 + next * 0.012)) + 1)
    const order = on.map((t) => ({ t, v: len(t.x - d.heart[0], 0, (t.z - d.heart[1]) * (this.place.shape === 'long' ? 1.1 : 1)) + this.rnd() * 2 })).sort((a, b) => b.v - a.v)
    let left = on, n = want
    for (const { t } of order) { if (!n) break; const l = left.filter((x) => x !== t); if (l.length && !this.whole(l)) continue; t.next = true; left = l; n-- }
    d.threat = null; const P = this.place
    if (!P.danger || next < 2 || (next - 2) % P.every) return
    const alive = d.f.filter((f) => !f.dead), spots: [number, number][] = [], th: Threat = { k: P.danger, x: 0, z: 0, dx: 0, dz: 1, spots, hit: [], done: false }
    const who = alive.length ? this.pos(alive[Math.floor(this.rnd() * alive.length)].i, PELVIS) : [0, 0, 0]
    if (P.danger === 'ball') { const side = this.rnd() < 0.5 ? 1 : -1; if (this.rnd() < 0.5) { th.dx = side; th.dz = 0; th.z = clamp(who[2], -4, 4) } else { th.dz = side; th.x = clamp(who[0], -4, 4) } }
    if (P.danger === 'geyser' || P.danger === 'meteor') { const free = left.filter((t) => !t.next); for (let k = 0; k < Math.min(3, Math.max(1, Math.floor(free.length / 5))); k++) { const t = free[Math.floor(this.rnd() * free.length)]; if (t && !spots.some((s) => s[0] === t.x && s[1] === t.z)) spots.push([t.x, t.z]) } }
    d.threat = th
  }

  // ---- bodies ----
  private add(i: number, x: number, z: number, bot: boolean) {
    const l = len(x, 0, z) || 1, fx = -x / l, fz = -z / l, rot = facing(fx, fz), C = R.ColliderDesc
    const shapes: (() => R.ColliderDesc)[][] = [
      [() => C.capsule(0.05, 0.12)], [() => C.capsule(0.1, 0.15)], [() => C.ball(0.19)],
      [() => C.capsule(0.1, 0.06)], [() => C.capsule(0.1, 0.06), () => C.ball(0.085).setTranslation(...HAND)], [() => C.capsule(0.1, 0.06)], [() => C.capsule(0.1, 0.06), () => C.ball(0.085).setTranslation(...HAND)],
      [() => C.capsule(0.13, 0.075)], [() => C.capsule(0.12, 0.065), () => C.ball(0.08).setTranslation(0, -0.2, 0.05)], [() => C.capsule(0.13, 0.075)], [() => C.capsule(0.12, 0.065), () => C.ball(0.08).setTranslation(0, -0.2, 0.05)],
    ]
    const groups = ((1 << (16 + i)) | (0xffff & ~(1 << i))) | 0, b: R.RigidBody[] = []
    BODY.forEach((d, p) => {
      const o = turnV(rot, d.at)
      const body = this.world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(x + o[0], o[1] + 0.01, z + o[2]).setRotation({ x: rot[0], y: rot[1], z: rot[2], w: rot[3] }).setAdditionalMassProperties(d.m, { x: 0, y: 0, z: 0 }, { x: d.i, y: d.i, z: d.i }, { x: 0, y: 0, z: 0, w: 1 }).setAngularDamping(1.2).setLinearDamping(0.04).setCanSleep(false))
      const slick = this.place.grip < 0.5
      for (const s of shapes[p]) this.world.createCollider(s().setDensity(0).setCollisionGroups(groups).setFriction(slick ? 0.16 : p >= ULEG_R ? 0.35 : 0.7).setRestitution(0.12), body)
      b.push(body)
    })
    const o3 = (v: V3) => ({ x: v[0], y: v[1], z: v[2] })
    this.j.push(b.map((body, p) => (p ? this.world.createImpulseJoint(R.JointData.spherical(o3(BODY[p].par), o3(BODY[p].self)), b[PARENT[p]], body, true) : null)))
    this.b.push(b)
    this.d.f.push({ i, tough: [...TOUGH], joined: b.map(() => true), dead: false, how: null, deadAt: 0, up: 1, down: 0, air: 0, fx, fz, tx: fx, tz: fz, act: null, stride: i * 1.7, by: -1, byTurn: 0, bot })
  }
  pos(i: number, p: number): V3 { const t = this.b[i][p].translation(); return [t.x, t.y, t.z] }
  /** Is this piece still connected to the hips? */
  on(f: Fighter, p: number): boolean { for (; p > 0; p = PARENT[p]) if (!f.joined[p]) return false; return true }
  legs(f: Fighter) { return (this.on(f, LLEG_R) ? 1 : 0) + (this.on(f, LLEG_L) ? 1 : 0) }
  arms(f: Fighter) { return (this.on(f, FARM_R) ? 1 : 0) + (this.on(f, FARM_L) ? 1 : 0) }
  can(f: Fighter, k: Kind) { const l = this.legs(f), a = this.arms(f); return k === 'kick' ? l > 0 : k === 'suplex' ? a === 2 : k === 'punch' || k === 'shove' || k === 'spin' ? a > 0 : true }
  /** Missing legs make every move shorter. */
  reach(f: Fighter, k: Kind) { const l = this.legs(f); return maxOf(k) * (l === 2 ? 1 : l ? 0.75 : 0.5) }
  private push(f: Fighter, p: number, v: V3) { const b = this.b[f.i][p], m = b.mass(); b.applyImpulse({ x: v[0] * m, y: v[1] * m, z: v[2] * m }, true) }
  private pushAll(f: Fighter, v: V3) { for (let p = 0; p < PARTS; p++) if (this.on(f, p)) this.push(f, p, v) }
  private fling(f: Fighter, v: V3, down: number) {
    for (let p = 0; p < PARTS; p++) if (this.on(f, p)) { const w = this.b[f.i][p].linvel(); this.push(f, p, [v[0] - w.x * 0.7, v[1] - w.y * 0.7, v[2] - w.z * 0.7]) }
    if (f.act?.hold !== undefined && f.act.hold >= 0) f.act.hold = -1
    f.down = Math.max(f.down, down); f.up = Math.min(f.up, 0.1); f.act = null; f.air = 0
  }
  private floorSpeed(x: number, z: number): [number, number] { const w = this.d.turnSpeed; return [w * z, -w * x] }

  // ---- a turn ----
  /** Starts a turn. A bot, or a missing move, is filled in here so every screen fills in the same. `ghost`: a try-out, nobody else moves. */
  play(moves: (Move | null)[], ghost = false) {
    const d = this.d; if (d.phase !== 'idle' || d.over) return
    this.solo = ghost
    const all = d.f.map((f) => { if (f.dead) return null; const m = moves[f.i] ?? null; return m && this.can(f, m.k) ? m : ghost ? null : f.bot ? this.brain(f) : ({ k: 'brace', x: f.fx, z: f.fz } as Move) })
    d.turn++; d.turnT = 0; d.phase = 'move'
    d.f.forEach((f, i) => {
      const m = all[i]; f.act = null; if (!m) return
      const l = len(m.x, 0, m.z), dx = l > 0.05 ? m.x / l : f.fx, dz = l > 0.05 ? m.z / l : f.fz
      f.tx = dx; f.tz = dz; f.act = { k: m.k, dx, dz, d: Math.min(l, this.reach(f, m.k)), t: 0, fired: false, landed: false, hit: [], hold: -1, held: 0 }; this.ev.push({ k: 'go', i, move: m.k })
    })
  }
  get resting() { return this.d.phase === 'idle' }
  step() {
    const d = this.d; d.t += DT; d.turnT += DT
    if (this.place.spin) { const want = d.phase === 'move' && d.turnT < 2.2 ? this.place.spin * 2 * PI : 0; d.turnSpeed += (want - d.turnSpeed) * Math.min(1, DT * 5); if (d.phase === 'idle' && !d.over) d.turnSpeed = 0; d.angle += d.turnSpeed * DT; const q = rotY(d.angle); this.floor.setNextKinematicRotation({ x: q[0], y: q[1], z: q[2], w: q[3] }) }
    const hits: Strike[] = []
    if (d.threat && d.phase === 'move') this.danger(d.threat)
    for (const f of d.f) if (!f.dead) { if (f.act) this.act(f, f.act, hits); this.stand(f) }
    // All at once, so nobody wins a trade by sitting in an earlier seat.
    for (const h of hits) this.land(h)
    this.bowl()
    for (const f of d.f) this.drive(f)
    this.world.step(); this.hatsMove()
    for (const f of d.f) if (!f.dead && this.pos(f.i, PELVIS)[1] < -2.2) this.lose(f, 'fell')
    this.flow()
  }
  private calm() { return this.d.f.every((f) => { if (f.dead) return true; const v = this.b[f.i][PELVIS].linvel(), p = this.pos(f.i, PELVIS), s = this.floorSpeed(p[0], p[2]); return !f.act && f.up > 0.95 && f.air <= 0 && p[1] > -0.1 && len(v.x - s[0], v.y, v.z - s[1]) < 0.45 && (p[1] > 0.75 || this.legs(f) < 2) }) }
  private falling() { return this.d.f.some((f) => { if (f.dead) return false; const p = this.pos(f.i, PELVIS); return p[1] < 0.25 && this.tileAt(p[0], p[2], 0.1) < 0 }) }
  private flow() {
    const d = this.d; if (d.over) return
    const alive = d.f.filter((f) => !f.dead)
    if (!this.solo && alive.length <= 1 && d.f.length > 1) { d.over = true; d.winner = alive[0]?.i ?? d.lastOut; d.overAt = d.t; if (alive[0]) { alive[0].act = null }; return }
    if (d.phase === 'move' && ((d.turnT > 1.5 && this.calm()) || d.turnT > 4.6)) {
      d.phase = 'drop'; d.dropT = 0; const l: number[] = []
      d.tiles.forEach((t, i) => { if (t.next && t.on) { t.on = false; t.next = false; l.push(i); this.world.removeCollider(this.tileC[i]!, true); this.tileC[i] = null } })
      if (l.length) this.ev.push({ k: 'drop', tiles: l })
    } else if (d.phase === 'drop') {
      d.dropT += DT
      if ((d.dropT > 0.9 && !this.falling() && this.calm()) || d.dropT > 3.2) { d.phase = 'idle'; if (this.place.spin) d.turnSpeed = 0; this.warn() }
    }
  }
  private lose(f: Fighter, how: How) {
    const d = this.d; f.dead = true; f.how = how; f.deadAt = d.t; f.act = null; f.up = 0; d.lastOut = f.i
    this.ev.push({ k: 'out', i: f.i, by: d.turn - f.byTurn <= 1 ? f.by : -1, how, at: this.pos(f.i, how === 'fell' ? PELVIS : CHEST) })
  }

  // ---- moves ----
  private act(f: Fighter, a: Act, hits: Strike[]) {
    const was = a.t; a.t += DT; const g = this.place.gravity, slow = g < 10 ? 1.5 : 1, me = this.pos(f.i, PELVIS)
    if (a.k === 'spin' && a.t > 0.2 && a.t < 1.25) { const w = 15 * DT, c = cos(w), s = sin(w), x = f.fx * c + f.fz * s; f.fz = f.fz * c - f.fx * s; f.fx = x; f.tx = f.fx; f.tz = f.fz }
    if (a.k === 'kick' && was < 0.3 && a.t >= 0.3) { const T = 0.46 * slow; f.air = T; this.pushAll(f, [(a.dx * a.d) / T, (g * T) / 2 + 0.6, (a.dz * a.d) / T]) }
    if (a.k === 'slam' && was < 0.3 && a.t >= 0.3) { const T = 0.72 * slow; f.air = T; this.pushAll(f, [(a.dx * a.d) / T, (g * T) / 2 + 0.4, (a.dz * a.d) / T]) }
    if (a.k === 'slam' && !a.landed && a.t > 0.3 + 0.55 * slow && me[1] < 1.05) {
      a.landed = true; if (this.tileAt(me[0], me[2], 0.15) >= 0) {
        this.ev.push({ k: 'quake', i: f.i, at: [me[0], 0, me[2]] })
        for (const o of this.d.f) if (o !== f && !o.dead) { const p = this.pos(o.i, PELVIS), x = p[0] - me[0], z = p[2] - me[2], l = len(x, 0, z) || 1; if (l < 2 && p[1] < 1.5 && p[1] > 0) hits.push({ f, o, part: this.rnd() < 0.5 ? LLEG_L : LLEG_R, d: [x / l, 0, z / l], push: 5.2 - l * 1.3, lift: 3.4 - l * 0.8, dmg: 36 - l * 9, down: 0.8, k: 'slam' }) }
      }
    }
    if (a.k === 'suplex') this.wrestle(f, a, me)
    const h = HITS[a.k]
    if (h && a.t > h[0] && a.t < h[1] * (a.k === 'kick' ? slow : 1)) {
      const limbs: [number, V3][] = a.k === 'kick' ? [[LLEG_R, FOOT], [LLEG_L, FOOT]] : a.k === 'punch' ? [this.on(f, FARM_R) ? [FARM_R, HAND] : [FARM_L, HAND]] : [[FARM_R, HAND], [FARM_L, HAND]]
      for (const o of this.d.f) {
        if (o === f || o.dead || a.hit.includes(o.i)) continue
        let best = 9, part = CHEST, dir: V3 = [a.dx, 0, a.dz]
        for (const [q, off] of limbs) {
          if (!this.on(f, q)) continue
          const b = this.b[f.i][q], t = b.translation(), r = turnV(b.rotation(), off)
          for (let p = 0; p < PARTS; p++) if (this.on(o, p)) { const c = this.pos(o.i, p), l = len(c[0] - t.x - r[0], (c[1] - t.y - r[1]) * 0.75, c[2] - t.z - r[2]) - (p === HEAD && a.k === 'punch' ? 0.16 : p === CHEST ? 0.06 : 0); if (l < best) { best = l; part = p } }
        }
        if (best > (a.k === 'spin' ? 0.34 : 0.36)) continue
        a.hit.push(o.i); const p = this.pos(o.i, PELVIS)
        if (a.k === 'spin') { const x = p[0] - me[0], z = p[2] - me[2], l = len(x, 0, z) || 1; dir = [x / l, 0, z / l] }
        // Running into it hurts more.
        const v = this.b[f.i][PELVIS].linvel(), w = this.b[o.i][PELVIS].linvel(), rush = clamp((v.x - w.x) * dir[0] + (v.z - w.z) * dir[2], 0, 14)
        hits.push({ f, o, part, d: dir, push: h[2] * (this.place.grip < 0.5 ? 0.62 : g < 10 ? 0.68 : 1) * (0.85 + rush * 0.03), lift: h[3], dmg: h[4] * (0.75 + rush * 0.07), down: h[5], k: a.k })
      }
    }
    if (a.t >= LENGTH[a.k] * (a.k === 'kick' || a.k === 'slam' ? slow : 1) && a.hold < 0) { if (a.k === 'kick') { f.down = 0.35; f.up = 0.3 } f.act = null }
  }
  private wrestle(f: Fighter, a: Act, me: V3) {
    if (a.hold < 0 && !a.fired && a.t > 0.24 && a.t < 0.75) {
      let best = 1.02, who = -1
      for (const o of this.d.f) { if (o === f || o.dead || o.act?.k === 'dash') continue; const c = this.pos(o.i, CHEST), x = c[0] - me[0], z = c[2] - me[2], l = len(x, 0, z); if (l < best && Math.abs(c[1] - 1.1) < 0.7 && x * f.fx + z * f.fz > -0.1) { best = l; who = o.i } }
      if (who >= 0) { a.hold = who; a.held = 0; a.fired = true; const o = this.d.f[who]; if (o.act?.hold !== undefined) o.act.hold = -1; o.act = null; o.down = 0.6; o.up = 0.1; o.by = f.i; o.byTurn = this.d.turn; this.ev.push({ k: 'grab', i: who, by: f.i, at: this.pos(who, CHEST) }) }
    }
    if (a.hold < 0) return
    const o = this.d.f[a.hold]; a.held += DT; if (o.dead) { a.hold = -1; return }
    const c = this.pos(o.i, CHEST), k = clamp(a.held / 0.34, 0, 1), fw = 0.55 * (1 - k * 1.5), to: V3 = [me[0] + f.fx * fw, me[1] + 0.35 + k * 0.75, me[2] + f.fz * fw]
    o.down = 0.5; o.up = 0.05
    for (let p = 0; p < PARTS; p++) if (this.on(o, p)) { const v = this.b[o.i][p].linvel(), s = p < 3 ? 0.22 : 0.08; this.push(o, p, [((to[0] - c[0]) * 13 - v.x) * s, ((to[1] - c[1]) * 13 - v.y) * s, ((to[2] - c[2]) * 13 - v.z) * s]) }
    if (a.held > 0.36) {
      a.hold = -1; a.t = 0.75; const at = this.pos(o.i, CHEST); o.by = f.i; o.byTurn = this.d.turn
      this.fling(o, [-f.fx * 5.6, 4, -f.fz * 5.6], 0.95); this.ev.push({ k: 'throw', i: o.i, by: f.i, at }); this.hurt(o, this.rnd() < 0.5 ? UARM_R : HEAD, 24, [-f.fx, 0.4, -f.fz], f.i)
    }
  }
  private land(h: Strike) {
    const { f, o, d } = h; if (o.dead) return
    const at = this.pos(o.i, h.part), firm = o.act?.k === 'brace' && o.act.t < 1.75 && o.up > 0.5
    o.by = f.i; o.byTurn = this.d.turn
    if (firm) {
      this.ev.push({ k: 'bounce', i: o.i, at }); this.pushAll(o, [d[0] * 0.8, 0, d[2] * 0.8])
      if (h.k !== 'slam') { f.by = o.i; f.byTurn = this.d.turn; this.fling(f, [-d[0] * 6.4, 3.2, -d[2] * 6.4], 0.75) }
      return
    }
    this.ev.push({ k: 'hit', i: o.i, by: f.i, part: h.part, at, dir: d, pow: h.push + h.dmg / 8 })
    // A stick with fewer legs is easier to move.
    const loose = this.legs(o) === 2 ? 1 : 1.15
    this.fling(o, [d[0] * h.push * loose, h.lift, d[2] * h.push * loose], h.down)
    this.hurt(o, h.part, h.dmg, [d[0], 0.5, d[2]], f.i)
    if (h.part === HEAD || h.push > 7 || this.rnd() < 0.4) this.hatOff(o, d)
  }
  /** Damage to one joint, a third of it goes on to the next one up. */
  private hurt(f: Fighter, part: number, dmg: number, d: V3, by: number) {
    if (part === PELVIS) part = CHEST
    for (let p = part, k = dmg; p > 0 && k > 2; p = PARENT[p], k *= 0.33) if (f.joined[p]) { f.tough[p] -= k; if (f.tough[p] <= 0) { this.rip(f, p, d, by); break } }
  }
  private rip(f: Fighter, p: number, d: V3, by: number) {
    const j = this.j[f.i][p]; if (!j) return
    const b = this.b[f.i][p], o = turnV(b.rotation(), BODY[p].self), t = this.pos(f.i, p)
    this.world.removeImpulseJoint(j, true); this.j[f.i][p] = null; f.joined[p] = false
    this.ev.push({ k: 'rip', i: f.i, by, part: p, at: [t[0] + o[0], t[1] + o[1], t[2] + o[2]], dir: d })
    for (let q = p; q < PARTS; q++) { let up = q; while (up > p) up = PARENT[up]; if (up === p) this.push(f, q, [d[0] * 2.5 + (this.rnd() - 0.5) * 2, 3.4, d[2] * 2.5 + (this.rnd() - 0.5) * 2]) }
    const k = BODY[p].i * 14; b.applyTorqueImpulse({ x: (this.rnd() - 0.5) * k, y: (this.rnd() - 0.5) * k, z: (this.rnd() - 0.5) * k }, true)
    if (!f.dead && (p === HEAD || p === CHEST)) this.lose(f, p === HEAD ? 'beheaded' : 'halved')
  }
  /** Someone flying through the air knocks others over. */
  private bowl() {
    for (const f of this.d.f) {
      if (f.dead || f.down <= 0) continue
      const v = this.b[f.i][PELVIS].linvel(), s = len(v.x, 0, v.z); if (s < 3.8) continue
      const p = this.pos(f.i, CHEST)
      for (const o of this.d.f) {
        if (o === f || o.dead || o.up < 0.5 || o.i === f.by) continue
        const c = this.pos(o.i, CHEST); if (len(c[0] - p[0], (c[1] - p[1]) * 0.7, c[2] - p[2]) > 0.55) continue
        const firm = o.act?.k === 'brace'; o.by = f.by; o.byTurn = f.byTurn
        this.ev.push({ k: 'hit', i: o.i, by: f.i, part: CHEST, at: c, dir: [v.x / s, 0, v.z / s], pow: s })
        if (!firm) { this.fling(o, [v.x * 0.75, 2.6, v.z * 0.75], 0.6); this.hatOff(o, [v.x / s, 0, v.z / s]) }
        this.pushAll(f, [-v.x * 0.4, 0, -v.z * 0.4])
      }
    }
  }

  // ---- dangers ----
  /** Where the ball or the sign is now: along its lane, from -1 to 1 is over the floor. */
  static along(t: number) { return (t - 1.15) * 13 }
  private danger(h: Threat) {
    const t = this.d.turnT
    const smack = (f: Fighter, part: number, d: V3, push: number, lift: number, dmg: number) => { h.hit.push(f.i); const at = this.pos(f.i, part); this.ev.push({ k: 'hit', i: f.i, by: -1, part, at, dir: d, pow: push + dmg / 8 }); this.fling(f, [d[0] * push, lift, d[2] * push], 0.9); this.hurt(f, part, dmg, [d[0], 0.5, d[2]], -1); this.hatOff(f, d) }
    if (h.k === 'ball') {
      const s = Sim.along(t), x = h.x + h.dx * s, z = h.z + h.dz * s, y = 1 + s * s * 0.03
      for (const f of this.d.f) if (!f.dead && !h.hit.includes(f.i)) for (const p of [CHEST, PELVIS, HEAD, LLEG_L]) { const c = this.pos(f.i, p); if (this.on(f, p) && len(c[0] - x, c[1] - y, c[2] - z) < BALL + 0.14) { smack(f, p, [h.dx, 0, h.dz], 8.5, 3.4, 50); this.ev.push({ k: 'smash', at: [x, y, z] }); break } }
    } else if (h.k === 'sign') {
      const z = Sim.along(t)
      for (const f of this.d.f) if (!f.dead && !h.hit.includes(f.i)) for (const p of [HEAD, CHEST]) { const c = this.pos(f.i, p); if (this.on(f, p) && Math.abs(c[2] - z) < 0.2 && c[1] + (p === HEAD ? 0.12 : 0.1) > 1.42) { smack(f, p, [0, 0, 1], 4.5, 2, p === HEAD ? 38 : 28); this.ev.push({ k: 'smash', at: c }); break } }
    } else if (!h.done && t > (h.k === 'geyser' ? 1.05 : 1.2)) {
      h.done = true
      for (const s of h.spots) {
        const [x, z] = this.outward(s[0], s[1]); this.ev.push({ k: h.k === 'geyser' ? 'erupt' : 'meteor', at: [x, 0, z] })
        for (const f of this.d.f) if (!f.dead) { const c = this.pos(f.i, PELVIS), dx = c[0] - x, dz = c[2] - z, l = len(dx, 0, dz) || 1; if (l < (h.k === 'geyser' ? 0.95 : 1.7) && c[1] < 2.2) h.k === 'geyser' ? smack(f, this.rnd() < 0.5 ? LLEG_L : LLEG_R, [dx / l, 0, dz / l], 2.2, 7.5, 36) : smack(f, this.rnd() < 0.5 ? ULEG_L : UARM_R, [dx / l, 0, dz / l], 4.6 - l, 2.6, 46 - l * 12) }
      }
    }
  }

  // ---- hats ----
  private hatOff(f: Fighter, d: V3) {
    const l = this.d.hats.map((h, i) => [h, i] as const).filter(([h]) => h.on === f.i).sort((a, b) => b[0].level - a[0].level); if (!l.length) return
    const p = this.pos(f.i, HEAD)
    l.forEach(([h, i], n) => {
      const y = p[1] + 0.3 + h.level * 0.16
      const b = this.world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(p[0], y, p[2]).setLinvel(d[0] * 2.4 + (this.rnd() - 0.5) * 2, 4.4 + n * 0.5, d[2] * 2.4 + (this.rnd() - 0.5) * 2).setAngvel({ x: (this.rnd() - 0.5) * 14, y: (this.rnd() - 0.5) * 9, z: (this.rnd() - 0.5) * 14 }).setAngularDamping(1.2).setLinearDamping(0.3).setCanSleep(false))
      this.world.createCollider(R.ColliderDesc.cylinder(0.08, 0.17).setDensity(20).setFriction(0.7).setRestitution(0.3).setCollisionGroups(0x80008000 | 0), b)
      h.on = -1; h.free = this.d.t; this.hatB[i] = b; this.ev.push({ k: 'hatoff', hat: i, at: [p[0], y, p[2]] })
    })
  }
  private hatsMove() {
    this.d.hats.forEach((h, i) => {
      const b = this.hatB[i]; if (h.on !== -1 || !b) return
      const p = b.translation(); if (p.y < -9) { h.on = -2; this.world.removeRigidBody(b); this.hatB[i] = null; return }
      if (this.d.t - h.free < 0.8) return
      for (const f of this.d.f) {
        if (f.dead || f.up < 0.6 || !this.on(f, HEAD)) continue
        const c = this.pos(f.i, PELVIS); if (len(c[0] - p.x, 0, c[2] - p.z) > 0.6 || Math.abs(c[1] - 0.6 - p.y) > 1) continue
        h.level = this.d.hats.filter((o) => o.on === f.i).length; h.on = f.i; this.world.removeRigidBody(b); this.hatB[i] = null; this.ev.push({ k: 'haton', hat: i, i: f.i, at: this.pos(f.i, HEAD) }); break
      }
    })
  }

  // ---- staying up ----
  private stand(f: Fighter) {
    const d = this.d, legs = this.legs(f), me = this.pos(f.i, PELVIS), a = f.act, v = this.b[f.i][PELVIS].linvel(), g = this.place.gravity
    if (d.turnSpeed) { const w = d.turnSpeed * DT, c = cos(w), s = sin(w); const r = (x: number, z: number): [number, number] => [x * c + z * s, z * c - x * s]; [f.fx, f.fz] = r(f.fx, f.fz); [f.tx, f.tz] = r(f.tx, f.tz); if (a) [a.dx, a.dz] = r(a.dx, a.dz) }
    if (a?.k !== 'spin') { const k = Math.min(1, DT * 16), side = f.fx * f.tz - f.fz * f.tx, back = f.fx * f.tx + f.fz * f.tz < -0.6; let x = f.fx + (f.tx - f.fx) * k, z = f.fz + (f.tz - f.fz) * k; if (back) { const s = side < 0 ? 1 : -1; x = f.fx + f.fz * s * k * 1.6; z = f.fz - f.fx * s * k * 1.6 } const l = len(x, 0, z) || 1; f.fx = x / l; f.fz = z / l }
    if (f.air > 0) { f.air -= DT; return }
    const low = me[1] < 1.35 && me[1] > -0.12 && this.tileAt(me[0], me[2], 0.13) >= 0
    if (low && f.up > 0.25) {
      const run = a && RUN[a.k], go = run && a.t > run[0] && a.t < run[1] && a.hold < 0 ? Math.min(9.5, a.d / (run[1] - run[0]) + 0.35) : 0, s = this.floorSpeed(me[0], me[2])
      const k = Math.min(1, (go ? 17 : 10 * this.place.grip) * DT * f.up), ax = clamp((go ? a!.dx * go : 0) + s[0] - v.x, -9, 9) * k, az = clamp((go ? a!.dz * go : 0) + s[1] - v.z, -9, 9) * k
      let m = 0; for (let p = 0; p < PARTS; p++) if (this.on(f, p)) { this.push(f, p, [ax, 0, az]); m += this.b[f.i][p].mass() }
      f.stride += len(v.x - s[0], 0, v.z - s[1]) * DT * 3.1 + DT * 0.5
      // Hold the hips up. Without a leg it hops, without both it drags itself along.
      const pose = a ? keyed(POSES[a.k], a.t) : REST, hop = legs === 1 ? Math.max(0, sin(f.stride * 2.4)) * 0.12 : 0, h = legs ? 0.98 - pose[7] + hop : 0.36
      const F = clamp(g + (h - me[1]) * 200 - v.y * 23, 0, 46 + g) * m * DT * Math.min(1, f.up * 1.3)
      this.b[f.i][PELVIS].applyImpulse({ x: 0, y: F * 0.6, z: 0 }, true); if (this.on(f, CHEST)) this.b[f.i][CHEST].applyImpulse({ x: 0, y: F * 0.4, z: 0 }, true)
    }
    if (f.down > 0) { f.down -= DT; f.up = Math.max(0.03, f.up - DT * 9) } else f.up = Math.min(1, f.up + DT * 1.9)
  }
  private drive(f: Fighter) {
    const live = !f.dead, up = live ? f.up : 0, d = this.d, a = f.act, bs = this.b[f.i], base = facing(f.fx, f.fz), won = d.over && live
    if (up > 0.02) {
      const me = this.pos(f.i, PELVIS), v = bs[PELVIS].linvel(), s = this.floorSpeed(me[0], me[2]), vx = v.x - s[0], vz = v.z - s[1], sp = Math.min(1, len(vx, 0, vz) / 3), fwd = clamp((vx * f.fx + vz * f.fz) / 3, -1, 1), legs = this.legs(f)
      const lost = me[1] < 0.7 && this.tileAt(me[0], me[2], 0.13) < 0
      const k = won ? dance((this.dances[f.i] ?? 0) % DANCES, d.t) : a ? (a.k === 'suplex' && a.fired ? keyed(HOLDING, a.hold >= 0 ? a.held : a.t - 0.35) : keyed(POSES[a.k], a.t)) : REST
      const strike = !!a, lean = legs ? k[6] + fwd * 0.12 : 1.15, set = (p: number, local: Q, w: number) => { if (this.on(f, p)) this.torque(bs[p], BODY[p].i, mul(base, local), w, up) }
      set(PELVIS, mul(rotY(k[5] * 0.35), rotX(lean * 0.45)), 26); set(CHEST, mul(rotY(k[5]), rotX(lean)), 28); set(HEAD, mul(rotY(k[5] * 0.2), rotX(lean * 0.3)), 22)
      // Over nothing: wave your arms and hope.
      const w1 = sin(d.t * 19 + f.i), w2 = sin(d.t * 23 + f.i * 2), tw = strike ? 42 : 24
      const arm = lost ? [[-0.8, 0.6 + w1 * 0.6, w2 * 0.5], [-0.6, 0.9, w1 * 0.6], [0.8, 0.6 - w2 * 0.6, w1 * 0.5], [0.6, 0.9, w2 * 0.6]] as V3[] : [k[1], k[2], k[3], k[4]]
      set(UARM_R, aim(arm[0]), tw); set(FARM_R, aim(arm[1]), tw); set(UARM_L, aim(arm[2]), tw); set(FARM_L, aim(arm[3]), tw)
      const fly = a && f.air > 0 && (a.k === 'kick' || a.k === 'slam'), wide = a?.k === 'brace' ? 0.38 : 0.1
      if (a?.k === 'kick' && a.t > 0.3) { set(ULEG_R, rotX(-1.75), 40); set(LLEG_R, rotX(-1.7), 40); set(ULEG_L, rotX(-1.35), 34); set(LLEG_L, rotX(-0.2), 34) }
      else if (fly) for (const p of [ULEG_R, ULEG_L]) { set(p, rotX(-1.3), 30); set(p + 1, rotX(0.7), 30) }
      else if (legs) {
        const S = sin(f.stride * 2.4), C = cos(f.stride * 2.4), bend = k[7] * 2.4
        const leg = (p: number, sw: number, li: number, o: number) => { const th = lost ? -0.6 + sw : -sw * 0.8 * sp * (fwd < -0.2 ? -1 : 1) - 0.1 - bend, kn = lost ? 0.9 : 0.18 + bend * 1.9 + Math.max(0, li) * 1.25 * sp; set(p, mul(rotZ(o * wide), rotX(th)), 26); set(p + 1, mul(rotZ(o * wide * 0.4), rotX(th + kn)), 26) }
        leg(ULEG_R, S, C, -1); leg(ULEG_L, -S, -C, 1)
      }
    }
    // Joints that bend too far push back, so limp bodies fold like bodies.
    if (up < 0.5) for (let p = 1; p < PARTS; p++) if (f.joined[p]) {
      const x1 = turnV(bs[PARENT[p]].rotation(), [0, 1, 0]), y1 = turnV(bs[p].rotation(), [0, 1, 0]), dot = x1[0] * y1[0] + x1[1] * y1[1] + x1[2] * y1[2], lim = p === HEAD || p === CHEST ? 0.62 : 0.05
      if (dot < lim) { const m = BODY[p].i * 170 * (lim - dot) * DT, x = (y1[1] * x1[2] - y1[2] * x1[1]) * m, y = (y1[2] * x1[0] - y1[0] * x1[2]) * m, z = (y1[0] * x1[1] - y1[1] * x1[0]) * m; bs[p].applyTorqueImpulse({ x, y, z }, true); bs[PARENT[p]].applyTorqueImpulse({ x: -x, y: -y, z: -z }, true) }
    }
  }
  private torque(b: R.RigidBody, I: number, want: Q, w: number, k: number) {
    const r = b.rotation(), a = b.angvel(), e = mul(want, [-r.x, -r.y, -r.z, r.w]), s = (e[3] < 0 ? -2 : 2) * w * w * DT * I * k, d = 2 * w * DT * I * k
    b.applyTorqueImpulse({ x: e[0] * s - a.x * d, y: e[1] * s - a.y * d, z: e[2] * s - a.z * d }, true)
  }

  // ---- bots ----
  private brain(f: Fighter): Move {
    const me = this.pos(f.i, PELVIS), safe = (x: number, z: number) => { const t = this.tileAt(x, z, -0.12); return t >= 0 && !this.d.tiles[t].next && !this.d.threat?.spots.some((s) => { const w = this.outward(s[0], s[1]); return len(w[0] - x, 0, w[1] - z) < 1.1 }) }
    const foes = this.d.f.filter((o) => o !== f && !o.dead).map((o) => { const p = this.pos(o.i, PELVIS); return { o, x: p[0] - me[0], z: p[2] - me[2], l: len(p[0] - me[0], 0, p[2] - me[2]) } }).sort((a, b) => a.l - b.l)
    const here = safe(me[0], me[2]), out = (k: Kind, x: number, z: number): Move => ({ k, x: Math.floor(x * 100) / 100, z: Math.floor(z * 100) / 100 })
    if (this.d.threat?.k === 'sign' && here && this.rnd() < 0.75) return out('brace', f.fx, f.fz)
    // Every attack that ends on a safe tile, scored by what it could do.
    const l: { m: Move; v: number }[] = []
    for (const e of foes.slice(0, 3)) {
      const ux = e.x / (e.l || 1), uz = e.z / (e.l || 1), behind = this.tileAt(me[0] + e.x + ux * 2.6, me[2] + e.z + uz * 2.6) < 0, mine = this.tileAt(me[0] - ux * 2.6, me[2] - uz * 2.6) < 0
      for (const k of ['shove', 'punch', 'kick', 'slam', 'suplex', 'spin'] as Kind[]) {
        if (!this.can(f, k)) continue
        const r = this.reach(f, k), gap = k === 'slam' ? 0.3 : k === 'kick' ? 0.5 : 0.62, go = clamp(e.l - gap, 0.1, r) * (this.place.grip < 0.5 ? 0.8 : 1); if (e.l - r > (k === 'slam' ? 1.2 : 0.75)) continue
        const x = ux * go, z = uz * go; if (!safe(me[0] + x, me[2] + z)) continue
        l.push({ m: out(k, x + (this.rnd() - 0.5) * 0.3, z + (this.rnd() - 0.5) * 0.3), v: this.rnd() * 1.9 + (k === 'punch' ? 0.35 : k === 'spin' ? 0.2 : k === 'kick' ? -0.35 : 0) + (behind && (k === 'shove' || k === 'kick') ? 1.2 : 0) + (mine && k === 'suplex' ? 1.3 : 0) + (foes.length > 1 && foes[1].l < 2 && (k === 'spin' || k === 'slam') ? 0.7 : 0) })
      }
    }
    if (here) l.push({ m: out('brace', foes[0]?.x ?? f.fx, foes[0]?.z ?? f.fz), v: (foes[0]?.l ?? 9) < 2.4 ? this.rnd() * 1.7 : this.rnd() * 0.5 })
    let run: { m: Move; v: number } | null = null
    for (let n = 0; n < 14; n++) { const a = this.rnd() * 6.283, r = 1 + this.rnd() * (this.reach(f, 'dash') - 1), x = sin(a) * r, z = cos(a) * r; if (this.place.grip < 0.5 && !safe(me[0] + x * 1.5, me[2] + z * 1.5)) continue; if (!safe(me[0] + x, me[2] + z)) continue; const mid = this.local(me[0] + x, me[2] + z), v = 1.6 - len(mid[0] - this.d.heart[0], 0, mid[1] - this.d.heart[1]) * 0.22; if (!run || v > run.v) run = { m: out('dash', x, z), v } }
    if (run) l.push({ m: run.m, v: run.v * (here ? 0.6 : 1) })
    l.sort((a, b) => b.v - a.v)
    return l[0]?.m ?? out('slam', this.d.heart[0] - me[0], this.d.heart[1] - me[2])
  }
  /** A short number that is equal on two screens only if everything is. */
  sum() { let h = 7; for (const l of this.b) for (const b of l) { const t = b.translation(); for (const v of [t.x, t.y, t.z]) h = (Math.imul(h, 31) + Math.floor(v * 100000)) | 0 } return h }
}
