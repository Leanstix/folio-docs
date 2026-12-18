import { USERS, EMPTY, Problem, requireTitle, validateContent } from './model.mjs';
export function repository(db){
  const randomUUID=()=>crypto.randomUUID();
  const now=()=>new Date().toISOString();
  const userExists=id=>USERS.some(u=>u.id===id);
  async function workspace(id){
    if(typeof id==='string' && await db.get('SELECT id FROM workspaces WHERE id=?',id))return id;
    const workspaceId=randomUUID();
    await db.run('INSERT INTO workspaces VALUES(?,?)',workspaceId,now());
    return workspaceId;
  }
  async function access(w,u,id){
    const doc=await db.get('SELECT d.*,s.role FROM documents d LEFT JOIN shares s ON d.id=s.document_id AND s.user_id=? WHERE d.workspace=? AND d.id=?',u,w,id);
    if(!doc || (doc.owner!==u&&!doc.role)) throw new Problem(404,'Document not found or you do not have access.');
    return {...doc,role:doc.owner===u?'owner':doc.role};
  }
  function view(doc,includeContent=false){
    const {id,title,owner,role,revision,updated_at}=doc;
    return {id,title,owner,role,revision,updatedAt:updated_at,...(includeContent?{content:JSON.parse(doc.content)}:{})};
  }
  async function create(w,u,title='Untitled document',content=EMPTY){
    const id=randomUUID();
    const cleanTitle=requireTitle(title),cleanContent=validateContent(content);
    await db.run('INSERT INTO documents(id,workspace,owner,title,content,updated_at) VALUES(?,?,?,?,?,?)',id,w,u,cleanTitle,JSON.stringify(cleanContent),now());
    return view(await access(w,u,id),true);
  }
  async function update(w,u,id,data){
    const doc=await access(w,u,id);
    if(doc.role==='viewer')throw new Problem(403,'You have view-only access.');
    if(!Number.isInteger(data.revision)||data.revision<1)throw new Problem(400,'A valid revision is required.');
    const title=requireTitle(data.title),content=JSON.stringify(validateContent(data.content));
    const updated=await db.get(`UPDATE documents SET title=?,content=?,revision=revision+1,updated_at=?
      WHERE id=? AND workspace=? AND revision=? AND (owner=? OR EXISTS
      (SELECT 1 FROM shares WHERE document_id=documents.id AND user_id=? AND role='editor'))
      RETURNING *`,title,content,now(),id,w,data.revision,u,u);
    if(!updated){
      const current=await access(w,u,id);
      if(current.role==='viewer')throw new Problem(403,'You have view-only access.');
      throw new Problem(409,'Someone saved a newer version. Your local changes are intact.');
    }
    return view({...updated,role:updated.owner===u?'owner':'editor'},true);
  }
  async function owner(w,u,id){
    const doc=await access(w,u,id);
    if(doc.role!=='owner')throw new Problem(403,'Only the owner can manage access.');
    return doc;
  }
  async function share(w,u,id,target,role){
    await owner(w,u,id);
    if(!userExists(target)||target===u||!['viewer','editor'].includes(role))throw new Problem(400,'Choose another demo user and a valid role.');
    await db.run('INSERT INTO shares VALUES(?,?,?) ON CONFLICT(document_id,user_id) DO UPDATE SET role=excluded.role',id,target,role);
    return shares(w,u,id);
  }
  async function shares(w,u,id){
    await owner(w,u,id);
    return await db.all('SELECT user_id AS userId,role FROM shares WHERE document_id=? ORDER BY user_id',id);
  }
  async function revoke(w,u,id,target){
    await owner(w,u,id);
    await db.run('DELETE FROM shares WHERE document_id=? AND user_id=?',id,target);
    return shares(w,u,id);
  }
  async function list(w,u){
    return (await db.all("SELECT d.id,d.title,d.owner,d.revision,d.updated_at,CASE WHEN d.owner=? THEN 'owner' ELSE s.role END AS role FROM documents d LEFT JOIN shares s ON d.id=s.document_id AND s.user_id=? WHERE d.workspace=? AND (d.owner=? OR s.role IS NOT NULL) ORDER BY updated_at DESC",u,u,w,u)).map(d=>view(d));
  }
  return {workspace,hasWorkspace:async id=>Boolean(await db.get('SELECT id FROM workspaces WHERE id=?',id)),create,update,get:async(w,u,id)=>view(await access(w,u,id),true),list,share,shares,revoke};
}
