// One room: who is in it, which moves were picked, who won. The simulation runs on the players' screens. No Cloudflare code in here, so it can be tested.
import { GLOWS, random, tidyLook } from '../shared/look.ts'
import { tidyMove, type Move } from '../shared/moves.ts'
import { PLAN_SECONDS, SEATS, WINS, type Phase, type Seat, type State, type ToClient, type ToServer } from '../shared/net.ts'
import { PLACES } from '../shared/places.ts'
interface Full extends Seat { token: string; move: Move | null }
const BOTS = ['Gary', 'Noodle', 'Big Steve', 'Linda', 'The Intern', 'Wobbles', 'Kevin']
const tidy = (s: unknown, n: number) => String(s ?? '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n)
const some = <T>(l: readonly T[]) => l[Math.floor(Math.random() * l.length)]
interface Report { turn: number; alive: number[]; winner: number }

export class Game {
  seats: (Full | null)[] = Array.from({ length: SEATS }, () => null); phase: Phase = 'lobby'; round = 0; seed = 0; place = PLACES[0].id; choice = ''; roster: number[] = []; bots: boolean[] = []; log: (Move | null)[][] = []; alive: number[] = []; winner = -1; champion = -1
  private until = 0; private reports = new Map<string, Report>(); private first = 0; private bag: string[] = []
  readonly code: string; private send: (token: string, m: ToClient) => void; private now: () => number
  constructor(code: string, send: (token: string, m: ToClient) => void, now = () => Date.now()) { this.code = code; this.send = send; this.now = now }
  private people() { return this.seats.filter((s): s is Full => !!s && !s.bot && s.here) }
  private host() { return this.seats.findIndex((s) => s && !s.bot && s.here) }
  state(): State {
    return { code: this.code, phase: this.phase, host: this.host(), round: this.round, left: Math.max(0, this.until - this.now()), roster: this.roster, bots: this.bots, seed: this.seed, place: this.place, choice: this.choice, log: this.log, alive: this.alive, winner: this.winner, champion: this.champion, seats: this.seats.map((s) => s && { name: s.name, look: s.look, wins: s.wins, here: s.here, bot: s.bot, ready: s.ready }) }
  }
  tell() { const s = this.state(); for (const p of this.people()) this.send(p.token, { t: 'state', s, me: this.seats.indexOf(p) }) }
  private sit(token: string, name: string, bot: boolean, look?: unknown): string | null {
    // A seat stays taken while its player is still in the simulation.
    const i = this.seats.findIndex((s, k) => !s && (this.phase === 'lobby' || !this.roster.includes(k))); if (i < 0) return 'full'
    let n = tidy(name, 14) || 'Nobody'; for (let k = 2; this.seats.some((s) => s?.name.toLowerCase() === n.toLowerCase()); k++) n = `${n.replace(/ \d$/, '').slice(0, 12)} ${k}`
    this.seats[i] = { token, name: n, look: bot ? random() : tidyLook(look), wins: 0, here: true, bot, ready: false, move: null }; return null
  }
  join(token: string, name: string, look?: unknown): string | null {
    const mine = this.seats.find((s) => s && !s.bot && s.token === token)
    if (mine) { mine.here = true; this.tell(); return null }
    const why = this.sit(token, name, false, look); if (!why) this.tell(); return why
  }
  leave(token: string, forGood: boolean) {
    const i = this.seats.findIndex((s) => s && !s.bot && s.token === token); if (i < 0) return
    const s = this.seats[i]!; s.here = false; this.reports.delete(token)
    if (this.phase === 'lobby') this.seats[i] = null; else if (forGood) s.token = ''
    if (!this.people().length) { if (forGood || this.phase === 'lobby') this.toLobby(); return }
    this.check(); this.tell()
  }
  private sweep() { this.seats.forEach((s, i) => { if (s && !s.bot && !s.here) this.seats[i] = null }) }
  private toLobby() { this.phase = 'lobby'; this.round = 0; this.log = []; this.roster = []; this.winner = this.champion = -1; this.until = 0; this.sweep(); for (const s of this.seats) if (s) { s.wins = 0; s.ready = false } }
  handle(token: string, m: ToServer) {
    const i = this.seats.findIndex((s) => s && !s.bot && s.token === token), me = this.seats[i]; if (!me) return
    const host = i === this.host(), calm = this.phase === 'lobby' || this.phase === 'over'
    if (m.t === 'look' && this.phase === 'lobby') { me.look = tidyLook(m.look); this.tell() }
    if (m.t === 'bot' && host && this.phase === 'lobby') { this.addBot(); this.tell() }
    if (m.t === 'kick' && host && this.phase === 'lobby' && m.i !== i && this.seats[m.i]) { const s = this.seats[m.i]!; this.seats[m.i] = null; if (!s.bot) this.send(s.token, { t: 'no', why: 'removed' }); this.tell() }
    if (m.t === 'place' && host && this.phase === 'lobby' && (m.id === '' || PLACES.some((p) => p.id === m.id))) { this.choice = m.id; this.tell() }
    if (m.t === 'start' && host && this.phase === 'lobby') { if (this.seats.filter(Boolean).length < 2) this.addBot(); this.begin(); this.tell() }
    if (m.t === 'next' && this.phase === 'over' && calm) { if (this.champion >= 0) this.toLobby(); else this.begin(); this.tell() }
    if (m.t === 'lobby' && host) { this.toLobby(); this.tell() }
    if (m.t === 'move' && this.phase === 'plan' && m.turn === this.log.length && this.alive.includes(i) && !me.ready) { const v = tidyMove(m.move); if (v) { me.move = v; me.ready = true; this.check(); this.tell() } }
    if (m.t === 'done' && this.phase === 'play' && m.round === this.round && m.turn === this.log.length && Array.isArray(m.alive)) { this.reports.set(token, { turn: m.turn, alive: this.roster.filter((x) => m.alive.includes(x)), winner: this.roster.includes(m.winner) ? m.winner : -1 }); this.first ||= this.now(); if (this.settle()) this.tell() }
  }
  private addBot() { this.sit('', BOTS.filter((b) => !this.seats.some((s) => s?.name === b))[0] ?? 'Spare', true) }
  private begin() {
    this.sweep(); this.round++; this.winner = this.champion = -1; this.log = []
    if (this.choice) this.place = this.choice; else { if (!this.bag.length) { const l = PLACES.map((p) => p.id).filter((p) => p !== this.place); while (l.length) this.bag.push(l.splice(Math.floor(Math.random() * l.length), 1)[0]) } this.place = this.bag.pop()! }
    this.seed = Math.floor(Math.random() * 1e9)
    // Shuffled, so the same two people don't always start next to each other.
    const l = this.seats.flatMap((s, i) => (s ? [i] : [])); this.roster = []; while (l.length) { const x = some(l); l.splice(l.indexOf(x), 1); this.roster.push(x) }
    // Two people with the same glow are hard to tell apart, so bots take what is left.
    const used = new Set(this.seats.flatMap((s) => (s && !s.bot ? [s.look.glow] : []))); for (const s of this.seats) if (s?.bot) { if (used.has(s.look.glow)) { const free = GLOWS.map((_, i) => i).filter((i) => !used.has(i)); if (free.length) s.look = { ...s.look, glow: some(free) } } used.add(s.look.glow) }
    this.bots = this.roster.map((i) => this.seats[i]!.bot); this.alive = [...this.roster]; this.plan(8)
  }
  private plan(extra = 0) {
    this.phase = 'plan'; for (const s of this.seats) if (s) { s.ready = s.bot; s.move = null }
    this.until = this.now() + (this.pickers().length ? PLAN_SECONDS + extra : 1.6) * 1000
  }
  private pickers() { return this.alive.map((i) => this.seats[i]).filter((s): s is Full => !!s && !s.bot && s.here) }
  private go() { this.log.push(this.roster.map((i) => (this.alive.includes(i) ? this.seats[i]?.move ?? null : null))); this.phase = 'play'; this.reports.clear(); this.first = 0; this.until = this.now() + 40_000 }
  private check() { if (this.phase === 'plan') { const l = this.pickers(); if (l.length && l.every((s) => s.ready)) this.go() } else if (this.phase === 'play' && this.settle()) this.tell() }
  /** Every screen works the turn out alone and gets the same answer. The host's counts, once all have seen it or have had time to. */
  private settle(force = false) {
    if (this.phase !== 'play' || !this.reports.size) return false
    const all = this.people(); if (!force && !all.every((s) => this.reports.has(s.token)) && this.now() - this.first < 7000) return false
    const r = this.reports.get(this.seats[this.host()]?.token ?? '') ?? [...this.reports.values()][0]; this.alive = r.alive
    if (r.winner < 0 && r.alive.length > 1) this.plan()
    else { this.phase = 'over'; this.until = 0; this.winner = r.winner >= 0 ? r.winner : r.alive[0] ?? -1; const s = this.seats[this.winner]; if (s && ++s.wins >= WINS) this.champion = this.winner }
    return true
  }
  tick() {
    if (this.phase === 'plan' && this.now() > this.until + (this.pickers().length ? 700 : 0)) { this.go(); this.tell() }
    else if (this.phase === 'play' && (this.settle() || (this.now() > this.until && this.stall()))) this.tell()
  }
  /** Nobody reported back in 40 seconds: call it off. */
  private stall() { this.toLobby(); return true }
}
