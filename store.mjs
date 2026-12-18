import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { repository } from './repository.mjs';
export function createStore(path){
 const db=new DatabaseSync(path);
 db.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;');
 db.exec(readFileSync(new URL('./drizzle/0000_initial.sql',import.meta.url),'utf8'));
 const adapter=Object.fromEntries(['get','all','run'].map(method=>[method,(query,...args)=>db.prepare(query)[method](...args)]));
 return {...repository(adapter),close:()=>db.close()};
}
