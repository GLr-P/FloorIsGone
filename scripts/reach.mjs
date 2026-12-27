// Does each move hit someone who stands still, by distance? node scripts/reach.mjs
import { Sim, ready, PELVIS } from '../shared/sim.ts'
await ready()
for (const k of ['shove', 'punch', 'kick', 'slam', 'suplex', 'spin']) {
  const row = []
  for (const gap of [0.8, 1.2, 1.6, 2, 2.6, 3.4]) for (const duck of [false]) {
    const s = new Sim({ n: 2, seed: 5, place: 'forge', hats: [1, 1], bots: [false, false] }); s.d.threat = null; for (const t of s.d.tiles) t.next = false
    s.f.forEach((f, i) => { const p = s.pos(i, PELVIS), dz = (i ? 1 : -1) * gap / 2; for (const b of s.b[i]) { const q = b.translation(); b.setTranslation({ x: q.x - p[0], y: q.y, z: q.z - p[2] + dz }, true) } f.fx = f.tx = 0; f.fz = f.tz = i ? -1 : 1 })
    s.play([{ k, x: 0, z: Math.max(0.1, gap - 0.6) }, null], true); let hit = '-', n = 0; while (!s.resting && n++ < 800) { s.step(); for (const e of s.ev) { if (e.k === 'hit') hit = 'part' + e.part; if (e.k === 'grab') hit = 'grab'; if (e.k === 'rip') hit += '+rip' } s.ev.length = 0 }
    row.push(`${gap}: ${hit} flew ${(Math.abs(s.pos(1, PELVIS)[2] - gap / 2)).toFixed(1)}`); s.free()
  }
  console.log(k.padEnd(7), row.join(' | '))
}
