# Verification results

## Local Node 24.24.0

```
tests 7
suites 0
pass 7
fail 0
cancelled 0
skipped 0
todo 0
```

Coverage:
- Persist richer formatting, ownership and shares across SQLite restart.
- Private access, viewer/editor role enforcement, owner-only sharing, revocation, workspace isolation.
- Schema/format rejection, literal HTML as text, upload constraints.
- Exactly one winner among simultaneous saves of the same revision; viewer denied.
- API workspace session, sharing, revision conflict, invalid input, cross-origin denial and imports.
- Worker routing with CSP, Secure cookies, mock D1-shaped adapter and database readiness.
- Revocation injected between access lookup and conditional write; title/revision unchanged.

Real HTTP server smoke test passed: health, static assets, session cookie, document creation and retrieval.

## GitHub Actions

Run 50218285492: Node job passed; browser job failed because the title assertion ran before asynchronous document navigation completed. The test was corrected in c24e682aa641974db4eba2067c2b2b049808f092.

Run 50218588231: **both Node and browser jobs passed**. Browser log explicitly recorded:

```
PASS: browser creation, formatting, autosave, reload, sharing, editor, viewer, revocation, UTF-8 import
```

The revocation-race regression was added after that run and executed locally. The test uses real SQLite with an injected interleaving, not a real remote D1 database.

## Not verified

Local Playwright launch: blocked by missing Chromium binary; GitHub Actions supplied the browser and successfully ran the scenario.

## Expanded browser verification

GitHub Actions run **50218926542** passed both the Node and browser jobs, including the seventh regression test and a browser conflict recovery scenario. The scenario explicitly advances the document through a second API writer, then verifies the stale browser's draft stays intact and is saved as a new copy without overwriting the remote revision.

Browser log: PASS: browser creation, formatting, autosave, reload, sharing, editor, viewer, revocation, UTF-8 import, conflict recovery via save-as-copy

Artifact 17192274491 contains actual browser screenshots of dashboard, editor, sharing and conflict recovery, plus server request logs. The screenshots were visually inspected. This is hosted-runner evidence, separate from the following live smoke test.

## Live Cloudflare smoke test — December 18, 2026

- URL: https://folio-docs.leanstixx.workers.dev
- Worker version f54a3148: Ready, serving 100% of traffic when inspected. Subsequent deployment 098eb3fc reached Ready after pinning Wrangler.
- GET /api/health returned `{"data":{"status":"ok"}}` with the D1 health query successful.
- Created a document, edited its title and content, saw “All changes saved” and revision 3, reopened it following navigation, and confirmed persistence.
- Shared the document with Alex as Viewer; switched identities, reopened it, and observed “View only” with formatting controls disabled.
- This was an interactive live smoke test, not a load test or full remote automated suite.
