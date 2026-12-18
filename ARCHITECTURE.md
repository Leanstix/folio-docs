# Architecture and engineering decisions

## Scope

The target is a credible shared-document MVP within the assessment timebox: persistence, formatting, upload, role-based sharing and safe concurrent updates. A modular monolith avoids network hops, coordination complexity and separate release pipelines while preserving a portable application/data boundary.

```mermaid
flowchart LR
  UI[Browser dashboard and editor] -->|same-origin JSON API| HTTP[HTTP / Worker transport]
  HTTP --> V[Request validation and routing]
  V --> R[Document repository and authorization]
  R --> A[Database adapter]
  A --> S[(SQLite locally)]
  A --> D[(Cloudflare D1 deployment)]
```

| Module | Responsibility |
|---|---|
| public/app.js | Account, document navigation, API client, sharing and save state |
| public/editor.js | DOM selection, format commands, safe JSON serialization/rendering |
| api.mjs | HTTP validation, session cookie, error mapping, routing, correlation ID |
| model.mjs | Allowed content schema, titles, demo users and imports |
| repository.mjs | Document queries, scoped permissions and atomic revision changes |
| store.mjs | Node SQLite adapter and migration |
| worker.mjs | Worker transport, assets, D1 adapter, health and headers |

Node 24's native SQLite API and test runner remove production dependency installation. The Worker adapter is asynchronous so the same repository is used on both platforms. No ORM is needed for three small tables; SQL is parameterized and explicit. D1 uses SQL, not a process-local SQLite database.

## Data model

```mermaid
erDiagram
 WORKSPACES ||--o{ DOCUMENTS : contains
 DOCUMENTS ||--o{ SHARES : grants
 WORKSPACES {
  text id PK
  text created_at
 }
 DOCUMENTS {
  text id PK
  text workspace FK
  text owner
  text title
  text content
  int revision
  text updated_at
 }
 SHARES {
  text document_id PK,FK
  text user_id PK
  text role
 }
```

The composite share key prevents duplicate grants. Role constraint restricts values to editor/viewer; ownership is immutable and separate from shares. Foreign keys enforce referential integrity and cascade deletions. A workspace index narrows queries. Seeded identities are immutable application constants. Production needs a users table, membership foreign keys, audit trail and explicit ownership transfer semantics.

## Authorization

Each new browser receives a random UUID bearer workspace cookie, scoped HttpOnly, SameSite=Strict, Path=/ and Secure on HTTPS. It is never returned in JSON. A demo identity is chosen using X-Folio-User, deliberately switchable among three known users. Every protected query combines workspace and document identity; object visibility rules avoid exposing inaccessible document existence (404). A known viewer receives 403 on edits; only owners manage shares. Permission enforcement is in the repository, not UI.

This is intentionally not account authentication. Anyone with the workspace cookie can impersonate all three demo identities. A production design would use external identity, signed sessions, workspace tenancy and membership records, CSRF tokens/appropriate same-site cookies, permission audit logs, data retention and rate limits.

## Content and import

Documents store an allowlisted JSON tree rather than raw HTML. Text and formatting are reconstructed through DOM APIs, never innerHTML. Server validation strips unknown attributes, restricts node kinds/nesting, caps depth, node count and text size. Plain text import is limited to 200 KB, UTF-8, and .txt; the filename becomes a normalized title. Literal HTML remains inert text.

The frontend uses contenteditable and native edit commands to avoid dependency and build overhead. Native commands are deprecated and browser behavior varies; adopting ProseMirror/Tiptap or Lexical is preferable for a production editor, especially complex selections, composition, stable history and cross-browser behavior. Clipboard paste intentionally imports plain text and drop is disabled to avoid executable or unsupported DOM content.

## Revision-based autosave

```mermaid
sequenceDiagram
 participant C as Editor
 participant A as API
 participant D as Database
 C->>A: PATCH title/content + revision 7
 A->>D: UPDATE WHERE workspace/id/revision=7 AND owner/editor
 alt Matching revision and authorized
 D-->>A: RETURNING revision 8
 A-->>C: 200 + revision 8
 else Stale or permission lost
 D-->>A: no matching rows
 A->>D: check current access
 A-->>C: 409, 403 or 404
 end
```

Each input debounces a save by 700 ms. Saves are serialized within a tab; modifications during an in-flight save trigger another save with the returned revision. Local recovery uses a document-and-demo-user keyed browser draft. On conflict or failed network/permission requests, the client retains the draft and provides retry (where applicable), save as copy, or open latest. Leaving with unsaved changes requires confirmation. Recovery storage is best-effort and is not encrypted, so never use real sensitive data.

The conditional UPDATE enforces permission and expected revision within the same statement, avoiding a check/write race with editor revocation. UPDATE RETURNING guarantees the response corresponds to the committed update. A second lookup distinguishes inaccessible, viewer and stale states. This is not a merge algorithm or live CRDT. Concurrent editors can create conflicting drafts; conflict recovery is explicit.

## Security and operations

- Parameterized SQL; no client-controlled SQL fragments.
- Strict same-origin writes with identity header; reject cross-site requests and non-JSON write payloads.
- Limit streaming bodies to 1.5 MB; text content and imports have lower domain limits.
- Conservative CSP, no inline scripts, clickjacking and MIME-sniffing protection.
- Request correlation IDs, structured request metadata (method/status/duration), no content or cookie logging.
- Local SQLite WAL and busy timeout. D1 production health checks schema access.
- No secrets in the repository. Persistent D1 database, not serverless ephemeral disk.
- Untrusted client identities are a demo convention; do not treat them as authentication credentials.

## Deliberately excluded and scale path

No real-time cursor presence, CRDT/OT, rich media, PDF/DOCX parsing, revision timeline, comments, or search index. Title search filters the already authorized list in memory; pagination plus scoped SQL search is the next step for large workspaces. Add rate limits, scheduled lifecycle pruning of abandoned workspaces, DB backup/restore drills, robust monitoring, actual authentication and a mature editor before public production use. Browser workflow passed in GitHub Actions; deployed smoke tests remain necessary before claiming deployment readiness.
