# AI workflow disclosure

ChatGPT/Codex acted as an engineering collaborator during the assessment. It generated the initial SQLite model, repository refactor, REST API, frontend, tests, deployment adapter, CI configuration, and documentation. The candidate provided the project brief, goals, constraints, architecture preferences and micro-commit workflow. Human review of this code and the walkthrough recording remain the candidate's responsibility; no unperformed human work is claimed.

## Engineering decisions

- Recovered the prior implementation and preserved its existing commit rather than restarting.
- Converted the local repository to an async adapter for shared SQLite/D1 logic.
- Rejected a two-step permission check as sufficient for saves: revision and edit permission are enforced in the same SQL UPDATE.
- Selected structured JSON and allowlisted DOM rendering over storing and rendering arbitrary HTML.
- Chose a dependency-light native editor within the assessment timebox instead of adding a heavy rich-text stack, while acknowledging limitations.
- Selected D1 rather than deploying a database on an ephemeral serverless filesystem.
- Preserved private repository visibility and incremental commit history.

## Verification and constraints

Executed Node 24 native tests against SQLite, API handlers and a D1-shaped adapter; seven test cases passed with zero failures. Executed a real HTTP server smoke test for static assets, health, cookie bootstrap, document creation and retrieval. Frontend JS syntax was checked. Local Playwright execution was blocked by the missing Chromium binary. GitHub Actions run 50218285492 initially failed a premature async-navigation assertion; the corrected run 50218588231 passed both Node and browser jobs, including creation, formatting, autosave, reopening, sharing, editor/viewer restrictions, revocation, and import. D1 adapter simulation is not proof of a deployed database. The subsequent targeted test reproduces revocation between the access lookup and conditional write. GitHub Actions run 50218926542 subsequently passed both jobs with the conflict-recovery browser scenario and seventh regression test; screenshots were captured. Cloudflare Workers and remote D1 were subsequently provisioned, and the live browser smoke test verified health, document persistence, sharing and the viewer interface. A human walkthrough recording remains required.

AI-generated code is not automatically accepted as correct. The tests, source and architecture notes are intended to make decisions and limitations inspectable.
