# Candidate walkthrough — 3–5 minutes

Record only functionality you have personally verified. If live deployment or automated browser tests are pending, say so directly.

**0:00–0:30 — Product and architecture.** Open Folio. Explain the dependency-light browser frontend, shared REST handler, repository and SQLite/D1 adapters. Show the private repo and incremental commits.

**0:30–1:30 — Create, edit, save.** As Maya create a document called Launch plan. Add a heading, a bold phrase, and a bulleted list. Explain the save status and revision; wait for saved, refresh and reopen. Show that the title and formatting survived.

**1:30–2:00 — Import.** Import a small UTF-8 .txt file. Show its title derived from the filename and its editable text. Explain limitations (200 KB, no executable HTML).

**2:00–3:00 — Sharing.** Share Launch plan with Alex as editor. Switch accounts and open Shared with me. Edit and save. Switch back to Maya and confirm persisted changes; downgrade Alex to viewer and demonstrate the disabled editor. Revoke Alex and demonstrate the document disappears. Explain demo identity switching and per-workspace cookie isolation.

**3:00–3:40 — Concurrency and security.** Show repository UPDATE WHERE revision and edit role predicates. Describe the 409 response and preservation of a local draft; distinguish this from CRDT or OT. Show the executed authorization and concurrency tests and explain the role checks in the API.

**3:40–4:30 — Deployment and tradeoffs.** Show the live deployment only if verified; otherwise explain the provisioned configuration and remaining action. Explain the durable D1 model, why the native editor was chosen for speed, where production authentication, richer editor semantics and rate limiting would be added, and how AI accelerated the code. Close by showing the test output and documentation.
