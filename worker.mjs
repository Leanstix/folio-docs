import {repository} from './repository.mjs';
import {handleApi} from './api.mjs';
const security={'Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY'};
export function d1Adapter(binding){
 return {
  get:async(sql,...args)=>binding.prepare(sql).bind(...args).first(),
  all:async(sql,...args)=>(await binding.prepare(sql).bind(...args).all()).results,
  run:async(sql,...args)=>({changes:(await binding.prepare(sql).bind(...args).run()).meta.changes})
 };
}
export default {
 async fetch(request,env){
  const url=new URL(request.url);
  if(url.pathname==='/api/health'){
   try{await env.DB.prepare('SELECT id FROM workspaces LIMIT 1').first();}
   catch{return Response.json({error:{message:'Database unavailable.'}},{status:503,headers:{'Cache-Control':'no-store'}});}
  }
  const response=url.pathname.startsWith('/api/')?await handleApi(request,repository(d1Adapter(env.DB)),{secure:url.protocol==='https:'}):await env.ASSETS.fetch(request);
  const headers=new Headers(response.headers);for(const [key,value] of Object.entries(security))headers.set(key,value);
  return new Response(response.body,{status:response.status,statusText:response.statusText,headers});
 }
};
