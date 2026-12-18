# Ajaia LLC — Folio assessment

Candidate: Aleshinloye Olamilekan Oluwatosin

Source: https://github.com/Leanstix/folio-docs (private; source archive supplied to reviewers separately).

## Delivery status

- Implemented: document dashboard, creation, rich-text editor, autosave, search, persistence, text upload, role-based sharing and switching among three demo users.
- Verified locally: seven automated tests pass on Node 24.24.0; HTTP server smoke test passes; JavaScript syntax checks pass.
- Configured: GitHub Actions and Cloudflare Workers/D1 deployment. GitHub Actions runs 50218588231 and 50218926542 passed Node and browser jobs, including conflict recovery in the latter. Browser screenshots and request logs are included in Folio_Browser_Evidence.zip.
- Pending: Cloudflare account provisioning and live smoke test; candidate review and video.
- No live URL is claimed until verified.

Read README.md for setup; ARCHITECTURE.md and API.md for implementation; AI_WORKFLOW.md for honest attribution; WALKTHROUGH.md for recording instructions.

The demo deliberately uses simulated identities, not production authentication. Do not upload sensitive data. This is an assessment MVP.
