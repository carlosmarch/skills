---
name: walkthrough-video
description: Make a short narrated video (1080p MP4, about a minute) that quickly tells stakeholders a product story - the problem, the data behind it, the UI changes step by step in the live app or prototype, and the outcome. A data panel next to the app ties each UI change to a sourced figure, with slides for the problem and outcome, branding read from the app itself, an offline voiceover and captions. Use when someone wants to inform or convince stakeholders about a feature or UI change, asks for a demo, walkthrough, explainer or proposal video of a branch or web app, wants to show the value of UI changes with data, or wants an existing walkthrough video re-recorded after UI changes.
---

# Walkthrough video

> **Hard rule: every video is baked with context, data and outcome.** Never a bare feature tour.
> 1. **Context**: what hurts today, and for whom.
> 2. **Data**: sourced, real figures that prove it (and, per UI change, the figure that justifies it). Gather them from the sources the requester names for *this* video; the skill ships with none.
> 3. **Outcome**: what changes for the user, and the ask (decision, feedback, by when).
> If the brief has no data source or no outcome, ask for them before storyboarding. Don't record without all three.

**Goal:** stakeholders understand, in a few minutes, *what problem we're solving, what the data says, what changed in the UI, and what the outcome is*. It's a story, not a feature tour: every scene answers "so what?". Each UI change on screen is paired with the figure that justifies it.

The look is defined in `STYLE.md` and branded **from the app itself**: on the first run, `theme: 'auto'` (the default) reads the app's colours, font, name and icon and saves them to `<video>/theme.auto.json`. There are three layers:
- **Data panel (left, 480px):** flow label and progress, step title, one or two sentences, and one data card (a big number, two comparison bars or a quote) with its source.
- **App (right, 1440×1080):** the real web app (local dev server, preview or staging URL), driven by Playwright, with a drawn cursor, click ripples and an accent highlight box on the exact control that changed.
- **Slides (full screen):** title, the problem with data, a flow intro, results, close.

**Read these before you storyboard:**
- `STYLE.md`: the visual spec (layout, theme tokens, type scale, panel cards, slide types, cursor and highlight choreography, timing). Every video follows it; only the theme changes per product.
- `DATA.md`: where figures may come from, the figures sheet, how to pair a figure with a UI change, checking claims, names, saying numbers.
- `template/`: the starter storyboard already follows the context → data → change → outcome arc, with every slide type and the highlight patterns.

In the commands below, `<skill>` is this skill's folder (e.g. `.claude/skills/walkthrough-video` in a repo, or `~/.claude/skills/walkthrough-video`), and `<video>` is the video's folder (by default `docs/<slug>-video/` in the repo; use whatever the repo uses for docs, or any folder outside a repo). Storyboards find the skill on their own, or through `WALKTHROUGH_SKILL=<path>`.

| File | What it does |
|---|---|
| `scripts/lib.cjs` | `start()` returns helpers: `slide`, `panel`, `flow`, `step`, `beat`, `click`, `type`, `show`, `hl`, `snap`, `finish`… |
| `scripts/host.html` | The 1920×1080 page: panel, app iframe, slides, cursor, captions. All styling lives here, coloured by CSS variables from the theme. |
| `scripts/brand.cjs` | Brand detection for `theme: 'auto'`: CSS variables (light and dark), painted colours, theme-color, font, name, icon. |
| `themes/*.json` | Fallback presets: `default` (slate + blue), `ember` (plum + coral), `light`. |
| `scripts/rec.sh <video> [x11\|playwright]` | Records `raw.mp4` + `beats.json`. |
| `scripts/setup-tts.sh`, `scripts/tts.py <video>` | Voice from `voice/script.json` with Kokoro; without it, the video gets captions. |
| `scripts/mix.py <video> [out.mp4]` | Places each narration line at its logged time, normalises, fades. |
| `template/` | Starter `record.cjs` (storyboard), `voice/script.json`, `figures.md` (figures sheet), `.gitignore`. |
| `examples/` | Two finished storyboards: `welle` (a map radio, offline via its sample mode, d3 served locally) and `huecast` (a weather app, screens changed with `go()`). |

**Needs:** Node with Playwright and a Chromium, ffmpeg/ffprobe, Python 3; Xvfb on Linux for the sharpest recording; Kokoro (`scripts/setup-tts.sh`, ~120 MB, once) for the voice, else captions; the app reachable at a URL.

## 1. Agree the brief first

Ask (only what isn't already clear):
1. **The story in one sentence**: the problem, and the outcome we want stakeholders to take away (and any decision or feedback we're asking for).
2. **App and feature**: the URL (local dev server, preview or staging) and branch if any, which UI changes to show, in which flows, from which entry point, to which end state. Whether it needs a login.
3. **Data**: where the figures come from (an analytics dashboard, a product-metrics query, a research report or interview recording, a chat thread, a spreadsheet). Read the source yourself; don't take numbers from memory.
4. **Audience**: internal team, stakeholders or clients. This decides the vocabulary (no internal jargon or ticket keys for stakeholders) and whether client and colleague names can appear.
5. **Look**: don't ask. The brand is read from the app on the first run; check it in the first dry-run shot (STYLE.md §2) and only ask if it's clearly off or the requester wants a different look.
6. **Voice**: language and voice (default US English `af_heart`). Videos are always narrated; when no voice engine can run, they get captions instead (§5).

## 2. Data rules (learned the hard way, apply them every time)

Full rules in `DATA.md`. Fill `template/figures.md` (one row per figure, checked against its source) before writing the storyboard. In short:

- **Panels and slides only show sourced, real-world data**, each card with a `src` line (e.g. `Usage analysis, <month year>`, `User interview, <date> · mm:ss`). The app's mock or seed data may appear on screen, but **never quote, compare or chart mock numbers in panels, slides or narration**. Mock data is small and biases the story.
- **No projections or "expected" values** unless the requester explicitly asks. Show today's baseline and its source instead.
- **Check every figure against its source** before recording, and report which ones aren't in the source the user named. Watch for overclaims in narration ("never", "ever", "all") that the data doesn't support.
- **Names:** customer names (e.g. a real account used as an example) are fine internally. Flag them before anything goes to wider stakeholders or clients. App lists can show real colleague names and emails, so mention it.
- If the app shows something that contradicts the story (a count that disagrees with the results, an unexpected state), **fix it or flag it**. Don't narrate around it.

## 3. Map the UI

If the app runs locally, start its dev server **in the background with the maximum timeout** (whatever the repo uses: `npm run dev`, `pnpm dev`, `rails s`…; `run_in_background`, `timeout: 7200000`). It is killed after 2 hours, so `curl` the URL before every run and restart it if needed. A preview or staging URL works too.

**Apps behind a login:** pass `storageState: 'auth.json'` (cookies saved once with Playwright) or a `login: async (page, url) => {…}` hook to `start()`. Keep credentials out of the storyboard (use env vars) and `auth.json` out of git (the template's `.gitignore` does this). The host page is served from the app's own origin, so the app's cookies work in the frame, and `X-Frame-Options` / CSP `frame-ancestors` are stripped so pages that refuse framing still load.

**No network, flaky APIs or a first-run tour:** pass `setup: async (ctx) => {…}` to `start()`. It runs before anything loads: `ctx.route()` serves CDN scripts from a local copy (e.g. `/opt/npm-tools/node_modules/d3/dist/d3.min.js`), pins API data or aborts trackers, and `ctx.addInitScript()` seeds `localStorage` (tour seen, theme). Prefer the app's own demo or sample mode if it has one, and say so in the panel footer.

**Changing screens by URL** (demo states, deep links): `await v.go('?demo&…')` loads it in the app frame and waits for `ready`; `appCss` stays applied. Call it before the step's `beat()`, so the narration never plays over a loading screen.

Take headless screenshots of each screen in the flow (a throwaway Playwright script) to learn the labels and selectors. Prefer `getByRole` / `getByText` / `getByLabel`; fall back to stable classes or `data-testid`. Dropdowns, menus and date pickers from component libraries often render their overlay at the end of `<body>`, outside the component: open with a click, find the option by role (`option`, `menuitem`) or the library's overlay class, click it, close with Escape.

## 4. Storyboard and narration

```bash
cp -r <skill>/template <video>
```

Write the story before the script. Lay it out as an arc, then map each scene to `record.cjs` (the template already follows it):

| Act | Scene | Purpose | In `record.cjs` | Time |
|---|---|---|---|---|
| 1. Problem | Hook | The change in one line, and why it matters to the audience | `slide('title', …)` | ~4 s |
| | Problem + data | What hurts today, proven with 3 sourced figures | `slide('problem', …)` with tiles (`.grid.g3 > .tile > .n/.d/.s`) | ~8 s |
| 2. The change | One flow per entry point | Each step shows **one UI change**: highlight it, say what changed, and put the figure that justifies it in the panel | `flow(label, n)` → per step `step(i)`, `beat(id)`, `panel({...})`, app actions, `show(locator)`. A `slide('flow1', …)` intro only when there are two or more flows | 20–45 s per flow |
| 3. Outcome | Result in the app | The end state that proves it worked (e.g. results with no noise) | `beat` + `panel` on the final screen | ~6 s |
| | Outcome + evidence | Optional real-world example or before/after (bars: `.vbar .row` with `.fill.before/.after/.neutral[data-w]`), then the benefits | `slide('example', …)`, `slide('benefits', …)` | ~5–10 s |
| | Close | The takeaway, and the ask (decision, feedback, by when) | `slide('close', …)` | ~4 s |

Guidelines:
- **Aim for 60–90 seconds.** Over 2 minutes, cut steps or flows: one strong flow beats three thin ones. The narration sets the pace, so cut words before you cut waits. For a quicker cut of the same storyboard, `pace: 0.85` (or `PACE=0.85`) shortens every wait the storyboard makes.
- **One idea per step.** A step shows one UI change and one figure. If a step needs two figures, split it into two beats (two panels).
- **Highlight the change, not the screen.** Use `show(locator, 1200–2000)` on the exact control, row, hint or count that changed, while the narration names it. Walk the eye in reading order (label → field → result). See `STYLE.md` §6 for typing, confirm and toast patterns.
- **Before vs after.** Where you can, show the old behaviour or the noise it removed, as a toggle in the app (e.g. turn a filter off and on) or as two bars in the panel.
- **The panel answers "so what?"**: its title is the benefit ("Created in one step, typed once"), not the UI label ("Step 2").
- **End on the outcome and the ask**, not on the last click.

Write `voice/script.json`: one entry per `beat`/`slide` id, in order. Write for the ear:
- **at most 20 words per line** (about 7 seconds), short sentences, numbers spelled out ("twelve point four percent", "about three thousand");
- describe what's on screen as it happens;
- one idea per line;
- stakeholder language: say what it means for the user or the business, not how it's built.

Lines play one after another. The next `beat()` waits until the previous line ends, so long lines stretch the video rather than overlap.

## 5. Voice and captions

Every video is narrated with **Kokoro**, a natural voice that runs offline (`voice/engine.json` records what was used). If Kokoro can't be set up where you are (no network for its one-time ~120 MB download), the video carries the script as **captions** instead, with no audio: never ship a robotic voice. (`ENGINE=flite` uses ffmpeg's built-in flite voice for a rough timing pass only.)

```bash
<skill>/scripts/setup-tts.sh                                                     # once, if the network allows
~/.cache/kokoro/venv/bin/python -I <skill>/scripts/tts.py <video>               # Kokoro
python3 -I <skill>/scripts/tts.py <video>                                         # without Kokoro: marks the video for captions
python3 -I <skill>/scripts/tts.py <video> step2 close                             # only changed lines
```

**Captions** come from `voice/script.json`, timed to each line, in the brand's font: in the data panel during app scenes (never over the app) and bottom centre on slides. `captions: 'auto'` (default) turns them on whenever the voice isn't Kokoro; force with `captions: 'on' | 'off'` or `CAPTIONS=on`. Lines without audio are timed by reading speed, so a captioned cut keeps the same pace.

Kokoro runs locally, so the script isn't sent to an online voice service. `voice/lexicon.json` respells names for the voice only (`{"Welle": "Vella"}`). Options: `SPEED` (default 1.1), `VOICE` (`af_heart`, `am_michael`, `bf_emma`…), Kokoro languages with `LANG_CODE` and a matching voice (Spanish `LANG_CODE=es VOICE=ef_dora`, French `LANG_CODE=fr-fr VOICE=ff_siwis`). You can't listen to the result: tell the user which engine was used and to play it through, especially long numbers. When it fell back to captions, say so and give the two commands to voice it on their machine (setup-tts.sh, then tts.py, rec.sh and mix.py again).

## 6. Dry run, record, mix

```bash
cd <video> && MODE=dry node record.cjs      # screenshots in shots/, check every one
<skill>/scripts/rec.sh <video>              # x11 on Linux (Xvfb + ffmpeg), else playwright
python3 -I <skill>/scripts/mix.py <video> <video>/<name>.mp4
```

- **Dry run first, always.** It takes the same time as a real run, but catches selector changes and lets you read every panel against the app.
- **x11 mode** (cloud sessions, Linux with Xvfb) is sharp and real-time. **playwright mode** works on macOS/Windows without Xvfb, with a slightly softer image.
- `record.cjs` stays `.cjs` so it runs as CommonJS even in repos with `"type": "module"`. It needs `playwright` resolvable from the video folder (the repo's own, or a global install with `NODE_PATH`). `lib.cjs` uses `/opt/pw-browsers/chromium` when it exists, because the repo's Playwright version may not find a browser.
- A run takes as long as the video. Run long commands in the background and wait for the notification instead of chaining sleeps.

## 7. Verify, then deliver

- Check the brand in the first app frame: accent, panel colour, font and wordmark should read as the product's. If detection picked the wrong accent or background, override just that key in `<video>/theme.json` (`{ "extends": "auto", "accent": "#…" }`).
- Grab frames at several narration start times (`beats.json` has each line's `ms`) and check that the panel matches what's on screen: `ffmpeg -ss <t> -i out.mp4 -frames:v 1 f.png`.
- Check the counts in the app agree with each other (e.g. a footer total vs the results), and that the end state is right.
- Send the MP4 to the user.
- If the video lives in a repo, commit `<video>/` (the storyboard, `theme.json`, `voice/script.json`, `voice/durations.json`, the final MP4; the `.gitignore` keeps working files and `auth.json` out), following the repo's branch and commit conventions. Large MP4s may belong in Git LFS or outside the repo: ask if unsure. If the user wants a shareable link, open a **draft** PR marked "do not merge".
- In the reply, list what each step shows, which figures came from where, and anything to check before sharing (names, figures not in the named source, audio not listened to).

## Re-recording after UI changes

Pull the branch, restart the dev server (or check the URL), run `MODE=dry node record.cjs` and look at the screenshots. Fix selectors or panel text, and regenerate only the narration lines that changed. Then record and mix again.
