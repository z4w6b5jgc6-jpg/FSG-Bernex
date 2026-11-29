// Audit d'usage : consignes en clair pour les athlètes, exercices à noter
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {rolldown} from 'rolldown'
async function load(path){const b=await rolldown({input:new URL(path,import.meta.url).pathname,platform:'node',transform:{define:{'import.meta.env':'{}'}}});const o=await b.generate({format:'esm'});await b.close();return import('data:text/javascript;base64,'+Buffer.from(o.output.find(c=>c.isEntry).code).toString('base64'))}
const plain=await load('../src/lib/plainText.ts')
const it=(o)=>({id:'i',name:'',sets:'',reps:'',distance:'',duration:'',recovery:'',intensity:'',notes:'',...o})

test('récupérations écrites en clair',()=>{
 assert.equal(plain.recoveryPlain("6'"),'6 min');assert.equal(plain.recoveryPlain("1'30"),'1 min 30');assert.equal(plain.recoveryPlain('30"'),'30 s')
 assert.equal(plain.recoveryPlain('retour marché'),'retour marché');assert.equal(plain.recoveryPlain('2 min'),'2 min')
})
test('consignes en français courant',()=>{
 assert.equal(plain.itemPlain(it({sets:'3',reps:'1',distance:'150 m',intensity:'90 %',recovery:"6'"})),'3 fois 150 m à 90 % · récupération 6 min')
 assert.equal(plain.itemPlain(it({sets:'4',reps:'6',load_kg:'40',recovery:'2 min'})),'4 séries de 6 répétitions à 40 kg · récupération 2 min')
 assert.equal(plain.itemPlain(it({sets:'2',reps:'5',distance:'30 m'})),'2 séries de 5 × 30 m')
 assert.equal(plain.itemPlain(it({duration:'12 min',intensity:'très facile'})),'12 min très facile')
 assert.equal(plain.itemPlain(it({sets:'3',duration:'40 s',recovery:'20"'})),'3 fois 40 s · récupération 20 s')
 assert.equal(plain.itemPlain(it({})),'')
})

const ath=await load('../src/lib/athlete.ts')
const lum=h=>{const f=c=>{c/=255;return c<=0.03928?c/12.92:((c+0.055)/1.055)**2.4};const [r,g,b]=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));return 0.2126*f(r)+0.7152*f(g)+0.0722*f(b)}
const cr=(a,b)=>{const [x,y]=[lum(a),lum(b)].sort((p,q)=>q-p);return (x+0.05)/(y+0.05)}
test('couleurs choisies par l’athlète : toujours lisibles (contraste ≥ 4,5:1) en mode clair et sombre',()=>{
 for(const c of ath.ACCENTS){
  assert.ok(cr(ath.readableAccent(c,'light'),'#ffffff')>=4.5,c+' clair');assert.ok(cr(ath.readableAccent(c,'light'),'#f4f6fb')>=4.5,c+' fond')
  assert.ok(cr(ath.readableAccent(c,'dark'),'#0b1120')>=4.5,c+' sombre')
 }
 assert.equal(ath.readableAccent('#475569','light'),'#475569') // déjà lisible : inchangée
})
