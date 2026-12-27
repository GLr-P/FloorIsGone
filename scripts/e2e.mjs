// Two people play a round in real Chrome, one on a PC and one on a phone, plus a bot: node scripts/e2e.mjs [address]
// Fails on console errors, or when the two screens don't agree on where every body part is after a turn. Pictures go to shots/e2e-*.png.
import { chromium } from 'playwright-core'
import fs from 'node:fs'
fs.mkdirSync('shots', { recursive: true })
const base = process.argv[2] ?? 'http://localhost:5203', bad = [], check = (v, n) => { if (!v) throw new Error('FAILED: ' + n); console.log('  ok  ' + n) }
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
async function open(who, o, path = '/') { const c = await b.newContext(o), p = await c.newPage(); p.setDefaultTimeout(25000); p.on('pageerror', (e) => bad.push(`${who}: ${e.message}`)); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall/i.test(m.text()) && bad.push(`${who}: ${m.text().slice(0, 300)}`)); await p.goto(base + path); await p.waitForFunction(() => window.game?.sim); return p }
const shot = (p, n) => p.screenshot({ path: `shots/e2e-${n}.png` })
try {
  const a = await open('pc', { viewport: { width: 1280, height: 760 } }); await a.getByRole('button', { name: 'Make a room' }).click(); check(await a.getByRole('alert').isVisible(), 'a name is asked for')
  await a.getByLabel('Your name').fill('Alex'); await a.getByRole('button', { name: 'Make a room' }).click(); await a.getByText('(you)').waitFor(); const code = new URL(a.url()).searchParams.get('r')
  const d = await open('phone', { viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }, '/?r=' + code); await d.waitForTimeout(800); await shot(d, 'phone-home'); await d.getByLabel('Your name').fill('Sam'); await d.getByRole('button', { name: 'Join room ' + code }).click(); await a.getByText('Sam').first().waitFor(); check(true, 'both in room ' + code)
  await d.getByRole('button', { name: 'Shuffle' }).click(); await a.getByRole('button', { name: 'Add a bot' }).click(); await a.getByRole('button', { name: 'Carousel' }).click(); await a.waitForTimeout(800); await shot(d, 'phone-lobby'); await shot(a, 'lobby'); await a.getByRole('button', { name: 'Start', exact: true }).click()
  await d.locator('.cards').waitFor(); await d.waitForTimeout(900); await shot(d, 'phone-plan')
  const box = await d.locator('#c').boundingBox(), before = await d.evaluate(() => JSON.stringify(game.target)); await d.touchscreen.tap(box.width * 0.4, box.height * 0.5); await d.waitForTimeout(600); check(before !== (await d.evaluate(() => JSON.stringify(game.target))), 'tapping the floor aims'); await shot(d, 'phone-aim')
  let turns = 0; const act = async (p, k) => { const c = p.locator('.cards button').nth(k); if (await p.locator('.lock:enabled').isVisible().catch(() => false)) { if (await c.isEnabled()) await c.click(); await p.locator('.lock').click() } }
  for (; turns < 12; turns++) {
    if (await a.evaluate(() => game.sim.d.over)) break
    await act(a, [5, 7, 1, 3][turns % 4]); await act(d, [7, 5, 7, 5][turns % 4]); await a.waitForFunction((n) => game.sim.d.turn > n, turns); if (turns < 2) { await d.waitForTimeout(700); await shot(d, 'phone-act' + turns) }
    await Promise.all([a, d].map((p) => p.waitForFunction((n) => game.sim.d.over || (game.sim.resting && game.sim.d.turn === n + 1 && game.state.phase !== 'play'), turns, { timeout: 40000 })))
    const [x, y] = await Promise.all([a, d].map((p) => p.evaluate(() => (game.sim.d.over ? 'winner ' + game.sim.d.winner : String(game.sim.sum()))))); check(x === y, `turn ${turns + 1}: both screens the same (${x})`)
    if (turns === 0) { await d.reload(); await d.waitForFunction(() => window.game?.sim); await d.getByLabel('Your name').waitFor(); await d.getByRole('button', { name: /Join room/ }).click(); await d.waitForFunction(() => game.state?.phase === 'plan' && game.sim.d.turn === 1); const [p, q] = await Promise.all([a, d].map((z) => z.evaluate(() => game.sim.sum()))); check(p === q, 'a reload in the middle of a round catches up') }
  }
  await Promise.all([a, d].map((p) => p.locator('.over').waitFor())); await a.waitForTimeout(900); await shot(a, 'over'); await shot(d, 'phone-over'); console.log('  ' + (await a.locator('.over h2').innerText()))
  await d.getByRole('button', { name: 'Next round' }).click(); await a.locator('.time').waitFor(); check((await a.evaluate(() => game.state.round)) === 2, 'next round starts')
  // Tear someone apart up close.
  await a.evaluate(() => { const s = game.sim, f = s.f[0]; s.play([]); s.rip(f, 4, [0.6, 0.6, 0.2], 1); s.rip(f, 9, [-0.6, 0.6, 0.2], 1); s.rip(f, 2, [0.2, 1, 0.4], 1); s.hatOff(s.f[1], [0.4, 0, 0.3]) }); for (let i = 0; i < 3; i++) { await a.waitForTimeout(260); await shot(a, 'gore' + i) }
  const fps = await a.evaluate(async () => { let n = 0, on = true; const f = () => { n++; if (on) requestAnimationFrame(f) }; f(); await new Promise((r) => setTimeout(r, 2000)); on = false; return n / 2 }); console.log(`  pc draws ${fps} times a second with the phone running next to it`)
  check(!bad.length, 'no errors in the console')
} catch (e) { console.log(String(e).slice(0, 500)); process.exitCode = 1 } finally { if (bad.length) console.log([...new Set(bad)].join('\n')); void b.close(); setTimeout(() => process.exit(), 1500) }
