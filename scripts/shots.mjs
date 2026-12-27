// Pictures of real rounds against bots: node scripts/shots.mjs roof,ice [address]. Go to shots/<place>-*.png. Fails on console errors.
import { chromium } from 'playwright-core'
import fs from 'node:fs'
fs.mkdirSync('shots', { recursive: true })
const NAMES = { roof: 'Rooftop', ice: 'Thin Ice', forge: 'The Forge', train: 'Night Train', fair: 'Carousel', moon: 'Moon Base' }, list = (process.argv[2] ?? 'roof').split(','), base = process.argv[3] ?? 'http://localhost:5203', bad = []
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
for (const id of list) {
  const p = await b.newPage({ viewport: { width: 1280, height: 760 } }); p.setDefaultTimeout(20000); p.on('pageerror', (e) => bad.push(`${id}: ${e.message}`)); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall/i.test(m.text()) && bad.push(`${id}: ${m.text().slice(0, 400)}`))
  try {
    await p.goto(base); await p.waitForFunction(() => window.game?.sim); await p.waitForTimeout(1500); await p.screenshot({ path: `shots/${id}-home.png` })
    await p.getByLabel('Your name').fill('Alex'); await p.getByRole('button', { name: 'Make a room' }).click(); await p.getByRole('button', { name: NAMES[id] }).click(); for (let i = 0; i < 3; i++) { await p.getByRole('button', { name: 'Add a bot' }).click(); await p.waitForTimeout(200) }
    await p.waitForTimeout(700); await p.screenshot({ path: `shots/${id}-lobby.png` }); await p.getByRole('button', { name: 'Start', exact: true }).click(); await p.locator('.cards').waitFor(); await p.waitForTimeout(1500); await p.screenshot({ path: `shots/${id}-plan.png` })
    for (let turn = 0; turn < 3; turn++) {
      if (!(await p.locator('.lock').isVisible().catch(() => false))) break
      const k = [2, 4, 8][turn]; await p.keyboard.press(String(k)); await p.waitForTimeout(900); if (turn) await p.screenshot({ path: `shots/${id}-plan${turn}.png` }); await p.keyboard.press('Enter')
      for (let i = 0; i < 3; i++) { await p.waitForTimeout(480); await p.screenshot({ path: `shots/${id}-t${turn}-${i}.png` }) }
      await p.waitForFunction(() => (game.sim.resting && game.state.phase === 'plan') || game.sim.d.over, null, { timeout: 30000 })
    }
    const i = await p.evaluate(() => ({ turn: game.sim.d.turn, alive: game.sim.f.filter((f) => !f.dead).length, level: game.view.post.level, calls: game.view.r.info.render.calls })); console.log(id, JSON.stringify(i))
  } catch (e) { console.log(id, 'FAILED', String(e).slice(0, 300)); await p.screenshot({ path: `shots/${id}-fail.png` }); process.exitCode = 1 }
  await p.close()
}
if (bad.length) { console.log([...new Set(bad)].slice(0, 8).join('\n')); process.exitCode = 1 }
await b.close()
