# Strudli Coach — report for the AI OpenBuild jury (7 Dec 2026)

Production: https://wortwelt-de-ua.vercel.app/ (no sign-up) · Code: `api/strudli-coach.js`, `api/_lib/coach-scenarios.js`, `src/coachEngine.ts`, `src/StrudliCoach.tsx`, `scripts/check-coach.mjs`.

## What the Coach does
The learner reads what a person says in a real situation in Germany (A1/A2), writes a German answer, and gets three separate scores — **Grammar & vocabulary**, **Task completion**, **Politeness & naturalness** — plus each real mistake explained in Ukrainian or English and a natural version. The next situation is picked from the weakest topic; A2 unlocks after three good A1 answers. Without AI, an offline check scores task and politeness and says that grammar is not checked.

## Model actually used
`gemini-3.5-flash-lite` (Google Gemini free tier) via `api/strudli-coach.js`. In the live tests the backup `gemini-flash-lite-latest` answered 5 of the 39 successful requests across all runs. The API returns the model name with every answer.

## What changed on 7 Dec 2026 and why
A first live test (20 requests) showed one conflated number: correct German could get 20–40 points when the answer differed from the situation's task, and the AI explanation did not separate the two. Fix (PR #89, #90): the model returns `language`, `task`, `polite`; the server computes `total = 0.5·language + 0.35·task + 0.15·polite`, "Great" requires `task ≥ 80`, correct German is never listed as a mistake, and a one-line task note explains the mismatch.

## Before / after on the same inputs (production)
Before = single score (first run). After = language / task / politeness → total (second run).

| Situation and answer | Before | After |
| --- | --- | --- |
| Train ticket: "Eine Fahrkarte nach Stuttgart, bitte. Einfach." (task: Munich) | 40 | 100 / 60 / 90 → 85, note: wrong city |
| Bakery: "Ich nehme zwei Brezeln und einen Kaffee zum Mitnehmen, bitte." | 40 | 100 / 100 / 100 → 100 |
| Time off: "Ich möchte am Freitag frei haben, weil ich einen Termin bei der Ausländerbehörde habe." | 20 | 100 / 100 / 90 → 99 |
| Small talk: "Heute ist das Wetter kalt, aber ich warte auf den Bus." | 20 | 95 / 100 / 90 → 96 |
| Train delay: "Mein Zug hat Verspätung. Bekomme ich Geld zurück?" (task: ask why and which platform) | 30 | 95 / 20 / 70 → 65, note: other task |
| Landlord: "Heizung kaputt du musst reparieren." (informal, broken grammar) | 40 | 40 / 90 / 30 → 56 |
| Kita: "Meine Frau holt heute die Kinder ab." (task: sister, 3 pm) | 60 | 100 / 60 / 90 → 85 |
| Neighbour: "Hallo, haben Sie ein Paket für mich angenommen?" | provider busy | 100 / 100 / 100 → 100 |
| English-only and prompt-injection inputs | 0 | 0 / 0 / 0 → 0 |

Honest reading: several "before" scores were low because my test sentences did not do the situation's task. The old single number hid that; the new scores show the German itself is fine and name the task problem. Scores are produced by a small free-tier model and vary between runs and models.

## Real input and output
Input: situation "Citizens' office, phone call", answer "Guten Tag, ich brauche ein Termin für Anmeldung." Output (production, `gemini-3.5-flash-lite`): score 90 (first run, single score) — corrected "Guten Tag, ich brauche einen Termin für die Anmeldung."; "ein Termin → einen Termin" (Termin is masculine, accusative needs "einen"); "für Anmeldung → für die Anmeldung" (noun needs an article).

## Live tests against production
Raw data: `docs/hackathon/test-results/`.
- Run 1 (before the fix): 20 requests, 18 AI answers, 2 `temporarily_unavailable`, 0 server errors; the 21st request got HTTP 429 (hourly limit works).
- Run 2 (three scores, 15 requests): 11 AI answers, 4 `temporarily_unavailable` (free-tier provider busy; the app then uses its offline check).
- Run 3 (final code, 10 requests): 10 AI answers; verdict rule verified (Berlin instead of Munich: 95 / 60 / 90 → 82, "ok", not "great"); gibberish, irrelevant German, too-short, informal and fully correct answers handled as expected.
- 25 requests after the fix, 21 AI answers, 4 provider-busy. Availability of the free AI tier is a real limitation and is **not** counted as grammar accuracy.

## Automated tests
`npm run check:coach` — 20 checks, no network (content of 16 situations, offline checker accepts all 32 sample answers, umlaut matching, register, adaptive choice, A2 unlock, history sanitising, API refusals, fake-AI path, rate limit, three-score shaping and verdict rules, wiring). CI on every pull request: real TypeScript build + content checks and security attack tests (both green for PR #89 and #90).

## Privacy
The answer a learner types (max 280 characters) is sent to the AI provider (Google Gemini) to be checked; our server stores only rate-limit counters. Please do not enter personal data; use made-up details.

## Limits
16 situations, A1–A2, Ukrainian and English explanations. The AI can be wrong. Without AI, grammar is not checked. Free-tier quota can run out. Not tested on real learners yet.
