# Folio REST API

Base path: /api. Requests and responses are JSON except static assets. Success response: `{"data": ...}`. Error response: `{"error":{"message":"...","requestId":"..."}}`. Each response includes X-Request-ID.

## Session

Call GET /api/session first to obtain the HttpOnly workspace cookie; preserve that cookie on subsequent requests. Set X-Folio-User to maya, alex or sam (default Maya on GET). Mutations require the header. JSON mutations require Content-Type: application/json. The server rejects foreign Origin headers and cross-site fetches.

| Method | Path | Body | Response |
|---|---|---|---|
| GET | /health | — | 200 status |
| GET | /session | — | 200 user and users; workspace cookie |
| GET | /users | — | 200 demo users |
| GET | /documents | — | 200 documents visible to actor |
| POST | /documents | title?, content? | 201 full document |
| GET | /documents/:id | — | 200 full document |
| PATCH | /documents/:id | title, content, revision | 200 updated document |
| POST | /documents/import | filename, text | 201 full document |
| GET | /documents/:id/shares | — | 200 grants (owner only) |
| POST | /documents/:id/shares | userId, role | 200 updated grants (owner only) |
| DELETE | /documents/:id/shares/:userId | — | 200 updated grants (owner only) |

Example full document:

```json
{"id":"<uuid>","title":"Project plan","owner":"maya","role":"owner","revision":1,"updatedAt":"2026-12-18T00:00:00.000Z","content":[{"type":"p","children":[{"type":"strong","children":[{"type":"text","text":"Hello"}]}]}]}
```

PATCH requires the complete title and content snapshot and previously retrieved revision. Roles: owner, editor, viewer. Assignable roles: editor and viewer. Unauthenticated workspace: 401. Invalid data: 400; insufficient visible permission: 403; inaccessible resource: 404; stale revision: 409; excessive size: 413; unsupported content type: 415; unexpected failure: 500; D1 unavailable: 503 on Worker health. Never retry a 409 by blindly changing the revision.
