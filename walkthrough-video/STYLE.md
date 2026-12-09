# Walkthrough video: visual style

Every video follows this spec; only the theme (§2) changes per product. `style/` has a placeholder still of each scene type in the `default` theme (no real data):

| Act | Still |
|---|---|
| Context | `01-title.jpg`, `02-context-data.jpg` |
| The change | `03-flow-intro.jpg`, `04-panel-number-and-highlight.jpg`, `05-panel-compare-bars.jpg`, `06-panel-quote.jpg` |
| Outcome | `07-outcome-bars.jpg`, `08-outcome-benefits.jpg`, `09-baseline-metrics.jpg`, `10-close-ask.jpg` |

The styles are in `scripts/host.html`, so a video that uses the helpers in `scripts/lib.cjs` gets them automatically. **Don't restyle per video**: change the theme for colours, font and logo. If something needs a new layout or component, add it to `host.html` so every video gets it.

## 1. Canvas and layout

| Layer | Position | Size | Notes |
|---|---|---|---|
| Canvas | – | 1920×1080, 30 fps, H.264, yuv420p | Exported with AAC 160k stereo audio, loudness −16 LUFS |
| Data panel | left | 480×1080, padding 56px top/bottom and 44px left/right | Vertical gradient `bg → bg2`, 1px `line` on its right edge |
| App | right, x = 480 | 1440×1080 | The live app in an iframe, `app` background |
| Slide | full screen, above everything | 1920×1080, content block 1560px wide, centred | Background `bg`, fades in over 0.35s; brand mark (icon + name) top left |

The video always starts and ends on a slide. Between flows, a flow intro slide covers the app while it changes screen.

## 2. Theme

Colours, font and brand mark come from a theme; everything else in this spec stays the same for every product. **By default the theme is read from the app itself** (`theme: 'auto'`, `scripts/brand.cjs`):

| Theme key | Detected from |
|---|---|
| `accent` | The most saturated colour the app uses, preferring the colours in its icon (the strongest brand signal), `:root` custom properties named like a brand colour (`--accent`, `--primary`, `--brand`…) and colours painted large or often. `theme-color` counts, but gets no bonus: it's usually the page background |
| `bg` | The brand's own dark: a variable named exactly `--bg`/`--background`/`--surface` first, then other dark background-like variables in either colour scheme, a dark `theme-color`, or the app's darkest neutral (pure black loses ties). Without one, a near-black tinted with the accent |
| `ink` | The app's light text colour in dark mode, else white |
| `mute`, `dim`, `line`, `card`, `before`… | Mixed from `bg` and `ink` |
| `font`, `fontUrl` | The heading/body font stack and the app's web-font stylesheet |
| `name`, `logo` | `og:site_name`, `application-name`, the manifest or the title; the SVG favicon (its dark-scheme variant), else the largest icon. Icon and name together form the brand mark on slides |

The result is saved to `<video>/theme.auto.json` with a `_detected` note of where each value came from; later runs reuse it (delete it to detect again). The panel is always dark so it reads as one surface next to the app; `theme: 'auto-light'` builds a light one from the app's light colours instead. The accent is nudged until it has 3:1 contrast on the panel.

`lib.cjs` picks the theme in this order: `theme:` passed to `start()`; `theme.json` in the video folder; `$WALKTHROUGH_THEME`; `auto`. To fix one detected value, extend `auto` and override just that key:

```json
{ "extends": "auto", "accent": "#7C3AED", "logo": "logo.svg", "wordmark": false }
```

Fallback presets in `themes/` (for apps with no brand, or a deliberate look): **`default`** (slate `#0F1217`, blue `#5B8DEF`, what the stills show), **`ember`** (plum `#230E18`, coral `#EB5D36`) and **`light`** (white, blue `#2F6BFF`).

| Key (CSS variable) | Use |
|---|---|
| `bg` (`--bg`) | Slide background, top of the panel gradient |
| `bg2` (`--bg2`) | Bottom of the panel gradient |
| `accent` (`--accent`) | The one accent: big numbers, `<em>` words, flow label, active progress, highlight box (and its halo), ripple, "after" bar, flow tag |
| `accent2` (`--accent2`) | Secondary accent: the `small` text next to a big number |
| `onAccent` (`--on-accent`) | Text on the accent (the flow tag) |
| `ink` (`--ink`) | Headings, card labels, tile descriptions, bold body text |
| `mute` (`--mute`) | Body text, sub-titles, notes |
| `dim` (`--dim`) | Source lines, footer, table headers |
| `line` (`--line`) | Card borders, inactive progress, table rules, panel edge |
| `card` (`--card`) | Panel cards and slide tiles |
| `track` (`--track`) | Empty part of a bar |
| `before` (`--before`) | First (old) bar in a comparison |
| `neutral` (`--neutral`) | The worst case in a three-bar comparison |
| `app` (`--app`) | Background behind the app frame (default white) |
| `font` (`--font`) | Font stack; `fontUrl` loads a web font stylesheet |
| `name`, `logo`, `logoHeight` | Brand mark, top left of every slide: icon (a file in the video folder, a URL or a data URI) plus the name. `wordmark: false` hides the name; a wide logo that already contains it is shown alone. `logoTile` puts a dark icon on a light tile |
| `colorScheme` | `dark` or `light`: the scheme the panel is in (also picks the icon's variant) |

Choosing a brand theme: keep `bg`/`bg2` dark (or use `light`) so slides and panel read as one surface next to the app; pick an `accent` with at least 4.5:1 contrast on `bg`; `accent2` is a lighter or softer step of the same hue; `before` is a desaturated mid-tone that reads as "old". Check the dry-run shots before recording.

Accent is used for **one** thing per view: the number, the word that carries the message, or the highlighted control.

## 3. Typography

Font: the theme's `font` (default Inter, falling back to system-ui), antialiased. Letter-spacing gets slightly negative for big sizes.

| Element | Size / weight | Colour | Where |
|---|---|---|---|
| Slide kicker `.k` | 22px / 600, uppercase, +0.1em tracking | accent | First line on every slide |
| Slide hero `h1` | 84px / 700, line-height 1.05, −0.02em | ink, `<em>` in accent (not italic) | Title, flow intro, close |
| Slide heading `h3` | 56px / 700, −0.015em | ink | Problem, example, benefits, metrics |
| Slide sub `.sub` | 32px / 400, line-height 1.4, max 1300px | mute | One sentence under `h1` |
| Tile number `.n` | 76px / 700, −0.02em | accent (`.n.w` = ink) | Problem and benefit tiles |
| Tile text `.d` | 23px, line-height 1.4 | ink | What the number means |
| Tile source `.s` | 16px | dim | Source line |
| Fine print `.fine` | 18px | dim | One line under a grid or chart |
| Flow tag `.flowtag` | 22px / 700, uppercase, accent pill, 10×20px padding | onAccent on accent | Flow intro slide |
| Panel flow label | 15px / 600, uppercase, +0.08em, accent dot | accent | Top of panel |
| Panel kicker `.kick` | 16px / 500 | mute | "Step 2", "Outcome" |
| Panel title `h2` | 38px / 700, line-height 1.15 | ink | The benefit of the step |
| Panel body `.body` | 19px, line-height 1.5; `<b>` ink 600 | mute | 1–2 sentences, bold the UI control names |
| Card big number `.big` | 68px / 700 | accent | One figure |
| Card `small` | 28px / 600 | accent2 | "of 1,200", units |
| Card label `.lbl` | 18px, line-height 1.4 | ink | What the figure means |
| Card quote `.quote` | 26px / 500, line-height 1.35, curly quotes added | ink | A user quote |
| Card note `.note` | 15px | mute | One line of context |
| Card source `.src` | 13px | dim | Always last |
| Panel footer `#foot` | 13px | dim | Overall sources + "App: prototype, mock data" |

## 4. The data panel

Top to bottom:

1. **Flow label** with an accent dot: what the user is doing, e.g. `ADD ITEMS TO A LIST` or `FLOW 1 · START FROM SEARCH`. Set with `flow(label, steps)`.
2. **Progress segments**: one 4px bar per step, accent up to the current step. Set with `step(i)`.
3. **Kicker**: `Step 1`, `Step 2 · Filters`, `Outcome`, `Results`.
4. **Title**: the benefit, never the UI label ("Created in one step, typed once", not "Step 3: Enter").
5. **Body**: one or two sentences on what changed on screen, with the control names in `<b>`.
6. **One card**, in one of these forms:

| Card | Fields | Use for |
|---|---|---|
| Big number | `{ big, small?, label, note?, src }` | One figure that justifies the change |
| Comparison bars | `{ cmp: [{ t, v, show? }, { t, v, show? }], note?, src }` | Before vs after. First bar is `before`, second is accent. Bars scale to the larger value and grow over 0.8s |
| Quote | `{ quote, note?, src }` | A user's own words, with a timestamp in `src` |
| Text only | no card | Steps where there's no figure: say what it does and move on |

7. **Footer**: overall source line, plus "App: prototype, mock data" so nobody quotes the numbers in the app.

Panel content swaps with a fade and 12px rise (0.25s). Change the panel **at the same moment as** the narration line (`beat(id)` then `panel(...)`, or `panel` just before `unslide`).

## 5. Slides

All slide content rises in: each direct child 14px up over 0.45s, 0.08s apart; tiles and table rows 0.1s apart after 0.25s; bars grow 0.25s apart after 0.4s.

| Slide | Structure | Example |
|---|---|---|
| **Title** | `.k` product area · topic, `h1` the change with the key words in `<em>`, `.sub` one sentence |
| **Problem** | `.k Today`, `h3` what hurts in one line, `.grid.g3` or `.g4` of `.tile` (`.n` figure, `.d` meaning, `.s` source). Use `.n.w` (ink colour) for a word or a zero that shouldn't read as a metric |
| **Flow intro** | `.flowtag` pill, `h1` with `margin-top:34px`, `.sub` |
| **Example** (optional) | `.k`, `h3`, `.vbar` with 2–3 `.row` (label 330px, bar 44px high, value 190px), `.fill.before` / `.fill.neutral` / `.fill.after` with `data-w` (%), `.fine` | A real customer or account, before vs after |
| **Benefits** | `.k What changes for the user`, `h3` the outcome in one line, `.grid.g3` tiles without sources (the evidence was shown before) |
| **Metrics** (optional) | `.k`, `h3`, `.rows` table with `.r.h` header, `.now` muted value, `.exp` accent value, `.src` | Today's baseline per metric |
| **Close** | `.k Next` or `Proposal`, `h1` the takeaway with the key words in `<em>`, `.sub` the ask (decision, test, by when) | `10-close-ask.jpg` |

The HTML for each slide type is in `template/record.cjs` (example and metrics are commented out there).

## 6. Cursor, clicks and highlights

These are drawn by the host page, not the OS, so they look the same in every recording.

| Element | Look | Motion |
|---|---|---|
| Cursor | 28px black arrow, 1.8px white outline, soft drop shadow | Glides to the centre of the target in 0.45s (`fast`: 0.25s), then the script waits 500ms (280ms fast) before clicking |
| Click ripple | 44px accent ring, 3px | Scales 0.3 → 1.4 and fades in 0.45s |
| Highlight box | 3px accent border, 10px radius, 6px halo (accent at 18%), 8px padding around the element | Moves and resizes in 0.3s between targets; fades out when cleared |

### Highlight choreography

- **Highlight the exact thing that changed**: the new field label, the "Create" row, the hint under the field, the new row in the table, the button text. Never a whole screen or a whole dialog when one row carries the message.
- **One highlight at a time**, held while the narration names it: `show(locator, ms)` with **1.2–2s** (1.2s for a label, 1.5–1.8s for a result, 2s for the final outcome).
- **Walk the eye in reading order**: label → field → result. Chain `show()` calls; the box glides from one to the next.
- **Typing**: move the cursor to the field (`v.move(field)`), then `field.pressSequentially(text, { delay: 70 })`, wait 500ms, then highlight what the typing produced.
- **Clicks**: `click(locator, { after })`, with `after` 300–1000ms depending on how long the UI takes to settle. Use `{ fast: true }` for a run of quick clicks (options in a list).
- **Confirmations**: highlight the confirm button before clicking it (the label says what will happen), then highlight the toast (`getByRole('status')`) or the end state.
- **Park the cursor** out of the way (`cursorTo(1700, 950)`) while results load, so it doesn't cover a figure.
- Hide dev-only UI in the app with `appCss` (a debug badge, a cookie banner, a dev toolbar) and clear text selection with `blur()` before an end-state frame.

## 7. Timing

| Thing | Value |
|---|---|
| Total length | 60–90 seconds; never over 2 minutes |
| Title slide | ~4s |
| Problem slide | ~8s, or as long as its narration |
| Flow intro | ~3s, and only with two or more flows |
| Step | One narration line of ≤ 20 words, 4–8s |
| Benefits | ~5s |
| Close | ~4s |
| Gap between narration lines | 0.25s (set in `lib.cjs`) |
| Voice speed | 1.1 (`SPEED` in `tts.py`) |
| Whole storyboard | `pace` multiplies every wait (`PACE=0.85` for a quicker cut) |
| Fade in / out of the whole video | 0.4s / 1.0s (set in `mix.py`) |

## 7b. Captions

Shown when there's no natural voice (`captions: 'auto'`), or always with `captions: 'on'`. Each narration line is split into chunks of up to ~70 characters at sentence breaks, timed by length over the line's duration.

| Where | Look |
|---|---|
| App scenes | In the data panel, 44px from its edges and 96px from the bottom, above the footer: 21px / 500, ink on `bg` at 88%, 1px `line` border, 12px radius. Never over the app |
| Slides | Bottom centre, 64px up, max 1300px wide: 30px / 500, same surface, 14px radius |

A narration line never overlaps the next one: `beat()` waits for the previous line to end, so a long line stretches the scene instead.

## 8. Writing style on screen

- Plain language for stakeholders: no ticket keys, no component names, no internal jargon.
- Sentence case everywhere (only the kicker, flow label and flow tag are uppercase via CSS).
- Numbers as figures on screen (`12.4%`, `3,000`, `2 of 2`), spelled out in the narration.
- Titles are short claims: "Existing names are never duplicated", "Clear on the first try".
- One idea per panel, one figure per card.
