import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createStore} from '../store.mjs';
import {textImport,validateContent} from '../model.mjs';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const rich=[{type:'h1',children:[{type:'strong',children:[{type:'text',text:'Project brief'}]}]},{type:'ul',children:[{type:'li',children:[{type:'u',children:[{type:'em',children:[{type:'text',text:'Next action'}]}]}]}]}];
const fails=(fn,status)=>assert.throws(fn,e=>e.status===status);
test('persistence preserves rich formatting, ownership and sharing across restart',()=>{
 const dir=mkdtempSync(join(tmpdir(),'folio-')); const path=join(dir,'test.sqlite');
 let s=createStore(path);
 try{
  const w=s.workspace();const d=s.create(w,'maya','Launch plan',rich);
  s.update(w,'maya',d.id,{title:'Launch plan v2',content:rich,revision:1});
  s.share(w,'maya',d.id,'alex','editor');s.close();s=createStore(path);
  assert.equal(s.workspace(w),w);assert.deepEqual(s.get(w,'alex',d.id).content,rich);
  assert.equal(s.list(w,'alex')[0].role,'editor');assert.equal(s.list(w,'maya')[0].title,'Launch plan v2');
 }finally{s.close();rmSync(dir,{recursive:true,force:true});}
});
test('access gates: private, viewer, editor, owner-only sharing, revocation and workspace isolation',()=>{
 const s=createStore(':memory:');try{
 const w=s.workspace(),other=s.workspace();const d=s.create(w,'maya','Private');
 fails(()=>s.get(w,'alex',d.id),404);fails(()=>s.get(other,'maya',d.id),404);
 s.share(w,'maya',d.id,'alex','viewer');
 assert.equal(s.get(w,'alex',d.id).role,'viewer');
 fails(()=>s.update(w,'alex',d.id,{title:'Bad',content:rich,revision:1}),403);
 fails(()=>s.share(w,'alex',d.id,'sam','editor'),403);
 s.share(w,'maya',d.id,'alex','editor');
 assert.equal(s.update(w,'alex',d.id,{title:'Good',content:rich,revision:1}).revision,2);
 fails(()=>s.update(w,'maya',d.id,{title:'Stale',content:rich,revision:1}),409);
 s.revoke(w,'maya',d.id,'alex');assert.equal(s.list(w,'alex').length,0);
 fails(()=>s.get(w,'alex',d.id),404);
 }finally{s.close();}
});
test('schema rejects executable nodes and uploads validate limits and extension',()=>{
 fails(()=>validateContent([{type:'script',children:[]}]),400);
 fails(()=>validateContent([{type:'p',children:[{type:'img',src:'x'}]}]),400);
 assert.deepEqual(validateContent([{type:'p',onclick:'evil',children:[{type:'text',text:'<script>'}]}]),[{type:'p',children:[{type:'text',text:'<script>'}]}]);
 assert.equal(textImport('notes.txt','One\r\nTwo').content.length,2);
 fails(()=>textImport('notes.pdf','no'),400);fails(()=>textImport('huge.txt','a'.repeat(200001)),413);
});
