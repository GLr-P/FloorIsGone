import type { Look } from './look.ts'
import type { Move } from './moves.ts'
export const WINS = 3, SEATS = 8, PLAN_SECONDS = 20
export interface Seat { name: string; look: Look; wins: number; here: boolean; bot: boolean; /** Has picked a move this turn. */ ready: boolean }
export type Phase = 'lobby' | 'plan' | 'play' | 'over'
export interface State {
  code: string; phase: Phase; seats: (Seat | null)[]; host: number; round: number; left: number
  /** Seats in this round, in the order of the simulation. Looks and bots as they were when it began. */
  roster: number[]; bots: boolean[]; seed: number; place: string; /** What the host chose, '' for a different one every round. */ choice: string
  /** Every turn of this round so far, moves in roster order. */
  log: (Move | null)[][]; /** Seats still in, as the players' screens reported. */ alive: number[]
  winner: number; champion: number
}
export type ToServer = { t: 'join'; token: string; name: string; look?: unknown } | { t: 'look'; look: unknown } | { t: 'bot' } | { t: 'kick'; i: number } | { t: 'place'; id: string } | { t: 'start' } | { t: 'next' } | { t: 'move'; turn: number; move: unknown } | { t: 'done'; round: number; turn: number; alive: number[]; winner: number } | { t: 'lobby' } | { t: 'leave' } | { t: 'ping' }
export type ToClient = { t: 'state'; s: State; me: number } | { t: 'no'; why: string } | { t: 'pong' }
