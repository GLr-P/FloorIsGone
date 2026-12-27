import { beforeAll, expect, test } from 'vitest'
import { Game } from '../server/game.ts'
import type { State, ToClient } from '../shared/net.ts'
import { MOVES, tidyMove, type Move } from '../shared/moves.ts'
import { PLACES } from '../shared/places.ts'
import { HEAD, PELVIS, ready, Sim, UARM_R } from '../shared/sim.ts'
beforeAll(() => ready())
const T1 = 'token-aaaa', T2 = 'token-bbbb'
function room() { let t = 0; const last = new Map<string, State>(), no: string[] = [], g = new Game('ABCD', (k, m: ToClient) => { if (m.t === 'state') last.set(k, m.s); if (m.t === 'no') no.push(m.why) }, () => t); return { g, last, no, wait: (ms: number) => { t += ms; g.tick() } } }
const go = (s: Sim) => { let n = 0; while (!s.resting && !s.d.over && n++ < 2000) s.step() }
const mk = (n: number, place = 'forge', seed = 5, bots = true) => new Sim({ n, seed, place, hats: Array(n).fill(3), bots: Array(n).fill(bots) })
/** Two people face to face in the middle, nobody else, no falling tiles. */
function duel(gap: number) { const s = mk(2, 'fair', 5, false); s.place = { ...s.place, spin: 0 }; s.d.threat = null; for (const t of s.d.tiles) t.next = false; s.f.forEach((f, i) => { const p = s.pos(i, PELVIS), dz = (i ? 1 : -1) * gap / 2; for (const b of s.b[i]) { const q = b.translation(); b.setTranslation({ x: q.x - p[0], y: q.y, z: q.z - p[2] + dz }, true) } f.fx = f.tx = 0; f.fz = f.tz = i ? -1 : 1 }); return s }

test('a room: secret moves, turns, points, champion', () => {
  const { g, last, wait } = room(); g.join(T1, 'A'); g.join(T2, 'B'); g.handle(T2, { t: 'start' }); expect(g.phase).toBe('lobby'); g.handle(T1, { t: 'start' }); expect(g.phase).toBe('plan')
  for (let r = 1; r <= 3; r++) {
    g.handle(T1, { t: 'move', turn: 0, move: { k: 'punch', x: 1, z: 0 } }); expect(JSON.stringify(last.get(T2))).not.toContain('punch'); expect(g.phase).toBe('plan')
    g.handle(T2, { t: 'move', turn: 0, move: { k: 'cheat', x: 1, z: 0 } }); expect(g.phase).toBe('plan'); wait(40_000); expect(g.phase).toBe('play'); expect(g.log[0].filter(Boolean).length).toBe(1)
    for (const t of [T1, T2]) g.handle(t, { t: 'done', round: r, turn: 1, alive: [0], winner: 0 }); expect(g.phase).toBe('over'); expect(g.seats[0]!.wins).toBe(r); if (r < 3) { g.handle(T2, { t: 'next' }); expect(g.round).toBe(r + 1) }
  }
  expect(g.champion).toBe(0); g.handle(T1, { t: 'next' }); expect(g.phase).toBe('lobby')
})
test('somebody leaves in the middle, a late one waits for the next round', () => {
  const { g, wait } = room(); g.join(T1, 'A'); g.join(T2, 'B'); g.handle(T1, { t: 'bot' }); g.handle(T1, { t: 'start' }); g.leave(T2, true); g.handle(T1, { t: 'move', turn: 0, move: { k: 'dash', x: 0, z: 1 } }); expect(g.phase).toBe('play')
  expect(g.join('token-cccc', 'C')).toBe(null); expect(g.roster.includes(g.seats.findIndex((s) => s?.name === 'C'))).toBe(false)
  g.handle(T1, { t: 'done', round: 1, turn: 1, alive: [0, 2], winner: -1 }); wait(8000); expect(g.phase).toBe('plan')
})
test('every bot of an all-bot round gets a glow of its own', () => { const { g } = room(); g.join(T1, 'A'); for (let i = 0; i < 7; i++) g.handle(T1, { t: 'bot' }); g.handle(T1, { t: 'start' }); const l = g.seats.map((s) => s!.look.glow); expect(new Set(l).size).toBe(8) })
test('moves from the network are cleaned', () => { expect(tidyMove({ k: 'x', x: 0, z: 0 })).toBe(null); expect(tidyMove({ k: 'dash', x: NaN, z: 0 })).toBe(null); expect(Math.abs(tidyMove({ k: 'dash', x: 999, z: 0 })!.x)).toBeLessThanOrEqual(6) })
test.each(PLACES.map((p) => p.id))('%s: same seed, same result, always a winner', (id) => { const run = () => { const s = mk(4, id, 11); while (!s.d.over && s.d.turn < 30) { s.play([]); go(s) } const r = [s.d.over, s.d.winner, s.d.turn, s.sum()]; s.free(); return r }, a = run(); expect(a[0]).toBe(true); expect(run()).toEqual(a) }, 60_000)
test('a try-out does not change the real game', () => { const s = mk(4), before = s.sum(), g = new Sim(s); g.play([{ k: 'dash', x: 1, z: 1 }, null, null, null], true); go(g); expect(s.sum()).toBe(before); expect(g.sum()).not.toBe(before) })
const far = (s: Sim, i: number) => s.pos(i, PELVIS)[2]
const m = (k: Move['k'], z: number): Move => ({ k, x: 0, z })
test('shove pushes, brace throws it back, suplex beats brace', () => {
  let s = duel(1.8); s.play([m('shove', 1.4), { k: 'dash', x: 0, z: -0.01 }]); go(s); expect(far(s, 1)).toBeGreaterThan(1.7)
  s = duel(1.8); s.play([m('shove', 1.4), m('brace', -1)]); go(s); expect(far(s, 0)).toBeLessThan(-1.2); expect(far(s, 1)).toBeLessThan(1.6)
  s = duel(1.8); s.play([m('suplex', 1.3), m('brace', -1)]); go(s); expect(far(s, 1)).toBeLessThan(far(s, 0))
})
test('punches tear things off, and a lost head is the end', () => { const s = duel(1.6); s.f[1].tough.fill(20); s.play([m('punch', 1.1), null], true); go(s); expect(s.f[1].joined.includes(false)).toBe(true); const t = duel(2); (t as unknown as { rip(f: unknown, p: number, d: number[], by: number): void }).rip(t.f[1], HEAD, [0, 1, 0], 0); expect(t.f[1].dead).toBe(true) })
test('a hat falls off and someone picks it up', () => { const s = duel(3), h = s as unknown as { hatOff(f: unknown, d: number[]): void }; h.hatOff(s.f[1], [0, 0, -1]); expect(s.d.hats[1].on).toBe(-1); s.hatB[1]!.setTranslation({ x: 0, y: 0.3, z: -1.5 }, true); s.hatB[1]!.setLinvel({ x: 0, y: 0, z: 0 }, true); s.play([m('brace', 1), m('brace', -1)]); go(s); expect(s.d.hats[1]).toMatchObject({ on: 0, level: 1 }) })
test.each([0.8, 1.2, 1.6, 2, 2.4])('a suplex from %s m throws them behind you', (gap) => { const s = duel(gap); s.play([m('suplex', Math.max(0.1, gap - 0.6)), null], true); go(s); expect(far(s, 1)).toBeLessThan(far(s, 0) - 1) })
test('the low sign on the train misses who braces or dashes, and hits who stands', () => {
  for (const [k, hit] of [['brace', false], ['dash', false], ['shove', true]] as const) for (const z of [-4, 0, 4]) {
    const s = mk(2, 'train', 5, false); for (const t of s.d.tiles) t.next = false; s.d.threat = { k: 'sign', x: 0, z: 0, dx: 0, dz: 1, spots: [], hit: [], done: false }; const p = s.pos(0, PELVIS); for (const b of s.b[0]) { const q = b.translation(); b.setTranslation({ x: q.x, y: q.y, z: q.z - p[2] + z }, true) }
    s.play([{ k, x: -p[0] / 2, z: 0.1 }, null], true); while (s.d.turnT < 2) s.step(); expect([k, z, s.d.threat.hit.includes(0)]).toEqual([k, z, hit])
  }
})
test('no arm, no punch', () => { const s = mk(2); s.f[0].joined[UARM_R] = false; s.f[0].joined[5] = false; expect(MOVES.filter((x) => s.can(s.f[0], x.id)).map((x) => x.id)).toEqual(['kick', 'slam', 'dash', 'brace']) })
