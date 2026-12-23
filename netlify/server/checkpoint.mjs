// One authoritative room per server. Save immutable snapshots, never individual balances.
import {randomUUID,createHash} from 'node:crypto'
export const sessionKey=token=>createHash('sha256').update(token).digest('hex')
const active=r=>['initiative','lineup','planning','resolving'].includes(r.phase)
export function encodeRoom(table,sessions){
 const {players,traps,tiles,nowSec,...room}=table.room
 return JSON.stringify({format:125,saved:Date.now(),room,players:[...players],traps:[...traps],
  sessions:[...sessions].filter(([,id])=>players.has(id)),speed:table.speed,time:table.time})
}
export function restoreRoom(table,sessions,raw){
 if(!raw)return false
 const data=JSON.parse(raw)
 if(data.format!==125||!Number.isFinite(data.saved)||!Number.isFinite(data.time)||data.players.length>10)throw Error('Invalid room checkpoint')
 if(Date.now()-data.saved>4*3600000)return false
 const r=table.room
 Object.assign(r,data.room,{players:new Map(data.players),traps:new Map(data.traps),recoveryId:randomUUID()})
 table.speed=data.speed;table.time=data.time;table.last=Date.now()/1000
 sessions.clear()
 for(const [key,id] of data.sessions)if(r.players.has(id))sessions.set(key,id)
 r.restored=active(r)
 if(r.restored&&!r.paused)r.togglePause()
 r.version++
 return true
}
// Coalesce simultaneous actions without allowing a slower old write to overwrite newer state.
export function saver(table,sessions,write){
 let savedVersion=0,savedAt=0,writing=null,failed=false,retryAt=0
 const dirty=()=>table.room.version!==savedVersion||(active(table.room)&&!table.room.paused&&Date.now()-savedAt>=6000)
 async function drain(){
  try{
   while(dirty()){
    const version=table.room.version,at=Date.now()
    await write(encodeRoom(table,sessions))
    savedVersion=version;savedAt=at
    if(failed){failed=false;table.room.version++}
   }
  }catch{
   if(!failed)table.room.version++
   failed=true;retryAt=Date.now()+4000
  }finally{writing=null}
 }
 return {get failed(){return failed},flush(){
  if(!writing&&dirty()&&Date.now()>=retryAt&&table.room.version>1)writing=Promise.resolve().then(drain)
  return writing
 }}
}
