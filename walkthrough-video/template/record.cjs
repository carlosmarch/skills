// Storyboard for one walkthrough video. Copy this folder to <videos-dir>/<slug>-video/ and edit.
//   Dry run (screenshots):  MODE=dry node record.cjs
//   Record:                 <skill>/scripts/rec.sh .
// Every beat('id') / slide('id', ...) needs a line with the same id in voice/script.json.
// Kept as .cjs on purpose: it runs as CommonJS even in repos with "type": "module".
const path = require('path')
const fs = require('fs')
// Finds the skill: $WALKTHROUGH_SKILL, else <repo>/.claude/skills/walkthrough-video, else ~/.claude/skills/walkthrough-video
const SKILL = [process.env.WALKTHROUGH_SKILL,
  (() => { try { return path.join(require('child_process').execSync('git rev-parse --show-toplevel', { cwd: __dirname, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(), '.claude/skills/walkthrough-video') } catch { return null } })(),
  path.join(require('os').homedir(), '.claude/skills/walkthrough-video')].find((p) => p && fs.existsSync(path.join(p, 'scripts/lib.cjs')))
if (!SKILL) throw new Error('walkthrough-video skill not found: set WALKTHROUGH_SKILL=<path to the skill folder>')
const { start } = require(path.join(SKILL, 'scripts/lib.cjs'))

;(async () => {
  const v = await start({
    dir: __dirname,
    appUrl: process.env.APP_URL || 'http://localhost:3000/', // dev server, preview or staging URL
    ready: (app) => app.getByRole('button', { name: /<a button on the start screen>/i }).first(),
    appCss: '', // hide dev-only UI in the app, e.g. '.debug-badge,.cookie-banner{display:none!important}'
    // theme: 'auto' (default: read from the app, cached in theme.auto.json) | 'auto-light' | 'default' | 'ember' | 'light'
    //        | { extends: 'auto', accent: '#…' }  (a theme.json in this folder wins, see STYLE.md §2)
    // pace: 0.85,                              // quicker still (or PACE=0.85); captions: 'auto' | 'on' | 'off'
    // storageState: 'auth.json',               // for apps behind a login (cookies saved by Playwright)
    // login: async (page, url) => { … },       // or sign in once before the video starts
    // setup: async (ctx) => { … },            // before load: ctx.route() for offline assets or fixed API data, ctx.addInitScript() to seed localStorage
    title: 'Feature walkthrough',
    foot: 'Figures: <source, date>. App: prototype, mock data.',
  })
  const { app, beat, slide, unslide, flow, step, panel, click, show, snap, sleep } = v

  // ═════ Act 1 · Problem ═════
  // Hook: the change in one line, and why the audience should care
  await slide('title', `<div class="k">Product area · proposal</div>
    <h1>The change in <em>one line</em>.</h1>
    <div class="sub">Why it matters to the people watching, in one sentence.</div>`, 4000)
  // Problem + data: 3–4 sourced figures that prove what hurts today
  await slide('problem', `<div class="k">Today</div><h3>What hurts, in one line</h3>
    <div class="grid g3">
      <div class="tile"><div class="n">00%</div><div class="d">what the figure means</div><div class="s">Source</div></div>
      <div class="tile"><div class="n">0,000</div><div class="d">what the figure means</div><div class="s">Source</div></div>
      <div class="tile"><div class="n w">0</div><div class="d">what the figure means</div><div class="s">Source</div></div>
    </div>`, 8000)

  // ═════ Act 2 · The change, step by step ═════
  // Flow intro: only when there are two or more flows; with one, go straight to the app
  await slide('flow1', `<span class="flowtag">Flow 1</span><h1 style="margin-top:34px">Start from <em>…</em></h1>
    <div class="sub">One sentence on this entry point.</div>`, 3000)
  await flow('Flow 1 · Start from …', 3) // label + number of progress segments
  await step(1)
  // Panel title = the benefit, not the UI label. One UI change + one figure per step.
  await panel({ kick: 'Step 1', title: 'The benefit of this change', body: 'What changed on screen. <b>Bold</b> the control.',
    cards: [{ big: '00%', small: 'of 0,000', label: 'the figure that justifies this change', src: 'Source' }] })
  await unslide()
  await beat('step1')
  await click(app.getByRole('button', { name: /<entry point>/i }).first(), { after: 800 })
  await show(app.getByRole('heading', { name: /<what changed>/i }), 1800) // highlight exactly what changed
  await snap('step1')

  await step(2)
  await beat('step2')
  // Before vs after reads well as two bars (or toggle the old behaviour in the app)
  await panel({ kick: 'Step 2', title: 'Less noise, same answers', body: 'What the second change does.',
    cards: [{ cmp: [{ t: 'Before', v: 100, show: '+000' }, { t: 'After', v: 40, show: '+00' }], note: 'One line of context.', src: 'Source' }] })
  await show(app.locator('<.the-changed-element>').first(), 2000)
  await snap('step2')

  // Highlight patterns, see STYLE.md §6:
  //   Walk the eye:  await show(fieldLabel, 1200); await show(newButton, 1200)
  //   Type:          await v.type(field, 'A new name'); await v.wait(300)
  //                  await show(resultRowItProduced, 1600)
  //   Quote card:    cards: [{ quote: 'The user\'s own words.', note: 'What it means now.', src: 'Call, date · mm:ss' }]
  //   Confirm:       await show(confirmBtn, 1000); await click(confirmBtn, { after: 300 }); await show(app.getByRole('status').first(), 1500)
  //   End state:     await show(app.locator('tr', { hasText: 'New thing' }).first(), 2000)
  //   Park cursor:   await v.cursorTo(1700, 950)   // while results load
  //   New screen:    await v.go('?demo&state=2')   // move the app to another URL (appCss is kept); do it before beat() so the line never plays over a loading screen

  // ═════ Act 3 · Outcome ═════
  await step(3)
  await beat('outcome')
  await panel({ kick: 'Outcome', title: 'What the user gets', body: 'The end state on screen proves it.',
    cards: [{ big: '0', label: 'the outcome figure', src: 'Source' }] })
  await v.wait(1000)
  await snap('outcome')

  // Optional: a real example, before vs after (bar classes: before / after / neutral)
  // await slide('example', `<div class="k">A real example</div><h3>One case, before and after</h3>
  //   <div class="vbar">
  //     <div class="row"><span>Before</span><div class="bar"><div class="fill before" data-w="100"></div></div><span class="v">0,000</span></div>
  //     <div class="row"><span>After</span><div class="bar"><div class="fill after" data-w="40"></div></div><span class="v">000</span></div>
  //   </div><div class="fine">Source, date</div>`, 6000)

  await slide('benefits', `<div class="k">Why it matters</div><h3>What changes for the user</h3>
    <div class="grid g3">
      <div class="tile"><div class="n">1</div><div class="d">benefit one</div></div>
      <div class="tile"><div class="n">0</div><div class="d">benefit two</div></div>
      <div class="tile"><div class="n">+00%</div><div class="d">benefit three</div></div>
    </div>`, 5000)

  // Optional: today's baseline per metric, measured again after release
  // await slide('metrics', `<div class="k">How we'll know</div><h3>Today's baseline</h3>
  //   <div class="rows">
  //     <div class="r h"><span>Metric</span><span>Today</span><span>After release</span><span>Source</span></div>
  //     <div class="r"><span>Metric one</span><span class="now">00%</span><span class="exp">Measured</span><span class="src">Source</span></div>
  //   </div>`, 6000)

  // Close: takeaway + the ask (decision, feedback, by when)
  await slide('close', `<div class="k">Proposal</div><h1>The takeaway.<br><em>The ask.</em></h1>
    <div class="sub">What we need, from whom, by when.</div>`, 4000)
  await v.finish()
})().catch((e) => { console.error(e); process.exit(1) })
