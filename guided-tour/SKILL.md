---
name: guided-tour
description: Add a first-visit guided tour (spotlight + coachmark card) to a web app. Use when the user asks for an onboarding tour, walkthrough, coachmarks, product tour, "show new users around", or a first-run guide. Ships a dependency-free tour.js/tour.css to drop in and adapt.
---

# Guided tour for first-time visits

![Guided tour](cover.webp)

A short, skippable walkthrough: the screen dims, a spotlight with an accent outline moves from control to control, and a small card explains each one. It runs once, after the app is ready, and can be replayed from Settings/Help.

The reference implementation is in `assets/tour.js` and `assets/tour.css` (vanilla JS, no dependencies). Copy them into the project and adapt them. Don't add a tour library unless the project already uses one.

## Workflow

1. **Learn the app first.** Read the README and main UI code. List the 4–7 controls a newcomer must understand to get value, in the order they'd use them. Skip anything self-explanatory. One idea per step, 1–2 sentences, with the key phrase in `<b>`.
2. **Find "ready".** Locate the moment the UI is actually usable (data loaded, entrance animation finished). Start the tour after that, with a short delay (~1.5 s). Never start it during a loading screen.
3. **Wire it in.**
   - Add the markup (or let `tour.js` create it) and the CSS. It ships with neutral light/dark defaults; set the `--tour-*` variables on `.tour` (`--tour-accent`, `--tour-bg`, `--tour-ink`, `--tour-mute`, …) from the project's own tokens so it matches the brand and any manual theme switch.
   - Define the steps: `{ el: () => element, title, text, pad?, before?() }`. Targets are **functions** so they resolve at show time.
   - Call `tour.maybeStart()` at the ready point and `tour.start('settings')` from a **"Take the tour"** entry in Settings/Help.
   - Hook `onEvent` to the project's analytics if it has any (`tour_start` with source, `tour_step`, `tour_skip`, `tour_complete`).
4. **Look for conflicts in the existing code** (this is where bugs hide):
   - **Global first-gesture handlers.** If any tap anywhere starts audio, plays media or requests a permission, exclude the tour root from it. Then let the final button do it on purpose (for example, "Start listening").
   - **Global keyboard shortcuts.** The tour's keydown listener is registered in the capture phase on `document` and calls `stopImmediatePropagation`. Check that no shortcut listener runs earlier (for example, on `window` in the capture phase).
   - **Open panels/menus/sheets.** Close them before starting, or wait until they're closed.
   - **Views/modes.** If a step needs a different view (a tab, a map vs. a list), switch to it in `before()` *without* saving it as the user's preference or tracking it, then restore the original view when leaving that step and when the tour ends. You may need to add a `quiet` flag to the app's mode setter.
5. **Persist "seen" when the tour starts**, not when it finishes, so a skip or a reload doesn't bring it back. Use the project's storage helper if it has one, and wrap `localStorage` in try/catch.
6. **Update the docs.** Add the tour to the README (features, keyboard, analytics events).
7. **Test with Playwright** at phone (390×800) and desktop (1280×800) sizes. Screenshot every step and look at them. Check that:
   - The tour appears once, and not again after a reload.
   - Next/Back/Skip, `→`/`←`/`Esc`, and the Settings replay all work.
   - No page errors.
   - Any view the tour switched is restored afterwards.
   - The card never covers what the step is about. For a big target (a whole map or canvas), keep the text short so the card fits outside, or the card falls back to the bottom edge inside the target.

## Design rules

- The veil swallows taps (`preventDefault` on pointerdown outside the card), so nothing behind it changes by accident.
- The card is `role="dialog"` with `aria-modal`. Focus moves to Next, and Tab stays inside the card.
- The last step's button says what happens next ("Start listening", "Get started"), not "Finish". Hide Skip on the last step.
- Progress dots, with the current one as an accent pill.
- Use `prefers-reduced-motion` to drop the gliding transitions.
- Reposition on `resize`.
- Spotlight: `box-shadow: 0 0 0 200vmax rgba(0,0,0,.52)` on a fixed box, with an `::after` accent ring. Pad 8px, or use a negative pad for full-area targets.
- Card placement: below the target if it fits, else above, else inside the target at the bottom. Center it horizontally on the target, clamped to a 16px gutter.
