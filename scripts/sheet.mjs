// Pictures side by side: node scripts/sheet.mjs out.png columns width a.png b.png ...
import { chromium } from 'playwright-core'
import fs from 'node:fs'
const [o, c, w, ...f] = process.argv.slice(2), b = await chromium.launch({ channel: 'chrome', headless: true }), p = await b.newPage({ viewport: { width: c * w, height: 100 } })
await p.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(${c},${w}px)">${f.map((x) => `<img width=${w} src="data:image/png;base64,${fs.readFileSync(x).toString('base64')}">`).join('')}`); await p.waitForTimeout(300); await p.screenshot({ path: o, fullPage: true }); await b.close()
