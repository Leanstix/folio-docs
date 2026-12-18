import test from 'node:test';
import assert from 'node:assert/strict';
import {validateContent} from '../model.mjs';
import {docx,plainText} from '../public/export.js';
const content=[{type:'h1',attrs:{align:'center'},children:[{type:'span',attrs:{font:'Georgia',size:24,color:'#3344cc'},children:[{type:'u',children:[{type:'text',text:'Title & heading'}]}]}]},{type:'footer',children:[{type:'p',children:[{type:'text',text:'Footer'}]}]}];
test('rich formatting and footer validate; unsafe style values fail',()=>{
 assert.deepEqual(validateContent(content),content);
 assert.throws(()=>validateContent([{type:'p',attrs:{color:'url(evil)'},children:[]}]));
 assert.throws(()=>validateContent([{type:'footer',children:[]},{type:'p',children:[]}]));
});
test('Word export has a real OOXML package with formatted source and footer',()=>{
 const buffer=Buffer.from(docx(content));
 assert.equal(buffer.readUInt32LE(0),0x04034b50);
 for(const term of ['word/document.xml','word/footer1.xml','w:val="center"','w:ascii="Georgia"','w:val="3344cc"','w:val="48"','Title &amp; heading','<w:u w:val="single"/>'])assert.ok(buffer.includes(term),term);
 assert.equal(plainText(content),'Title & heading\n\nFooter');
});
