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

Executed Node 24 native tests against SQLite, API handlers and a D1-shaped adapter; six test cases passed with zero failures. Executed a real HTTP server smoke test for static assets, health, cookie bootstrap, document creation and retrieval. Frontend JS syntax was checked. A Playwright browser scenario was authored, but local execution was blocked by the missing Chromium binary. GitHub Actions was queued. D1 adapter simulation is not proof of a deployed database. A verified live deployment and human walkthrough recording are still required.

AI-generated code is not automatically accepted as correct. The tests, source and architecture notes are intended to make decisions and limitations inspectable.
