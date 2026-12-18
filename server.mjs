import {createServer} from 'node:http';
import {Readable} from 'node:stream';
import {readFile} from 'node:fs/promises';
import {mkdirSync} from 'node:fs';
import {dirname} from 'node:path';
import {createStore} from './store.mjs';
import {handleApi} from './api.mjs';
const types={'/':'text/html; charset=utf-8','/app.js':'text/javascript; charset=utf-8','/export.js':'text/javascript; charset=utf-8','/editor.js':'text/javascript; charset=utf-8','/style.css':'text/css; charset=utf-8'};
const security={'Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY'};
export function createApp(store){
 return createServer(async(req,res)=>{
  try{
   const origin='http://'+(req.headers.host||'localhost');
   const url=new URL(req.url,origin);
   if(url.pathname.startsWith('/api/')){
    const request=new Request(url,{method:req.method,headers:req.headers,...(!['GET','HEAD'].includes(req.method)?{body:Readable.toWeb(req),duplex:'half'}:{})});
    const response=await handleApi(request,store,{secure:process.env.SECURE_COOKIE==='1'});
    res.writeHead(response.status,{...security,...Object.fromEntries(response.headers)});
    res.end(Buffer.from(await response.arrayBuffer()));return;
   }
   if(!Object.hasOwn(types,url.pathname)||!['GET','HEAD'].includes(req.method)){res.writeHead(404,security);res.end('Not found');return;}
   const data=await readFile(new URL('./public/'+(url.pathname==='/'?'index.html':url.pathname.slice(1)),import.meta.url));
   res.writeHead(200,{...security,'Content-Type':types[url.pathname],'Cache-Control':'no-cache'});res.end(req.method==='HEAD'?undefined:data);
  }catch(e){console.error(e.message);if(!res.headersSent)res.writeHead(500,security);res.end('Unexpected server error');}
 });
}
if(process.argv[1]&&import.meta.url===new URL('file:'+process.argv[1]).href){
 const path=process.env.DB_PATH||'data/folio.sqlite';mkdirSync(dirname(path),{recursive:true});
 const store=createStore(path),server=createApp(store);server.listen(Number(process.env.PORT||3000),'0.0.0.0',()=>console.log('Folio listening'));
 for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>server.close(()=>{store.close();process.exit(0);}));
}
