## Inspiration
I am an immigrant in Germany, and the first weeks here are not about learning words. They are about saying things: booking an appointment at the Bürgeramt, reporting a broken heating to a landlord, calling in sick at the Jobcenter. Many newcomers have no teacher for this. About 1.33 million people who fled Ukraine were registered in Germany at the end of 2025 ([Bundestag, Drucksache 21/5316](https://dserver.bundestag.de/btd/21/053/2105316.pdf)). On 9 Feb 2026 the BAMF stopped new admissions to state integration courses under §44(4) AufenthG ([Bundestag hib 218/2026](https://www.bundestag.de/presse/hib/kurzmeldungen-1156850)); a Bundestag motion estimated that 129,500 people, 40% of potential participants, would be affected ([hib 135/2026](https://www.bundestag.de/presse/hib/kurzmeldungen-1150212)). The coalition agreed a correction that applies from 1 Aug 2026, with priority groups ([Der Paritätische](https://www.der-paritaetische.de/alle-meldungen/anpassung-der-integrationskursverordnung-zum-01-august-2026/)). This does not apply to every Ukrainian, and places stay limited, so many people still study alone on their phones.

## What it does
**Strudli Lernen** is a free German app for A1–A2 learners with Ukrainian and English explanations. No sign-up is needed.

**Strudli Coach (the AI feature built for this hackathon)** gives 16 real situations in Germany. The learner reads what the other person says, writes their *own* German answer, and gets:
- three separate scores: **Grammar & vocabulary**, **Task completion**, **Politeness & naturalness**;
- every real mistake with the reason in Ukrainian or English, the answer corrected, and a natural version;
- a short note when the German is correct but the task is missed, for example Berlin instead of München. Correct German is never shown as a grammar mistake;
- an adaptive next step: the next situation comes from the weakest topic, and A2 unlocks after three good A1 answers.

The rest of the app (existing before the event): 1,177 photo word cards in 47 topics, 150 recorded everyday phrases, cinematic stories with tap-a-word glosses, "Strudli explains" (AI sentence explainer), speech check, the Strudli Arena quiz, and an optional account without e-mail.

## How the AI is used (and how it differs from a chatbot)
- **Model actually used:** `gemini-3.5-flash-lite` (Google Gemini free tier). The backup `gemini-flash-lite-latest` answered 5 of 39 successful live requests. No paid service.
- **Role:** judge and teacher inside a fixed lesson. The situation text and sample answers live on our server and go into the system prompt; the learner's text is passed only as quoted data. The model must return strict JSON with three scores; the server clamps it, computes the total (0.5·language + 0.35·task + 0.15·politeness), derives the verdict ("Great" needs task ≥ 80) and renders everything as plain text.
- **Not a general chatbot:** it cannot be asked anything else. Prompt-injection and non-German inputs score 0. It is not a traditional vocabulary app either: it checks what you wrote yourself, for a concrete task, and explains why in your language.
- **Real example (production):** situation "Citizens' office, phone call", answer "Guten Tag, ich brauche ein Termin für Anmeldung." → score 90, corrected "…einen Termin für die Anmeldung.", with two explained fixes (Termin is masculine, so accusative "einen"; the noun needs the article "die").
- **Failure handling:** if the AI is unavailable (quota, timeout, key missing), the app switches to an offline check of key ideas, politeness and Sie/du, and says clearly that grammar is not checked.

## How we built it
React 19 + TypeScript + Vite PWA on Vercel; two small serverless functions (`api/strudli-ai.js`, new `api/strudli-coach.js`); Upstash Redis (Frankfurt) only for rate limits and optional accounts; per-IP limit 20 requests/hour plus a shared daily cap. New files: `api/strudli-coach.js`, `api/_lib/coach-scenarios.js` (shared by app and server), `src/coachEngine.ts` (offline check, adaptive choice), `src/StrudliCoach.tsx`, `scripts/check-coach.mjs`.

## Existing work vs. work during the event
The event runs 5 Nov – 10 Dec 2026. I separate three layers so nothing is presented as newer than it is:
- **Before 5 Nov (repo started 20 Oct 2026 as "WortWelt"):** the vocabulary app — word cards and topics, article game, photo audits.
- **5 Nov – 6 Dec (done during the event period, already shown in earlier hackathons):** the rebrand to Strudli Lernen (22 Nov), cinematic stories, "Strudli explains" (AI), speech check, Strudli Arena, 150 recorded phrases, optional account and security tests.
- **New for AI OpenBuild (7 Dec 2026):** the whole **Strudli Coach** — 16 situations, API, three-part scoring, offline fallback, adaptive choice, UI, 20 automated checks, live testing and the jury report. It was designed, built, fixed and deployed in pull requests #88, #89 and #90 of the project repository.

## Testing
- **Automated:** `npm run check:coach` — 20 checks without network (all 32 sample answers accepted by the offline checker, umlauts, Sie/du, adaptive logic, A2 unlock, API refusals, fake-AI path, rate limit, three-score shaping, verdict rules). CI on every pull request runs the real TypeScript build, content checks and security attack tests.
- **Live against production (7 Dec 2026):** run 1, 20 requests (18 AI answers, 2 provider-busy, 0 server errors; the next request got HTTP 429, so the limit works). After fixing the scoring: 25 requests, 21 AI answers, 4 provider-busy. A correct sentence with the wrong city now scores 95 / 60 / 90 and shows "ok", not "Great"; gibberish, English-only and prompt-injection inputs score 0. Full tables: [AI_OPENBUILD.md](https://github.com/rostys-fintech/strudli-lernen/blob/main/docs/hackathon/AI_OPENBUILD.md).

## Challenges and failure cases
- **Found by our own live test:** the first version gave one number, and correct German could get 20–40 points when the answer differed from the task. We split the score into three parts and fixed the verdict rule the same day. Several of my own test sentences genuinely did not do the situation's task, so the new view is more honest, not just more generous.
- **Free-tier availability:** in one test run 4 of 15 requests were refused by the provider; the app falls back to the offline check. We do not count this as grammar accuracy.
- Scores come from a small model and vary between runs. The offline check does not check grammar. 16 situations only; no tests with real learners yet.

## Social impact
Free, no account, works in any phone browser, in Ukrainian and English. It lets people who cannot get a course place practise *producing* German for the situations they face in their first month.

## Privacy
The text a learner types in Coach (max 280 characters) is sent to the AI provider, Google Gemini, to be checked; our server stores only rate-limit counters. Please do not enter personal data; use made-up details.

## What's next
More situations (school, bank, insurance), Arabic/Turkish/Farsi explanations, spaced repetition of mistakes, teacher-reviewed situation packs, and tests with real learners.

## Team
**Rostyslav Honcharenko** — Solo Founder, Product Designer & Developer. Master's student in Finance at Sumy State University, currently based in Germany. Built with AI coding assistants (Claude, ChatGPT), every change reviewed by me and gated by automated checks; log: `docs/hackathon/AI_DEVELOPMENT_LOG.md`.

## AI and third-party disclosure
In the product: Google Gemini (explanations and Coach feedback), browser speech recognition, Microsoft neural TTS via edge-tts (narration), ChatGPT image generation (story scenes). Photos: Wikimedia Commons, Pexels, Unsplash (credits in the repository). Fonts Rubik, Nunito (OFL); lucide-react (ISC).
