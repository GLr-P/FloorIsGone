// Cloudflare side: the pages, and one Durable Object per room.
import { DurableObject } from 'cloudflare:workers'
import { Game } from './game.ts'
import type { ToClient, ToServer } from '../shared/net.ts'
type Space = { idFromName(n: string): unknown; get(id: unknown): { fetch(r: Request): Promise<Response> } }
interface Env { ROOMS: Space; ASSETS: { fetch(r: Request): Promise<Response> } }
const IDLE = 30 * 60_000
export class Room extends DurableObject<Env> {
  game: Game | null = null; sockets = new Map<string, WebSocket>(); touched = 0; timer: ReturnType<typeof setInterval> | null = null
  async fetch(req: Request): Promise<Response> {
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('Expected a websocket', { status: 426 })
    const code = new URL(req.url).pathname.slice(4), [client, ws] = Object.values(new WebSocketPair()) as [WebSocket, WebSocket]; (ws as unknown as { accept(): void }).accept()
    this.game ??= new Game(code, (t, m) => { const s = this.sockets.get(t); if (s) this.raw(s, m) })
    this.touched = Date.now(); this.timer ??= setInterval(() => this.tick(), 400); let me = '', n = 0, since = Date.now()
    ws.addEventListener('message', (e) => {
      if (typeof e.data !== 'string' || e.data.length > 1000) return
      if (Date.now() - since > 1000) { since = Date.now(); n = 0 } if (++n > 30) return
      let m: ToServer; try { m = JSON.parse(e.data) } catch { return } if (!m || typeof m !== 'object') return
      if (m.t === 'ping') return this.raw(ws, { t: 'pong' })
      this.touched = Date.now(); const g = this.game; if (!g) return
      if (m.t === 'join') {
        if (me || typeof m.token !== 'string' || m.token.length < 8 || m.token.length > 60) return
        const old = this.sockets.get(m.token); this.sockets.set(m.token, ws); const why = g.join(m.token, m.name, m.look)
        if (why) { this.sockets.delete(m.token); this.raw(ws, { t: 'no', why }); ws.close(4000, why); return }
        me = m.token; if (old && old !== ws) { this.raw(old, { t: 'no', why: 'elsewhere' }); try { old.close(4002, 'elsewhere') } catch { /* gone */ } } return
      }
      if (!me || this.sockets.get(me) !== ws) return
      if (m.t === 'leave') { this.gone(me, ws, true); try { ws.close(1000) } catch { /* gone */ } return }
      g.handle(me, m)
    })
    const bye = () => { if (me) this.gone(me, ws, false) }; ws.addEventListener('close', bye); ws.addEventListener('error', bye)
    return new Response(null, { status: 101, webSocket: client } as ResponseInit)
  }
  raw(ws: WebSocket, m: ToClient) { try { ws.send(JSON.stringify(m)) } catch { /* closing */ } }
  gone(t: string, ws: WebSocket, forGood: boolean) { if (this.sockets.get(t) !== ws) return; this.sockets.delete(t); this.game?.leave(t, forGood) }
  tick() {
    this.game?.tick(); if (this.sockets.size ? Date.now() - this.touched < IDLE : Date.now() - this.touched < 120_000) return
    for (const ws of this.sockets.values()) { this.raw(ws, { t: 'no', why: 'idle' }); try { ws.close(4001, 'idle') } catch { /* gone */ } }
    this.sockets.clear(); if (this.timer) clearInterval(this.timer); this.timer = null; this.game = null
  }
}
export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const u = new URL(req.url)
    if (u.pathname.startsWith('/ws/')) { const code = u.pathname.slice(4); return /^[A-Z]{4}$/.test(code) ? env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(req) : new Response('No such room', { status: 404 }) }
    return env.ASSETS.fetch(req)
  },
}
