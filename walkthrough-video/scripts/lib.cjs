// Shared helpers for walkthrough videos: a 1920×1080 host page with a data panel (left),
// the live app in an iframe (right) and full-screen slides, driven by Playwright.
//
// MODE (env):
//   dry        headless run, screenshots to <dir>/shots/dry-NN-name.png (no video)
//   x11        headed under Xvfb; rec.sh grabs the screen with ffmpeg (best quality, Linux)
//   playwright headless with Playwright's own video recorder (any OS, softer image)
//
// The host page is served from the app's own origin (/__walkthrough__/host.html), so the app
// iframe is same-origin: login cookies are sent and X-Frame-Options: SAMEORIGIN passes.
// X-Frame-Options and CSP frame-ancestors are also stripped from documents (stripFrameHeaders).
//
// Narration: beat(id) starts line <dir>/voice/<id>.wav once the previous line has finished,
// and logs when it started. mix.py places each line at that time.
const { chromium } = require('playwright')
const fs = require('fs')
const path = require('path')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const THEMES = path.join(__dirname, '..', 'themes')
const HOST_PATH = '/__walkthrough__/'

// theme: "auto" (read from the app itself, see brand.cjs), "auto-light", a preset in themes/
// ("default", "ember", "light"), a JSON file path (relative to the video folder) or an object.
// Default: <dir>/theme.json if it exists, else $WALKTHROUGH_THEME, else "auto".
// A theme may { "extends": "auto" | "<preset>" } and override only some keys. A local logo path becomes a data URI.
// "auto" is detected once and cached in <dir>/theme.auto.json (delete it to detect again).
function loadTheme(t, dir) {
  if (t == null) t = fs.existsSync(path.join(dir, 'theme.json')) ? 'theme.json' : (process.env.WALKTHROUGH_THEME || 'auto')
  if (t === 'auto' || t === 'auto-dark') return { __auto: 'dark' }
  if (t === 'auto-light') return { __auto: 'light' }
  if (typeof t === 'string') {
    const f = [path.resolve(dir, t), path.resolve(dir, t + '.json'), path.join(THEMES, t + '.json')]
      .find((p) => fs.existsSync(p) && fs.statSync(p).isFile())
    if (!f) throw new Error(`theme "${t}" not found (looked in ${dir} and ${THEMES})`)
    t = JSON.parse(fs.readFileSync(f, 'utf8'))
  }
  let th = { ...t }
  if (th.extends) { const base = loadTheme(th.extends, dir); delete th.extends; th = { ...base, ...th } }
  if (th.logo && !/^(https?:|data:)/.test(th.logo)) {
    const lp = path.resolve(dir, th.logo)
    const mime = { '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' }[path.extname(lp).toLowerCase()] || 'image/png'
    th.logo = `data:${mime};base64,` + fs.readFileSync(lp).toString('base64')
  }
  return th
}

async function start(opts) {
  const {
    dir,                                   // the video project folder (holds record.cjs, voice/)
    appUrl = process.env.APP_URL || 'http://localhost:3000/', // dev server, preview or staging URL
    ready,                                 // (app) => locator that is visible once the app has loaded
    appCss = '',                           // CSS injected into the app (e.g. hide dev-only badges)
    title = 'Walkthrough',
    foot = '',                             // small source line at the bottom of the panel
    theme,                                 // see loadTheme() above
    storageState,                          // Playwright storage state file (cookies) for apps behind a login
    login,                                 // async (page, appUrl) => {} runs once before the video, e.g. to sign in
    stripFrameHeaders = true,              // drop X-Frame-Options / CSP frame-ancestors so the app can be framed
    contextOptions = {},                   // extra Playwright context options (locale, timezoneId, colorScheme…)
    setup,                                 // async (ctx) => {} before anything loads: ctx.route() to serve assets offline or pin API data, ctx.addInitScript() to seed localStorage
    captions = process.env.CAPTIONS || 'auto', // 'auto': on when there's no voice or only the fallback voice; true/'on' or false/'off'
    pace = +(process.env.PACE || 1),       // multiplies every wait the storyboard makes (not the narration): 0.8 = 20% quicker
  } = opts
  const P = pace > 0 ? pace : 1
  const wait = (ms) => sleep(ms * P)
  const MODE = process.env.MODE || 'dry'
  const exe = fs.existsSync('/opt/pw-browsers/chromium') ? { executablePath: '/opt/pw-browsers/chromium' } : {}
  const browser = await chromium.launch({
    headless: MODE !== 'x11', ...exe,
    args: ['--window-position=0,0', '--window-size=1920,1300', '--hide-scrollbars', '--disable-features=TranslateUI'],
  })
  const ctxOpts = { viewport: { width: 1920, height: 1080 }, serviceWorkers: 'block', ...contextOptions }
  if (storageState) ctxOpts.storageState = path.resolve(dir, storageState)
  if (MODE === 'playwright') ctxOpts.recordVideo = { dir: path.join(dir, '.pwvideo'), size: { width: 1920, height: 1080 } }
  const ctx = await browser.newContext(ctxOpts)

  const web = /^https?:$/.test(new URL(appUrl).protocol)
  const origin = web ? new URL(appUrl).origin : null
  const hostHtml = fs.readFileSync(path.join(__dirname, 'host.html'), 'utf8')
  if (web) {
    if (stripFrameHeaders) await ctx.route((u) => !u.pathname.startsWith(HOST_PATH), async (r) => {
      if (r.request().resourceType() !== 'document' || !r.request().frame().parentFrame()) return r.fallback() // only framed documents
      try {
        const resp = await r.fetch({ maxRedirects: 0 })
        const h = { ...resp.headers() }
        delete h['x-frame-options']
        if (h['content-security-policy']) h['content-security-policy'] = h['content-security-policy'].split(';').filter((d) => !/^\s*frame-ancestors/i.test(d)).join(';')
        await r.fulfill({ response: resp, headers: h })
      } catch { await r.fallback() }
    })
    await ctx.route((u) => u.origin === origin && u.pathname.startsWith(HOST_PATH),
      (r) => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: hostHtml }))
  }
  if (setup) await setup(ctx)
  if (login) { const lp = await ctx.newPage(); await login(lp, appUrl); await lp.close() }

  // appCss on every page the app loads (navigations included), never on the host page
  await ctx.addInitScript((css) => {
    if (window.top === window) return
    const add = () => { const st = document.createElement('style'); st.textContent = css; (document.head || document.documentElement).appendChild(st) }
    if (document.documentElement) add(); else document.addEventListener('DOMContentLoaded', add)
  }, appCss + ' ::selection{background:transparent}')

  let th = loadTheme(theme, dir)
  if (th.__auto) {
    const cache = path.join(dir, th.__auto === 'light' ? 'theme.auto-light.json' : 'theme.auto.json')
    let base
    if (fs.existsSync(cache)) base = loadTheme(cache, dir)
    else {
      const { detectBrand, buildTheme } = require('./brand.cjs')
      try { base = buildTheme(await detectBrand(ctx, appUrl, { ready }), th.__auto) } catch (e) { console.warn('[walkthrough] brand detection failed, using default:', e.message); base = loadTheme('default', dir) }
      fs.writeFileSync(cache, JSON.stringify(base, null, 1))
      console.log(`[walkthrough] theme detected from the app -> ${path.basename(cache)} (accent ${base.accent} from ${base._detected?.accent}, bg ${base.bg}, font ${base._detected?.font})`)
    }
    const over = { ...th }; delete over.__auto
    th = { ...base, ...over }
  }

  const page = await ctx.newPage()
  const videoStart = Date.now()
  const q = new URLSearchParams({ app: appUrl, title, foot, theme: JSON.stringify(th) })
  await page.goto((web ? origin + HOST_PATH + 'host.html' : 'file://' + path.join(__dirname, 'host.html')) + '?' + q)
  const app = page.frameLocator('#app')
  if (ready) await ready(app).waitFor({ timeout: 60000 })
  const frame = page.frame({ name: 'app' }) || page.frames().find((f) => f !== page.mainFrame())
  await sleep(800)
  // Start on a dark, empty slide so the first frames are clean
  await page.evaluate(() => { const s = document.getElementById('slide'); s.innerHTML = ''; s.classList.add('on') })

  let t0 = Date.now()
  let trimMs = 0
  if (MODE === 'x11') {
    fs.writeFileSync(path.join(dir, 'ready'), '1')
    while (!fs.existsSync(path.join(dir, 'ffstarted'))) await sleep(100)
    t0 = +fs.readFileSync(path.join(dir, 'ffstart_ms'), 'utf8') + 150 // ffmpeg's start-up lag
    await sleep(800)
  } else if (MODE === 'playwright') {
    t0 = videoStart
    trimMs = Date.now() - videoStart // drop the page-load frames
  }

  // Narration: durations from tts.py; lines with no audio get a reading-time estimate, so a silent or
  // captioned cut keeps the pace it would have with a voice.
  const vdir = path.join(dir, 'voice')
  const readJson = (f, d) => { try { return JSON.parse(fs.readFileSync(path.join(vdir, f), 'utf8')) } catch { return d } }
  const DUR = readJson('durations.json', {}), SCRIPT = readJson('script.json', {}), ENGINE = readJson('engine.json', {}).engine || ''
  const hasWav = (id) => fs.existsSync(path.join(vdir, id + '.wav'))
  const estimate = (id) => SCRIPT[id] ? SCRIPT[id].split(/\s+/).length / 2.7 + 0.3 : 0
  const capOn = captions === true || captions === 'on' || (captions === 'auto' && (ENGINE !== 'kokoro' || !Object.keys(SCRIPT).some(hasWav)))
  if (capOn) console.log(`[walkthrough] captions on (voice: ${ENGINE || 'none'})`)
  const beats = []
  let nextFree = 0
  const waitFree = async () => { const d = nextFree - Date.now(); if (d > 0) await sleep(d) }
  const save = () => fs.writeFileSync(path.join(dir, 'beats.json'), JSON.stringify({ mode: MODE, trimMs, beats }, null, 1))
  async function beat(id) {
    if (!(id in SCRIPT)) console.warn(`[walkthrough] no line for "${id}" in voice/script.json`)
    await waitFree()
    beats.push({ id, ms: Date.now() - t0 })
    const sec = hasWav(id) && DUR[id] ? DUR[id] : estimate(id)
    nextFree = Date.now() + sec * 1000 + 250
    if (capOn) await page.evaluate(([t, ms]) => window.caption(t, ms), [SCRIPT[id] || '', sec * 1000])
    save()
  }

  let shot = 0
  if (MODE === 'dry') fs.mkdirSync(path.join(dir, 'shots'), { recursive: true })
  const snap = async (name) => { if (MODE === 'dry') await page.screenshot({ path: path.join(dir, 'shots', `dry-${String(++shot).padStart(2, '0')}-${name}.png`) }) }

  // ── Panel, slides, cursor, highlight ──
  const flow = (label, steps) => page.evaluate(([l, n]) => window.setFlow(l, n), [label, steps])
  const step = (i) => page.evaluate((i) => window.setStep(i), i)
  // p: { kick, title, body (HTML), cards: [{ big, small, quote, label, cmp: [{ t, v, show }], note, src }] }
  const panel = (p) => page.evaluate((p) => window.setPanel(p), p)
  // Full-screen slide; narration line `id` plays over it; stays at least `ms`
  async function slide(id, html, ms = 3500) {
    await page.evaluate((h) => window.showSlide(h), html)
    await sleep(350)
    await beat(id)
    const t = Date.now()
    await sleep(600); await snap(id)
    await sleep(Math.max(0, ms * P - 950 - (Date.now() - t)))
    await waitFree()
  }
  const unslide = async () => { await page.evaluate(() => window.hideSlide()); await sleep(400) }
  async function move(loc, fast) {
    const b = await loc.boundingBox()
    await page.evaluate(([x, y, f]) => window.cursorTo(x, y, f), [b.x + b.width / 2, b.y + b.height / 2, fast])
    await wait(fast ? 280 : 500)
  }
  async function click(loc, { fast = false, after = 400 } = {}) {
    await move(loc, fast)
    await page.evaluate(() => window.ripple())
    await loc.click()
    await page.mouse.move(4, 1076) // park the real (hidden) mouse on the panel: no lingering hover or native title tooltip, which x11 would record over later scenes
    await wait(after)
  }
  async function type(loc, text, { delay = 55 } = {}) { await click(loc, { after: 150 }); await loc.pressSequentially(text, { delay: delay * P }) }
  const hl = async (loc) => page.evaluate((b) => window.hl(b), loc ? await loc.boundingBox() : null)
  const unhl = () => page.evaluate(() => window.hl(null))
  // Highlight an element for `ms`, then clear
  async function show(loc, ms = 1500) { await hl(loc); await wait(ms); await unhl() }
  const cursorTo = (x, y) => page.evaluate(([x, y]) => window.cursorTo(x, y), [x, y])
  // Move the app to another URL (absolute, or relative to appUrl such as '?demo&code=73') and wait until it's ready
  async function go(url, { after = 600 } = {}) {
    await frame.goto(new URL(url, appUrl).href)
    if (ready) await ready(app).waitFor({ timeout: 60000 })
    await wait(after)
  }
  const blur = () => frame.evaluate(() => { getSelection().removeAllRanges(); document.activeElement?.blur() })

  async function finish() {
    await waitFree(); await sleep(500)
    save()
    const video = page.video()
    await ctx.close()
    if (MODE === 'playwright' && video) {
      const webm = await video.path()
      require('child_process').execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', webm, '-c:v', 'libx264', '-crf', '16', '-pix_fmt', 'yuv420p', path.join(dir, 'raw.mp4')])
      fs.rmSync(path.join(dir, '.pwvideo'), { recursive: true, force: true })
    }
    await browser.close()
  }

  return { page, app, frame, MODE, sleep, wait, go, beat, snap, flow, step, panel, slide, unslide, move, click, type, hl, unhl, show, cursorTo, blur, waitFree, finish }
}

module.exports = { start, sleep, loadTheme }
