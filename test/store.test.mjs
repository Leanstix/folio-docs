import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createStore} from '../store.mjs';
import {textImport,validateContent} from '../model.mjs';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const rich=[{type:'h1',children:[{type:'strong',children:[{type:'text',text:'Project brief'}]}]},{type:'ul',children:[{type:'li',children:[{type:'u',children:[{type:'em',children:[{type:'text',text:'Next action'}]}]}]}]}];
const fails=(fn,status)=>assert.throws(fn,e=>e.status===status);
test('persistence preserves rich formatting, ownership and sharing across restart',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'folio-')); const path=join(dir,'test.sqlite');
 let s=createStore(path);
 try{
  const w=(await s.workspace());const d=(await s.create(w,'maya','Launch plan',rich));
  (await s.update(w,'maya',d.id,{title:'Launch plan v2',content:rich,revision:1}));
  (await s.share(w,'maya',d.id,'alex','editor'));s.close();s=createStore(path);
  assert.equal((await s.workspace(w)),w);assert.deepEqual((await s.get(w,'alex',d.id)).content,rich);
  assert.equal((await s.list(w,'alex'))[0].role,'editor');assert.equal((await s.list(w,'maya'))[0].title,'Launch plan v2');
 }finally{s.close();rmSync(dir,{recursive:true,force:true});}
});
test('access gates: private, viewer, editor, owner-only sharing, revocation and workspace isolation',async()=>{
 const s=createStore(':memory:');try{
 const w=(await s.workspace()),other=(await s.workspace());const d=(await s.create(w,'maya','Private'));
 await assert.rejects(()=>s.get(w,'alex',d.id),e=>e.status===404);await assert.rejects(()=>s.get(other,'maya',d.id),e=>e.status===404);
 (await s.share(w,'maya',d.id,'alex','viewer'));
 assert.equal((await s.get(w,'alex',d.id)).role,'viewer');
 await assert.rejects(()=>s.update(w,'alex',d.id,{title:'Bad',content:rich,revision:1}),e=>e.status===403);
 await assert.rejects(()=>s.share(w,'alex',d.id,'sam','editor'),e=>e.status===403);
 (await s.share(w,'maya',d.id,'alex','editor'));
 assert.equal((await s.update(w,'alex',d.id,{title:'Good',content:rich,revision:1})).revision,2);
 await assert.rejects(()=>s.update(w,'maya',d.id,{title:'Stale',content:rich,revision:1}),e=>e.status===409);
 (await s.revoke(w,'maya',d.id,'alex'));assert.equal((await s.list(w,'alex')).length,0);
 await assert.rejects(()=>s.get(w,'alex',d.id),e=>e.status===404);
 }finally{s.close();}
});
test('schema rejects executable nodes and uploads validate limits and extension',()=>{
 fails(()=>validateContent([{type:'script',children:[]}]),400);
 fails(()=>validateContent([{type:'p',children:[{type:'img',src:'x'}]}]),400);
 assert.deepEqual(validateContent([{type:'p',onclick:'evil',children:[{type:'text',text:'<script>'}]}]),[{type:'p',children:[{type:'text',text:'<script>'}]}]);
 assert.equal(textImport('notes.txt','One\r\nTwo').content.length,2);
 fails(()=>textImport('notes.pdf','no'),400);fails(()=>textImport('huge.txt','a'.repeat(200001)),413);
});
test('simultaneous saves allow exactly one revision winner; downgraded editor cannot write',async()=>{
 const s=createStore(':memory:');try{
 const w=await s.workspace(),d=await s.create(w,'maya','Race');
 await s.share(w,'maya',d.id,'alex','editor');
 const results=await Promise.allSettled(['maya','alex'].map(u=>s.update(w,u,d.id,{title:u,content:rich,revision:1})));
 assert.equal(results.filter(x=>x.status==='fulfilled').length,1);
 assert.equal(results.find(x=>x.status==='rejected').reason.status,409);
 await s.share(w,'maya',d.id,'alex','viewer');
 await assert.rejects(()=>s.update(w,'alex',d.id,{title:'unauthorized',content:rich,revision:2}),e=>e.status===403);
 assert.equal((await s.get(w,'maya',d.id)).revision,2);
 }finally{s.close();}
});
