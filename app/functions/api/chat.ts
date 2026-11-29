import {coachChat} from '../../server/coach-chat'
import type {Env} from '../../server/ai'
// Assistant unique : discussion, avec ou sans séance jointe ; la réponse peut contenir une séance complète à appliquer
export const onRequestPost=async(context:{request:Request;env:Env})=>{
 const raw=await context.request.clone().text()
 if(raw.length>90000)return new Response(JSON.stringify({error:'Séance ou discussion trop volumineuse.'}),{status:413,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store'}})
 return coachChat(context)
}
