# Walkthrough video: the data

The video argues a case. Every figure the audience sees or hears is evidence, so it has to be real, sourced and checked. These rules apply to every video, whatever the product.

## 1. Where figures can come from

Only sourced, real-world evidence:

| Kind | Examples | `src` format |
|---|---|---|
| Production analysis | A query or analysis report on real usage | `Usage analysis, <month year>` |
| Product metrics / research synthesis | A dashboard or saved query in the analytics tool, a numbered finding in a journey map or research report | `<Dashboard name>, <month year>` or `Journey map · <finding id>` |
| Support and sales signals | Ticket counts by tag, churn or win/loss reasons, NPS verbatims | `Support tickets, <period>` |
| User research | A call recording, an interview, a usability test | `Customer call, <date> · mm:ss` (add the timestamp) |
| A real customer example | One account or workspace, before vs after | `<Customer>, <month year>` (internal only, see names below) |

**Never** use the app's mock or seed data in panels, slides or narration. It may appear on screen in the app (say so in the panel footer: "App: prototype, mock data"), but never quote it, compare it or chart it. Mock data is small and makes any change look good.

**No projections or "expected" values** unless the requester explicitly asks for them. Show today's baseline and its source instead, and say it will be measured after release.

## 2. Build a figures sheet before the storyboard

Copy `template/figures.md` into the video folder and fill it in **before** writing `record.cjs`. One row per figure:

| # | Figure on screen | What it means (as written on screen) | Source (exact place) | Checked against source | Used in |
|---|---|---|---|---|---|

- Read the source yourself (the chat thread, the analysis, the transcript, the dashboard). Don't take numbers from memory or from the requester's summary.
- Copy the figure exactly, with its denominator where it matters ("1,180 of 1,200", "2 of 2").
- Mark any figure that isn't in the source the user named, and ask before using it.

## 3. How to pair a figure with a UI change

- Each step shows **one** UI change and **one** figure that justifies it. A second figure means a second beat.
- The figure answers "so what?" for that change: the problem the change removes, or the size of the effect.
- **Before vs after** is the strongest form: two bars (`cmp`) or a toggle in the app showing the old behaviour.
- A **quote** works when there's no number: the user's own words, with call date and timestamp.
- If a step has no honest figure, show no card. Don't stretch a figure to fit.

## 4. Problem and outcome slides

- **Problem slide:** 3–4 figures, each a tile with its source. Together they prove what hurts today.
- **Benefits slide:** what changes for the user, as small counts that follow from what was shown ("1 field", "0 duplicates"). No sources needed on these tiles if each was proven earlier, but they must not claim more than the evidence.
- **Metrics slide** (optional): today's baseline per metric, with source, and "measured again after release".

## 5. Checking claims

Before recording, read every panel, slide and narration line against the figures sheet:

- Words like **never, ever, all, none, always** need data that supports them ("no one ever…" is fine only if the count is 0 in the data).
- The app on screen must not contradict the story (a footer count that disagrees with the results, an unexpected result). Fix the prototype or flag it; don't narrate around it.
- Counts in the app should agree with each other (e.g. footer vs results page).

## 6. Names and audience

- Customer names (a real account used as an example) and colleague names in transcripts are fine for internal audiences. **Flag them** before the video goes to wider stakeholders or clients.
- App lists can show real names and emails of colleagues: mention it in the hand-off.
- For stakeholders, no ticket keys or internal jargon on screen or in narration.

## 7. Saying numbers

In `voice/script.json`, spell numbers the way a person says them:

| On screen | In the narration |
|---|---|
| 12.4% | twelve point four percent |
| 1,180 of 1,200 | eleven hundred and eighty, out of twelve hundred |
| +3,018 | about three thousand more |
| 2 of 2 | both |
| 36% | more than a third |

Rounding in speech is fine ("about", "more than a third") as long as the exact figure is on screen.

## 8. Hand-off checklist

In the message that delivers the video, list:

- what each step shows and which figure came from where;
- any figure not in the source the user named;
- names that appear (clients, colleagues);
- that the audio wasn't listened to by the agent (long numbers especially).
