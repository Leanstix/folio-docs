export const USERS = [
  {id:'maya', name:'Maya Chen', email:'maya@folio.demo', initials:'MC'},
  {id:'alex', name:'Alex Morgan', email:'alex@folio.demo', initials:'AM'},
  {id:'sam', name:'Sam Rivera', email:'sam@folio.demo', initials:'SR'}
];
export const EMPTY = [{type:'p', children:[]}];
export class Problem extends Error {
  constructor(status, message){super(message);this.status=status;}
}
export function requireTitle(title){
  if(typeof title !== 'string' || !title.trim() || title.trim().length > 120 || /[\u0000-\u001f\u007f]/.test(title))
    throw new Problem(400,'Enter a document title between 1 and 120 characters.');
  return title.trim();
}
const blocks = new Set(['p','h1','h2','h3','ul','ol','li','blockquote']);
const inline = new Set(['strong','em','u','br']);
export function validateContent(content){
  if(!Array.isArray(content) || !content.length) throw new Problem(400,'Invalid document structure.');
  let nodes=0, chars=0;
  function visit(node, depth, parent){
    if(++nodes>12000 || depth>24 || !node || typeof node!=='object' || Array.isArray(node))
      throw new Problem(400,'Document is too complex.');
    if(node.type==='text'){
      if(typeof node.text!=='string' || !parent || ['ul','ol'].includes(parent)) throw new Problem(400,'Invalid text node.');
      chars+=node.text.length;
      if(chars>200000) throw new Problem(413,'Document exceeds the 200,000 character limit.');
      return {type:'text',text:node.text};
    }
    const type=node.type;
    if(!blocks.has(type) && !inline.has(type)) throw new Problem(400,'Unsupported formatting.');
    if(!parent && (!blocks.has(type)||type==='li') ||
       ['ul','ol'].includes(parent) && type!=='li' ||
       type==='li' && !['ul','ol'].includes(parent) ||
       ['p','h1','h2','h3','strong','em','u'].includes(parent) && blocks.has(type))
      throw new Problem(400,'Invalid formatting nesting.');
    if(type==='br') return {type:'br'};
    if(!Array.isArray(node.children)) throw new Problem(400,'Invalid document structure.');
    return {type, children:node.children.map(n=>visit(n,depth+1,type))};
  }
  return content.map(n=>visit(n,0,null));
}
export function textImport(filename, text){
  if(typeof filename!=='string' || !/\.txt$/i.test(filename)) throw new Problem(400,'Only UTF-8 .txt files are supported.');
  if(typeof text!=='string' || text.includes('\u0000') || text.includes('\ufffd')) throw new Problem(400,'Choose a valid UTF-8 text file.');
  if(new TextEncoder().encode(text).byteLength>200000) throw new Problem(413,'Text files must be 200 KB or smaller.');
  const title=requireTitle(filename.split(/[\\/]/).at(-1).slice(0,-4).replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,120)||'Imported document');
  return {title,content:validateContent(text.replace(/\r\n?/g,'\n').split('\n').map(line=>({type:'p',children:line?[{type:'text',text:line}]:[]})))};
}
