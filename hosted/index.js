import {createFalClient} from '@fal-ai/client'
import html from './page.html'
import cobalt from '../demo/cobalt.jpg'
import sage from '../demo/sage.jpg'

const models={create:'fal-ai/flux/schnell', edit:'google/nano-banana-2.1/edit'}
const json=(payload,status=200,headers={})=>Response.json(payload,{status,headers:{'Cache-Control':'no-store',...headers}})
const media=url=>/^https:\/\/[a-z0-9.-]+\.fal\.media\//i.test(url)
const enc=new TextEncoder()
async function token(secret,value){
 const key=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign'])
 return btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign('HMAC',key,enc.encode(value)))))
}
const usage=new Map()
export default {async fetch(req,env){
 const url=new URL(req.url)
 if(req.method==='GET'&&url.pathname==='/')return new Response(html.replace('COBALT_IMG',cobalt).replace('SAGE_IMG',sage),{headers:{'Content-Type':'text/html;charset=UTF-8','Cache-Control':'no-store','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer'}})
 if(req.method!=='POST'||url.pathname!='/api'||req.headers.get('origin')!==url.origin||req.headers.get('content-type')!=='application/json')return json({error:'Invalid request'},403)
 if(!env.REVIEW_PASSWORD||!env.FAL_KEY)return json({error:'Missing server configuration'},503)
 const b=await req.json().catch(()=>null)
 if(!b)return json({error:'Invalid input'},400)
 const secret=env.REVIEW_PASSWORD
 if(b.action==='logout')return json({ok:true})
 if(b.action==='login'){
  if(b.user!=='reviewer'||b.password!==secret)return json({error:'Check your reviewer ID and password.'},401)
  const exp=Date.now()+3600000
  return json({ok:true,session:exp+'.'+await token(secret,String(exp))})
 }
 const [expiry,sig]=String(b.session||'').split('.')
 if(!(Number(expiry)>Date.now())||sig!==await token(secret,expiry))return json({error:'Sign in again.'},401)
 if(b.action==='session')return json({ok:true})
 if(Date.now()>=Date.parse('2027-01-07T00:00:00+05:30'))return json({error:'The evaluation key has expired.'},403)
 const client=createFalClient({credentials:env.FAL_KEY})
 const model=models[b.mode]
 try{
 if(b.action==='status'){
   if(!['create','edit','plan'].includes(b.mode)||typeof b.id!=='string'||b.sig!==await token(secret,b.mode+':'+b.id))return json({error:'Invalid task'},400)
   if(b.mode==='plan'){
    const r=await client.agent.responses.retrieve(b.id)
    if(r.error)throw Error()
    return json(['completed','incomplete'].includes(r.status)||r.fal.phase==='waiting_for_input'?{text:r.output_text||'Try a more specific brief.'}:{waiting:true})
   }
   const options={requestId:b.id}
   const s=await client.queue.status(model,options)
   if(s.status!=='COMPLETED')return json({waiting:true})
   const r=await client.queue.result(model,options)
   const image=r.data.images[0].url
   if(!media(image))throw Error()
   return json({image})
 }
 if(b.action!=='run'||!['create','edit','plan'].includes(b.mode)||typeof b.text!=='string'||!b.text.trim()||b.text.length>900)return json({error:'Enter a short image brief.'},400)
 if(b.mode==='edit'&&!media(b.image))return json({error:'Generate a new image before editing.'},400)
 const now=Date.now()
 const recent=(usage.get('reviewer')||[]).filter(t=>now-t<3600000)
 if(recent.length>=6)return json({error:'Review limit reached. Try again later.'},429)
 usage.set('reviewer',[...recent,now])
 let id
 if(b.mode==='plan'){
  const r=await client.agent.responses.create({input:'Act as a creative director. Return only one concise image prompt based on this brief. Text only, never call tools or generate media. Brief: '+b.text,fal:{generation_settings_overrides:{reviewBeforeGenerating:true,preferredModels:{'text-to-image':models.create}}}})
  id=r.id
 }else{
  const input={prompt:b.text,num_images:1,...(b.mode==='edit'?{image_urls:[b.image]}:{image_size:'square_hd'})}
  id=(await client.queue.submit(model,{input})).request_id
 }
 return json({id,sig:await token(secret,b.mode+':'+id),mode:b.mode})
 }catch(e){return json({error:'fal could not finish this request. Check the task before retrying.',status:e.status},502)}
}}
