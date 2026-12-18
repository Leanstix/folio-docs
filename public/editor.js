const blocks=new Set(['p','h1','h2','h3','ul','ol','li','blockquote']);
const inline=new Set(['strong','em','u','br']);
export function renderContent(element,content){
 function render(n){
  if(n.type==='text')return document.createTextNode(n.text);
  const el=document.createElement(blocks.has(n.type)||inline.has(n.type)?n.type:'span');
  if(n.type!=='br')for(const child of n.children||[])el.append(render(child));
  return el;
 }
 element.replaceChildren(...content.map(render));
}
export function serializeContent(root){
 function node(n){
  if(n.nodeType===Node.TEXT_NODE)return [{type:'text',text:n.textContent}];
  if(n.nodeType!==Node.ELEMENT_NODE)return [];
  let type=n.tagName.toLowerCase();const children=[...n.childNodes].flatMap(node);
  if(type==='br')return [{type:'br'}];
  if(type==='b')type='strong';if(type==='i')type='em';if(type==='div')type='p';
  if(type==='span'){
   let result=children;
   if(/bold|[6-9]00/.test(n.style.fontWeight))result=[{type:'strong',children:result}];
   if(n.style.fontStyle==='italic')result=[{type:'em',children:result}];
   if(n.style.textDecorationLine.includes('underline')||n.style.textDecoration.includes('underline'))result=[{type:'u',children:result}];
   return result;
  }
  if(blocks.has(type)||inline.has(type))return [{type,children}];
  return children;
 }
 const output=[];let buffer=[];
 function flush(){if(buffer.length){output.push({type:'p',children:buffer});buffer=[];}}
 for(const n of [...root.childNodes].flatMap(node)){
  if(blocks.has(n.type)){flush();output.push(n);}else buffer.push(n);
 }
 flush();return output.length?output:[{type:'p',children:[]}];
}
export function attachEditor(element,toolbar,onChange){
 let selection=null;
 function remember(){const current=getSelection();if(current.rangeCount&&element.contains(current.anchorNode)&&element.contains(current.focusNode))selection=current.getRangeAt(0).cloneRange();}
 document.addEventListener('selectionchange',remember);
 function execute(command,value){
  if(element.contentEditable!=='true')return;
  element.focus();if(selection&&element.contains(selection.startContainer)){const sel=getSelection();sel.removeAllRanges();sel.addRange(selection);}
  document.execCommand('styleWithCSS',false,false);
  document.execCommand(command,false,value);remember();onChange();
 }
 toolbar.querySelectorAll('[data-command]').forEach(button=>{
  button.addEventListener('mousedown',e=>e.preventDefault());
  button.addEventListener('click',()=>execute(button.dataset.command));
 });
 toolbar.querySelector('#blockFormat').addEventListener('change',e=>execute('formatBlock',e.target.value));
 element.addEventListener('input',onChange);
 element.addEventListener('paste',e=>{e.preventDefault();if(element.contentEditable==='true')document.execCommand('insertText',false,e.clipboardData.getData('text/plain'));});
 element.addEventListener('drop',e=>e.preventDefault());
 return {reset(){selection=null;}};
}
