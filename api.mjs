import {USERS,Problem,textImport} from './model.mjs';
const MAX_BODY=1_500_000;
const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
async function body(req){
 if(!req.headers.get('content-type')?.startsWith('application/json'))throw new Problem(415,'Send application/json.');
 if(Number(req.headers.get('content-length'))>MAX_BODY)throw new Problem(413,'Request too large.');
 const reader=req.body?.getReader();let size=0;const chunks=[];
 if(reader)while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>MAX_BODY){await reader.cancel();throw new Problem(413,'Request too large.');}chunks.push(value);}
 const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
 try{const value=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));if(!value||typeof value!=='object'||Array.isArray(value))throw Error();return value;}catch{throw new Problem(400,'Invalid JSON object.');}
}
export async function handleApi(req,store,{log=console,secure=false}={}){
 const requestId=crypto.randomUUID(),start=Date.now(),url=new URL(req.url),path=url.pathname,method=req.method;
 const respond=(data,status=200,extra={})=>new Response(JSON.stringify(data),{status,headers:{...headers,'X-Request-ID':requestId,...extra}});
 let status=500;
 try{
  const finish=(data,code=200,extra)=>{status=code;return respond({data},code,extra);};
  if(path==='/api/health'&&method==='GET')return finish({status:'ok'});
  if(!['GET','HEAD'].includes(method)){
   if(req.headers.get('origin')&&req.headers.get('origin')!==url.origin)throw new Problem(403,'Origin is not allowed.');
   if(req.headers.get('sec-fetch-site')==='cross-site')throw new Problem(403,'Cross-site request rejected.');
  }
  const user=req.headers.get('x-folio-user')||'maya';
  if(!USERS.some(u=>u.id===user))throw new Problem(400,'Unknown demo user.');
  const cookie=req.headers.get('cookie')?.split(';').map(x=>x.trim()).find(x=>x.startsWith('folio_workspace='))?.slice(16);
  if(path==='/api/session'&&method==='GET'){
   const w=await store.workspace(uuid.test(cookie||'')?cookie:undefined);
   return finish({user:USERS.find(u=>u.id===user),users:USERS},200,{'Set-Cookie':('folio_workspace='+w+'; Path=/; HttpOnly; SameSite=Strict; Max-Age=2592000'+(secure?'; Secure':''))});
  }
  if(!uuid.test(cookie||'')||!await store.hasWorkspace(cookie))throw new Problem(401,'Open the workspace first.');
  if(method!=='GET'&&!req.headers.has('x-folio-user'))throw new Problem(403,'Demo identity header required.');
  const w=cookie;
  if(path==='/api/users'&&method==='GET')return finish(USERS);
  if(path==='/api/documents'&&method==='GET')return finish(await store.list(w,user));
  if(path==='/api/documents'&&method==='POST'){const b=await body(req);return finish(await store.create(w,user,b.title,b.content),201);}
  if(path==='/api/documents/import'&&method==='POST'){const b=await body(req),d=textImport(b.filename,b.text);return finish(await store.create(w,user,d.title,d.content),201);}
  const match=path.match(/^\/api\/documents\/([^/]+)(?:\/shares(?:\/([^/]+))?)?$/);
  if(match&&uuid.test(match[1])){
   const [,id,target]=match;
   if(path.endsWith('/shares')){
    if(method==='GET')return finish(await store.shares(w,user,id));
    if(method==='POST'){const b=await body(req);return finish(await store.share(w,user,id,b.userId,b.role));}
   }else if(target&&method==='DELETE')return finish(await store.revoke(w,user,id,target));
   else if(!target){
    if(method==='GET')return finish(await store.get(w,user,id));
    if(method==='PATCH')return finish(await store.update(w,user,id,await body(req)));
   }
  }
  throw new Problem(404,'Endpoint not found.');
 }catch(error){
  status=error instanceof Problem?error.status:500;
  if(status===500)log.error?.({requestId,error:error.message});
  return respond({error:{message:status===500?'Unexpected server error.':error.message,requestId}},status);
 }finally{log.info?.({requestId,method,path:path.replace(/[0-9a-f-]{36}/gi,':id'),status,durationMs:Date.now()-start});}
}
