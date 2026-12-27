import '@fontsource-variable/unbounded/index.css'
import '@fontsource-variable/figtree/index.css'
import './style.css'
import { render } from 'preact'
import { useState } from 'preact/hooks'
import { GLOWS, type Look } from '../shared/look.ts'
import { MOVES, maxOf, type Kind, type Move } from '../shared/moves.ts'
import { WINS, type State, type ToClient } from '../shared/net.ts'
import { PLACES } from '../shared/places.ts'
import { DT, HEAD, PELVIS, ready, Sim } from '../shared/sim.ts'
import { Builder } from './builder.tsx'
import { MoveIcon } from './icons.tsx'
import { Link, myLook, myName, newCode, saveLook, saveName } from './net.ts'
import { View } from './render/view.ts'
import { setRate, setSound, sfx, soundOn, wake } from './sfx.ts'

const app = document.getElementById('app')!, canvas = document.getElementById('c') as HTMLCanvasElement
let view: View, sim: Sim, S: State | null = null, me = -1, link: Link | null = null, lost = false, note = '', solo = false, look = myLook()
// ---- planning ----
let kind: Kind = 'shove', aim = { x: 0, z: 0 }, locked = -1, ghost: Sim | null = null, ghostT = 0, ghostEnd = 0, planTurn = -1, deadline = 0
let roundKey = '', reported = '', acc = 0, behind = false
const seat = (i: number) => S?.seats[i] ?? null
/** My place in the simulation, or -1 while I only watch. */
const mine = () => (S ? S.roster.indexOf(me) : -1)
const alive = () => { const i = mine(); return i >= 0 && !!sim.f[i] && !sim.f[i].dead }
const planning = () => !!S && S.phase === 'plan' && sim.resting && !sim.d.over && sim.d.turn === S.log.length
const draw = () => render(<App />, app)

// ---- the figure on the start page, and everyone in the lobby ----
let stageKey = '', stageT = 0
const HOME = PLACES[Math.floor(Math.random() * PLACES.length)].id
function stage() {
  const l = S ? S.seats.flatMap((s, i) => (s ? [{ i, look: i === me ? look : s.look }] : [])) : [{ i: 0, look }], where = S?.choice || HOME, key = JSON.stringify([l, where]); if (key === stageKey) return
  stageKey = key; if (sim) { stageT = sim.d.t; sim.free() }
  sim = new Sim({ n: l.length, seed: 5, place: where, hats: l.map((x) => (x.look.hat ? x.look.hat : -1)), bots: l.map(() => false), dances: l.map((x) => x.look.dance) }); for (const t of sim.d.tiles) t.next = false
  sim.d.over = true; sim.d.t = stageT; view.load(sim, l.map((x) => x.look)); view.hero = Math.max(0, l.findIndex((x) => x.i === me))
}

// ---- following the room ----
function follow() {
  if (!S || S.phase === 'lobby') { roundKey = ''; stage(); return }
  const key = `${S.code} ${S.round} ${S.seed}`
  if (key !== roundKey) {
    roundKey = key; stageKey = ''; reported = ''; planTurn = -1; view.hero = -1; view.zoom = 1; dropGhost(); sim?.free()
    const looks = S.roster.map((i) => seat(i)?.look ?? look); sim = new Sim({ n: S.roster.length, seed: S.seed, place: S.place, hats: looks.map((l) => (l.hat ? l.hat : -1)), bots: S.bots, dances: looks.map((l) => l.dance) }); acc = 0
    const done = S.log.length - (S.phase === 'play' ? 1 : 0); for (let t = 0; t < done && !sim.d.over; t++) { sim.play(S.log[t]); rush() }
    sim.ev.length = 0; const i = mine(); view.load(sim, looks); if (i >= 0) { const p = sim.pos(i, PELVIS); view.yaw = Math.atan2(p[0], p[2]) } sfx.freeze()
  }
}
/** Plays the rest of a turn without showing it. */
function rush() { let n = 0; while (!sim.resting && !sim.d.over && n++ < 2000) sim.step() }
function on(m: ToClient) {
  if (m.t === 'no') { const why: Record<string, string> = { full: 'That room is full.', removed: 'The host removed you.', elsewhere: 'You opened this game in another tab.', idle: 'The room closed because nobody was playing.', lost: 'The connection is gone.' }; note = why[m.why] ?? 'That did not work.'; quit(false); return }
  if (m.t !== 'state') return
  const before = S; S = m.s; me = m.me; deadline = performance.now() + S.left; if (S.phase === 'lobby' && before && before.phase !== 'lobby') solo = false
  if (solo && S.phase === 'lobby' && S.seats.filter(Boolean).length === 1) for (let i = 0; i < 3; i++) link?.send({ t: 'bot' })
  if (solo && S.phase === 'lobby' && S.seats.filter(Boolean).length === 4) { solo = false; link?.send({ t: 'start' }) }
  if (S.phase === 'over' && before?.phase !== 'over') sfx.win()
  follow(); draw()
}
function enter(code: string) { note = ''; S = null; link?.leave(); link = new Link(code, myName(), on, (l) => { lost = l; draw() }); history.replaceState(null, '', `/?r=${code}`); draw() }
function quit(tell = true) { if (tell) link?.leave(); link = null; S = null; me = -1; lost = false; solo = false; dropGhost(); view.aim(null); history.replaceState(null, '', '/'); stageKey = ''; follow(); draw() }

// ---- picking a move ----
function dropGhost() { ghost?.free(); ghost = null; view?.ghost(null, null, 0, 0) }
const myMove = (): Move => ({ k: kind, x: Math.round(aim.x * 100) / 100, z: Math.round(aim.z * 100) / 100 })
function tryOut() { dropGhost(); const i = mine(); if (i < 0) return; ghost = new Sim(sim); ghost.play(sim.f.map((_, k) => (k === i ? myMove() : null)), true); ghost.ev.length = 0; ghostT = 0; ghostEnd = 0 }
function clampAim() { const i = mine(); if (i < 0) return; const l = Math.hypot(aim.x, aim.z), r = kind === 'brace' ? 1 : sim.reach(sim.f[i], kind); if (l > r) { aim.x *= r / l; aim.z *= r / l } }
function startPlan() {
  planTurn = sim.d.turn; locked = -1; const i = mine(); if (!alive()) { draw(); return }
  const p = sim.pos(i, PELVIS), foe = sim.f.filter((f) => !f.dead && f.i !== i).map((f) => { const o = sim.pos(f.i, PELVIS); return [o[0] - p[0], o[2] - p[2]] }).sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1]))[0] ?? [0, 1]
  if (!sim.can(sim.f[i], kind)) kind = 'slam'
  const l = Math.hypot(foe[0], foe[1]) || 1, d = Math.max(0.2, l - 0.6); aim = { x: (foe[0] / l) * d, z: (foe[1] / l) * d }; clampAim(); tryOut(); sfx.freeze(); draw()
}
function choose(k: Kind) { const i = mine(); if (locked === sim.d.turn || !planning() || i < 0 || !sim.can(sim.f[i], k)) return; const l = Math.hypot(aim.x, aim.z) || 1; if (kind === 'brace' && k !== 'brace') { const r = Math.min(1.6, maxOf(k)); aim = { x: (aim.x / l) * r, z: (aim.z / l) * r } } kind = k; clampAim(); tryOut(); sfx.pick(); draw() }
function lock() { if (!planning() || locked === sim.d.turn || !alive()) return; locked = sim.d.turn; link?.send({ t: 'move', turn: sim.d.turn, move: myMove() }); sfx.lock(); draw() }
function point(x: number, y: number, end: boolean) {
  const i = mine(); if (!planning() || i < 0 || !alive() || locked === sim.d.turn) return
  const p = view.pick(x, y); if (!p) return; const c = sim.pos(i, PELVIS); aim = { x: p[0] - c[0], z: p[1] - c[2] }; clampAim(); const now = performance.now(); if (end || now - lastTry > 130) { lastTry = now; tryOut() }
}
let lastTry = 0
/** One finger or the left button aims, two fingers or the right button turn the camera. */
function controls() {
  const at = new Map<number, [number, number]>(); let pinch = 0, turning = false
  canvas.addEventListener('contextmenu', (e) => e.preventDefault())
  canvas.addEventListener('pointerdown', (e) => { wake(); canvas.setPointerCapture(e.pointerId); at.set(e.pointerId, [e.clientX, e.clientY]); turning = e.button === 2 || e.button === 1 || at.size > 1; pinch = 0; if (!turning) point(e.clientX, e.clientY, false) })
  canvas.addEventListener('pointermove', (e) => {
    const o = at.get(e.pointerId); if (!o) return; const dx = e.clientX - o[0], dy = e.clientY - o[1]; at.set(e.pointerId, [e.clientX, e.clientY])
    if (at.size > 1) { const [a, b] = [...at.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) view.zoom = Math.min(1.7, Math.max(0.45, view.zoom * (pinch / d))); pinch = d; view.yaw -= dx * 0.003; return }
    if (turning || !planning() || !alive() || locked === sim.d.turn) { view.yaw -= dx * 0.006; view.pitch = Math.min(1.35, Math.max(0.2, view.pitch + dy * 0.004)) } else point(e.clientX, e.clientY, false)
  })
  const up = (e: PointerEvent) => { const was = at.delete(e.pointerId); if (was && !turning && !at.size) point(e.clientX, e.clientY, true); if (!at.size) turning = false }
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up)
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); view.zoom = Math.min(1.7, Math.max(0.45, view.zoom * (1 + e.deltaY * 0.001))) }, { passive: false })
  addEventListener('keydown', (e) => { if ((e.target as HTMLElement).tagName === 'INPUT') return; const n = +e.key; if (n >= 1 && n <= 8) choose(MOVES[n - 1].id); if (e.key === 'Enter' && !(e.target as HTMLElement).closest?.('button')) lock() })
  addEventListener('pointerdown', wake, { once: true })
}

// ---- every frame ----
let last = 0, beep = 99
function frame(now: number) {
  requestAnimationFrame(frame); if (now - last < 1000 / 62 - 2) return
  const dt = Math.min(0.1, (now - last) / 1000); last = now; let speed = 1
  if (!S || S.phase === 'lobby') {
    for (acc += dt; acc > 0; acc -= DT) { const y = view.yaw; for (const f of sim.f) { f.tx = Math.sin(y); f.tz = Math.cos(y) } sim.step() } sim.ev.length = 0; view.sync(sim, true); view.threat(sim, 0, false)
    const r = innerWidth > 820; view.side = r ? -0.2 : 0; view.cover = r ? 0 : 0.52; speed = 1
  } else {
    // Move on to the next turn as soon as this one has come to rest here.
    if (S.log.length - sim.d.turn >= (sim.resting ? 2 : 1) && !sim.d.over) { while (S.log.length - sim.d.turn >= 2 || (!sim.resting && S.log.length > sim.d.turn)) { rush(); if (sim.d.over) break; if (S.log.length - sim.d.turn >= 2) sim.play(S.log[sim.d.turn]) } behind = true }
    if (behind) { behind = false; sim.ev.length = 0; view.load(sim, S.roster.map((i) => seat(i)?.look ?? look)) }
    if (sim.resting && !sim.d.over && sim.d.turn < S.log.length) { dropGhost(); view.aim(null); sim.play(S.log[sim.d.turn]); sfx.go(); acc = 0; draw() }
    const moving = !sim.resting || sim.d.over
    if (moving) {
      view.slow = Math.max(0, view.slow - dt); speed = view.slow > 0 ? 0.24 : 1; setRate(speed)
      for (acc = Math.min(acc + dt * speed, 0.08); acc > 0; acc -= DT) { sim.step(); if (sim.ev.length) { view.events(sim.ev, sim); sim.ev.length = 0 } if (sim.resting && !sim.d.over) break }
      if (sim.resting && !sim.d.over) { acc = 0; draw() }
    } else speed = 0.12
    if ((sim.resting || sim.d.over) && S.phase === 'play' && sim.d.turn === S.log.length) { const k = `${roundKey} ${sim.d.turn}`; if (k !== reported) { reported = k; link?.send({ t: 'done', round: S.round, turn: sim.d.turn, alive: sim.f.filter((f) => !f.dead).map((f) => S!.roster[f.i]), winner: sim.d.over ? S.roster[sim.d.winner] ?? -1 : -1 }) } }
    if (planning() && planTurn !== sim.d.turn) startPlan()
    view.sync(sim, !moving); const i = mine()
    if (planning() && ghost && i >= 0 && alive()) {
      if (!ghost.resting && ghostT < 7) for (let t = dt; t > 0 && !ghost.resting; t -= DT) { ghost.step(); ghostT += DT } else if ((ghostEnd += dt) > 0.5) tryOut()
      ghost.ev.length = 0; const c = sim.pos(i, PELVIS), color = GLOWS[S.seats[me]!.look.glow]; view.ghost(ghost, sim, i, ghostT); view.threat(sim, ghost.d.turnT, true)
      view.aim({ x: c[0], z: c[2], tx: c[0] + aim.x, tz: c[2] + aim.z, r: kind === 'slam' ? 1 : kind === 'spin' ? 0.8 : 0.34, color, range: kind === 'brace' ? 0.01 : sim.reach(sim.f[i], kind) })
    } else { view.threat(sim, moving ? sim.d.turnT : 0, !moving); if (!planning()) view.aim(null) }
    view.cover = planning() && alive() ? (innerWidth > 820 ? 0.16 : 0.3) : 0
    hud()
  }
  view.frame(dt, sim, speed); if (view.post.watch(dt)) view.size()
}
/** The parts of the screen that change every frame, without redrawing everything. */
function hud() {
  if (!S) return
  document.querySelectorAll<HTMLElement>('.tag').forEach((t) => { const i = +t.dataset.i!, f = sim.f[i]; if (!f || f.dead) { t.style.opacity = '0'; return } const [x, y, ok] = view.project(sim.pos(i, sim.on(f, HEAD) ? HEAD : PELVIS), 0.42 + sim.d.hats.filter((h) => h.on === i).length * 0.2); t.style.opacity = ok ? '1' : '0'; t.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)` })
  const t = document.querySelector<HTMLElement>('.clock'); if (t) { const s = Math.max(0, (deadline - performance.now()) / 1000), n = Math.ceil(s); t.textContent = String(n); t.classList.toggle('hurry', s < 5.5); if (n !== beep) { beep = n; if (n <= 5 && n > 0 && alive() && locked !== sim.d.turn) sfx.tick() } if (s < 0.12 && alive()) lock() }
}

// ---- pages ----
function setLook(l: Look) { look = l; saveLook(l); link?.send({ t: 'look', look: l }); follow(); draw(); sfx.pick() }
const Sound = () => <button class="ghosty" onClick={() => { wake(); setSound(!soundOn()); draw() }}>{soundOn() ? 'Sound on' : 'Sound off'}</button>
function Home() {
  const inv = new URLSearchParams(location.search).get('r')?.toUpperCase() ?? '', [name, setName] = useState(myName()), [code, setCode] = useState(/^[A-Z]{4}$/.test(inv) ? inv : ''), [bad, setBad] = useState(''), full = code.length === 4
  const go = (f: () => void) => { wake(); if (!name.trim()) { setBad('Type a name first.'); document.getElementById('name')?.focus(); return } saveName(name.trim()); f() }
  return <main class="side">
    <h1 aria-label="Floor Is Gone"><span>Floor</span><span>is</span><span class="gone" aria-hidden="true">{[...'gone'].map((c, i) => <i key={i} style={{ '--i': i }}>{c}</i>)}</span></h1>
    <p class="lead">Everyone secretly picks one move. Then it all happens at once, and the floor keeps falling away.</p>
    <label for="name">Your name</label><input id="name" maxLength={14} autocomplete="nickname" value={name} onInput={(e) => { setName(e.currentTarget.value); setBad('') }} />
    {(bad || note) && <p class="bad" role="alert">{bad || note}</p>}
    <div class="row"><button class="big" onClick={() => go(() => enter(full ? code : newCode()))}>{full ? `Join room ${code}` : 'Make a room'}</button><button class="mid" onClick={() => go(() => { solo = true; enter(newCode()) })}>Play against bots</button></div>
    <label for="code">Have a room code?</label><input id="code" class="code" maxLength={4} autocomplete="off" autocapitalize="characters" placeholder="ABCD" value={code} onInput={(e) => { const v = e.currentTarget.value.toUpperCase().replace(/[^A-Z]/g, ''); e.currentTarget.value = v; setCode(v) }} />
    <Builder look={look} set={setLook} /><Sound />
  </main>
}
function Lobby({ s }: { s: State }) {
  const host = s.host === me, n = s.seats.filter(Boolean).length, [copied, setCopied] = useState(false), url = `${location.origin}/?r=${s.code}`
  return <main class="side">
    <div class="top"><h2>Room <b>{s.code}</b></h2><button class="ghosty" onClick={() => quit()}>Leave</button></div>
    <button class="mid" onClick={async () => { try { if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ title: 'Floor Is Gone', url }); else { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1500) } } catch { /* closed */ } }}>{copied ? 'Copied' : 'Send the link'}</button>
    <ul class="seats">{s.seats.map((x, i) => x && <li key={i} style={{ '--g': GLOWS[x.look.glow] }}><span>{x.name}{i === me ? ' (you)' : ''}</span>{x.bot && <em>bot</em>}{host && i !== me && <button class="ghosty" aria-label={`Remove ${x.name}`} onClick={() => link?.send({ t: 'kick', i })}>Remove</button>}</li>)}{host && n < 8 && <li class="add"><button onClick={() => link?.send({ t: 'bot' })}>Add a bot</button></li>}</ul>
    <h3>Where</h3><div class="chips">{[{ id: '', name: 'Surprise me' }, ...PLACES].map((p) => <button key={p.id} aria-pressed={s.choice === p.id} disabled={!host} onClick={() => link?.send({ t: 'place', id: p.id })}>{p.name}</button>)}</div>
    {host ? <button class="big" onClick={() => link?.send({ t: 'start' })}>Start</button> : <p class="wait">Waiting for {seat(s.host)?.name ?? 'the host'} to start.</p>}
    <Builder look={look} set={setLook} /><Sound />
  </main>
}
function Fight({ s }: { s: State }) {
  const i = mine(), f = i >= 0 ? sim.f[i] : null, plan = planning(), on = plan && alive(), done = locked === sim.d.turn, m = MOVES.find((x) => x.id === kind)!, pl = PLACES.find((p) => p.id === s.place)!, color = GLOWS[s.seats[me]?.look.glow ?? 0], T = sim.d.threat, warn = !!T || (!pl.danger && sim.d.turn === 0)
  return <div class={'fight' + (plan ? ' frozen' : '')} style={{ '--me': color }}>
    <div class="tags" aria-hidden="true">{s.roster.map((k, j) => { const x = seat(k); return x && <div class="tag" key={`${roundKey}${k}`} data-i={j} style={{ '--g': GLOWS[x.look.glow] }}>{k === me ? 'You' : x.name}{plan && !x.bot && x.ready && <b> ✓</b>}</div> })}</div>
    <header><ul class="score">{s.roster.map((k, j) => { const x = seat(k); return x && <li key={k} class={sim.f[j]?.dead ? 'dead' : ''} style={{ '--g': GLOWS[x.look.glow] }}><span>{x.name}</span><span class="pips" aria-label={`${x.wins} wins`}>{Array.from({ length: WINS }, (_, n) => <i key={n} class={n < x.wins ? 'on' : ''} />)}</span></li> })}</ul><div class="btns"><Sound /><button class="ghosty" onClick={() => quit()}>Leave</button></div></header>
    {plan && <div class="time"><div class="clock" role="timer">0</div>{sim.d.turn === 0 && on && !done && <p>Tap the floor to aim. Red tiles fall after this turn.</p>}{warn && <p>{pl.hint}</p>}</div>}
    {on && f && <div class="plan">
      <p class="tip"><b>{m.name}</b> {done ? 'Locked in. Waiting for the others.' : m.tip}</p>
      <div class="cards" role="radiogroup" aria-label="Your move">{MOVES.map((x, n) => <button key={x.id} role="radio" aria-checked={kind === x.id} disabled={done || !sim.can(f, x.id)} onClick={() => choose(x.id)}><MoveIcon k={x.id} /><span>{x.name}</span><kbd>{n + 1}</kbd></button>)}</div>
      <button class="big lock" disabled={done} onClick={lock}>{done ? 'Locked in' : 'Lock it in'}</button>
    </div>}
    {plan && !on && <p class="watch">{i < 0 ? 'You join in the next round.' : 'You are out. Enjoy the show.'}</p>}
    {s.phase === 'over' && sim.d.over && <Over s={s} />}
  </div>
}
function Over({ s }: { s: State }) {
  const w = seat(s.winner), champ = s.champion >= 0
  return <div class="over" style={{ '--g': GLOWS[w?.look.glow ?? 0] }}><h2>{s.winner === me ? 'You' : w?.name ?? 'Nobody'} {s.winner === me ? (champ ? 'win the match' : 'win the round') : champ ? 'wins the match' : 'wins the round'}</h2><button class="big" onClick={() => link?.send({ t: 'next' })}>{champ ? 'Back to the room' : 'Next round'}</button></div>
}
function App() {
  return <>{!link ? <Home /> : !S ? <main class="side"><p class="wait">Opening the room</p></main> : S.phase === 'lobby' ? <Lobby s={S} /> : <Fight s={S} />}{lost && link && <p class="lost" role="status">Connection lost. Trying again.</p>}</>
}

await ready(); view = new View(canvas); view.size(); addEventListener('resize', () => { view.size(); draw() }); controls(); follow(); draw()
Object.assign(window, { game: { get sim() { return sim }, get view() { return view }, get state() { return S }, get target() { return { ...aim } }, aim: (x: number, z: number) => { aim = { x, z }; clampAim(); tryOut() } } })
requestAnimationFrame((t) => { last = t; frame(t) })
