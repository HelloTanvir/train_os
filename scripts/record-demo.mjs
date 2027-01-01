// Records the Ledger guest demo as an MP4. Usage: node record.mjs OUTPUT.mp4
import { chromium } from 'playwright'
import ffmpeg from 'ffmpeg-static'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const out = process.argv[2]
const frames = mkdtempSync(join(tmpdir(), 'ledger-video-'))
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {})
const context = await browser.newContext({
  viewport: { width: 430, height: 860 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
})
// A dot where the finger goes, drawn above dialogs too.
await context.addInitScript(() => {
  window.__tap = (x, y) => {
    const dot = document.createElement('div')
    dot.style.cssText = `position:fixed;left:${x - 22}px;top:${y - 22}px;width:44px;height:44px;border-radius:50%;background:#fff6;border:2px solid #fffc;pointer-events:none;z-index:2147483647`
    document.documentElement.append(dot)
    dot.animate([{ transform: 'scale(1.3)', opacity: 0 }, { transform: 'scale(1)', opacity: 1, offset: 0.4 }, { transform: 'scale(.8)', opacity: 0 }], 700).onfinish = () => dot.remove()
  }
})
const page = await context.newPage()
page.setDefaultTimeout(20000)

const list = []
const cdp = await context.newCDPSession(page)
cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
  const file = join(frames, `${String(list.length).padStart(5, '0')}.jpg`)
  writeFileSync(file, Buffer.from(data, 'base64'))
  list.push({ file, at: metadata.timestamp })
  cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {})
})

const wait = (ms) => page.waitForTimeout(ms)
const step = (text) => console.log(`${list.length} frames: ${text}`)
async function tap(target, after = 1200) {
  await target.scrollIntoViewIfNeeded()
  await target.waitFor()
  await wait(250)
  const box = await target.boundingBox()
  await page.evaluate(([x, y]) => window.__tap(x, y), [box.x + box.width / 2, box.y + box.height / 2])
  await wait(300)
  await target.click()
  await wait(after)
}
// Scrolls whichever part of the screen scrolls, smoothly enough to follow.
async function scroll(distance, ms = 1400, where = '#main') {
  await page.evaluate(([distance, ms, where]) => new Promise((done) => {
    const el = [...document.querySelectorAll(where + ',' + where + ' *')].find((e) => e.scrollHeight > e.clientHeight + 20 && /auto|scroll/.test(getComputedStyle(e).overflowY))
    if (!el) return done()
    const from = el.scrollTop
    const start = performance.now()
    const tick = (now) => {
      const t = Math.min(1, (now - start) / ms)
      el.scrollTop = from + distance * (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2)
      t < 1 ? requestAnimationFrame(tick) : done()
    }
    requestAnimationFrame(tick)
  }), [distance, ms, where])
  await wait(900)
}
const button = (name) => page.getByRole('button', { name })
const tab = (name) => page.getByRole('navigation').getByRole('link', { name })

await page.goto('http://localhost:3200/sign-in')
await button('Try the demo').waitFor()
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: 860, maxHeight: 1720 })
await wait(1800)

step('open the demo')
await tap(button('Try the demo'), 0)
await page.waitForURL('**/today')
await button(/^Start/).waitFor()
await wait(2200)

step('the plan')
await tap(tab('Plan'), 1800)
await tap(page.getByText('Upper A', { exact: true }).first(), 1800)
await scroll(500)

step('what changed in the last block')
const blocks = page.locator('a[href*="/program/blocks/"]')
await tap(blocks.last(), 0)
await page.getByText('Planned and done', { exact: false }).first().waitFor()
await wait(1600)
await scroll(620, 1800)
await wait(900)
await scroll(620, 1800)
await wait(1200)

step('progress')
await tap(tab('Progress'), 2200)
const chart = page.getByText('The most you could probably lift once', { exact: false })
await chart.scrollIntoViewIfNeeded()
await wait(1800)
await tap(button('Barbell back squat'), 2200)
await scroll(500)

step('a workout')
await tap(tab('Today'), 1400)
await tap(button(/^Start/), 0)
await page.waitForURL('**/session/*')
await wait(2000)
await tap(button(/^How to do/), 4200)
await page.keyboard.press('Escape')
await wait(900)
await tap(button(/^History of/), 2600)
await page.keyboard.press('Escape')
await wait(900)
for (const set of [1, 2, 3]) await tap(button(new RegExp(`^Log set ${set}, 2 reps`)), 1700)

step('finish')
await tap(button('Finish workout'), 1500)
const sheet = page.getByRole('dialog')
for (const [name, answer] of [['pump', 1], ['soreness', 1], ['jointPain', 0], ['workload', 1]]) {
  await tap(sheet.locator(`label:has(input[name=${name}])`).nth(answer), 500)
}
await wait(1400)
await tap(button('Save workout'), 0)
await page.waitForURL('**/today')
await wait(2600)

const end = Date.now() / 1000
await cdp.send('Page.stopScreencast')
await browser.close()

// Frames only arrive when the screen changes, so each is shown until the next one.
const lines = list.map(({ file, at }, i) => `file '${file}'\nduration ${Math.max(0.01, (list[i + 1]?.at ?? end) - at).toFixed(3)}`)
writeFileSync(join(frames, 'list.txt'), [...lines, `file '${list.at(-1).file}'`].join('\n'))
execFileSync(ffmpeg, ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', join(frames, 'list.txt'), '-vf', 'fps=30,scale=860:-2', '-c:v', 'libx264', '-crf', '20', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out])
rmSync(frames, { recursive: true })
console.log(`Saved ${out}`)
