import type { ToClient, ToServer } from '../shared/net.ts'
import { random, tidyLook, type Look } from '../shared/look.ts'
const get = (k: string) => { try { return localStorage.getItem(k) } catch { return null } }, set = (k: string, v: string) => { try { localStorage.setItem(k, v) } catch { /* private mode */ } }
const KEY = 'floor.token'
/** Per tab, so two tabs on one PC are two players, but a reload keeps your seat. */
function token() { try { let t = sessionStorage.getItem(KEY); if (!t) { t = crypto.randomUUID(); sessionStorage.setItem(KEY, t) } return t } catch { return (fallback ??= Math.random().toString(36).slice(2) + Date.now().toString(36)) } }
let fallback: string | null = null
export const myName = () => get('floor.name') ?? '', saveName = (n: string) => set('floor.name', n)
export const saveLook = (l: Look) => set('floor.look', JSON.stringify(l))
/** The character this device made last time, or a surprise. */
export function myLook(): Look { try { const s = get('floor.look'); if (s) return tidyLook(JSON.parse(s)) } catch { /* broken: start over */ } const l = random(); saveLook(l); return l }
export const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), (n) => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[n % 24]).join('')
export class Link {
  private ws: WebSocket | null = null; private closed = false; private tries = 0; private beat: ReturnType<typeof setInterval>; private code: string; private name: string; private on: (m: ToClient) => void; private lost: (l: boolean) => void
  constructor(code: string, name: string, on: (m: ToClient) => void, lost: (l: boolean) => void) { this.code = code; this.name = name; this.on = on; this.lost = lost; this.open(); this.beat = setInterval(() => this.send({ t: 'ping' }), 20_000) }
  private open() {
    const ws = (this.ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws/${this.code}`))
    ws.onopen = () => { this.tries = 0; this.lost(false); this.send({ t: 'join', token: token(), name: this.name, look: myLook() }) }
    ws.onmessage = (e) => { const m = JSON.parse(e.data) as ToClient; if (m.t === 'no') this.closed = true; this.on(m) }
    ws.onclose = () => { if (this.closed || this.ws !== ws) return; this.lost(true); if (++this.tries > 12) { this.closed = true; this.on({ t: 'no', why: 'lost' }); return } setTimeout(() => !this.closed && this.open(), Math.min(4000, 400 * this.tries)) }
  }
  send(m: ToServer) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(m)) }
  leave() { this.send({ t: 'leave' }); this.closed = true; clearInterval(this.beat); this.ws?.close() }
}
