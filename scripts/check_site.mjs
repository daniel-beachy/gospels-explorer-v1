// Opens the built site in headless Chromium and checks the things that have broken before.
// Usage: npm run build && npm run check:site   (needs Playwright; add a name to run one check)
import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { execSync } from 'node:child_process'

const require = createRequire(import.meta.url)
let chromium
try { ({ chromium } = require('playwright')) } catch {
  ({ chromium } = require(`${execSync('npm root -g').toString().trim()}/playwright`))
}

const PORT = 4183
const base = `http://localhost:${PORT}/`
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore', detached: true })
const stop = () => { try { process.kill(-server.pid) } catch { /* already gone */ } }
process.on('exit', stop)
for (let i = 0; i < 50; i++) {
  try { if ((await fetch(base)).ok) break } catch { await new Promise(r => setTimeout(r, 200)) }
}

const browser = await chromium.launch()
const failures = []
const only = process.argv[2]

async function check(name, opts, fn) {
  if (only && !name.includes(only)) return
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, ...opts })
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', e => errors.push(String(e)))
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  try {
    await fn(page)
    if (errors.length) throw new Error(`page errors: ${errors.slice(0, 3).join(' | ')}`)
    console.log(`ok    ${name}`)
  } catch (e) {
    failures.push(name)
    console.log(`FAIL  ${name}\n      ${String(e.message).split('\n')[0]}`)
  }
  await ctx.close()
}
const expect = (ok, msg) => { if (!ok) throw new Error(msg) }

await check('back after hovering a word keeps the page', {}, async page => {
  await page.goto(`${base}#/p/cana`)
  await page.waitForSelector('.col.g-jn .tok')
  await page.goto(`${base}#/p/baptism`)
  await page.waitForSelector('.col.g-mk .tok')
  await page.hover('.col.g-mk .tok >> nth=3')
  await page.goBack()
  await page.waitForTimeout(800)
  expect(await page.locator('h1').count() > 0, 'the page is empty')
  expect((await page.locator('h1').first().textContent()).includes('Cana'), 'Cana is not shown')
})

const slow = async page => {
  await page.route('**/data/**', async r => { await new Promise(x => setTimeout(x, 1000)); await r.continue() })
}
for (const [name, prep] of [['', null], [' on a slow connection', slow]]) {
  await check(`a link to a verse lands on it${name}`, {}, async page => {
    if (prep) await prep(page)
    await page.goto(`${base}#/read/mk/16?v=9`)
    await page.waitForSelector('#v-16-9', { timeout: 15000 })
    await page.waitForTimeout(1500)
    const box = await page.locator('#v-16-9').boundingBox()
    expect(box && box.y > 0 && box.y < 800, `verse 9 is at y=${Math.round(box?.y)}`)
  })
}

const PHONE = { viewport: { width: 375, height: 812 } }
for (const [name, opts] of [['', {}], [' on a phone', PHONE]]) {
  await check(`a word shows its partner${name}`, opts, async page => {
    await page.goto(`${base}#/ot/isa-7-14`)
    await page.click('.ot-gos .tok:has-text("virgin")')
    const card = await page.locator('.ot-card').innerText()
    expect(/The same word/.test(card) && /Says something different/.test(card), `the card says: ${card}`)
    expect(await page.locator('.ot-g .tok.partner').count() === 1, 'its Greek partner is not marked')
    await page.click('text=Hebrew >> nth=0')
    expect(await page.locator('.ot-h .tok.partner').first().isVisible(), 'its Hebrew partner is not marked')
    await page.keyboard.press('Escape')
    expect(await page.locator('.ot-card').count() === 0, 'Escape leaves the card open')
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'the page scrolls sideways')
  })
}

await check('the keyboard walks the words, right to left in Hebrew', {}, async page => {
  await page.goto(`${base}#/ot/isa-7-14`)
  await page.waitForSelector('.ot-gos .tok')
  await page.locator('.ot-gos .tok').first().focus()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  expect(await page.evaluate(() => document.activeElement.innerText.includes('virgin')), 'two steps right is not "virgin"')
  expect((await page.locator('.ot-card').innerText()).includes('παρθένος'), 'the card does not follow')
  await page.locator('.ot-h .tok').first().focus()
  await page.keyboard.press('ArrowLeft')
  expect(await page.evaluate(() => document.activeElement.dataset.k === 'h 7:14.1'), 'left is not the next Hebrew word')
})

await check('every Old Testament passage opens, every link in it', {}, async page => {
  const { passages } = await (await fetch(`${base}data/ot/index.json`)).json()
  await page.goto(`${base}#/ot/${passages[0].id}`)
  for (const p of passages) for (const l of p.links) {
    await page.evaluate(h => { location.hash = h }, `#/ot/${p.id}?in=${l.g}-${l.ref}`)
    await page.waitForFunction(([t, r]) => document.querySelector('h1')?.textContent === t && document.querySelector('.ot-gos .r')?.textContent === r,
      [p.title, l.ref.replace(/-/g, '–')], { timeout: 5000 })
    expect(await page.locator('.ot-gos .tok:not(.a-rest)').count() === l.n, `${p.id} ${l.ref}: words of the quotation are missing`)
  }
})

await browser.close()
stop()
console.log(failures.length ? `${failures.length} failed` : 'all passed')
process.exit(failures.length ? 1 : 0)
