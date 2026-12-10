---
name: ui-micro-interaction
description: >-
  Make short, silent, loopable clips of a single UI interaction (a cursor hovers a chart, opens a menu,
  picks an option, types into a field, a state resolves), shown as one isolated piece of the UI on a
  quiet stage designed for each product, and export them as MP4 and GIF. The UI is rebuilt in one HTML scene driven by a deterministic timeline and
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
- `welle-*.html` (with `welle.css` and `welle.js`): one set in the isolated-piece taste, four pieces of
  a minimal web radio on pastel stages: drag the tuning scale, save a station, long-press for the menu
  and share, lock and browse. It shows how a set shares one stylesheet and helper script; its colours
  and sizes are Welle's and belong to it alone.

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

The taste is an **isolated piece**: one bit of the product's UI floating alone on a quiet stage, with
nothing around it that the gesture doesn't need. It's the look of Lattice's AI feature shots. No app
window, no title bar, no caption, and no words except the UI's own; the page around the clip says what
it is. Hold to the taste and design every request anew from the product in front of you. The examples
show one way to do it, not a template: don't reuse their colours, sizes or layouts.

What stays the same from clip to clip:

- **One piece, whole and centred, with air on every side.** Nothing bleeds off the frame. The piece
  takes roughly half the canvas: smaller for a single button, larger for a panel.
- **Simplified down to the verb.** Keep only what the action touches, plus one signature element of
  the product so it's recognisable at a glance. Drop headers, nav, lists and settings. Add a second
  layer only when the verb opens one (a menu, a popover, a toast), overlapping the piece without
  covering what it acts on.
- **A stage that recedes.** A soft full-bleed gradient, lighter and less saturated than the UI, with
  a gentle highlight. The product's accent stays in the UI and never colours the stage.
- **The piece lifts off it.** The product's own surface, corner radius and type, written about 1.5×
  its real px so small text still reads in a 1000 px GIF. Give it one deep, soft shadow tinted by the
  stage, and optionally a thin translucent rim.
- **A calm cursor.** A white arrow with a dark stroke and a soft shadow. A press scales it down
  briefly, with a fading ripple at the tip in the product's accent. A long press keeps it down.
- **An optional push-in** of about 5% toward the moment that matters, eased back before the cursor
  leaves. Keep the cursor inside the camera layer so their coordinates agree.

What changes with every request, decided from the product and the verb:

- **The stage palette.** Take it from the product's world: its brand's secondary colours, the mood of
  its marketing site, light or dark. In a set, give each clip its own variation so the set reads as a
  family, not as copies.
- **The piece and its framing.** A card, a toolbar, one control, a chart, a menu over the row it opens
  from. Pick the smallest piece that tells the verb, and its proportions, scale and position on the
  canvas.
- **The surfaces.** Match the product's own: its radius, border, shadow and density, dark or light,
  rather than a house look.
- **Motion and pacing.** Match the product's feel: snappy for a tool, softer for something calm.

**Window mode** is for when the user asks for the app in context: the window is ~62% of the canvas,
radius 14, a hairline ring, a minimal title bar with three dots, the UI scaled 1.3–1.5× inside, and a
one-line caption under it (**Feature name** · product). The two older examples use window mode.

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
   The scripts use Python Playwright (`pip install playwright`). If its own Chromium isn't installed,
   point `CHROME` at any Chromium or Chrome binary instead of downloading one.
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

- **Isolated pieces still need a product to recognise.** Keep one signature element in every clip
  (in the Welle set, the orange needle and the status light), even when the verb is elsewhere.
- **The first frame can differ from the last by a few anti-aliased pixels** when a property ends at a
  float hair from its start value (`scale(1.0000000000000002)`). Invisible in the loop; clamp the
  value if the loop check must pass exactly.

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
