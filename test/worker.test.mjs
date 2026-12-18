import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import worker from '../worker.mjs';
test('worker routes static assets with CSP and uses D1-shaped bindings for durable operations',async()=>{
 const db=new DatabaseSync(':memory:');db.exec(readFileSync(new URL('../drizzle/0000_initial.sql',import.meta.url),'utf8'));
 const DB={prepare(sql){const statement=db.prepare(sql);const bind=(...args)=>({first:async()=>statement.get(...args)||null,all:async()=>({results:statement.all(...args)}),run:async()=>({meta:statement.run(...args)})});return {...bind(),bind};}};
 const env={DB,ASSETS:{fetch:async()=>new Response('Folio')}};
 try{
  const get=(path,opts)=>worker.fetch(new Request('https://folio.test'+path,opts),env);
  assert.equal((await get('/')).headers.get('X-Frame-Options'),'DENY');
  assert.equal((await get('/api/health')).status,200);
  const s=await get('/api/session');assert.match(s.headers.get('set-cookie'),/Secure/);
  const cookie=s.headers.get('set-cookie').split(';')[0];
  const d=await get('/api/documents',{method:'POST',headers:{cookie,'x-folio-user':'maya','content-type':'application/json'},body:JSON.stringify({title:'Worker document'})});
  assert.equal(d.status,201);
  const id=(await d.json()).data.id;
  assert.equal((await get('/api/documents/'+id,{headers:{cookie}})).status,200);
 }finally{db.close();}
});
