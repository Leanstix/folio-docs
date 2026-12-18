import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {repository} from '../repository.mjs';
test('revocation between access lookup and UPDATE prevents the write',async()=>{
 const db=new DatabaseSync(':memory:');
 db.exec(readFileSync(new URL('../drizzle/0000_initial.sql',import.meta.url),'utf8'));
 let revokeOnWrite=false;
 const adapter={
  get(sql,...args){
   if(revokeOnWrite&&sql.startsWith('UPDATE documents')){
    revokeOnWrite=false;
    db.prepare("DELETE FROM shares WHERE user_id='alex'").run();
   }
   return db.prepare(sql).get(...args);
  },
  all:(sql,...args)=>db.prepare(sql).all(...args),
  run:(sql,...args)=>db.prepare(sql).run(...args)
 };
 const store=repository(adapter);
 try{
  const w=await store.workspace(),doc=await store.create(w,'maya','Original');
  await store.share(w,'maya',doc.id,'alex','editor');
  revokeOnWrite=true;
  await assert.rejects(()=>store.update(w,'alex',doc.id,{title:'Unauthorized update',revision:1,content:doc.content}),e=>e.status===404);
  const current=await store.get(w,'maya',doc.id);
  assert.equal(current.title,'Original');assert.equal(current.revision,1);
 }finally{db.close();}
});
