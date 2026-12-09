---
name: product-film
description: >-
  Make a short, silent, 16:9 product film from a live web app for a case study's hero media (heroVideo):
  record the real interface frame by frame, cut it into whole-UI shots and isolated close-ups with quick
  eased transitions, open on the product's loader and close on its logo, then deliver reel.mp4 and a poster.
  Use when asked for a case video, hero film, product reel or teaser for a project in the portfolio, or to
  "make a video like the Welle one" for another project.
---

# Product film

![Product film](cover.png)

A 25–30 second film of the real product, made for the top of a case page. It plays muted on a loop, so it carries no sound and its first and last frames sit on the same background. The Welle hero (`/playground/welle`, `public/img/projects/welle/reel.mp4`) is the reference; its recording and cut are in `examples/`.

The film is cut from screenshots of the running app, not from a screen recording. The page clock is slowed (24× by default), so a 3× screenshot loop yields smooth 1080p motion, with every animation, easing and sound-reactive detail exactly as the product draws it.

## What makes it work

These came from rounds of feedback on the Welle film. Treat them as the brief unless the user says otherwise.

1. **No camera moves.** No push-ins, pans or Ken Burns zooms over the UI. Each shot is framed once and holds still; only the product moves. Zooming is fine when it is the product's own (a map or graph zooming because the user zoomed).
2. **Never cut the UI.** A shot is either the whole interface, untouched, or one whole element lifted out of it onto the background, larger, with a soft edge (`iso`). The frame never slices a button, a label or a row. If a neighbour would sit half inside the window, erase it or choose a different window.
3. **Quick, eased motion.** Shots change with a short push (0.36 s, the product's easing, a touch of motion blur), a hard cut on the beat, or a quick blur dissolve. Durations are multiples of 0.25 s (120 bpm), mostly 1–2 s; one hero shot can hold 4–6 s.
4. **Open on the product's own loader.** Lift it (brighter greys, a soft glow on the accent, opening out from the centre) and fade the wordmark in over it, then dissolve straight into the hero motion.
5. **One hero motion, with real names.** The product's signature movement (Welle: the spinning globe) as an isolated element, with the real things it passes (stations, places, songs) fading in beside it, read from the take's text log. When the names stop, bring in the core control under it, where the product keeps it.
6. **Show the core control centred.** At some point the main control fills the width, centred, on its own (Welle: the tuning scale).
7. **The flow in beats.** For a feature flow (search → pick → apply → result): the whole UI as it opens, then isolated close-ups of each step (typing, the choice, the primary button), then the whole UI for the result.
8. **The key action, alone.** The one action the product is about (save, send, book) isolated: nothing on screen but that control and its animation.
9. **Close on one line and the logo.** A short sentence-case line on the background, then the mark and wordmark. Then loop.
10. **Look for broken states.** Error messages, empty states, a half-typed transient row, the moment a panel closes: shorten the shot or move its offset so they never show.

## Steps

### 1. Brief

Ask only for what the repo and the live product don't tell you: the URL (or how to serve it locally), the flows that matter, theme (dark reads best for a hero), and any must-show moment. Read the case file in `content/` for the story the film should echo. Get the brand colours and fonts from the product's CSS tokens; download its font as `.ttf` if it isn't installed (Google Fonts serves `.ttf` to a bare `curl` without a browser user agent).

### 2. Write the take

Copy `examples/welle.take.cjs` and rewrite `run(h)`. One continuous take is better than several: the cut has no seams. Keep it to the actions the film needs, each followed by a wait long enough for its animation to settle, and `h.mark()` each beat so shots can refer to it.

The take file sets:

| Key | Use |
| --- | --- |
| `name`, `url`, `viewport` | Output name; the page; 1280×720 for a 16:9 film |
| `colorScheme`, `storage` | Theme and `localStorage` before load: skip tours and onboarding, set the theme, restore a view |
| `hold` | `[{match, ms}]`: delay matching requests so a loader stays on screen |
| `patch` | `[{match, replace:[[from,to]]}]`: recording-only edits to the page's HTML, e.g. exposing the app's own zoom. Never commit them to the product |
| `watchText` | Selectors whose text changes are logged with times, to place names in the cut |
| `silentMedia` | Default `true`: media elements play a silent file, so streams that headless Chromium can't decode don't put errors on screen |
| `run(h)` | The actions |

The helper `h` has `page`, `wait(ms)` (app time), `mark(name)`, `rect(selector, key)` (stores a CSS-pixel rect for framing), `drag(x0,y0,x1,y1,ms)`, `wheel(x,y,dy,steps,gap)`, `type(text)`, `text(selector)`, `rects` and `K`.

Rehearse fast, then record:

```bash
S=.claude/skills/product-film/scripts
node $S/record.cjs take.cjs <scratch>/raw --preview     # K=1, a frame every 0.5 s: does every step land?
python3 $S/sheet.py take <scratch>/raw/<name>.json <scratch>/prev.png mark:offset …
node $S/record.cjs take.cjs <scratch>/raw                # K=24, 3×: run in the background, ~0.5–1 min per app second
```

Keep recordings in the scratchpad, never in the repo.

### 3. Look before cutting

`sheet.py take` with points like `spin:2.5 tag1:0.8` shows labelled frames; `sheet.py text` lists the watched names with their times. Read the rects it prints. Decide every shot from these frames: where each element sits, when an animation settles, which moments to avoid.

### 4. Cut

Write `film.json` (start from `examples/welle.film.json`) and check single frames as you go:

```bash
python3 $S/compose.py film.json <scratch>/f.png 4.2     # one frame
python3 $S/compose.py film.json <scratch>/film.mp4      # the whole film, silent CRF 14 master
python3 $S/sheet.py film <scratch>/film.mp4 <scratch>/sheet.png
```

`style` sets `bg`, `ink`, `mute`, `accent` (hex), `font`, `fontBold` (`.ttf` paths), `logo` (a PNG with transparency, optional), `wordmark` and `logoHeight`. `takes` is the folder `record.cjs` wrote to. Each shot has a `kind`, a `dur` in seconds, a take and a moment: `take`, `m` (a mark), `o` (seconds after it).

| Kind | Fields |
| --- | --- |
| `crop` | `r: [x, y, w]` in CSS px; the height follows 16:9. `[0,0,1280]` is the whole UI |
| `iso` | `r: [x, y, w, h]`, `s` (scale), `c: [cx, cy]` output px (default centre), `shape` (`rrect` or `circle`), `fe` feather px, `erase: [[x,y,w,h]]` ellipses filled with the background |
| `caption` | `text`, `size` |
| `logo` | the style's logo and wordmark |

Extras on any take shot:

| Field | Effect |
| --- | --- |
| `tr` | `cut` (default), `push` (with `dir: [1,0]` or `[0,1]`), `fade`; `tl` sets its length (default 0.36 s) |
| `in`, `out` | Fade from or to the background over that many seconds |
| `names` | `[[t, text, x, y]]`: names fading in at shot time `t`, positioned in 1280×720 space; `life` (default 1.25 s) |
| `layers` | On `iso`: `[{r, s, c, at, len}]`, a second element from the same moment fading in at `at` |
| `title` | On `iso`: `{text, size, at, dur, y}`, a wordmark over the shot |
| `gain`, `glow`, `reveal` | On `iso`: lift faint greys, glow the accent, open out from the centre over `reveal` seconds |

A push renders the previous shot past its end for the length of the transition, so its take must still look right there. Check the frames either side of every transition.

### 5. Review like a reviewer

Look at the full contact sheet and at frames around every cut. Fix: anything cut by an edge, a stray UI scrap in a feathered window, error or loading text, a transition that shows two copies of the same element (use `fade` instead of `push`), names overlapping the element. Send the user the film and say plainly what is real input and what isn't (for example a zoom driven through a `patch`).

### 6. Deliver to the case

```bash
bash $S/deliver.sh <scratch>/film.mp4 <poster-second> public/img/projects/<slug>
```

It writes `reel.mp4` (silent, CRF 22, about 2 MB for 28 s) and `reel-poster.webp`. Pick a poster second where nothing is mid-fade. Then in `content/<works|playground>/<slug>.md`:

```yaml
heroVideo:
  src: /img/projects/<slug>/reel.mp4
  poster: /img/projects/<slug>/reel-poster.webp
```

No `sound: true`: the film is silent. Regenerate the manifest, run `npm run check:docs` and `npm run typecheck`, open the case page in the dev server to see the hero play, then commit the media, the `.md` and `manifest.json` together on a branch.

## Gotchas

- **The slowed clock breaks some inputs.** In Welle, mouse-wheel zoom on the map worked in preview and never at 24×. If a preview works and the real take doesn't, expose the app's own animation through `patch` and call it from `run` rather than fighting the input.
- **Layouts shift between states.** A filter pill moved Welle's scale 40 px. Take rects (`h.rect`) at the moment each shot uses, not once.
- **Force-directed or random layouts move every run.** Pick elements at runtime from what is on screen (see the tag picking in the example), and frame from that run's rects.
- **The loader can end too soon.** If the data is fast, `hold` its request. And end the loader shot before the app's entrance starts, including the dissolve that follows it.
- **Duplicated text.** Apps that keep a screen-reader copy log names twice; `sheet.py text` shows one.
- **`.cjs`.** This repo is an ES module package, so the recorder and takes are `.cjs`.
