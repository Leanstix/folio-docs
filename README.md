# Folio

A lightweight, collaborative document workspace built for the Ajaia LLC AI-Native Full Stack Developer assessment.

Folio supports document creation, title editing, structured rich text, debounced autosave, UTF-8 text import, document search, and owner/editor/viewer sharing among three simulated users. It uses **optimistic concurrency**, not simultaneous character-level collaboration.

**Live assessment demo:** https://folio-docs.leanstixx.workers.dev

## Run locally

Requirements: Node.js 24.x (tested on 24.24.0); no runtime npm dependencies.

```sh
npm test
npm start
```

Open http://localhost:3000. Local documents persist in `data/folio.sqlite`. Set `DB_PATH` and `PORT` to override the defaults. The idempotent initial SQL migration runs at startup. Use a persistent volume in a container or hosted Node deployment.

The three demo identities (Maya Chen, Alex Morgan and Sam Rivera) share one browser-isolated workspace, not one global database namespace. Create a document as Maya, share it with Alex, switch accounts, then modify or revoke access. New browser profiles receive separate workspaces.

## Verification

```sh
npm test
npm install --no-save --package-lock=false playwright@1.62.1
npx playwright install chromium
npm start # in another terminal
node scripts/e2e.cjs
```

Set `FOLIO_URL` for the browser smoke test against a deployment. Set `CHROMIUM_PATH` to use an installed browser executable. Use a fresh database or browser context. GitHub Actions executes unit/integration tests and a separate browser workflow.

## Durable deployment (Cloudflare Workers + D1)

The Worker reuses the repository and API modules; D1 persists data independently of Worker instances. The assessment instance is deployed on the free tier with its D1 schema applied. For a separate deployment, provision your own D1 database and Workers subdomain.

```sh
npx wrangler login
npx wrangler d1 create folio-docs
# Substitute the returned database UUID in wrangler.toml.
npx wrangler d1 migrations apply folio-docs --remote
npx wrangler deploy
```

Check `/api/health` and execute the browser workflow with the returned URL. The assessment repository is connected to Workers Builds with the command `npx wrangler deploy`; apply future database migrations separately before deploying schema-dependent changes. Do not commit API tokens. Replace the configured D1 UUID when deploying to a different Cloudflare account.

Local HTTP cookies are not Secure by default; use HTTPS in deployed environments. The Worker automatically sets Secure for HTTPS. When hosting the Node server behind a TLS-terminating reverse proxy, preserve the original scheme/host in the application URL configuration (or use a signed trusted proxy configuration) before relying on Origin validation; use `SECURE_COOKIE=1`.

## Docs

- [Architecture](ARCHITECTURE.md)
- [API contract](API.md)
- [AI workflow disclosure](AI_WORKFLOW.md)
- [Submission checklist](SUBMISSION.md)
- [Walkthrough script](WALKTHROUGH.md)

**Assessment only:** simulated identity switching is intentional, not production authentication. Do not enter sensitive documents or real customer data.
