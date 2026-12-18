const blocks=new Set(['p','h1','h2','h3','ul','ol','li','blockquote']);
const inline=new Set(['strong','em','u','br','span']);
const fonts=['Arial','Georgia','Times New Roman','Verdana','Courier New','Calibri'];
const sizes=[8,9,10,11,12,14,16,18,20,24,28,32,36,48,60,72];
export function renderContent(element,content){
 function render(n){
  if(n.type==='text')return document.createTextNode(n.text);
  const el=document.createElement(blocks.has(n.type)||inline.has(n.type)?n.type:'span');
  const a=n.attrs||{};
  if(fonts.includes(a.font))el.style.fontFamily=a.font;
  if(sizes.includes(a.size))el.style.fontSize=a.size+'pt';
  if(/^#[0-9a-f]{6}$/i.test(a.color))el.style.color=a.color;
  if(['left','center','right','justify'].includes(a.align))el.style.textAlign=a.align;
  if(n.type!=='br')for(const child of n.children||[])el.append(render(child));
  return el;
 }
 element.replaceChildren(...content.map(render));
}
function attributes(n){
 const a={},font=(n.style.fontFamily||n.getAttribute('face')||'').replace(/["']/g,'').split(',')[0].trim();
 if(fonts.includes(font))a.font=font;
 const s=n.style.fontSize;
 if(s){const pt=parseFloat(s)*(s.endsWith('px')?.75:1);if(Number.isFinite(pt))a.size=sizes.reduce((a,b)=>Math.abs(b-pt)<Math.abs(a-pt)?b:a);}
 const c=n.style.color||n.getAttribute('color')||'',rgb=c.match(/^rgb\(\s*(\d+),\s*(\d+),\s*(\d+)\s*\)$/);
 if(rgb)a.color='#'+rgb.slice(1).map(x=>Number(x).toString(16).padStart(2,'0')).join('');
 else if(/^#[0-9a-f]{6}$/i.test(c))a.color=c;
 const align=n.style.textAlign||n.getAttribute('align');if(['left','center','right','justify'].includes(align))a.align=align;
 return a;
}
export function serializeContent(root){
 function node(n){
  if(n.nodeType===Node.TEXT_NODE)return [{type:'text',text:n.textContent}];
  if(n.nodeType!==Node.ELEMENT_NODE)return [];
  let type=n.tagName.toLowerCase();const children=[...n.childNodes].flatMap(node);
  if(type==='br')return [{type:'br'}];
  if(type==='b')type='strong';if(type==='i')type='em';if(type==='div')type='p';
  if(type==='font')type='span';
  const attrs=attributes(n);if(!blocks.has(type))delete attrs.align;
  let result=children;
  if(type==='span'){
   if(/bold|[6-9]00/.test(n.style.fontWeight))result=[{type:'strong',children:result}];
   if(n.style.fontStyle==='italic')result=[{type:'em',children:result}];
   if(n.style.textDecorationLine.includes('underline')||n.style.textDecoration.includes('underline'))result=[{type:'u',children:result}];
   return Object.keys(attrs).length?[{type:'span',attrs,children:result}]:result;
  }
  if(blocks.has(type)||inline.has(type))return [{type,...(Object.keys(attrs).length?{attrs}:{}),children}];
  return children;
 }
 const output=[];let buffer=[];
 function flush(){if(buffer.length){output.push({type:'p',children:buffer});buffer=[];}}
 for(const n of [...root.childNodes].flatMap(node)){
  if(blocks.has(n.type)){flush();output.push(n);}else buffer.push(n);
 }
 flush();return output.length?output:[{type:'p',children:[]}];
}
export function attachEditor(elements,toolbar,onChange){
 let selection=null,active=elements[0],pendingSize=12;
 function remember(){const current=getSelection();if(!current.rangeCount||toolbar.contains(document.activeElement))return;
  const area=elements.find(el=>el.contains(current.anchorNode)&&el.contains(current.focusNode));if(area){active=area;selection=current.getRangeAt(0).cloneRange();}
 }
 document.addEventListener('selectionchange',remember);
 toolbar.addEventListener('pointerdown',remember,true);
 function normalizeSize(area){for(const el of area.querySelectorAll('font[size="7"],span[style*="xxx-large"]')){el.removeAttribute('size');el.style.fontSize=pendingSize+'pt';}}
 function execute(command,value){
  if(active.contentEditable!=='true')return;
  const range=selection?.cloneRange();active.focus();if(range&&active.contains(range.startContainer)){const sel=getSelection();sel.removeAllRanges();sel.addRange(range);}
  const current=getSelection();
  const r=current.rangeCount?current.getRangeAt(0):null;
  const textNodes=[];
  if(r&&!r.collapsed){
   const walk=document.createTreeWalker(active,NodeFilter.SHOW_TEXT);
   while(walk.nextNode()){const n=walk.currentNode;if(r.intersectsNode(n)&&n.length)textNodes.push(n);}
  }
  const selectedStyle={fontName:'fontFamily',fontSize:'fontSize',foreColor:'color'}[command];
  if(selectedStyle&&textNodes.length){
   const spans=[];
   for(const n of textNodes){
    const start=n===r.startContainer?r.startOffset:0,end=n===r.endContainer?r.endOffset:n.length;
    if(end<=start)continue;
    if(end<n.length)n.splitText(end);
    const target=start?n.splitText(start):n,span=document.createElement('span');
    span.style[selectedStyle]=command==='fontSize'?value+'pt':value;
    target.replaceWith(span);span.append(target);spans.push(span);
   }
   if(spans.length){const next=document.createRange();next.setStart(spans[0].firstChild,0);next.setEnd(spans.at(-1).firstChild,spans.at(-1).textContent.length);current.removeAllRanges();current.addRange(next);}
  }else if(command.startsWith('justify')){
   const align={justifyLeft:'left',justifyCenter:'center',justifyRight:'right',justifyFull:'justify'}[command];
   const targets=new Set((textNodes.length?textNodes:[r?.startContainer]).map(n=>(n?.nodeType===1?n:n?.parentElement)?.closest('p,h1,h2,h3,li,blockquote,div')).filter(n=>n&&n!==active&&active.contains(n)));
   if(targets.size)for(const block of targets)block.style.textAlign=align;
   else document.execCommand(command,false);
  }else{
   document.execCommand('styleWithCSS',false,Boolean(selectedStyle));
   if(command==='fontSize'){pendingSize=Number(value);document.execCommand('fontSize',false,'7');normalizeSize(active);}
   else document.execCommand(command,false,value);
  }
  const sel=getSelection();if(sel.rangeCount&&active.contains(sel.anchorNode)&&active.contains(sel.focusNode))selection=sel.getRangeAt(0).cloneRange();onChange();
 }
 toolbar.querySelectorAll('[data-command]').forEach(button=>{
  button.addEventListener('mousedown',e=>e.preventDefault());
  button.addEventListener('click',()=>execute(button.dataset.command));
 });
 for(const [id,command] of [['blockFormat','formatBlock'],['fontName','fontName'],['fontSize','fontSize'],['fontColor','foreColor'],['alignment',null]]){
  toolbar.querySelector('#'+id).addEventListener('change',e=>execute(command||e.target.value,e.target.value));
 }
 for(const el of elements){
  el.addEventListener('focus',()=>{active=el;});
  el.addEventListener('keyup',remember);el.addEventListener('pointerup',remember);
  el.addEventListener('input',()=>{normalizeSize(el);onChange();});
  el.addEventListener('paste',e=>{e.preventDefault();if(el.contentEditable==='true')document.execCommand('insertText',false,e.clipboardData.getData('text/plain'));});
  el.addEventListener('drop',e=>e.preventDefault());
 }
 return {reset(){selection=null;active=elements[0];}};
}
