# SignBridge Clinic

**A Deaf patient signs. The clinic understands.**

Built for the Sign-Speak IRIS 5 Hackathon (Dec 2026) by Garrs27.
All code in this repo is new, written during the submission period.

## The problem
At a clinic front desk, a Deaf patient who signs ASL is usually handed a
pen, or told to wait for an interpreter who may never come. Symptoms get
flattened into scribbles; urgency gets lost.

## What it does (one golden path, both directions)
1. **Patient signs** — record in the browser, upload a clip, or paste a
   video URL. Sign-Speak **IRIS 5** (`iris.5.view`) translates ASL to
   English with timed segments + VTT captions.
2. **Triage card** — the translation is scanned for pain, chest/breathing,
   fever, allergy, medication, duration and emergency language; urgent
   flags alert staff immediately instead of sitting in a transcript.
3. **Voice out** — one tap speaks the translation aloud
   (`POST /audio/speech`) so staff hear it while they work.
4. **Staff replies in sign** — typed text becomes a signing-avatar video
   (`POST /sign/generations`) the patient watches, with captions.

## Sign-Speak integration (the core, not a sticker)
Remove the API and nothing works — that is the point.
- `POST /v1/files` (purpose-first multipart) → poll `GET /v1/files/{id}`
- `POST /v1/sign/translations` `{model:"iris.5.view", input:{file_id|url|data}, response_format:"vtt"}` → poll job
- `POST /v1/sign/generations` `{text}` → poll job → avatar MP4
- `POST /v1/audio/speech` `{input, voice}` → MP3 (synchronous)
- Secret key (`s8k_sk_…`) stays server-side in `SIGN_SPEAK_API_KEY`;
  the browser never sees it.

## Run it
```bash
export SIGN_SPEAK_API_KEY=s8k_sk_...   # from client.sign-speak.com
node server.js                          # http://localhost:8787
```
No dependencies. Node ≥ 18 (global fetch).

## Accessibility choices
Keyboard-focusable controls, `aria-live` translation output, high-contrast
dark UI, large type, captions (VTT) on every translation, and the reply
path is signed video — not text-only, because ASL is the patient's language.

## Honest limits
Prototype: triage flags are keyword-based aids, not diagnosis; a qualified
interpreter remains the standard for complex care. IRIS 5 accuracy is
Sign-Speak's published benchmark, not ours.

## Judges — try it in 60 seconds (no account)
1. Open the live link. Tap **▶ Try Sign-Speak sample ASL clip** (official
   Sign-Speak demo clip) — or record/upload your own signing, or paste a URL.
2. IRIS 5 translation appears with timed segments, a colour-coded triage
   card (URGENT / PRIORITY / ROUTINE + score) and elapsed-time status.
   Tap **Speak** to hear it; **Export transcript** saves a .txt for the chart.
3. Staff side: tap a preset or type a reply → **Generate signing avatar** →
   the patient watches it signed, with captions.
No clip handy? "Preview triage card (SAMPLE text)" shows the triage layer,
clearly labelled as sample text, not IRIS output.

## Architecture
Browser (camera/upload/URL, aria-live output) → zero-dependency Node server
(key server-side only, never in the browser) → Sign-Speak API v1:
`/files` → `/sign/translations` (iris.5.view, VTT) → triage scoring
(negation-aware: "no chest pain" does not false-alarm) → `/audio/speech`
voice-out; staff text → `/sign/generations` avatar. Job polling with
elapsed-time feedback; honest 503 + demo banner if the key is absent —
the UI never dead-ends. `node test.js` = 6 smoke/unit checks, ALL PASS.

## Deploy (free tier, stays up through judging Jan 1–5 2027)
Render: New → Blueprint → this repo (`render.yaml` included) → set env
`SIGN_SPEAK_API_KEY` → deploy → verify `/api/health` shows
`apiKeyConfigured:true`. Or Docker: `docker build -t signbridge . &&
docker run -e SIGN_SPEAK_API_KEY=… -p 8787:8787 signbridge`.
