// Welle intro: storyboard (walkthrough-video skill).
//   Serve the repo:  python3 -m http.server 8123   (from the repo root)
//   Voice:           python3 -I <skill>/scripts/tts.py .   (or the Kokoro venv's python)
//   Dry run:         MODE=dry node record.cjs
//   Record:          <skill>/scripts/rec.sh .
// Branding is read from Welle itself (theme.auto.json). Runs Welle in #demo (built-in sample
// stations, generated sound), so it needs no network; D3_PATH serves d3 from a local copy.
const path = require('path')
const fs = require('fs')
const SKILL = [process.env.WALKTHROUGH_SKILL,
  (() => { try { return path.join(require('child_process').execSync('git rev-parse --show-toplevel', { cwd: __dirname, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(), '.claude/skills/walkthrough-video') } catch { return null } })(),
  path.join(require('os').homedir(), '.claude/skills/walkthrough-video')].find((p) => p && fs.existsSync(path.join(p, 'scripts/lib.cjs')))
if (!SKILL) throw new Error('walkthrough-video skill not found: set WALKTHROUGH_SKILL=<path to the skill folder>')
const { start } = require(path.join(SKILL, 'scripts/lib.cjs'))

;(async () => {
  const v = await start({
    dir: __dirname,
    appUrl: process.env.APP_URL || 'http://127.0.0.1:8123/#demo',
    ready: (app) => app.locator('#band'),
    title: 'Welle · world radio',
    foot: 'Figures: Welle README and AGENTS.md, Dec 2026. App: demo mode, sample stations.',
    setup: async (ctx) => {
      // Skip the first-visit tour, light theme
      await ctx.addInitScript(() => { try { localStorage.setItem('welle.toured', 'true'); localStorage.setItem('welle.deckSeen', 'true'); localStorage.setItem('welle.theme', '"light"') } catch (e) {} })
      if (process.env.D3_PATH) await ctx.route(/d3\.min\.js/, (r) => r.fulfill({ path: process.env.D3_PATH, contentType: 'application/javascript' }))
      if (process.env.OFFLINE) await ctx.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, (r) => /d3\.min\.js/.test(r.request().url()) ? r.fallback() : r.abort())
    },
  })
  const { app, frame, beat, slide, unslide, flow, step, panel, click, show, snap, wait } = v
  const key = async (k, n, gap = 220) => { for (let i = 0; i < n; i++) { await frame.press('#band', k); await wait(gap) } } // the scale takes the arrow keys

  // ═════ Act 1 · Problem ═════
  await slide('title', `<div class="k">World radio</div>
    <h1>The world's radio on <em>one dial</em>.</h1>
    <div class="sub">Thousands of live stations, tuned west to east across a map.</div>`, 3500)
  await slide('problem', `<div class="k">Today</div><h3>Too many stations for a list</h3>
    <div class="grid g3">
      <div class="tile"><div class="n">~8,000</div><div class="d">most-played live stations with a place on the map</div><div class="s">AGENTS.md · Stack and shape</div></div>
      <div class="tile"><div class="n">6</div><div class="d">ways to choose: genre, mood, era, topic, language, country</div><div class="s">Find stations screen</div></div>
      <div class="tile"><div class="n w">Menus</div><div class="d">what a catalogue of that size turns into</div><div class="s">AGENTS.md · What it is not</div></div>
    </div><div class="fine">No usage or research figures yet: add them before this goes to stakeholders.</div>`, 6000)

  // ═════ Act 2 · The change (one flow, so no flow-intro slide) ═════
  await flow('Wander the world', 4)
  await step(1)
  await panel({ kick: 'Step 1', title: 'Every station is a bar on one scale', body: 'Move the needle on the <b>tuning scale</b> and the map glides to the station it lands on.',
    cards: [{ big: '1', small: 'control', label: 'one tuning scale instead of menus', src: 'AGENTS.md · The project' }] })
  await unslide()
  await beat('step1')
  const band = app.locator('#band')
  await v.hl(band)
  await v.move(band)
  await key('ArrowRight', 6)
  await wait(700)
  await v.cursorTo(1700, 950)
  await show(app.locator('#name'), 1400)
  await snap('step1')

  await step(2)
  await beat('step2')
  await panel({ kick: 'Step 2', title: 'Or follow a tag', body: '<b>Tags</b> swaps the map for a graph of genres, moods and eras, joined where they share stations.' })
  const tags = app.getByRole('button', { name: 'Tags', exact: true })
  await click(tags, { after: 2400 })
  await v.cursorTo(1700, 950)
  await snap('step2')
  await click(app.getByRole('button', { name: 'Map', exact: true }), { after: 900 })

  await step(3)
  await beat('step3')
  await panel({ kick: 'Step 3', title: 'Filter, then tune', body: 'Open <b>Find stations</b>, pick a genre, and the scale holds only those stations.',
    cards: [{ big: '6', small: 'filters', label: 'genre, mood, era, topic, language and country', src: 'Find stations screen' }] })
  await click(app.locator('#pull'), { after: 700 })
  await click(app.getByRole('button', { name: /Genre: any/ }), { after: 600 })
  await click(app.getByRole('button', { name: /^Jazz/ }), { fast: true, after: 400 })
  const tune = app.getByRole('button', { name: /^Tune \d+ stations/ })
  await show(tune, 900)
  await click(tune, { after: 1300 })
  await v.cursorTo(1700, 950)
  await show(app.locator('#scope'), 1500) // the filter chip under the scale
  await snap('step3')

  await step(4)
  await beat('step4')
  await panel({ kick: 'Step 4', title: 'Yours, without an account', body: '<b>⊕</b> adds the station to My stations. It stays in this browser; sync between devices is optional and encrypted.',
    cards: [{ big: '0', small: 'accounts', label: 'no logins and no ads: personal state lives in the browser', src: 'AGENTS.md · The project' }] })
  const save = app.locator('#saveBtn')
  await click(save, { after: 300 })
  await v.cursorTo(1700, 950)
  await show(app.locator('#toast'), 1600)
  await snap('step4')

  // ═════ Act 3 · Outcome ═════
  await slide('benefits', `<div class="k">What changes for the listener</div><h3>Wander by place, tag or genre</h3>
    <div class="grid g3">
      <div class="tile"><div class="n">1</div><div class="d">dial for thousands of stations</div></div>
      <div class="tile"><div class="n">6</div><div class="d">filters, then one tap to tune</div></div>
      <div class="tile"><div class="n">0</div><div class="d">accounts or ads</div></div>
    </div>`, 3500)
  await slide('close', `<div class="k">Try it</div><h1>Wander the world's radio.<br><em>Tell us where you ended up.</em></h1>
    <div class="sub">welle-radio.netlify.app</div>`, 3500)
  await v.finish()
})().catch((e) => { console.error(e); process.exit(1) })
