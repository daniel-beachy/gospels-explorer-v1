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

const jobs = []
function check(name, opts, fn) { if (!only || name.includes(only)) jobs.push(() => run(name, opts, fn)) }
async function run(name, opts, fn) {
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

check('back after hovering a word keeps the page', {}, async page => {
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
  check(`a link to a verse lands on it${name}`, {}, async page => {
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
  check(`a word shows its partner${name}`, opts, async page => {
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

check('the keyboard walks the words, right to left in Hebrew', {}, async page => {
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

check('every Old Testament passage opens, every link in it', {}, async page => {
  const { passages } = await (await fetch(`${base}data/ot/index.json`)).json()
  await page.goto(`${base}#/ot/${passages[0].id}`)
  for (const p of passages) for (const l of p.links) {
    await page.evaluate(h => { location.hash = h }, `#/ot/${p.id}?in=${l.g}-${l.ref}`)
    await page.waitForFunction(([t, r]) => document.querySelector('h1')?.textContent === t && document.querySelector('.ot-gos .r')?.textContent === r,
      [p.title, l.ref.replace(/-/g, '–')], { timeout: 5000 })
    expect(await page.locator('.ot-gos .tok:not(.a-rest)').count() === l.n, `${p.id} ${l.ref}: words of the quotation are missing`)
  }
})

check('the picture opens the passage behind a line, and Back keeps the filters', {}, async page => {
  await page.goto(`${base}#/ot`)
  await page.click('.ot-filters .pill:has-text("John")')
  await page.selectOption('.ot-select select', 'Zec')
  await page.click('.ot-filters .seg button:has-text("Quoted")')
  expect(await page.locator('.ot-line-mark').count() === 2, 'John quotes Zechariah twice')
  await page.evaluate(() => document.querySelector('.ot-line-mark').parentElement.dispatchEvent(new MouseEvent('click', { bubbles: true })))
  await page.waitForSelector('.ot-gos .tok')
  expect(page.url().includes('#/ot/zec-') && page.url().includes('in=jn-'), `went to ${page.url()}`)
  await page.goBack()
  await page.waitForSelector('.ot-line-mark')
  expect(await page.locator('.ot-line-mark').count() === 2, 'the filters are gone after Back')
})

check('on a phone a tap on the picture shows what it is and a button opens it', { ...PHONE, hasTouch: true, isMobile: true }, async page => {
  await page.goto(`${base}#/ot?book=Hos&kind=quoted&gospel=mt`)
  await page.waitForSelector('.ot-line-mark')
  const at = await page.evaluate(() => {
    const line = document.querySelector('.ot-line-mark'), q = line.getPointAtLength(line.getTotalLength() / 3), m = line.getScreenCTM()
    scrollBy(0, m.f + q.y - 400)
    const n = line.getScreenCTM()
    return { x: q.x * n.a + n.e, y: q.y * n.d + n.f }
  })
  await page.touchscreen.tap(at.x, at.y)
  await page.click('.map-tip a:has-text("Open")')
  await page.waitForSelector('.ot-gos .tok')
})

check('the readings stand side by side, same order, with working sources', { viewport: { width: 1440, height: 900 } }, async page => {
  await page.goto(`${base}#/ot/isa-53`)
  await page.waitForSelector('.rd-three')
  const cols = await page.locator('.rd-three .rd').evaluateAll(e => e.map(x => [x.dataset.part, Math.round(x.getBoundingClientRect().top), Math.round(x.getBoundingClientRect().width)]))
  expect(cols.map(c => c[0]).join() === 'setting,jewish,christian', `the order is ${cols.map(c => c[0])}`)
  expect(new Set(cols.map(c => c[1])).size === 1 && Math.max(...cols.map(c => c[2])) - Math.min(...cols.map(c => c[2])) <= 1, 'the three columns are not alike')
  const n = await page.locator('.rd-sources li').count()
  const marks = await page.locator('.rd sup a').evaluateAll(e => e.map(x => [+x.textContent, x.href]))
  const list = await page.locator('.rd-sources li a').evaluateAll(e => e.map(x => x.href))
  expect(n > 3 && marks.length >= n && marks.every(([i, h]) => list[i - 1] === h), 'a number does not lead to its source')
})

check('every older passage has its five parts and its sources', {}, async page => {
  await page.goto(`${base}#/ot`)
  const { passages } = await (await fetch(`${base}data/ot/index.json`)).json()
  expect(passages.length > 50, `only ${passages.length} passages`)
  for (const p of passages) {
    await page.evaluate(id => { location.hash = `#/ot/${id}` }, p.id)
    await page.waitForFunction(t => document.querySelector('h1')?.textContent.includes(t) && document.querySelector('.ot-readings'), p.title)
    const [parts, dead] = await page.evaluate(() => {
      const list = [...document.querySelectorAll('.rd-sources li a')].map(a => a.href)
      return [[...document.querySelectorAll('.rd')].filter(e => e.querySelector('p')?.textContent.length > 60).map(e => e.dataset.part).join(),
        [...document.querySelectorAll('.rd sup a')].filter(a => list[+a.textContent - 1] !== a.href).length + (list.length < 2 ? 1 : 0)]
    })
    expect(parts === 'setting,jewish,christian,disputed,limits', `${p.id} has only: ${parts}`)
    expect(dead === 0, `${p.id}: a number does not lead to its source`)
  }
})

for (const w of [1440, 1101, 1024, 768, 375]) {
  check(`no page scrolls sideways at ${w} px`, { viewport: { width: w, height: 900 } }, async page => {
    for (const path of ['/', '/discoveries', '/p/temptation', '/read/mt/4', '/ot', '/ot/isa-53', '/fingerprints', '/variants', '/about']) {
      await page.goto(`${base}#${path}`)
      await page.waitForFunction(() => document.querySelector('h1') && !document.querySelector('.loading'))
      const [a, b] = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth])
      expect(a <= b, `${path} is ${a} px wide`)
    }
  })
}

check('on a phone the Gospel headings do not cover the words', PHONE, async page => {
  await page.goto(`${base}#/p/baptism`)
  await page.waitForSelector('.col .tok')
  const [head, word] = await page.evaluate(() => ['.col-head', '.col .tok'].map(q => document.querySelector(q).getBoundingClientRect()).map(r => [r.top, r.bottom]))
  expect(head[1] <= word[0], `the heading ends at ${head[1]}, the first word starts at ${word[0]}`)
})

check('the reader and the synopsis lead to the older passages', {}, async page => {
  await page.goto(`${base}#/read/mt/1`)
  await page.click('.ot-flag:has-text("Isaiah 7:14")')
  await page.waitForSelector('h1:has-text("Immanuel")')
  await page.goto(`${base}#/p/temptation`)
  await page.waitForSelector('.ot-here a')
  expect(await page.locator('.ot-here a').count() === 8, 'the temptation has eight uses, four in each Gospel')
})

await Promise.all([0, 1, 2, 3].map(async () => { for (let j; (j = jobs.shift());) await j() }))
await browser.close()
stop()
console.log(failures.length ? `${failures.length} failed` : 'all passed')
process.exit(failures.length ? 1 : 0)
