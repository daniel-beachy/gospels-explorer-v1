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
async function run(name, { offline, ...opts }, fn) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, ...opts })
  const page = await ctx.newPage()
  page.setDefaultTimeout(10000)
  const errors = []
  page.on('pageerror', e => errors.push(String(e)))
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  try {
    await fn(page)
    // a check that breaks the connection on purpose expects the browser to complain
    if (errors.length && !offline) throw new Error(`page errors: ${errors.slice(0, 3).join(' | ')}`)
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
  // the address changes first and the picture follows, so give it a moment
  await page.waitForFunction(() => document.querySelectorAll('.ot-line-mark').length === 2, null, { timeout: 2000 })
    .catch(async () => { throw new Error(`John quotes Zechariah twice, not ${await page.locator('.ot-line-mark').count()} times`) })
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

// ---------- the second bug hunt (docs/bugs-found.md); the number is the bug's ----------

check('#1 Fingerprints gives the share of their own words', {}, async page => {
  await page.goto(`${base}#/fingerprints`)
  const s = await page.locator('.share-bars p').innerText()
  expect(/26\.2% of all of Matthew's/.test(s) && /16% of Luke's/.test(s), s)
})

check("#2 the KJV's Greek has its own words", {}, async page => {
  for (const [path, word] of [['jn/1?v=18', 'υἱός'], ['lk/2?v=14', 'εὐδοκία']]) {
    await page.goto(`${base}#/read/${path}`)
    await page.click('.seg button:has-text("KJV\'s Greek")')
    const words = (await page.locator('.var-stream .vw:visible .gk').allInnerTexts()).map(x => x.normalize('NFC'))
    expect(words.includes(word.normalize('NFC')), `${path}: no ${word}`)
  }
})

check('#3 "them" is listed under its own word', {}, async page => {
  await page.goto(`${base}#/p/call-disciples`)
  await page.click('.col.g-mk .tok:has(.gk:text-is("αὐτούς"))')
  const pop = await page.locator('.word-pop dl').innerText()
  expect(/αὐτός/.test(pop) && !/ἑαυτοῦ/.test(pop), pop)
})

for (const w of [1024, 1100, 1280, 1440, 2000]) {
  check(`#4 the names over the columns stay in view at ${w} px`, { viewport: { width: w, height: 900 } }, async page => {
    await page.goto(`${base}#/p/sower`)
    await page.waitForSelector('.col .tok')
    await page.evaluate(() => scrollTo(0, 900))
    await page.waitForTimeout(200)
    const [bar, head, side] = await page.evaluate(() => ['.controls', '.col-head h2', '.side'].map(q => document.querySelector(q).getBoundingClientRect()).map(r => [r.top, r.bottom]))
    expect(head[0] >= bar[1] - 1 && head[0] < bar[1] + 20, `the bar ends at ${bar[1]}, the name starts at ${head[0]}`)
    if (w > 1100) expect(side[0] >= bar[1], `the side starts at ${side[0]}, under the bar`)
  })
}

check('#5 a file that fails says so, and loads later', { offline: true }, async page => {
  let broken = true
  await page.route('**/data/index.json', r => (broken ? r.abort() : r.continue()))
  await page.goto(`${base}#/`)
  await page.waitForSelector('.load-problem button', { timeout: 4000 })
  expect(!/Loading/.test(await page.locator('main').innerText()), 'still says "Loading"')
  broken = false
  await page.click('.load-problem button')
  await page.waitForSelector('.map-svg')
  expect(await page.locator('.load-problem button').count() === 0, 'the message stays')
})
check('#5 a failed file is asked for again on the next page', { offline: true }, async page => {
  let broken = true
  await page.route('**/data/index.json', r => (broken ? r.abort() : r.continue()))
  await page.goto(`${base}#/`)
  await page.waitForTimeout(500)
  broken = false
  await page.goto(`${base}#/about`)
  await page.goto(`${base}#/p/sower`)
  await page.waitForSelector('.col .tok', { timeout: 4000 })
})
check('#5 a missing part of a page is not passed over in silence', { offline: true }, async page => {
  let broken = true
  await page.route('**/data/ot/readings/**', r => (broken ? r.abort() : r.continue()))
  await page.goto(`${base}#/ot/isa-7-14`)
  await page.waitForSelector('.load-problem button', { timeout: 4000 })
  broken = false
  await page.evaluate(() => dispatchEvent(new Event('online')))
  await page.waitForSelector('.ot-readings')
})

check('#6 the theories do not claim what the numbers deny', {}, async page => {
  const lens = async (id, name) => {
    await page.goto(`${base}#/p/${id}`)
    await page.click(`.controls button:has-text("${name}")`)
    await page.waitForFunction(t => document.querySelector('h1') && document.querySelector('.lens strong')?.textContent.includes(t), name)
    await page.waitForTimeout(200)
    return page.locator('.lens').innerText()
  }
  expect(!/High verbatim/.test(await lens('genealogy', 'Two-Source')), 'high agreement in the genealogy')
  expect(!/High verbatim/.test(await lens('rewards', 'Two-Source')), 'high agreement at 4%')
  expect(!/reflects Luke copying/.test(await lens('genealogy', 'Farrer')), 'copying in the genealogy')
  expect(/High verbatim/.test(await lens('two-masters', 'Two-Source')), 'nothing about the closest passage')
  expect(!/The 0 dashed/.test(await lens('galilee-begins', 'Two-Source')), 'The 0 dashed words')
  expect(!/The 1 dashed/.test(await lens('baptism', 'Farrer')), 'The 1 dashed')
})

for (const [path, cite, words] of [['leper?hl=angry-jesus', null, 1], ['sanhedrin', 'Ἐγώ εἰμι', 2]]) {
  check(`#7 on a phone a citation brings its words into view (${path})`, { ...PHONE, hasTouch: true, isMobile: true }, async page => {
    await page.goto(`${base}#/p/${path}`)
    await page.waitForSelector('.col .tok')
    if (cite) await page.locator(`.cite:has-text("${cite}")`).first().tap()
    await page.waitForSelector('.tok.cited')
    await page.waitForTimeout(2500)
    const all = await page.locator('.tok.cited').evaluateAll(e => e.map(x => x.getBoundingClientRect()).map(r => [r.left, r.right, r.top, r.bottom]))
    expect(all.length >= words, 'nothing is marked')
    for (const [l, r, t, b] of all) expect(l >= 0 && r <= 375 && t >= 58 && b <= 812, `a word is at ${Math.round(l)}–${Math.round(r)}, ${Math.round(t)}–${Math.round(b)}`)
  })
}

check('#8 a wrong address says so and leads back', {}, async page => {
  for (const path of ['p/nope', 'p', 'ot/nope', 'read/xx/1', 'read/mk/99', 'read/mk/abc', 'read/mk/0']) {
    await page.goto(`${base}#/${path}`)
    await page.waitForSelector('.not-found a', { timeout: 4000 }).catch(() => { throw new Error(`#/${path} says nothing`) })
    expect(await page.locator('.load-problem button').count() === 0, `#/${path} blames the connection`)
  }
  await page.click('.not-found a')
  await page.waitForSelector('.rverse')
})

check('#9 the same Greek word is not its own synonym', {}, async page => {
  await page.goto(`${base}#/p/arrest`)
  await page.click('.col.g-mk .tok:has(.gk:text-is("ἱερῷ"))')
  expect(!/synonym/.test(await page.locator('.word-pop').innerText()), 'temple is a synonym of temple')
})

check('#10 a variant flag leads to what differs, or says where', {}, async page => {
  await page.goto(`${base}#/read/mt/4?v=10`)
  await page.waitForSelector('.var-stream')
  const t = (await page.locator('#v-4-10').innerText()).normalize('NFC')
  expect(/same words here/.test(t) && t.includes('ὀπίσω'.normalize('NFC')), t.replace(/\n/g, ' '))
  // Mark 1:4 and the like: the reason is in a note, which must be open
  const v = await (await fetch(`${base}data/variants.json`)).json()
  const quiet = Object.entries(v.mt).filter(([, ws]) => ws.every(w => w[2] === w[3] && !w[4]) && ws.some(w => w[6]))
  expect(quiet.length > 0, 'no verse to try')
  const [c, n] = quiet[0][0].split(':')
  await page.goto(`${base}#/read/mt/${c}?v=${n}`)
  await page.waitForSelector(`#v-${c}-${n} details[open]`, { timeout: 4000 })
})

check('#11 Mark 1:1 and 1:41 show the reading the card is about', {}, async page => {
  await page.goto(`${base}#/read/mk/1?v=1`)
  await page.waitForSelector('#v-1-1 .var-own', { timeout: 4000 })
  expect(/Son of God.*leaves the words out/s.test(await page.locator('#v-1-1 .var-own').innerText()), 'no word about "Son of God"')
  await page.goto(`${base}#/read/mk/1?v=41`)
  await page.waitForSelector('#v-1-41 .var-own')
  expect(/being angered/.test(await page.locator('#v-1-41 .var-own').first().innerText()), 'no "being angered"')
})

for (const vp of [{ width: 1440, height: 900 }, { width: 1024, height: 700 }, { width: 375, height: 812 }, { width: 320, height: 480 }]) {
  check(`#12 the box about a word is whole at ${vp.width} × ${vp.height}`, { viewport: vp }, async page => {
    await page.goto(`${base}#/p/feeding-5000`)
    await page.waitForSelector('.col .tok')
    let n = 0
    for (const y of [0, 500, 1000]) {
      await page.evaluate(y => scrollTo(0, y), y)
      // open every word in the lower part of the window, one after the other
      const bad = await page.evaluate(async () => {
        const out = [], words = [...document.querySelectorAll('.col .tok')].filter(e => {
          const r = e.getBoundingClientRect()
          return r.left >= 0 && r.right <= innerWidth && r.bottom < innerHeight && r.top > innerHeight * 0.6
        })
        for (const e of words) {
          e.click()
          await new Promise(requestAnimationFrame)
          const r = document.querySelector('.word-pop').getBoundingClientRect()
          if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) out.push(`${e.dataset.k}: ${Math.round(r.left)}–${Math.round(r.right)}, ${Math.round(r.top)}–${Math.round(r.bottom)}`)
        }
        return { n: words.length, out }
      })
      n += bad.n
      expect(!bad.out.length, `${bad.out.length} of ${bad.n} run off the screen, such as ${bad.out[0]}`)
    }
    expect(n > 5, `only ${n} words tried`)
  })
}

check('#13 the keyboard opens, reads and closes the box about a word', {}, async page => {
  await page.goto(`${base}#/p/sower`)
  await page.waitForSelector('.col .tok')
  await page.locator('.col .tok').nth(5).focus()
  const from = await page.evaluate(() => document.activeElement.dataset.k)
  for (const way of ['Escape', 'Enter']) {
    await page.keyboard.press('Enter')
    await page.waitForSelector('.word-pop')
    if (way === 'Enter') {
      await page.keyboard.press('Tab')
      expect(await page.evaluate(() => document.activeElement.getAttribute('aria-label')) === 'Close', 'Tab does not reach the close button')
    }
    await page.keyboard.press(way)
    expect(await page.locator('.word-pop').count() === 0, `${way} leaves the box open`)
    expect(await page.evaluate(() => document.activeElement.dataset.k) === from, `${way}: the word has lost its place`)
  }
})

check('#14 a chapter finds all its passages, #15 also with a curly apostrophe', {}, async page => {
  await page.goto(`${base}#/p/sower`)
  const look = async q => { await page.fill('.search input', q); return page.locator('.search-results a span:first-child').allInnerTexts() }
  await page.waitForSelector('.search input')
  expect((await look('John 3')).length > 1, 'John 3 finds one passage')
  expect((await look('Mt 5-7')).length > 10, 'Mt 5-7 finds too few')
  expect((await look('lord’s prayer')).join() === "The Lord's Prayer", 'the curly apostrophe finds nothing')
  await page.fill('.search input', 'zzz')
  expect(/No passage found/.test(await page.locator('.search').innerText()), 'nothing says that nothing matches')
})

check('an open search list lets the page scroll', {}, async page => {
  await page.goto(`${base}#/p/sower`)
  await page.waitForSelector('.col .tok')
  await page.fill('.search input', 'john')
  await page.mouse.move(300, 600)
  for (let i = 0; i < 5; i++) { await page.mouse.wheel(0, 200); await page.waitForTimeout(80); await page.mouse.move(300 + i * 20, 600) }
  await page.waitForTimeout(200)
  expect(await page.evaluate(() => scrollY) > 800, `the page is at ${await page.evaluate(() => scrollY)}`)
  await page.evaluate(() => scrollTo(0, 0))
  await page.fill('.search input', 'Mt 5-7')
  for (let i = 0; i < 12; i++) await page.keyboard.press('ArrowDown')
  const [l, b] = await page.evaluate(() => ['.search-results .sel', '.search-results'].map(q => document.querySelector(q).getBoundingClientRect()).map(r => r.bottom))
  expect(l <= b, 'the chosen line is out of sight')
})

check('a failed part does not call a slow page broken', { offline: true }, async page => {
  await page.route('**/data/ot/index.json', r => r.abort())
  await page.goto(`${base}#/read/mk/1`)
  await page.waitForSelector('.rverse')
  await page.route('**/data/gospels/lk.json', async r => { await new Promise(x => setTimeout(x, 1000)); await r.continue() })
  await page.goto(`${base}#/read/lk/1`)
  await page.waitForTimeout(500)
  expect(/Loading/.test(await page.locator('.loading').innerText()), 'says it could not load')
  await page.waitForSelector('.rverse')
})

check('#16 a filter lets go of the line that was tapped', { ...PHONE, hasTouch: true, isMobile: true }, async page => {
  await page.goto(`${base}#/ot`)
  await page.waitForSelector('.ot-line-mark')
  await page.evaluate(() => {
    const e = [...document.querySelectorAll('.ot-link path.ot-line-mark')][0].parentElement
    e.dispatchEvent(new PointerEvent('click', { bubbles: true, pointerType: 'touch', clientX: 150, clientY: 400 }))
  })
  await page.waitForSelector('.map-tip.touch')
  const of = await page.locator('.map-tip .refs').innerText()
  await page.evaluate(name => [...document.querySelectorAll('.ot-filters .pill')].find(e => e.textContent.includes(name)).click(), /Matthew/.test(of) ? 'John' : 'Matthew')
  await page.waitForTimeout(200)
  expect(await page.locator('.map-tip').count() === 0, 'the box stays')
  const faded = await page.locator('.ot-line-mark').evaluateAll(e => e.filter(x => +x.getAttribute('opacity') < 0.5).length)
  expect(faded === 0, `${faded} lines are faded`)
})

check('#17 the phone menu closes when it should', PHONE, async page => {
  await page.goto(`${base}#/about`)
  const nav = page.locator('.nav'), btn = page.locator('.menu-btn')
  await btn.click()
  expect(await btn.getAttribute('aria-expanded') === 'true', 'the button does not say it is open')
  await nav.locator('a:has-text("About")').click()
  expect(!await nav.isVisible(), 'choosing the page you are on leaves it open')
  await btn.click()
  await page.keyboard.press('Escape')
  expect(!await nav.isVisible(), 'Escape leaves it open')
  await btn.click()
  await page.mouse.click(180, 700)
  expect(!await nav.isVisible(), 'a tap beside it leaves it open')
  await btn.click()
  await btn.click()
  expect(!await nav.isVisible(), 'the button does not close it')
})

check('#18 signature words are marked in the story of the adulteress', {}, async page => {
  await page.goto(`${base}#/read/jn/8`)
  await page.click('.seg button:has-text("Greek interlinear")')
  await page.waitForSelector('.tok.fp')
  const lit = (await page.locator('#v-8-11 .tok.fp .gk').allInnerTexts()).map(x => x.normalize('NFC'))
  expect(lit.includes('ἐγώ'.normalize('NFC')), 'ἐγώ in John 8:11 is not marked')
})

check('#19 no "quotation" where there is none', {}, async page => {
  for (const id of ['gen-1-1', 'exo-3-14']) {
    await page.goto(`${base}#/ot/${id}`)
    await page.locator('.ot-gos .tok.a-rest').first().click()
    expect(!/quotation/.test(await page.locator('.ot-card').innerText()), id)
  }
})

check('#20 leaving a discovery at once marks nothing on the next page', {}, async page => {
  await page.goto(`${base}#/p/crucifixion`) // so that its data is there
  await page.waitForSelector('.col .tok')
  await page.goto(`${base}#/p/baptist-repent?hl=verbatim-baptist`)
  await page.waitForFunction(() => document.querySelector('h1')?.textContent.includes('repentance') && document.querySelector('.col .tok'))
  await page.goto(`${base}#/p/crucifixion`)
  await page.waitForTimeout(1200)
  expect(await page.locator('.tok.cited').count() === 0, 'words are marked')
  expect(await page.evaluate(() => scrollY) === 0, 'the page has scrolled')
})

check('#21 "they were coming" is listed under "come"', {}, async page => {
  await page.goto(`${base}#/p/samaritan-woman`)
  await page.click('.tok:has(.gk:text-is("ἤρχοντο"))')
  expect(/ἔρχομαι/.test(await page.locator('.word-pop').innerText()), 'not under ἔρχομαι')
})

await Promise.all([0, 1, 2, 3].map(async () => { for (let j; (j = jobs.shift());) await j() }))
await browser.close()
stop()
console.log(failures.length ? `${failures.length} failed` : 'all passed')
process.exit(failures.length ? 1 : 0)
