"""Render a micro-interaction scene frame by frame.

The scene is one HTML file that exposes window.DURATION (ms) and window.seek(ms),
and skips its own preview loop when the URL has ?render.

  python3 render.py scene.html frames/ [fps=60]            every frame
  python3 render.py scene.html check/ 60 0,1500,3200       only these times (ms), for a quick look

Uses Playwright's Chromium, or the browser at $CHROME (e.g. /usr/bin/google-chrome).
"""
import asyncio, os, sys
from pathlib import Path
from playwright.async_api import async_playwright


async def main(html, out, fps, only):
    Path(out).mkdir(parents=True, exist_ok=True)
    async with async_playwright() as p:
        exe = os.environ.get("CHROME")
        b = await p.chromium.launch(**({"executable_path": exe} if exe else {}))
        pg = await b.new_page(viewport={"width": 1600, "height": 900})
        await pg.goto(Path(html).resolve().as_uri() + "?render=1")
        await pg.evaluate("document.fonts.ready")
        dur = await pg.evaluate("window.DURATION")
        times = only if only else [i * 1000 / fps for i in range(int(dur / 1000 * fps))]
        for n, t in enumerate(times):
            await pg.evaluate(f"window.seek({t})")
            name = f"t{int(t):05d}" if only else f"f{n:05d}"
            await pg.screenshot(path=f"{out}/{name}.png")
        await b.close()


if __name__ == "__main__":
    html, out = sys.argv[1], sys.argv[2]
    fps = int(sys.argv[3]) if len(sys.argv) > 3 else 60
    only = [int(x) for x in sys.argv[4].split(",")] if len(sys.argv) > 4 else None
    asyncio.run(main(html, out, fps, only))
