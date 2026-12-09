---
name: ui-micro-interaction
description: >-
  Make short, silent, loopable clips of a single UI interaction (a cursor hovers a chart, opens a menu,
  picks an option, types into a field, a state resolves) shown in an app window on a gradient stage, and
  export them as MP4 and GIF. The UI is rebuilt in one HTML scene driven by a deterministic timeline and
  rendered frame by frame. Use when asked for a micro-interaction, a feature GIF, a changelog or launch
  clip, "a little video of the cursor doing X", or a demo of one pattern or component.
---

# UI micro-interaction

![UI micro-interaction](cover.webp)

A clip of 5–9 seconds that shows one thing a product does: the cursor glides in, does one action, the UI
answers, the cursor leaves and the clip loops. It has no sound and no narration, and it reads at GIF size
in a README, a changelog entry, a tweet or a landing-page block. For a narrated walkthrough or a longer
hero film, use another skill.

The worked examples are in `examples/`. Open one in a browser and it plays. Render it to see the pipeline
end to end:

- `tool-approval.html`: the Tool Approval pattern from ai-patterns. Open the "Always allow" scope menu,
  pick "this project", and the card collapses to a resolved row. Light UI, 7 s.
- `gawatch-mark-change.html`: GA Watch's "Visits over time" chart. Scrub to a spike, click it, type a
  label, and click Add. A flag drops in. Dark UI, 8.6 s.

## What makes it work

1. **One verb per clip.** Write it as a sentence first ("pick a scope for always-allow", "mark a change
   on the spike"). If it needs "and then", make two clips.
2. **Rebuild the UI from its source.** Read the component and its CSS in the repo, then recreate them
   with the same tokens, copy, radii, icons and state logic. Don't screen-record. Running the app is
   optional: the source is enough, and the data stays yours to choose (pick numbers that make the
   point, like an obvious spike to click).
3. **Derive state the way the component does.** Don't hand-write a hover timetable when the real
   component computes state from the pointer. Hit-test the cursor against measured rects every frame
   (`inPlot → hover index`, `hover ?? picked ?? last`), so the readout, guide line and dot behave like
   the product.
4. **Everything is a function of time.** The scene exposes `window.seek(ms)` and `window.DURATION`. It
   uses no CSS transitions, `setTimeout`, or animations that run on their own. That makes rendering
   frame-exact and lets the HTML preview loop by itself.
5. **The loop is seamless.** The cursor leaves to where it came in, every state eases back, and the
   first and last frames are pixel-identical (`encode.sh` checks this).

## The stage

- **Canvas** is 1600×900, a full-bleed gradient in one hue family. Take it from the product's accent
  (indigo to violet for a neutral UI, violet to magenta for GA Watch's accent gradient), plus one or two
  soft radial highlights.
- **Window** is about 62% of the canvas width, centred slightly above the middle, with radius 14, a
  hairline ring (`0 0 0 1px rgba(255,255,255,.12)`) and a deep soft shadow. Give it a minimal title bar
  with three dots and a short label.
- **Scale up the UI.** Lay the content out at the product's real px, then `transform: scale(1.3–1.5)`
  on a fixed-size inner box. The product's 12–13 px text must read in a 1000 px GIF.
- **Caption** is one line under the window: **Feature name** · product name, white at 78%.
- **Cursor** is a white SVG arrow with a black 1.6 px stroke and a soft drop shadow, about 30×40.
  Press = scale 0.88 for 140 ms, plus a fading ripple at the tip.
- **Camera:** an optional push-in of 1.06–1.07× toward the focus area during the key moment, eased back
  before the cursor leaves. Put the cursor inside the camera layer so their coordinates agree.

## Workflow

Keep a task list: brief, scene, check frames, render, deliver.

1. **Brief.** Settle the verb, the product, which screen, and the output (MP4 always, plus a GIF if
   it goes on GitHub or social media). If the user only names a project, pick the pattern or feature that
   shows best as a single gesture, and say which one you picked.
2. **Read the source.** Find the component, its states and its copy, and the CSS for those classes
   (pull the rules from the big stylesheet with a small regex script rather than reading all of it). Note
   any context overrides (`.detail .panel`, a theme), since those are what the user actually sees.
3. **Build the scene.** Copy the example closest to the target (light or dark) and replace its middle:
   - Keep every element in the layout and fade it with `opacity`. Animate height on a `.wrap`
     (`overflow:hidden`) whose natural height you measure at start-up, so nothing jumps.
   - **Measure targets once, at start-up**, with the camera at identity: `rectOf(el)` in stage
     coordinates. Measure anything that only exists in an open state (a form's Add button) while
     temporarily opening it.
   - Put the cursor path as keyframes `{t, x, y}` aimed at measured rects. Ease with `easeInOutCubic`
     and add a slight arc, never a straight line.
   - Typing is `label.slice(0, n)`, with a caret that blinks when idle and stays solid while typing.
4. **Check key frames before rendering everything.** Run
   `bash scripts/sheet.sh scene.html 0,1200,2700,3200,4300,6000 sheet.png` and look at it. Check that:
   the cursor tip sits on each target; menus and labels don't wrap or clip (widen a menu rather than
   let it wrap); the readout matches the hovered day; nothing moves that shouldn't.
5. **Render and encode.**
   `python3 scripts/render.py scene.html frames 60`, then `bash scripts/encode.sh frames out/name`.
   Set `CHROME=/usr/bin/google-chrome` if Playwright's own Chromium isn't installed.
6. **Deliver** the MP4, the GIF and the scene HTML (so copy and timing can be changed), with one line
   on what the clip shows. Offer one sibling clip from the same product.

## Timing

| Beat | Duration |
| --- | --- |
| Opening still, before the cursor appears | 300 ms |
| Cursor move | 500–900 ms (longer for long distances) |
| Scrub across a chart | 1.2–1.6 s, slow enough to see the readout change |
| Settle before a click | 250–400 ms |
| Hover fade, menu open | 120–150 ms, with a 4 px rise |
| Collapse, expand, a form opening | 240–320 ms |
| Flag or badge pop | 380 ms with overshoot (`backOut`) |
| Typing | 50–60 ms per character, as one smooth `seg()` |
| Hold the payoff | ≥ 1 s |
| Cursor exit, then reset fade | ~1 s, then 450 ms |

Keep the cursor still while it types. If it drifts through a chart, the hover readout flickers.

## Pitfalls seen so far

- **Clip-path reveals cut off children that overhang**, such as a flag sitting at `top:-8px`. Inset
  the clip with negative margins (`inset(-24px -24px X% -24px)`).
- **A real click on an element whose layout then collapses** leaves the cursor over empty space. That
  is correct, so leave it, but time the ripple so it fades before the next thing moves in under it.
- **GIF size.** 30 fps at 1200 px with sierra dithering came out at 9 MB for 7 s. `encode.sh` uses
  24 fps, 1000 px, 128 colours and bayer dithering, which gives 2–3 MB.
- **Fonts.** Use the product's font if it's installed. Otherwise use Inter, and say so. Wait on
  `document.fonts.ready` before the first frame (render.py does).
- **Can't install packages?** Then you can't run the app. That's fine: rebuild the scene from the
  source and say in one line that it's a rebuild.

## Files

- `scripts/render.py`: frame-by-frame render through `seek(ms)`, for all frames or a list of times.
- `scripts/sheet.sh`: a labelled contact sheet of chosen moments.
- `scripts/encode.sh`: MP4 (H.264, CRF 18, veryfast) plus a GIF, and the loop check.
- `examples/*.html` and `*.mp4`: the two worked scenes and their renders.
