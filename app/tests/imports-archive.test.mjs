// Sources importées : fichier d'origine conservé, historique, téléchargement groupé
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {rolldown} from 'rolldown'
import {unzipSync,zipSync,strFromU8} from 'fflate'
const store=new Map()
globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)}
// FileReader du navigateur (mode démo)
globalThis.FileReader??=class{readAsDataURL(b){b.arrayBuffer().then(buf=>{this.result=`data:${b.type||'application/octet-stream'};base64,`+Buffer.from(buf).toString('base64');this.onload?.()},e=>{this.error=e;this.onerror?.()})}}
globalThis.window??={location:{host:'club.test',href:'https://club.test/'}}
async function load(path){const b=await rolldown({input:new URL(path,import.meta.url).pathname,platform:'node',transform:{define:{'import.meta.env':'{}'}}});const o=await b.generate({format:'esm'});await b.close();return import('data:text/javascript;base64,'+Buffer.from(o.output.find(c=>c.isEntry).code).toString('base64'))}
const lib=await load('../src/lib/importArchive.ts'),{api}=await load('../src/api/index.ts')
const enc=new TextEncoder()

test('le ZIP contient les fichiers Word et Excel d’origine et le texte de chaque import',async()=>{
 const items=[
  {id:'1',filename:'Plan novembre.docx',source_text:'Lundi 2 novembre',imported_count:3,updated_count:0,created_at:'2026-11-02T10:00:00Z',file_path:'club/a.docx'},
  {id:'2',filename:'Plan novembre.docx',source_text:'Version 2',imported_count:0,updated_count:3,created_at:'2026-11-02T18:00:00Z',file_path:'club/b.docx'},
  {id:'3',filename:'Texte collé',source_text:'Mercredi',imported_count:1,updated_count:0,created_at:'2026-10-20T08:00:00Z',file_path:null},
  {id:'4',filename:'Lundi.xlsx',source_text:'',imported_count:2,updated_count:0,created_at:'2026-11-03T08:00:00Z',file_path:'club/perdu.xlsx'},
 ]
 const {files,missing}=await lib.importZipEntries(items,async path=>{if(path.includes('perdu'))throw new Error('absent');return enc.encode('original:'+path)})
 assert.deepEqual(Object.keys(files).sort(),['2026-11-02_Plan novembre (2).docx','2026-11-02_Plan novembre.docx','textes-extraits/2026-10-20_Texte collé.txt','textes-extraits/2026-11-02_Plan novembre (2).txt','textes-extraits/2026-11-02_Plan novembre.txt'])
 assert.equal(strFromU8(files['2026-11-02_Plan novembre.docx']),'original:club/a.docx') // le premier import garde le nom sans suffixe
 assert.deepEqual(missing,['Lundi.xlsx'])
 const zip=unzipSync(zipSync(files));assert.equal(strFromU8(zip['textes-extraits/2026-10-20_Texte collé.txt']),'Mercredi')
})

test('import : le fichier d’origine est conservé et référencé dans l’historique',async()=>{
 const saved=[];const save=async(_t,row)=>{saved.push(row);return {id:'x',...row}}
 const file=new File([enc.encode('contenu')],'Plan.xlsx',{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})
 const out=await lib.recordImport(save,{file,filename:'Plan.xlsx',sourceText:'texte',imported:2,updated:1,kind:'lundi'})
 assert.equal(out.archived,true);assert.match(saved[0].file_path,/Plan\.xlsx$/);assert.equal(saved[0].kind,'lundi');assert.equal(saved[0].file_size,7)
 assert.equal(saved[0].file_type,'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
})

test('import : sans script 5 dans la base, l’historique garde au moins le texte (l’import n’échoue pas)',async()=>{
 const saved=[];const save=async(_t,row)=>{if('file_path' in row)throw new Error('column "file_path" does not exist');saved.push(row);return {id:'x',...row}}
 await lib.recordImport(save,{file:null,filename:'Texte collé',sourceText:'x'.repeat(300000),imported:1,updated:0,kind:'seances'})
 assert.equal(saved.length,1);assert.equal(saved[0].source_text.length,250000);assert.equal('file_path' in saved[0],false)
})

test('type de fichier affiché',()=>{assert.equal(lib.fileKind('Plan.docx'),'Word');assert.equal(lib.fileKind('plan.XLSX'),'Excel');assert.equal(lib.fileKind('plan.json'),'JSON')})
test('le fichier conservé se retélécharge à l’identique (format d’origine)',async()=>{
 const bytes=Uint8Array.from([80,75,3,4,1,2,3,250,251,252])
 const path=await api.archiveImport(new File([bytes],'Programme.docx',{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'}))
 const back=new Uint8Array(await (await api.downloadImport(path)).arrayBuffer())
 assert.deepEqual([...back],[...bytes])
})
