import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { USERS, EMPTY, Problem, requireTitle, validateContent } from './model.mjs';
export function createStore(path){
  const db=new DatabaseSync(path);
  db.exec(`
    PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS workspaces(id TEXT PRIMARY KEY, created_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS documents(
      id TEXT PRIMARY KEY, workspace TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
      owner TEXT NOT NULL, title TEXT NOT NULL, content TEXT NOT NULL,
      revision INTEGER NOT NULL DEFAULT 1, updated_at TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS documents_workspace ON documents(workspace);
    CREATE TABLE IF NOT EXISTS shares(
      document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('viewer','editor')),
      PRIMARY KEY(document_id,user_id));
  `);
  const now=()=>new Date().toISOString();
  const userExists=id=>USERS.some(u=>u.id===id);
  function workspace(id){
    if(typeof id==='string' && db.prepare('SELECT id FROM workspaces WHERE id=?').get(id))return id;
    const workspaceId=randomUUID();
    db.prepare('INSERT INTO workspaces VALUES(?,?)').run(workspaceId,now());
    return workspaceId;
  }
  function access(w,u,id){
    const doc=db.prepare('SELECT d.*,s.role FROM documents d LEFT JOIN shares s ON d.id=s.document_id AND s.user_id=? WHERE d.workspace=? AND d.id=?').get(u,w,id);
    if(!doc || (doc.owner!==u&&!doc.role)) throw new Problem(404,'Document not found or you do not have access.');
    return {...doc,role:doc.owner===u?'owner':doc.role};
  }
  function view(doc,includeContent=false){
    const {id,title,owner,role,revision,updated_at}=doc;
    return {id,title,owner,role,revision,updatedAt:updated_at,...(includeContent?{content:JSON.parse(doc.content)}:{})};
  }
  function create(w,u,title='Untitled document',content=EMPTY){
    const id=randomUUID();
    const cleanTitle=requireTitle(title),cleanContent=validateContent(content);
    db.prepare('INSERT INTO documents(id,workspace,owner,title,content,updated_at) VALUES(?,?,?,?,?,?)').run(id,w,u,cleanTitle,JSON.stringify(cleanContent),now());
    return view(access(w,u,id),true);
  }
  function update(w,u,id,data){
    const doc=access(w,u,id);
    if(doc.role==='viewer')throw new Problem(403,'You have view-only access.');
    if(!Number.isInteger(data.revision)||data.revision<1)throw new Problem(400,'A valid revision is required.');
    const title=requireTitle(data.title),content=JSON.stringify(validateContent(data.content));
    const result=db.prepare('UPDATE documents SET title=?,content=?,revision=revision+1,updated_at=? WHERE id=? AND revision=?').run(title,content,now(),id,data.revision);
    if(!result.changes)throw new Problem(409,'Someone saved a newer version. Copy your changes before reopening.');
    return view(access(w,u,id),true);
  }
  function owner(w,u,id){
    const doc=access(w,u,id);
    if(doc.role!=='owner')throw new Problem(403,'Only the owner can manage access.');
    return doc;
  }
  function share(w,u,id,target,role){
    owner(w,u,id);
    if(!userExists(target)||target===u||!['viewer','editor'].includes(role))throw new Problem(400,'Choose another demo user and a valid role.');
    db.prepare('INSERT INTO shares VALUES(?,?,?) ON CONFLICT(document_id,user_id) DO UPDATE SET role=excluded.role').run(id,target,role);
    return shares(w,u,id);
  }
  function shares(w,u,id){
    owner(w,u,id);
    return db.prepare('SELECT user_id AS userId,role FROM shares WHERE document_id=? ORDER BY user_id').all(id);
  }
  function revoke(w,u,id,target){
    owner(w,u,id);
    db.prepare('DELETE FROM shares WHERE document_id=? AND user_id=?').run(id,target);
    return shares(w,u,id);
  }
  function list(w,u){
    return db.prepare("SELECT d.*,CASE WHEN d.owner=? THEN 'owner' ELSE s.role END AS role FROM documents d LEFT JOIN shares s ON d.id=s.document_id AND s.user_id=? WHERE d.workspace=? AND (d.owner=? OR s.role IS NOT NULL) ORDER BY updated_at DESC").all(u,u,w,u).map(d=>view(d));
  }
  return {workspace,create,update,get:(w,u,id)=>view(access(w,u,id),true),list,share,shares,revoke,close:()=>db.close()};
}
