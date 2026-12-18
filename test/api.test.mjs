import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createStore} from '../store.mjs';
import {handleApi} from '../api.mjs';
const log={info(){},error(){}};
const content=[{type:'p',children:[{type:'strong',children:[{type:'text',text:'Hello'}]}]}];
test('API enforces workspace, roles, revision, validation and import',async()=>{
 const s=createStore(':memory:');
 const call=async(path,method='GET',user='maya',cookie='',body,headers={})=>{
  const response=await handleApi(new Request('https://folio.test/api'+path,{method,headers:{'x-folio-user':user,cookie,'content-type':'application/json',...headers},...(body!==undefined?{body:JSON.stringify(body)}:{})}),s,{log,secure:true});
  return {status:response.status,body:await response.json(),cookie:response.headers.get('set-cookie')?.split(';')[0]};
 };
 try{
  const session=await call('/session');assert.equal(session.status,200);const c=session.cookie;
  const other=(await call('/session')).cookie;assert.notEqual(c,other);
  assert.equal((await call('/documents')).status,401);
  const created=await call('/documents','POST','maya',c,{title:'Test',content});assert.equal(created.status,201);
  const id=created.body.data.id,p='/documents/'+id;
  assert.equal((await call(p,'GET','maya',other)).status,404);
  assert.equal((await call(p,'GET','alex',c)).status,404);
  assert.equal((await call(p+'/shares','POST','maya',c,{userId:'alex',role:'viewer'})).status,200);
  assert.equal((await call(p,'PATCH','alex',c,{title:'No',content,revision:1})).status,403);
  assert.equal((await call(p+'/shares','POST','alex',c,{userId:'sam',role:'editor'})).status,403);
  assert.equal((await call(p+'/shares','POST','maya',c,{userId:'alex',role:'editor'})).status,200);
  assert.equal((await call(p,'PATCH','alex',c,{title:'Yes',content,revision:1})).body.data.revision,2);
  assert.equal((await call(p,'PATCH','maya',c,{title:'Stale',content,revision:1})).status,409);
  assert.equal((await call(p+'/shares/alex','DELETE','maya',c)).status,200);
  assert.equal((await call(p,'GET','alex',c)).status,404);
  assert.equal((await call('/documents/import','POST','maya',c,{filename:'../Notes.txt',text:'<script>\nHello'})).body.data.title,'Notes');
  assert.equal((await call('/documents/import','POST','maya',c,{filename:'a.pdf',text:'a'})).status,400);
  assert.equal((await call('/documents','POST','maya',c,{title:'x',content:[{type:'script'}]})).status,400);
  assert.equal((await call('/documents','POST','maya',c,{title:'x'},{origin:'https://evil.test'})).status,403);
 }finally{s.close();}
});
