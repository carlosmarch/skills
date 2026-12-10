# skills

![Product visuals: six Claude skills](cover.webp)

My Claude skills. Each folder is one skill with a `SKILL.md` at its root.

## Install

Install all skills:

```sh
npx skills add carlosmarch/skills
```

Or just one:

```sh
npx skills add carlosmarch/skills --skill walkthrough-video
```

Skill names: `guided-tour`, `product-film`, `device-frames`, `ui-demo`, `walkthrough-video`, `ui-micro-interaction`.

Add `-g` to install for all your projects instead of only the current one. Update later with `npx skills update`.

## Use

Open Claude Code in the repo of the app you want to work on, then ask in plain words. Claude picks the right skill from your request. To force one, start the prompt with its name, e.g. `/ui-demo`.

Every skill works best when the app runs locally (Claude finds the dev server) or you give it a URL. It asks only for what it can't work out from the repo. Fill in the parts in `<angle brackets>`.

### Guided tour

```text
Add a first-visit guided tour to this app: 4–6 steps over the controls a new user needs, matched to our brand, with a "Take the tour" entry in Settings to replay it.
```

### Product film

```text
Make a product film for this project: a 25–30 s silent hero video from the live app at http://localhost:3000, dark theme. Show the main flow: <search → pick → save>. Deliver reel.mp4 and a poster.
```

### Device frames

```text
Make device mockups of this app: the home screen and <main feature> on an iPhone, and the dashboard in a MacBook. Transparent PNGs at 2×.
```

### UI demo

```text
Make 4 marketing UI demos for our landing page, one per core feature: <feature 1>, <feature 2>, <feature 3>, <feature 4>. Rebuild the UI simplified, Linear/Stripe style, as 2× PNGs.
```

### Walkthrough video

```text
Make a one-minute walkthrough video of the changes on this branch for stakeholders. Problem: <what hurts today, for whom>. Data: <where the figures come from, e.g. analytics export, survey, support tickets>. Outcome: <what changes for users> and the ask: <decision we need, by when>. App runs at http://localhost:5173.
```

Walkthrough videos need context, sourced data and an outcome. Without them Claude asks first. The voiceover uses Kokoro (about 120 MB, downloaded once). Without it you get captions.

### UI micro-interaction

```text
Make a micro-interaction clip of <one gesture, e.g. "picking a date in the booking calendar">: rebuilt from the component source, cursor-driven, 5–9 s, seamless loop. Export MP4 and GIF.
```

### Requirements

Node with Playwright and Chromium, and ffmpeg for the video skills. Python 3 for the walkthrough video's voice. Claude checks for these and tells you what's missing.

## Skills

### [Guided tour](guided-tour/)

Adds a first-visit guided tour (spotlight + coachmark card) to a web app, with a dependency-free `tour.js`/`tour.css`.

![Guided tour](guided-tour/cover.webp)

### [Product film](product-film/)

Makes a short, silent 16:9 product film from a live web app for a case study's hero media, delivering `reel.mp4` and a poster.

![Product film](product-film/cover.png)

### [Device frames](device-frames/)

Screenshots the project at each device's own viewport and places the shots in vector device frames (iPhone, Duo, iPad, Watch, MacBook, Studio Display, browser) as images, videos or live mockups.

![Device frames](device-frames/cover.png)

### [UI demo](ui-demo/)

Makes marketing-ready UI demos: core features shown through a simplified, rebuilt version of the real interface, lifted from the running app and rendered as crisp 2× images.

![UI demo](ui-demo/cover.webp)

### [Walkthrough video](walkthrough-video/)

Makes a short narrated product video (about a minute, 1080p) for stakeholders: the problem with sourced figures, each UI change in the live app next to the figure that justifies it, and the outcome. Branded from the app itself, voiced offline with Kokoro, captioned when no voice can run.

![Walkthrough video](walkthrough-video/cover.webp)

### [UI micro-interaction](ui-micro-interaction/)

Makes short, silent, loopable clips of one UI gesture (a hover, a menu pick, typing into a field), shown as one isolated piece of the UI on a quiet stage designed for each product: the UI rebuilt from source, a scripted cursor, rendered frame by frame to MP4 and GIF.

![UI micro-interaction](ui-micro-interaction/cover.webp)
