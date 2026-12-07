---
name: ui-demo
description: >-
  Make marketing-ready UI demos of a web product: still images for a landing page, feature grid, launch
  post or social card that show its core features through a simplified, rebuilt version of the real
  interface (floating cards, a cropped window with an overlapping panel, a zoomed-in control), not raw
  screenshots. Lifts tokens, fonts, icons and intricate visuals from the running app, composes each shot in
  HTML and renders crisp 2× PNGs. Use when asked for product shots, feature illustrations, hero images,
  "UI like Stripe/Linear marketing", mockups of the app for the website, or images for the landing page blocks.
---

# UI demo

![UI demo](cover.webp)

A set of 3–6 still images, one per core feature, that look like the product but say one thing each, at a
glance, at thumbnail size. They're the pictures beside the copy on a landing page ("Who's on now", "What
changed"), not documentation.

The look is the one Stripe, Linear, Dovetail and FullStory use: the real interface, rebuilt and
simplified, placed on a quiet branded stage, with one layer lifted towards the viewer. The GA Watch set
in `examples/gawatch/` is the worked example; open `demo.html` beside this file while you work.

## What makes it work

Treat these as the brief unless the user says otherwise.

1. **One feature per shot.** Write the feature as a short sentence first ("every site on one screen",
   "what changed, and why"). Everything in the shot either says that sentence or goes.
2. **Rebuild, don't screenshot.** Recreate the UI in HTML with the product's own tokens, font, icons and
   copy. Text stays sharp at any size, the data is yours to choose, and nothing private leaks.
   Lift only what is too intricate to rebuild honestly: maps, globes, illustrations, a complex chart.
3. **Simplify everything that isn't the point.** The element that carries the feature keeps full fidelity
   and real words. Neighbouring content becomes skeleton bars (`.skel`), or goes. Drop toolbars, settings,
   tooltips, secondary labels, scrollbars, timestamps. At most about three numbers anyone has to read.
4. **Bigger than life.** UI type in a shot is ~1.5× the product's (a 13 px base becomes ~19–20 px at
   1×), and a zoomed crop goes to 2–3×. If a label can't be read in a 400 px-wide thumbnail, enlarge or cut.
5. **Layer with intent.** A base surface (a window, a list, a card) plus one top layer that holds the
   feature: a panel, popover or widget overlapping the base by 10–30 %, with the deeper shadow (`.card.top`).
   Two layers is the norm, three the most. The top layer never hides what the base is there to show.
6. **Crop by bleeding.** Let the base run off one or two frame edges (right and bottom, or top) so it
   reads as "there's more app" without showing it. The feature element itself is never cut: mark it
   `data-keep` and the renderer warns if the frame cuts it. No half rows, half chips, stray scraps.
7. **Real-feeling data, consistent everywhere.** Use the product's demo data or plausible names and
   uneven numbers (7,504, not 7,500). The same site, person or number must agree across every shot.
   Keep the product's meaning of colours (GA Watch: up is blue, down amber; never swap to green/red).
8. **One accent moment.** One highlighted state per shot: a selected nav item, the hovered row, a delta
   badge, a cursor on the thing to click. Everything else is calm.
9. **A character, if the product has one.** A photo or mascot tile (the person in the carbon card, GA
   Watch's critters) makes a widget feel used. Only real, licensed assets the product already ships.
10. **One stage for the whole set.** Same background family, radius, shadow and scale on every shot, so
    they sit together on one page. The stage is quiet (soft tint, brand glow, or a vivid mesh behind
    light cards); the UI carries the colour.
11. **No marketing copy inside the image.** Headlines belong to the page. The only words in a shot are
    words the UI itself would show.

### Shot patterns

Pick one per feature; vary them across the set.

| Pattern | Looks like | Best for |
| --- | --- | --- |
| **Window + panel** | A simplified screen bleeding off two edges, a panel or popover on top (Stripe's invoice + branding) | A feature that acts on a screen: settings, a breakdown, a detail |
| **Split app** | List on the left, detail on the right, one row opened (FullStory's replays) | Navigation and drill-down, the overview hero |
| **Floating cards** | 2–3 widgets loose on the stage, different surfaces (one inverted), a character tile (the carbon cards) | Metrics, status, "at a glance" |
| **Zoomed corner** | One corner of the app at 2–3×, a menu open, bleeding off right and bottom (Dovetail's nav) | Navigation, search, ⌘K, a single control |
| **Hero widget** | One component, centred and large, alone | The product's signature visual (a map, a chart, a globe) |

## Steps

### 1. Pick the features

Read the README, the landing page copy and the main views. List the core features in the product's own
words and pick 3–6. Ask the user only for what you can't learn: which features matter most, the sizes
they need, light or dark, any must-show moment. Run the product (its demo mode if it has one) and look
at every screen you'll draw from; take a few plain screenshots for your own reference.

For each feature write one line: the sentence, the pattern, the base layer, the top layer, the accent.

### 2. Lift from the running product

Copy `examples/gawatch/lift.json` and rewrite the steps: open the page, click into the state you need,
and `lift` each asset.

```bash
S=.claude/skills/ui-demo/scripts   # or wherever this skill lives
node $S/lift.cjs lift.json <demo-folder>/lifted
```

It writes `tokens.json` (every CSS custom property on `:root`, resolved for the theme, plus the fonts in
use) and one file per lift:

| `as` | Saves | Use for |
| --- | --- | --- |
| `src` | an `<img>`'s or `<link>`'s source, data: URIs decoded | logos, avatars, icons drawn as images |
| `svg` | an inline `<svg>`, computed fills baked in | icon sets, small charts |
| `png` | an element screenshot, transparent, at `dsf` (default 3) | maps, globes, illustrations |

`all: true` lifts every match; `all: "data-tip"` names each file from that attribute on the element or an
ancestor (`mascot-driftnote.svg`). Icons a product takes from a package (flags, an icon font) can be
copied straight from `node_modules`. Never lift user data from a signed-in account: use the demo.

### 3. Compose

Start the demo page from `examples/gawatch/demo.html`: link `assets/stage.css`, set the `--demo-*`
tokens from `tokens.json`, then write one `<section data-shot="name" class="s-…">` per feature.

- **Frames** (CSS px; rendered at 2×): `s-hero` 1200×750, `s-wide` 1200×675, `s-tile` 800×600,
  `s-square` 720×720, `s-tall` 720×900.
- **Stages**: `stage-plain`, `stage-soft` (tint + glow), `stage-mesh` (vivid three-colour mesh, for light
  cards), or a product-specific one (GA Watch's `stage-night`).
- **Layers**: `.layer` with `--x --y --w --h` places anything; negative or oversize values bleed.
- **Surfaces**: `.window` (the app), `.card` (`.top` lifted, `.inv` inverted, `.tight`), `.tile`
  (character or photo), `.edge` (hairline).
- **Simplifiers**: `.skel` bars (`.w10`–`.w90`, `.thin`, `.round`, `.box`, `.light`), `.skel-rows`,
  `.fade-b` / `.fade-r` to dissolve a base into the stage.
- **Parts**: `.chip` (`.up`/`.down`), `.badge`, `.dot`, `.row` (`.on` = the accent moment), `.icon`,
  `.kbd`, `.bar > i` (`--v` = fill), `.avatars`, `.cursor`, and type: `.label`, `.value` (`.xl`, `.m`),
  `.title`, `.small`, `.mute`.

Draw charts from a few numbers with a small script (Catmull-Rom paths, as in the example), shaped like
the product's own chart: a demo chart only has to say "up, and by how much". No jitter, no random data
that changes between renders.

### 4. Render and look

```bash
node $S/render.cjs <demo-folder>/demo.html <scratch>/out          # every shot + sheet.png
node $S/render.cjs <demo-folder>/demo.html <scratch>/out --only name --no-sheet
```

Each `[data-shot]` becomes `<name>.png` at 2× (`--dsf 3` for print); `data-transparent` renders without
the stage, for cards a page places on its own background. It prints `!!` for a `data-keep` element the
frame cuts, truncated text, failed requests and page errors. Fonts load before capture.

Open `sheet.png` and each shot. Review like an art director, then fix and render again; expect two or
three rounds:

- Does each shot say its sentence in two seconds? Could you caption it from the image alone?
- Anything cut by the frame that shouldn't be: half a chip, a count peeking out from under a card,
  a row's end?
- Does the top layer cover the very thing it's about (the popover over the country it describes)?
- Empty bands: a card taller than its content, a chart floating in space. Tighten the frame or the card.
- Readability at 400 px wide. Squint: is there one focal point?
- A cursor or highlight pointing at nothing.
- Charts that look generated: wobble, steps, exponential curves where the product draws straight-ish lines.
- The set side by side: same stage, scale, radius and shadow; patterns varied; numbers consistent.

### 5. Deliver

Convert to WebP for the web (`quality` ~88; about 40–90 KB per tile at 2×) and keep the PNG masters with
the user, not in the repo. Put the demo page, `lifted/` and the shots where the user wants them (for a
product site, next to the landing page's assets), and send the sheet. Say plainly what was simplified or
staged: rebuilt UI, demo data, skeletons, a lifted map.

## The GA Watch example

`examples/gawatch/`: `lift.json` (opens the demo, lifts the logo, the eight site mascots and the world
map), `demo.html` (five shots) and `shots/` (the renders).

| Shot | Feature sentence | Pattern | Accent |
| --- | --- | --- | --- |
| `gawatch-overview` | Every site on one screen | Split app, window bleeding right and bottom, Live card on top | Sites selected; live dot |
| `gawatch-live` | One site, live, against last month | Floating cards: metric card, inverted "22 live now", mascot tile | Up badge |
| `gawatch-changed` | What changed, and why | Insight card over the sites list in skeleton, faded out | Gradient bar on the source that moved |
| `gawatch-countries` | Where visitors are, and from which site | Hero widget (lifted map) + per-site popover clear of Spain | Spain's ring on the map |
| `gawatch-jump` | Jump anywhere with ⌘K | Zoomed corner, breadcrumb behind, menu bleeding bottom | Highlighted row + cursor |

Its dark tokens come from `src/styles.css`; the stage is the landing page's night sky; numbers are the
demo's (`src/demo.ts`). To rerun it: `npm run dev` in the gawatch repo, then the two commands above.

## Gotchas

- **Fonts.** If the product loads its font from a service, link the same URL in the demo page; render
  waits for `document.fonts.ready`. Offline, download the font files next to the page.
- **Theme.** `colorScheme` in `lift.json` decides which token values `tokens.json` gets. Lift twice for
  a light and a dark set.
- **Dark stages swallow shadows.** On dark, add a 1 px light ring to surfaces (as the GA Watch tokens
  do) and a faint accent glow to the top layer instead of a heavier drop shadow.
- **Element screenshots of animated things** (globes, pulsing dots) catch a random frame. Lift after the
  entrance settles (`wait`), or rebuild the static part.
- **`.cjs`.** The scripts are CommonJS so they run inside ES-module projects; Playwright must be
  installed where they run.
