CREATE TABLE IF NOT EXISTS workspaces(id TEXT PRIMARY KEY, created_at TEXT NOT NULL);
--> statement-breakpoint
    CREATE TABLE IF NOT EXISTS documents(
      id TEXT PRIMARY KEY, workspace TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
      owner TEXT NOT NULL, title TEXT NOT NULL, content TEXT NOT NULL,
      revision INTEGER NOT NULL DEFAULT 1, updated_at TEXT NOT NULL);
--> statement-breakpoint
    CREATE INDEX IF NOT EXISTS documents_workspace ON documents(workspace);
--> statement-breakpoint
    CREATE TABLE IF NOT EXISTS shares(
      document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('viewer','editor')),
      PRIMARY KEY(document_id,user_id));
