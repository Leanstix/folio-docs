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
 $('docCount').textContent=filtered.length+' document'+(filtered.length===1?'':'s');
 const rows=$('documentList');rows.replaceChildren();
 if(!filtered.length){rows.append(create('p',query?'No matching documents.':view==='shared'?'No documents have been shared with you yet.':'No documents yet. Create one to get started.','empty'));return;}
 for(const d of filtered){
  const row=create('button',undefined,'doc-row');row.type='button';row.setAttribute('aria-label','Open '+d.title);
  const name=create('span',undefined,'doc-name');name.append(create('span','▤','file-icon'),create('span',d.title));
  const time=create('span',new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeStyle:'short'}).format(new Date(d.updatedAt)),'muted');
  row.append(name,create('span',d.role,'role-badge'),time,create('span','›'));row.addEventListener('click',()=>navigate(()=>open(d.id)));rows.append(row);
 }
}
async function dashboard(){
 doc=null;dirty=false;blocked=false;clearTimeout(timer);display('editorView',false);display('dashboard',true);
 $('breadcrumb').textContent='Workspace / Documents';$('documentList').replaceChildren(create('p','Loading documents…','empty'));
 try{documents=await api('/documents');list();}catch(e){$('documentList').replaceChildren(create('p',e.message,'empty'));throw e;}
}
function wordCount(){const words=els.content.innerText.trim().split(/\s+/).filter(Boolean).length;$('wordCount').textContent=words+' word'+(words===1?'':'s');}
function status(text){els.status.textContent=text;}
function draftKey(){return doc?'folio-draft:'+account+':'+doc.id:'';}
function snapshot(){return {title:els.title.value,content:serializeContent(els.content),revision:doc.revision};}
function persistDraft(){try{localStorage.setItem(draftKey(),JSON.stringify(snapshot()));}catch{}}
function discardDraft(){try{localStorage.removeItem(draftKey());}catch{}}
const editor=attachEditor(els.content,document.querySelector('.toolbar'),changed);
function showDoc(data){
 doc=data;dirty=false;blocked=false;clearTimeout(timer);display('recovery',false);
 display('dashboard',false);display('editorView',true);$('breadcrumb').textContent='Workspace / Editor';
 els.title.value=doc.title;renderContent(els.content,doc.content);editor.reset();const writable=doc.role!=='viewer';
 els.title.readOnly=!writable;els.content.contentEditable=String(writable);
 document.querySelectorAll('.toolbar button,.toolbar select').forEach(b=>b.disabled=!writable);
 $('roleBadge').textContent=doc.role;display('shareBtn',doc.role==='owner');$('revision').textContent='Revision '+doc.revision;
 status(writable?'All changes saved':'View only');wordCount();
 if(writable){try{const cached=JSON.parse(localStorage.getItem(draftKey()));if(cached&&confirm('Restore your unsaved local draft?')){els.title.value=cached.title;renderContent(els.content,cached.content);dirty=true;persistDraft();if(cached.revision!==doc.revision){blocked=true;recovery('The server document changed since this draft. Save a copy or open the latest.',409);}else changed();}else if(cached)discardDraft();}catch{}}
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
async function newDocument(){const created=await api('/documents',{method:'POST',body:{title:'Untitled document'}});showDoc(created);els.title.focus();els.title.select();}
$('newDoc').onclick=$('dashboardNew').onclick=()=>navigate(newDocument);
$('back').onclick=()=>navigate(dashboard);
$('title').addEventListener('input',changed);
$('search').addEventListener('input',list);
document.querySelectorAll('[data-view]').forEach(button=>button.onclick=()=>navigate(async()=>{view=button.dataset.view;document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',b===button));$('viewTitle').textContent=button.textContent.trim().replace(/^[^A-Za-z]+/,'');await dashboard();}));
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
