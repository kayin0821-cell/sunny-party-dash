import {account,verifyHost} from './account.mjs'
import {randomUUID,timingSafeEqual} from 'node:crypto'
import {Table} from './engine.mjs'
import {restoreRoom,sessionKey,saver} from './checkpoint.mjs'
import {openStore} from './storage.mjs'
import {qrPNG} from './qr.mjs'
export const config={path:['/api/*']}
export function makeGame(storage,verify=verifyHost){
const table=new Table(), sessions=new Map()
let ready,backup,admin=randomUUID(),expires=0
async function init(){
 const io=await storage()
 const raw=await io.read()
 restoreRoom(table,sessions,raw)
 backup=saver(table,sessions,io.write)
}

const same=(a,b)=>Buffer.byteLength(a)===Buffer.byteLength(b)&&timingSafeEqual(Buffer.from(a),Buffer.from(b))
const changed=b=>b.version!==table.room.version||b.room!==table.room.roomCode||b.recoveryId!==table.room.recoveryId
return async function handler(req){
 const url=new URL(req.url),path=url.pathname,joinURL=url.origin+'/play'
 const headers=new Headers({'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'})
 const reply=(status,data)=>Response.json(data,{status,headers})
 const empty=()=>new Response(null,{status:204,headers})
 const cookie=name=>req.headers.get('cookie')?.split(/;\s*/).find(c=>c.startsWith('__Host-'+name+'='))?.split('=')[1]||''
 const set=(name,value)=>headers.append('Set-Cookie','__Host-'+name+'='+value+'; Path=/; HttpOnly; SameSite=Strict; Secure')
 if(url.origin!==account.origin)return reply(410,{error:'請使用初雪島正式網址'})
 const auth=Date.now()<expires&&same(cookie('host'),admin)
 if(path==='/api/qr'&&req.method==='GET'&&auth){
  if(Buffer.byteLength(joinURL)>106)return reply(414,{error:'請使用短網址'})
  headers.set('Content-Type','image/png')
  return new Response(qrPNG(joinURL),{headers})
 }
 if(req.method!=='POST'||req.headers.get('origin')!==url.origin||req.headers.get('content-type')!=='application/json')return reply(403,{error:'請從遊戲頁面開啟'})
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
 if(path==='/api/logout'){
  if(auth){admin=randomUUID();expires=0}
  headers.append('Set-Cookie','__Host-host=; Path=/; Max-Age=0; HttpOnly; SameSite=Strict; Secure')
  return empty()
 }
 if(path==='/api/host'){
  if(!auth){
   try{
    if(!await verify(body.token))return reply(401,{error:'請用指定的主持帳號登入。'})
   }catch{return reply(503,{error:'無法確認主持身分，請稍後再試。'})}
   if(Date.now()>=expires)admin=randomUUID()
   expires=Date.now()+4*3600000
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
 table.step()
 if(body.op){
  if(host&&['join','leave','draw','roll'].includes(body.op))return reply(403,{error:'請使用手機加入'})
  try{pid=table.send(body,pid,host)}catch(e){return reply(400,{error:e.message})}
  if(!host&&body.op==='join'){
   sid=randomUUID();set('player',sid);sessions.set(sessionKey(sid),pid)
  }
  if(host||body.op==='leave')for(const [s,id] of sessions)if(!table.room.players.has(id))sessions.delete(s)
  table.step()
 }
 // A state check never waits for future player input.
 await backup.flush()
 if(!body.op&&!changed(body))return empty()
 const state=table.get(host?null:sessions.get(sessionKey(sid)),host)
 if(host)state.backupIssue=backup.failed
 if(host)state.joinURL=joinURL
 return reply(200,state)
}
}
export default makeGame(openStore)
