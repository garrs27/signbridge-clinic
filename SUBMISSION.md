# Paste-ready submission — SignBridge Clinic (FINAL gate: do not submit until every <...> is filled and verified live)
Form: sign-speak.com/hackathon · Deadline 31 Dec 2026 23:59 ET = 1 Jan 2027 11:59 WIB
- Name: Garrs27 | Email: garrfreelance@gmail.com | Team: (blank, solo) | Country: Indonesia
- Project name: SignBridge Clinic
- Short description: A Deaf patient signs to a camera; IRIS 5 translates ASL to English, flags triage urgency for staff, speaks it aloud, and staff replies return as a signing avatar with captions.
- Problem/who: Deaf ASL users at clinic desks are handed a pen or wait for interpreters; symptoms and urgency get lost. SignBridge lets them be understood immediately, in their own language, and receive replies in sign — not just text.
- Which parts are new: Everything. Built fresh during the submission period: web app, IRIS 5 integration, triage-flag layer, voice-out and avatar-reply flow.
- Working prototype: <LIVE URL — deploy first, verify /api/health apiKeyConfigured=true, must stay up thru Jan 5 2027>
- Demo video: <YouTube unlisted URL, ≤3:00, recorded with a REAL ASL clip through IRIS 5 — demo-draft.mp4 in repo is a pre-key slideshow draft, NOT the final video>
- Integration: POST /v1/files + /v1/sign/translations (iris.5.view, VTT), /v1/sign/generations (avatar reply), /v1/audio/speech (voice-out). Secret key server-side only (env SIGN_SPEAK_API_KEY).
- Technical verification: public repo <GitHub URL> + live demo + API usage on the hackathon key.
- Feedback: docs.sign-speak.com quickstart/inputs made integration fast; purpose-before-file upload rule and job polling were clear. Improvement: a one-page realtime WebRTC example would help desk-style use cases.

## Pre-submit checklist (parent, exact order)
1. Portal client.sign-speak.com login jalur tim (garrfreelance) → accept API terms → create secret key → vault/mode600, never print/chat.
2. Set SIGN_SPEAK_API_KEY in deploy env only; verify /api/health apiKeyConfigured=true.
3. Test 1 real ASL clip end-to-end (translate+triage+speak) and 1 avatar generation; fix or honestly note failures.
4. Deploy: zero-dep Node ≥18, start `node server.js` (package.json present), PORT from env. Verify live URL HTTP 200 + health.
5. Public GitHub repo (garrs27) — no key/.env committed (.gitignore covers .env).
6. Record final demo ≤3:00 per DEMO-SCRIPT.md with real clip, upload unlisted YouTube.
7. Fill every <...> above, leader audit, submit FINAL once before 1 Jan 2027 11:59 WIB. Screenshot confirmation.
