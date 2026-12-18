// Minimal dependency-free OOXML writer. ZIP entries use the uncompressed STORE method.
const esc=s=>String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const ns='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const xml=s=>'<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+s;
const root=(tag,body)=>xml('<w:'+tag+' xmlns:w="'+ns+'" xmlns:r="'+rel+'">'+body+'</w:'+tag+'>');
const enc=new TextEncoder();
const concat=parts=>{const a=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));let offset=0;for(const p of parts){a.set(p,offset);offset+=p.length;}return a;};
function crc32(a){let crc=-1;for(const b of a){crc^=b;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}return (crc^-1)>>>0;}
function header(length,fields){const b=new Uint8Array(length),v=new DataView(b.buffer);for(const [offset,value,wide] of fields)wide?v.setUint32(offset,value,true):v.setUint16(offset,value,true);return b;}
export function zip(files){
 const local=[],central=[];let offset=0;
 for(const [name,data] of Object.entries(files)){
  const filename=enc.encode(name),bytes=enc.encode(data),crc=crc32(bytes),len=bytes.length;
  const a=header(30,[[0,0x04034b50,1],[4,20],[14,crc,1],[18,len,1],[22,len,1],[26,filename.length]]);
  const b=header(46,[[0,0x02014b50,1],[4,20],[6,20],[16,crc,1],[20,len,1],[24,len,1],[28,filename.length],[42,offset,1]]);
  local.push(a,filename,bytes);central.push(b,filename);offset+=a.length+filename.length+len;
 }
 const dir=concat(central),count=Object.keys(files).length;
 return concat([...local,dir,header(22,[[0,0x06054b50,1],[8,count],[10,count],[12,dir.length,1],[16,offset,1]])]);
}
function runs(n,style={}){
 const s={...style,...n.attrs};if(n.type==='strong')s.bold=true;if(n.type==='em')s.italic=true;if(n.type==='u')s.underline=true;
 if(n.type==='br')return '<w:r><w:br/></w:r>';
 if(n.type==='text'){
  const props=(s.bold?'<w:b/>':'')+(s.italic?'<w:i/>':'')+(s.underline?'<w:u w:val="single"/>':'')+(s.font?'<w:rFonts w:ascii="'+esc(s.font)+'" w:hAnsi="'+esc(s.font)+'"/>':'')+(s.size?'<w:sz w:val="'+s.size*2+'"/>':'')+(s.color?'<w:color w:val="'+esc(s.color.slice(1))+'"/>':'');
  return '<w:r><w:rPr>'+props+'</w:rPr><w:t xml:space="preserve">'+esc(n.text)+'</w:t></w:r>';
 }
 return (n.children||[]).map(c=>runs(c,s)).join('');
}
function paragraphs(nodes,inherit={},number=0,level=0){
 return nodes.map(n=>{
  const style={...inherit,...n.attrs};
  if(n.type==='ul'||n.type==='ol')return paragraphs(n.children,style,n.type==='ul'?1:2,number?Math.min(8,level+1):level);
  if(n.type==='footer')return '';
  const heading={h1:26,h2:20,h3:16}[n.type];
  const props=(style.align?'<w:jc w:val="'+(style.align==='justify'?'both':style.align)+'"/>':'')+(number?'<w:numPr><w:ilvl w:val="'+level+'"/><w:numId w:val="'+number+'"/></w:numPr>':'');
  const text=(n.children||[]).filter(c=>!['ul','ol'].includes(c.type)).map(c=>runs(c,{font:'Arial',size:heading||12,bold:!!heading,...style})).join('');
  return '<w:p><w:pPr>'+props+'</w:pPr>'+text+'</w:p>'+(n.children||[]).filter(c=>['ul','ol'].includes(c.type)).map(c=>paragraphs([c],style,number,level)).join('');
 }).join('');
}
export function docx(content){
 const footer=content.find(n=>n.type==='footer');
 const files={
 '[Content_Types].xml':xml('<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/>'+(footer?'<Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>':'')+'</Types>'),
 '_rels/.rels':xml('<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="'+rel+'/officeDocument" Target="word/document.xml"/></Relationships>'),
 'word/_rels/document.xml.rels':xml('<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="'+rel+'/numbering" Target="numbering.xml"/>'+(footer?'<Relationship Id="rId2" Type="'+rel+'/footer" Target="footer1.xml"/>':'')+'</Relationships>'),
 'word/document.xml':root('document','<w:body>'+paragraphs(content)+'<w:sectPr>'+(footer?'<w:footerReference w:type="default" r:id="rId2"/>':'')+'<w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="720" w:footer="720"/></w:sectPr></w:body>'),
 'word/numbering.xml':root('numbering',[0,1].map(id=>'<w:abstractNum w:abstractNumId="'+id+'"><w:multiLevelType w:val="multilevel"/>'+Array.from({length:9},(_,l)=>'<w:lvl w:ilvl="'+l+'"><w:start w:val="1"/><w:numFmt w:val="'+(id?'decimal':'bullet')+'"/><w:lvlText w:val="'+(id?'%'+(l+1)+'.':'•')+'"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="'+720*(l+1)+'" w:hanging="360"/></w:pPr></w:lvl>').join('')+'</w:abstractNum>').join('')+'<w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num><w:num w:numId="2"><w:abstractNumId w:val="1"/></w:num>')
 };
 if(footer)files['word/footer1.xml']=root('ftr',paragraphs(footer.children));
 return zip(files);
}
export function plainText(content){
 const text=n=>n.type==='text'?n.text:n.type==='br'?'\n':(n.children||[]).map(text).join('');
 return content.map(n=>n.type==='ul'||n.type==='ol'?n.children.map((c,i)=>(n.type==='ul'?'• ':(i+1)+'. ')+text(c)).join('\n'):n.type==='footer'?'\n'+plainText(n.children):text(n)).join('\n');
}
export function downloadDocument(title,content,format){
 const blob=new Blob([format==='docx'?docx(content):plainText(content)],{type:format==='docx'?'application/vnd.openxmlformats-officedocument.wordprocessingml.document':'text/plain;charset=utf-8'});
 const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=(title.replace(/[<>:"/\\|?*\u0000-\u001f]/g,'_').trim()||'Untitled document')+'.'+format;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
