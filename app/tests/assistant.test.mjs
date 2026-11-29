// Assistant IA gratuit : modèle de secours, fiches choisies selon la question, réponse au fil de l'eau, quota
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {rolldown} from 'rolldown'
const bundle=await rolldown({input:new URL('../server/pages-worker.ts',import.meta.url).pathname,platform:'node',transform:{define:{PUBLIC_SUPABASE_URL:JSON.stringify('https://public-test.supabase.co'),PUBLIC_SUPABASE_ANON_KEY:JSON.stringify('sb_publishable_test')}}}),out=await bundle.generate({format:'esm'}),worker=(await import('data:text/javascript;base64,'+Buffer.from(out.output.find(x=>x.isEntry).code).toString('base64'))).default
globalThis.fetch=async()=>new Response(JSON.stringify({role:'coach',ok:true}),{headers:{'content-type':'application/json'}})
const call=(body,ai)=>worker.fetch(new Request('https://club.test/api/chat',{method:'POST',headers:{authorization:'Bearer x','content-type':'application/json'},body:JSON.stringify(body)}),{ASSETS:{fetch:async()=>new Response('')},AI:ai})
const ask=(content,extra={})=>({messages:[{role:'user',content}],...extra})
const sse=(events)=>new ReadableStream({start(c){const e=new TextEncoder();for(const ev of events)c.enqueue(e.encode(`data: ${typeof ev==='string'?ev:JSON.stringify(ev)}\n\n`));c.close()}})

test('le modèle le plus capable est essayé d’abord, puis le modèle de secours',async()=>{
 const tried=[];const r=await call(ask('Bonjour'),{run:async(model)=>{tried.push(model);if(model.includes('gpt-oss'))throw new Error('model not found');return{response:'Salut coach'}}})
 assert.equal(r.status,200);const b=await r.json();assert.equal(b.reply,'Salut coach');assert.match(b.model,/llama/);assert.match(tried[0],/gpt-oss-120b/)
})
test('format de réponse du modèle gpt-oss (Responses) : le raisonnement n’est jamais montré',async()=>{
 const r=await call(ask('Bonjour'),{run:async()=>({output:[{type:'reasoning',content:[{type:'reasoning_text',text:'je réfléchis'}]},{type:'message',content:[{type:'output_text',text:'Réponse finale'}]}]})})
 assert.equal((await r.json()).reply,'Réponse finale')
})
test('seules les fiches utiles à la question sont envoyées (longueur ≠ sprint)',async()=>{
 const prompts={};for(const q of ['Comment travailler la course d’élan et l’appel en saut en longueur ?','Comment doser les récupérations en vitesse alactique sur 30 m ?']){await call(ask(q),{run:async(_m,input)=>{prompts[q]=input.messages[0].content;return{response:'ok'}}})}
 const [jump,sprint]=Object.values(prompts)
 assert.match(jump,/Trois derniers appuis/);assert.doesNotMatch(sprint,/Trois derniers appuis/)
 assert.match(sprint,/S7 Vitesse/) // repères de base toujours présents
 assert.ok(sprint.length<14000,'message de base allégé : '+sprint.length)
})
test('le contexte anonyme du groupe et la séance jointe accompagnent la question',async()=>{
 let seen='';await call(ask('Que changer ?',{contexte:'Phase : Intensif. Retours 14 j : difficulté moyenne 7,2/10.',session:{title:'Vitesse lundi',objective:'Accélération',focus:'Sprint',duration_min:90,blocks:[{title:'Corps',items:[{name:'Départs',sets:'4',distance:'30 m',recovery:'3 min'}]}]}}),{run:async(_m,input)=>{seen=input.messages[0].content;return{response:'ok'}}})
 assert.match(seen,/difficulté moyenne 7,2/);assert.match(seen,/Séance jointe : « Vitesse lundi »/);assert.match(seen,/Départs · 4 séries · 30 m/);assert.match(seen,/```seance/)
})
test('réponse au fil de l’eau (flux), formats Workers AI et Responses',async()=>{
 let r=await call(ask('Bonjour',{stream:true}),{run:async()=>sse([{response:'Bon'},{response:'jour'},'[DONE]'])})
 assert.match(r.headers.get('content-type'),/text\/plain/);assert.equal(await r.text(),'Bonjour')
 r=await call(ask('Bonjour',{stream:true}),{run:async()=>sse([{type:'response.reasoning_text.delta',delta:'secret'},{type:'response.output_text.delta',delta:'Sa'},{type:'response.output_text.delta',delta:'lut'}])})
 assert.equal(await r.text(),'Salut')
})
test('un flux vide passe au modèle de secours',async()=>{
 const r=await call(ask('Bonjour',{stream:true}),{run:async(model)=>model.includes('gpt-oss')?sse(['[DONE]']):sse([{response:'Secours'}])})
 assert.equal(await r.text(),'Secours');assert.match(r.headers.get('x-ai-model'),/llama/)
})
test('quota gratuit épuisé : message clair avec l’heure de remise à zéro',async()=>{
 const r=await call(ask('Bonjour'),{run:async()=>{throw new Error('4006: you have used up your daily free allocation of 10,000 neurons')}})
 assert.equal(r.status,429);assert.match((await r.json()).error,/se renouvelle chaque nuit/)
})
