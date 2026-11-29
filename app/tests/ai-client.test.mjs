// Assistant côté app : séance proposée (bloc ```seance), différences avant d'appliquer, contexte anonyme
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {rolldown} from 'rolldown'
async function load(path){const b=await rolldown({input:new URL(path,import.meta.url).pathname,platform:'node',transform:{define:{'import.meta.env':'{}'}}});const o=await b.generate({format:'esm'});await b.close();return import('data:text/javascript;base64,'+Buffer.from(o.output.find(c=>c.isEntry).code).toString('base64'))}
globalThis.window??={location:{host:'club.test',href:'https://club.test/'}}
const P=await load('../src/lib/aiProposal.ts'),C=await load('../src/lib/aiContext.ts')
const json={title:'Vitesse',objective:'Accélération',focus:'Sprint',duration_min:'90',blocks:[{title:'Échauffement',items:[{name:'Footing',duration:'12 min'}]},{title:'Corps',items:[{name:'Départs',sets:6,distance:'30 m',recovery:'3 min'},{name:'',sets:'2'}]}]}
test('séance proposée : texte et bloc séparés, champs contrôlés',()=>{
 const r=P.splitProposal('Voici ma proposition.\n\n```seance\n'+JSON.stringify(json)+'\n```\nBon entraînement !')
 assert.equal(r.text,'Voici ma proposition.\n\nBon entraînement !');assert.equal(r.proposal.title,'Vitesse');assert.equal(r.proposal.duration_min,90)
 assert.equal(r.proposal.blocks[1].items.length,1) // exercice sans nom ignoré
 assert.equal(r.proposal.blocks[1].items[0].sets,'6');assert.ok(r.proposal.blocks[0].id&&r.proposal.blocks[0].items[0].id)
})
test('pendant l’affichage progressif, le bloc pas encore terminé est masqué',()=>{
 const r=P.splitProposal('Voici.\n```seance\n{"title":"Vit');assert.equal(r.text,'Voici.');assert.equal(r.pending,true);assert.equal(r.proposal,null)
})
test('réponse sans séance ou JSON invalide : pas de proposition',()=>{
 assert.equal(P.splitProposal('Juste un conseil.').proposal,null)
 assert.equal(P.splitProposal('```seance\n{pas du json}\n```').proposal,null)
 assert.equal(P.normalizeProposal({blocks:[{title:'Vide',items:[]}]}),null)
})
test('différences affichées avant d’appliquer au brouillon',()=>{
 const it=(name,o={})=>({id:name,name,sets:'',reps:'',distance:'',duration:'',recovery:'',intensity:'',notes:'',...o})
 const d=P.proposalDiff([{id:'a',title:'A',items:[it('Footing'),it('Départs',{sets:'4'}),it('Gainage')]}],[{id:'b',title:'B',items:[it('Footing'),it('Départs',{sets:'6'}),it('Bondissements')]}])
 assert.deepEqual(d.added,['Bondissements']);assert.deepEqual(d.removed,['Gainage']);assert.equal(d.changed,1)
})
test('contexte du groupe : moyennes, jamais de nom ni de commentaire',()=>{
 const today='2026-11-30',past='2026-11-25'
 const athletes=[1,2,3].map(i=>({id:'a'+i,active:true,first_name:'Prénom'+i,last_name:'Nom'+i}))
 const assignments=[{id:'p1',session_id:'s1',date:past,time:'18:00',group_id:'g',athlete_ids:[]},{id:'n1',session_id:'s1',date:'2026-12-02',time:'18:00',group_id:'g',athlete_ids:[]}]
 const feedback=athletes.map((a,i)=>({assignment_id:'p1',athlete_id:a.id,completed:true,rpe:6+i,fatigue:2,pain:i===0?'genou':'',comment:'Secret de Prénom1'}))
 const tests=[{id:'t',name:'VMA',unit:'km/h'}],test_results=athletes.map((a,i)=>({test_id:'t',athlete_id:a.id,date:'2026-10-01',value:15+i}))
 const ctx=C.groupContext({athletes,assignments,sessions:[{id:'s1',title:'Vitesse lundi',focus:'Sprint'}],feedback,tests,test_results,competitions:[{date:'2026-12-20',level:'A'}]},today)
 assert.match(ctx,/3 athlètes actifs/);assert.match(ctx,/difficulté moyenne 7\/10/);assert.match(ctx,/1 douleur\(s\) signalée\(s\)/);assert.match(ctx,/VMA 16 km\/h \(3 athlètes\)/);assert.match(ctx,/Compétition dans 20 jours \(niveau A\)/);assert.match(ctx,/Vitesse lundi/)
 assert.doesNotMatch(ctx,/Prénom|Nom1|Secret|genou/)
})
