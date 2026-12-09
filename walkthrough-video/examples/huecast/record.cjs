// Huecast intro: storyboard (walkthrough-video skill).
//   Serve the repo:  python3 -m http.server 8000   (from the repo root)
//   Voice:           ~/.cache/kokoro/venv/bin/python -I <skill>/scripts/tts.py .   (captions without it)
//   Dry run:         MODE=dry node record.cjs
//   Record:          <skill>/scripts/rec.sh .
// Uses Huecast's ?demo mode (fixed weather, no network). Branding is read from Huecast (theme.auto.json).
const path = require('path')
const fs = require('fs')
const SKILL = [process.env.WALKTHROUGH_SKILL,
  (() => { try { return path.join(require('child_process').execSync('git rev-parse --show-toplevel', { cwd: __dirname, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(), '.claude/skills/walkthrough-video') } catch { return null } })(),
  path.join(require('os').homedir(), '.claude/skills/walkthrough-video')].find((p) => p && fs.existsSync(path.join(p, 'scripts/lib.cjs')))
if (!SKILL) throw new Error('walkthrough-video skill not found: set WALKTHROUGH_SKILL=<path to the skill folder>')
const { start } = require(path.join(SKILL, 'scripts/lib.cjs'))

const BASE = process.env.APP_URL || 'http://127.0.0.1:8000/'
const scene = (q) => BASE + '?demo&' + q

;(async () => {
  const v = await start({
    dir: __dirname,
    appUrl: scene('code=1&temp=19&hour=9&wind=12&name=Madrid'),
    ready: (app) => app.locator('#temp:not([hidden])'),
    appCss: '.domlog{display:none!important}', // the demo's debug line
    contextOptions: { locale: 'en-GB' },        // °C
    title: 'Huecast',
    foot: 'Figures: Huecast README, Dec 2026. App: demo mode, fixed weather.',
    setup: async (ctx) => {
      await ctx.addInitScript(() => { try { localStorage.setItem('tc-seen', '1') } catch (e) {} })
      if (process.env.OFFLINE) await ctx.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, (r) => r.abort())
    },
  })
  const { app, frame, beat, slide, unslide, flow, step, panel, click, show, snap, wait, go } = v
  const key = async (k, n, gap = 160) => { for (let i = 0; i < n; i++) { await frame.press('#timeline-track', k); await wait(gap) } }

  // ═════ Act 1 · Problem ═════
  await slide('title', `<div class="k">Weather</div>
    <h1>Weather you can <em>see</em>.</h1>
    <div class="sub">One circle and one gradient: temperature × time of day.</div>`, 3500)
  await slide('problem', `<div class="k">2016 → 2026</div><h3>The same idea, rebuilt</h3>
    <div class="grid g3">
      <div class="tile"><div class="n">24 h</div><div class="d">forecast to drag through, hour by hour (2016: none)</div><div class="s">README · What's new</div></div>
      <div class="tile"><div class="n">7</div><div class="d">weather extremes to explore right now (2016: none)</div><div class="s">README · What's new</div></div>
      <div class="tile"><div class="n">0</div><div class="d">API keys or dependencies (2016: a key in the code, jQuery)</div><div class="s">README · What's new</div></div>
    </div><div class="fine">No usage figures yet: add GA4 numbers before this goes to stakeholders.</div>`, 6000)

  // ═════ Act 2 · The change (one flow) ═════
  await flow('Read the weather', 4)
  await step(1)
  await panel({ kick: 'Step 1', title: 'The colour is the forecast', body: 'The sky blends <b>temperature</b> and <b>time of day</b>. The circle is the sun or the moon.',
    cards: [{ big: '2', small: 'inputs', label: 'temperature × local time set every colour', src: 'README · intro' }] })
  await unslide()
  await beat('step1')
  await show(app.locator('#condition'), 1200)
  await show(app.locator('#temp'), 1400)
  await snap('step1')

  await step(2)
  await beat('step2')
  await panel({ kick: 'Step 2', title: 'Drag through the next 24 hours', body: 'Each bar of the <b>timeline</b> is an hour in its own colour. Drag it and the sky follows.',
    cards: [{ big: '24', small: 'hours', label: 'of forecast, hour by hour; hold for the next 7 days', src: "README · What's new" }] })
  const track = app.locator('#timeline-track')
  await v.hl(track)
  await v.move(track)
  await key('ArrowRight', 10)
  await v.cursorTo(1700, 300)
  await show(app.locator('#timeline-label'), 1300)
  await snap('step2')

  await step(3)
  await go(scene('code=73&temp=-4&hour=16&wind=25&name=Oslo'), { after: 400 }) // load before the line, so it never plays over a loading screen
  await beat('step3')
  await panel({ kick: 'Step 3', title: 'Weather drawn, not labelled', body: 'Rain, snow, fog, cloud, stars and thunder are <b>particles</b>, slanted by the wind.',
    cards: [{ big: '6', small: 'kinds', label: 'rain, snow, fog, cloud bands, stars and thunder', src: 'README · intro' }] })
  await wait(1600)
  await snap('step3-snow')
  await go(scene('code=95&temp=27&hour=21&wind=40&name=Bangkok'), { after: 1800 })
  await snap('step3-storm')

  await step(4)
  await go(scene('code=2&temp=24&hour=19.5&wind=8&name=Lisbon'), { after: 400 })
  await beat('step4')
  await panel({ kick: 'Step 4', title: 'Keep it on your desktop', body: '<b>Wallpaper</b> hides every control and leaves just the sky, for a desktop background.' })
  await click(app.locator('#btn-menu'), { after: 500 })
  await show(app.locator('#menu-wallpaper'), 900)
  await click(app.locator('#menu-wallpaper'), { after: 1800 })
  await v.cursorTo(1700, 950)
  await snap('step4')

  // ═════ Act 3 · Outcome ═════
  await slide('benefits', `<div class="k">What changes for you</div><h3>Read the weather in one look</h3>
    <div class="grid g3">
      <div class="tile"><div class="n">1</div><div class="d">sky that carries the forecast</div></div>
      <div class="tile"><div class="n">24 h</div><div class="d">to drag through, hour by hour</div></div>
      <div class="tile"><div class="n">0</div><div class="d">API keys or dependencies behind it</div></div>
    </div>`, 3500)
  await slide('close', `<div class="k">Try it</div><h1>See the weather.<br><em>huecast.app</em></h1>`, 3500)
  await v.finish()
})().catch((e) => { console.error(e); process.exit(1) })
