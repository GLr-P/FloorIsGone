// How rounds go between bots, without drawing: node scripts/rounds.mjs [rounds] [players] [place]
import { Sim, ready, DT } from '../shared/sim.ts'
import { PLACES } from '../shared/places.ts'
await ready()
const N = +(process.argv[2] ?? 12), P = +(process.argv[3] ?? 4), only = process.argv[4]
for (const pl of PLACES.filter((p) => !only || p.id === only)) {
  const turns = [], secs = [], how = {}, moves = {}, hit = {}; let rips = 0, hats = 0, picks = 0, steps = 0, stuck = 0, bad = 0, stood = 0, seen = 0; const t0 = performance.now(), wins = Array(P).fill(0)
  for (let n = 0; n < N; n++) {
    const s = new Sim({ n: P, seed: n * 7919 + 3, place: pl.id, hats: Array(P).fill(1), bots: Array(P).fill(true) }); const doing = []
    while (!s.d.over && s.d.turn < 40) {
      s.play([])
      while (!s.resting && !s.d.over) { s.step(); steps++; for (const e of s.ev) { if (e.k === 'go') { doing[e.i] = e.move; moves[e.move] = (moves[e.move] ?? 0) + 1 } if (e.k === 'hit' && e.by >= 0) hit[doing[e.by]] = (hit[doing[e.by]] ?? 0) + 1; if (e.k === 'grab') hit.suplex = (hit.suplex ?? 0) + 1; if (e.k === 'rip') rips++; if (e.k === 'hatoff') hats++; if (e.k === 'haton') picks++; if (e.k === 'out') { const h = e.how + (e.by >= 0 ? '' : ' alone'); how[h] = (how[h] ?? 0) + 1 } } s.ev.length = 0 }
      for (const f of s.f) if (!f.dead) { seen++; const y = s.pos(f.i, 2)[1]; if (y > 1.4 || s.legs(f) < 2) stood++; if (!Number.isFinite(y) || y > 9) bad++ }
    }
    if (!s.d.over) stuck++; else wins[s.d.winner]++; turns.push(s.d.turn); secs.push(s.d.t); s.free()
  }
  const avg = (l) => (l.reduce((a, b) => a + b, 0) / l.length).toFixed(1)
  console.log(`${pl.id.padEnd(6)} turns ${avg(turns)} (${Math.min(...turns)}-${Math.max(...turns)}), action ${avg(secs)} s, rips ${(rips / N).toFixed(1)}, hats off ${(hats / N).toFixed(1)} picked ${(picks / N).toFixed(1)}, standing at turn end ${((stood / seen) * 100).toFixed(0)}%, stuck ${stuck}, broken ${bad}, ${((performance.now() - t0) / steps).toFixed(2)} ms/step`)
  console.log('   out:', JSON.stringify(how), 'wins', wins.join('/')); console.log('   hit per use:', Object.entries(moves).map(([k, v]) => `${k} ${hit[k] ?? 0}/${v}`).join(', '))
}
// Same game twice, and a copy made halfway, must end the same.
const run = (copy) => { let s = new Sim({ n: 4, seed: 42, place: 'fair', hats: [1, 2, 3, 4], bots: [true, true, true, true] }); for (let t = 0; t < 3 && !s.d.over; t++) { if (copy && t === 1) s = new Sim(s); s.play([]); while (!s.resting && !s.d.over) s.step() } return s.sum() }
console.log('same twice:', run() === run(), '| copy goes on the same:', run() === run(true), `| ${DT}`)
