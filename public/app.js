import {downloadDocument} from './export.js';
import {renderContent,serializeContent,attachEditor} from './editor.js';
const $=id=>document.getElementById(id),els={dashboard:$('dashboard'),editor:$('editorView'),content:$('content'),title:$('title'),status:$('saveStatus')};
let account=sessionStorage.getItem('folio-user')||'maya',users=[],documents=[],view='all',doc=null,dirty=false,timer=null,saving=null,blocked=false,navBusy=false;
const display=(id,visible)=>$(id).hidden=!visible;
const create=(tag,text,cls)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(cls)el.className=cls;return el;};
class ApiError extends Error{constructor(message,status){super(message);this.status=status;}}
async function api(path,{method='GET',body}={}){
 const response=await fetch('/api'+path,{method,headers:{'X-Folio-User':account,...(body!==undefined?{'Content-Type':'application/json'}:{})},...(body!==undefined?{body:JSON.stringify(body)}:{})});
 const json=await response.json();if(!response.ok)throw new ApiError(json.error?.message||'Request failed.',response.status);return json.data;
}
function notice(message){$('notice').textContent=message||'';display('notice',Boolean(message));}
function person(id){return users.find(u=>u.id===id)||{name:id,initials:'?',email:''};}
function updateAccount(){const u=person(account);$('account').value=account;$('accountName').textContent=u.name;$('avatar').textContent=u.initials;}
function list(){
 const query=$('search').value.trim().toLocaleLowerCase();
 const filtered=documents.filter(d=>(view==='all'||(view==='owner'?d.role==='owner':d.role!=='owner'))&&d.title.toLocaleLowerCase().includes(query));
 const sort=$('sort').value;
 filtered.sort((a,b)=>sort==='name'?a.title.localeCompare(b.title):(sort==='old'?1:-1)*(new Date(a.updatedAt)-new Date(b.updatedAt)));
 $('docCount').textContent=filtered.length+' document'+(filtered.length===1?'':'s');
 const rows=$('documentList');rows.replaceChildren();
 if(!filtered.length){
  const empty=create('div',undefined,'empty');
  const title=query?'No matching documents':view==='shared'?'No documents have been shared with you yet.':'No documents yet.';
  const hint=query?'Try another title or clear your search.':view==='shared'?'Switch demo accounts to share a document with this account.':'Create a document or import a text file to get started.';
  empty.append(create('div','','sheets'),create('h2',title),create('p',hint));
  rows.append(empty);return;
 }
 for(const d of filtered){
  const row=create('button',undefined,'doc-row');row.type='button';row.setAttribute('aria-label','Open '+d.title);
  const name=create('span',undefined,'doc-name');name.append(create('span','','file-icon'),create('span',d.title));
  const time=create('span',new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeStyle:'short'}).format(new Date(d.updatedAt)),'muted');
  row.append(name,create('span',d.role,'role-badge'),time,create('span','›'));row.addEventListener('click',()=>navigate(()=>open(d.id)));rows.append(row);
 }
}
async function dashboard(){
 doc=null;dirty=false;blocked=false;clearTimeout(timer);display('editorView',false);display('dashboard',true);
 $('documentList').replaceChildren(create('p','Loading documents…','empty'));
 try{documents=await api('/documents');list();}catch(e){$('documentList').replaceChildren(create('p',e.message,'empty'));throw e;}
}
function wordCount(){const words=els.content.innerText.trim().split(/\s+/).filter(Boolean).length;$('wordCount').textContent=words+' word'+(words===1?'':'s');}
function status(text){els.status.textContent=text;}
function draftKey(){return doc?'folio-draft:'+account+':'+doc.id:'';}
function snapshot(){return {title:els.title.value,content:documentContent(),revision:doc.revision};}
function persistDraft(){try{localStorage.setItem(draftKey(),JSON.stringify(snapshot()));}catch{}}
function discardDraft(){try{localStorage.removeItem(draftKey());}catch{}}
const footer=$('pageFooter');
function documentContent(){return [...serializeContent(els.content),...(!footer.hidden?[{type:'footer',children:serializeContent(footer)}]:[])];}
function renderDocument(content){renderContent(els.content,content.filter(n=>n.type!=='footer'));const f=content.find(n=>n.type==='footer');footer.hidden=!f;renderContent(footer,f?.children||[]);}
const editor=attachEditor([els.content,footer],document.querySelector('.toolbar'),changed);
function showDoc(data){
 doc=data;dirty=false;blocked=false;clearTimeout(timer);display('recovery',false);
 display('dashboard',false);display('editorView',true);
 els.title.value=doc.title;renderDocument(doc.content);editor.reset();const writable=doc.role!=='viewer';
 els.title.readOnly=!writable;els.content.contentEditable=footer.contentEditable=String(writable);
 document.querySelectorAll('.toolbar button,.toolbar select,.toolbar input').forEach(b=>b.disabled=!writable);
 $('roleBadge').textContent=doc.role;display('shareBtn',doc.role==='owner');$('revision').textContent='Revision '+doc.revision;
 status(writable?'All changes saved':'View only');wordCount();
 if(writable){try{const cached=JSON.parse(localStorage.getItem(draftKey()));if(cached&&confirm('Restore your unsaved local draft?')){els.title.value=cached.title;renderDocument(cached.content);dirty=true;persistDraft();if(cached.revision!==doc.revision){blocked=true;recovery('The server document changed since this draft. Save a copy or open the latest.',409);}else changed();}else if(cached)discardDraft();}catch{}}
}
async function open(id){showDoc(await api('/documents/'+id));}
function changed(){
 if(!doc||doc.role==='viewer')return;
 dirty=true;wordCount();persistDraft();if(blocked)return;status('Unsaved changes');clearTimeout(timer);timer=setTimeout(()=>void save(),700);
}
function recovery(message,code){status(code===409?'Version conflict':'Not saved');$('recoveryMessage').textContent=message;display('recovery',true);display('retrySave',code!==409&&code!==403&&code!==404);}
async function save(){
 clearTimeout(timer);if(saving){await saving;return dirty&&!blocked?save():!dirty;}
 if(!doc||!dirty)return true;if(blocked)return false;
 const id=doc.id,data=snapshot();dirty=false;status('Saving…');
 saving=(async()=>{
  try{
   const result=await api('/documents/'+id,{method:'PATCH',body:data});
   doc.revision=result.revision;doc.title=result.title;doc.content=result.content;$('revision').textContent='Revision '+doc.revision;
   if(dirty){persistDraft();status('Unsaved changes');}else{discardDraft();status('All changes saved');display('recovery',false);}
  }catch(e){dirty=true;blocked=true;persistDraft();recovery(e.message||'Network error. Your draft is preserved.',e.status);}
 })();
 await saving;saving=null;
 if(dirty&&!blocked)return save();return !dirty;
}
async function navigate(action){
 if(navBusy)return;navBusy=true;notice('');
 try{if(doc&&(dirty||saving)&&!await save()){if(!confirm('Your unsaved draft is preserved locally. Leave this document?'))return;}await action();}catch(e){notice(e.message||'Unable to complete the request.');}finally{navBusy=false;}
}
async function newDocument(){const created=await api('/documents',{method:'POST',body:{title:'Untitled document'}});showDoc(created);els.content.focus();}
$('newDoc').onclick=()=>navigate(newDocument);
$('back').onclick=()=>navigate(dashboard);
$('title').addEventListener('input',changed);
$('search').addEventListener('input',list);
document.querySelectorAll('[data-view]').forEach(button=>button.onclick=()=>navigate(async()=>{view=button.dataset.view;document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',b===button));$('viewTitle').textContent=button.textContent.trim().replace(/^[^A-Za-z]+/,'');$('search').value='';await dashboard();}));
$('account').onchange=()=>{const next=$('account').value;$('account').value=account;void navigate(async()=>{account=next;sessionStorage.setItem('folio-user',account);updateAccount();await dashboard();});};
$('retrySave').onclick=()=>{blocked=false;void save();};
$('copyDraft').onclick=async()=>{if(!doc)return;try{const data=snapshot(),created=await api('/documents',{method:'POST',body:{title:(data.title||'Untitled').slice(0,110)+' (copy)',content:data.content}});discardDraft();showDoc(created);notice('Draft saved as a new document.');}catch(e){notice(e.message);}};
$('reloadDoc').onclick=async()=>{if(doc&&confirm('Discard the local draft and open the latest saved version?')){const id=doc.id;discardDraft();dirty=false;blocked=false;await navigate(()=>open(id));}};
$('importBtn').onclick=()=>$('upload').click();
$('upload').onchange=()=>{const file=$('upload').files[0];$('upload').value='';if(!file)return;void navigate(async()=>{if(!/\.txt$/i.test(file.name))throw Error('Choose a UTF-8 .txt file.');if(file.size>200000)throw Error('Text files must be 200 KB or smaller.');let text;try{text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());}catch{throw Error('The file is not valid UTF-8.');}showDoc(await api('/documents/import',{method:'POST',body:{filename:file.name,text}}));});};
function shareError(message){$('shareError').textContent=message||'';}
async function shares(){
 const entries=await api('/documents/'+doc.id+'/shares'),list=$('shareList');list.replaceChildren();
 function addRow(id,role){
  const p=person(id),row=create('div',undefined,'share-row'),details=create('div',undefined,'person');
  details.append(create('strong',p.name),create('small',p.email));row.append(create('span',p.initials,'avatar'),details);
  if(role==='owner')row.append(create('span','Owner','role-badge'));else{
   const select=create('select');select.setAttribute('aria-label','Role for '+p.name);for(const r of ['viewer','editor']){const opt=create('option',r);opt.value=r;select.append(opt);}select.value=role;
   select.onchange=()=>changeShare(id,select.value);
   const remove=create('button','Remove');remove.setAttribute('aria-label','Remove '+p.name);remove.onclick=async()=>{try{await api('/documents/'+doc.id+'/shares/'+id,{method:'DELETE'});await shares();}catch(e){shareError(e.message);}};
   row.append(select,remove);
  }list.append(row);
 }
 addRow(doc.owner,'owner');for(const entry of entries)addRow(entry.userId,entry.role);
 const select=$('shareUser');select.replaceChildren();for(const u of users.filter(u=>u.id!==doc.owner&&!entries.some(e=>e.userId===u.id))){const option=create('option',u.name+' — '+u.email);option.value=u.id;select.append(option);}
 $('shareForm').querySelector('button').disabled=!select.options.length;
}
async function changeShare(userId,role){try{shareError('');await api('/documents/'+doc.id+'/shares',{method:'POST',body:{userId,role}});await shares();}catch(e){shareError(e.message);}}
$('shareBtn').onclick=async()=>{try{shareError('');await shares();$('shareDialog').showModal();}catch(e){notice(e.message);}};
$('closeShare').onclick=()=>$('shareDialog').close();
$('shareForm').onsubmit=e=>{e.preventDefault();void changeShare($('shareUser').value,$('shareRole').value);};
window.addEventListener('beforeunload',e=>{if(dirty||saving){persistDraft();e.preventDefault();e.returnValue='';}});
async function start(){try{const session=await api('/session');users=session.users;updateAccount();await dashboard();}catch(e){notice('Unable to connect: '+e.message);}}
void start();
$('sort').onchange=list;
function layout(grid){
 document.querySelector('.document-table').classList.toggle('grid',grid);
 $('gridMode').setAttribute('aria-pressed',String(grid));
 $('listMode').setAttribute('aria-pressed',String(!grid));
}
$('gridMode').onclick=()=>layout(true);
$('listMode').onclick=()=>layout(false);

// Draw a deterministic dusk landscape at the banner's actual aspect ratio.
function landscape(){
 const canvas=$('landscape'),w=canvas.clientWidth,h=canvas.clientHeight;
 if(!w||!h)return;
 const dpi=Math.min(2,window.devicePixelRatio||1);
 canvas.width=w*dpi;canvas.height=h*dpi;
 const ctx=canvas.getContext('2d');
 ctx.scale(dpi,dpi);
 let seed=43;
 const random=()=>((seed=seed*16807%2147483647)/2147483647);
 function gradient(a,b,colors){
  const g=ctx.createLinearGradient(...a,...b);
  colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));return g;
 }
 ctx.fillStyle=gradient([0,0],[0,h],['#adc6fa','#f6d6d5','#ffddbb']);
 ctx.fillRect(0,0,w,h);
 const sun=w*.754;
 ctx.fillStyle='#fff5d7';ctx.beginPath();ctx.arc(sun,h*.42,h*.175,0,Math.PI*2);ctx.fill();
 function pine(x,y,size){
  ctx.beginPath();ctx.moveTo(x,y-size);
  for(let i=1;i<=8;i++){
   const r=size*i*.022,base=y-size+i*size/9;
   ctx.lineTo(x-r,base);ctx.lineTo(x-r*.49,base-size*.024);
  }
  ctx.lineTo(x,y+2);
  for(let i=8;i>=1;i--){
   const r=size*i*.022,base=y-size+i*size/9;
   ctx.lineTo(x+r,base);ctx.lineTo(x+r*.49,base-size*.024);
  }ctx.fill();
 }
 for(const [color,base,amp,phase,trees] of [
  ['#b2acd9',.55,.1,2,0],['#918fce',.64,.12,1,0],
  ['#697bc1',.72,.12,0,6],['#405da7',.84,.16,-.8,16],['#203c80',.97,.21,-1.45,44]]){
  ctx.fillStyle=color;
  let noise=0;
  for(let x=0;x<w;x++){
   const t=x/w;
   noise=noise*.96+random()*2-1;
   const y=h*(base+amp*Math.cos((t-.75)*14+phase)+.025*Math.sin(t*37+phase*3)-Math.max(0,t-.84)*1.65)+noise;
   ctx.fillRect(x,y,1.2,h);
   if(trees&&random()<.48)pine(x,y,trees*(.28+random())*(.5+Math.abs(t-.7)*2));
  }
 }
 ctx.strokeStyle='#344977';ctx.lineWidth=1.4;ctx.lineCap='round';
 for(const [x,y,r] of [[.61,.31,7],[.64,.24,5],[.665,.33,4],[.86,.18,5]]){
  ctx.beginPath();ctx.moveTo(w*x-r,h*y-r*.35);ctx.quadraticCurveTo(w*x-2,h*y-r*.35,w*x,h*y+2);ctx.quadraticCurveTo(w*x+2,h*y-3,w*x+r,h*y-r*.65);ctx.stroke();
 }
 ctx.fillStyle=gradient([w*.18,0],[w*.74,0],['#e7eeff','#e7eefff2','#e7eeff88','#e7eeff12','#e7eeff00']);
 ctx.fillRect(0,0,w,h);
}
new ResizeObserver(landscape).observe($('landscape'));

$('footerToggle').onclick=()=>{if(!doc||doc.role==='viewer')return;footer.hidden=false;footer.focus();changed();};
$('downloadBtn').onclick=()=>{const menu=$('downloadMenu');menu.hidden=!menu.hidden;$('downloadBtn').setAttribute('aria-expanded',String(!menu.hidden));};
for(const [id,format] of [['downloadWord','docx'],['downloadText','txt']])$(id).onclick=()=>{if(doc)downloadDocument(els.title.value,documentContent(),format);$('downloadMenu').hidden=true;$('downloadBtn').setAttribute('aria-expanded','false');};
