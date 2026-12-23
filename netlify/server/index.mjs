import {scrypt,randomUUID,timingSafeEqual} from 'node:crypto'
import {promisify} from 'node:util'
import {Table} from './engine.mjs'
import {restoreRoom,sessionKey,saver} from './checkpoint.mjs'
import {openStore} from './storage.mjs'
import {qrPNG} from './qr.mjs'
export const config={path:['/api/*']}
// Scoped to PR #1 only. Other origins still require the normal server secret.
const previewOrigin='https://deploy-preview-1--sunny-party-dash-kayin.netlify.app'
const derive=promisify(scrypt)
async function checkPreviewPassword(input){
 if(input.length!==32)return false
 const actual=await derive(input,'9246551a038d44beac06eacbc131ec2c',32)
 return timingSafeEqual(actual,Buffer.from('2057bc5e2a60043ab76c6865334cb119ebd96da87df896044ed455c650450655','hex'))
}
export function makeGame(storage){
const table=new Table(), sessions=new Map(), admin=randomUUID(), waiting=new Set()
let ready,backup
async function init(){
 const io=await storage()
 const raw=await io.read()
 restoreRoom(table,sessions,raw)
 backup=saver(table,sessions,io.write)
}

const same=(a,b)=>Buffer.byteLength(a)===Buffer.byteLength(b)&&timingSafeEqual(Buffer.from(a),Buffer.from(b))
const changed=b=>b.version!==table.room.version||b.room!==table.room.roomCode||b.recoveryId!==table.room.recoveryId
function advance(){
 table.step()
 for(const w of waiting)if(changed(w.body))w.done()
}
function wait(body,signal){
 return new Promise(resolve=>{
  const w={body,done(){
   clearTimeout(timer);waiting.delete(w);signal.removeEventListener('abort',w.done);resolve()
  }}
  const r=table.room
  const until=(r.paused||!['planning','resolving'].includes(r.phase))?6000:Math.ceil((r.phaseEndsAt-table.time)*1000/(r.phase==='resolving'?table.speed:1))
  const timer=setTimeout(w.done,Math.max(1,Math.min(until,6000)))
  waiting.add(w);signal.addEventListener('abort',w.done,{once:true})
  if(signal.aborted)w.done()
 })
}
// The deadline belongs to a pending poll. No background polling when the room is idle.
return async function handler(req){
 const url=new URL(req.url),path=url.pathname,joinURL=url.origin+'/play'
 const headers=new Headers({'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'})
 const reply=(status,data)=>Response.json(data,{status,headers})
 const empty=()=>new Response(null,{status:204,headers})
 const cookie=name=>req.headers.get('cookie')?.split(/;\s*/).find(c=>c.startsWith('__Host-'+name+'='))?.split('=')[1]||''
 const set=(name,value)=>headers.append('Set-Cookie','__Host-'+name+'='+value+'; Path=/; HttpOnly; SameSite=Strict; Secure')
 const auth=same(cookie('host'),admin)
 if(path==='/api/qr'&&req.method==='GET'&&auth){
  if(Buffer.byteLength(joinURL)>106)return reply(414,{error:'請使用短網址'})
  headers.set('Content-Type','image/png')
  return new Response(qrPNG(joinURL),{headers})
 }
 if(req.method!=='POST'||req.headers.get('origin')!==url.origin||req.headers.get('content-type')!=='application/json')return reply(403,{error:'請從遊戲頁面開啟'})
 const key=process.env.PARTY_HOST_KEY
 const preview=url.origin===previewOrigin
 if(!preview&&(!key||key.length<16))return reply(503,{error:'尚未設定主持人密碼'})
 if(Number(req.headers.get('content-length'))>4096)return reply(413,{error:'資料過長'})
 let body
 try{
  let raw=''
  for await(const chunk of req.body){
   if(chunk.length>4096)return reply(413,{error:'資料過長'})
   raw+=Buffer.from(chunk).toString('latin1')
   if(raw.length>4096)return reply(413,{error:'資料過長'})
  }
  body=JSON.parse(Buffer.from(raw,'latin1').toString())
  if(!body||typeof body!=='object'||Array.isArray(body))throw Error()
 }catch{return reply(400,{error:'請重新整理'})}
 if(path==='/api/host'){
  if(!auth){
   if(typeof body.key!=='string'||!(preview?await checkPreviewPassword(body.key):same(body.key,key)))return reply(401,{error:'請輸入主持人密碼'})
   set('host',admin)
  }
  return empty()
 }
 if(path!=='/api/state')return reply(404,{})
 const host=req.headers.get('x-view')==='host'
 if(host&&!auth)return reply(401,{error:'請重新登入主持畫面'})
 try{await (ready??=init())}catch{
  ready=null
  return reply(503,{error:'正在讀取上次進度，請稍後重試'})
 }
 let sid=cookie('player'),pid=host?null:sessions.get(sessionKey(sid))
 advance()
 if(body.op){
  if(host&&['join','leave','roll'].includes(body.op))return reply(403,{error:'請使用手機加入'})
  try{pid=table.send(body,pid,host)}catch(e){return reply(400,{error:e.message})}
  if(!host&&body.op==='join'){
   sid=randomUUID();set('player',sid);sessions.set(sessionKey(sid),pid)
  }
  if(host||body.op==='leave')for(const [s,id] of sessions)if(!table.room.players.has(id))sessions.delete(s)
  advance()
 }else if(!changed(body)){
  if(waiting.size>=64)return reply(429,{error:'連線忙碌，正在重試'})
  await wait(body,req.signal)
  advance()
  await backup.flush()
  if(!changed(body))return empty()
 }
 await backup.flush()
 const state=table.get(host?null:sessions.get(sessionKey(sid)),host)
 if(host)state.backupIssue=backup.failed
 if(host)state.joinURL=joinURL
 return reply(200,state)
}
}
export default makeGame(openStore)
