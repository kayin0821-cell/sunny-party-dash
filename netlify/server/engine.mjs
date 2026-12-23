// Sunny Party Dash 2.0 · local GameRoom fork + winter route adapter
const names=['雪帽企鵝','棉花兔','楓糖狐','鈴鐺鹿','星夜貓','竹葉熊貓','飛行蛙','極光雪鴞','小獅王','櫻花螈']
const AVATARS=names.map((name,id)=>({name,id,emoji:'',img:id}))
const positions=[
 [372,318],[343,277],[303,241],[298,203],[337,174],[390,153],[447,150],[505,152],[558,158],
 [610,133],[665,113],[722,104],[774,105],[820,107],
 [877,103],[936,108],[994,124],[1043,157],[1069,200],[1074,246],[1117,283],[1173,308],[1230,321],
 [1290,329],[1352,328],[1417,325],[1436,366],[1436,412],[1436,460],[1413,502],
 [1350,519],[1284,535],[1217,552],[1153,574],[1100,608],[1066,649],[1049,696],[1071,744],[1112,776],[1140,817],
 [1081,843],[1017,855],[953,861],[885,861],[820,849],
 [753,858],[688,861],[621,856],[554,843],[495,819],
 [518,775],[547,728],[573,679],[566,626],[527,586],[475,561],[425,547],[377,534],[335,503],[329,456],[327,410],[326,366]
]
const outer=positions.length
const gates=[0,13,22,44]
const extra=pts=>pts.map(pt=>positions.push(pt)-1)
const bridges=[
 extra([[407,366],[452,402],[509,422],[568,427],[620,416],[644,466],[702,501],[759,519]]),
 extra([[820,147],[820,184],[820,381],[820,416],[820,451],[820,487]]),
 extra([[1209,369],[1168,402],[1116,423],[1060,427],[1013,421],[987,468],[935,502],[878,519]]),
 extra([[820,800],[820,751],[820,703],[820,657],[820,610],[820,566]])
]
const temple=positions.push([820,528])-1
// Each side route rejoins the original main-ring junction.
const branches=[
 {start:0,end:8,ids:extra([[425,305],[479,286],[534,263],[563,213]])},
 {start:18,end:25,ids:extra([[1117,194],[1168,204],[1219,220],[1268,229],[1320,232],[1373,237],[1421,247],[1472,259],[1462,304]])},
 {start:29,end:39,ids:extra([[1455,544],[1492,589],[1531,625],[1555,670],[1553,719],[1518,763],[1468,793],[1413,817],[1357,835],[1298,841],[1242,837],[1191,829]])},
 {start:49,end:58,ids:extra([[435,827],[367,830],[300,822],[234,806],[184,776],[213,730],[280,717],[343,694],[372,650],[381,603],[349,562]])}
]
const ramps=[branches[1].ids.slice(2,7),branches[2].ids.slice(0,4),branches[3].ids.slice(6)]
function crossing(gate){
 const start=gates.indexOf(gate),exit=(start+2)%4
 return [...bridges[start],temple,...bridges[exit].slice().reverse(),gates[exit]]
}
function advance(p,bridge,detour=false){
 if(!p.route.length){
  const side=detour&&branches.find(a=>a.start===p.pos)
  if(side)p.route=[...side.ids,side.end]
  else if(bridge&&gates.includes(p.pos))p.route=crossing(p.pos)
 }
 p.history.push({pos:p.pos,route:p.route.slice()})
 if(p.history.length>60)p.history.shift()
 p.pos=p.route.length?p.route.shift():(p.pos+1)%outer
}
function retreat(p){
 const last=p.history.pop()
 if(last)Object.assign(p,last)
 else p.pos=(p.pos+outer-1)%outer
}
function available(pos,steps,route,options){
 const rest=route.slice()
 for(let i=0;i<steps;i++){
  if(!rest.length&&options.includes(pos))return true
  pos=rest.length?rest.shift():(pos+1)%outer
 }
 return false
}
const canCross=(pos,steps,route=[])=>available(pos,steps,route,gates)
const canDetour=(pos,steps,route=[])=>available(pos,steps,route,branches.map(a=>a.start))
const gifts=new Set([6,16,24,34,47,54,...branches.map(a=>a.ids[Math.floor(a.ids.length/2)])])
const draws=new Set([2,10,15,20,27,31,37,42,51,57,60,...branches.map(a=>a.ids[1])])
const partyTiles=new Set([3,8,12,18,23,28,33,39,45,50,55,59,...bridges.map(a=>a[3]),...branches.map(a=>a.ids.at(-1))])
const tile=i=>{
 if(partyTiles.has(i))return '?'
 if(i===0)return '🏁'
 if(i===temple)return '☀️'
 if(gates.includes(i))return ['','↓','←','↑'][gates.indexOf(i)]
 if(gifts.has(i))return '💰'
 if(draws.has(i))return '🎴'
 return '●'
}

const SKILLS = {
  turbo: { id: "turbo", name: "超級衝刺", emoji: "🚀", desc: "本回合骰子點數額外 +3 步！", targetType: "self", tier: "simple", color: "#F59E0B" },
  banana: { id: "banana", name: "香蕉皮陷阱", emoji: "🍌", desc: "經過就滑倒停步，隊友也會中招！最多轉給放置者 15 枚，自己踩只停步。護盾可擋，起點禁放。", targetType: "self", tier: "simple", color: "#EAB308" },
  shield: { id: "shield", name: "無敵護盾", emoji: "🛡️", desc: "擋下本回合所有陷害與踩扁，還能碾過香蕉皮！", targetType: "self", tier: "simple", color: "#06B6D4" },
  bomb: { id: "bomb", name: "巨型炸彈", emoji: "💣", desc: "轟飛指定敵人退後 2 格，並搶走 20 金幣！", targetType: "enemy", tier: "chaos", color: "#EF4444" },
  swap: { id: "swap", name: "乾坤大挪移", emoji: "🔀", desc: "與指定敵人瞬間互換位置，搶寶箱神技！", targetType: "enemy", tier: "chaos", color: "#8B5CF6" },
  freeze: { id: "freeze", name: "極速冰凍", emoji: "🧊", desc: "把敵人凍成冰磚本回合禁足，對方手機也會結冰！", targetType: "enemy", tier: "chaos", color: "#38BDF8" },
  magnet: { id: "magnet", name: "金幣磁鐵", emoji: "🧲", desc: "用磁鐵從指定對手手中搶走最多 25 枚金幣！", targetType: "enemy", tier: "chaos", color: "#EC4899" },
};

const MAPS = {
  winter:{id:"winter",name:"初雪島",theme:"winter",bg:"/island.png",accent:"#27758b",
    desc:"127 格，吊橋、神殿與四條支線",tileTypes:positions.map((_,i)=>i===0?"start":(i===temple||partyTiles.has(i))?"event":gifts.has(i)?"bonus":draws.has(i)?"item":gates.includes(i)?"fork":"coin")},
}
const CUE={lead:150,dock:1040,dice:680,stop:730,big:1650,spin:1250,party:4250,bomb:880,freeze:520,magnet:600,contact:.54}
// The crossing from the pier takes the place of stride zero in the path.
function walkedMs(exitMs,stepMs,count){
 return !count?0:exitMs?exitMs+(count-1)*stepMs:count*stepMs
}
const POINTS={treasure:30,lap:25}
function scoreFrame(state,ms){
  const frames=state.scoreTrack||[]
  let lo=0,hi=frames.length
  while(lo<hi){
    const mid=(lo+hi)>>1
    if(frames[mid].at<=ms)lo=mid+1
    else hi=mid
  }
  return frames[lo-1]||{red:state.teamStats.red.score,blue:state.teamStats.blue.score}
}

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
const shuffle = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

function buildTiles(){
  const m=MAPS.winter
  return positions.map(([x,y],id)=>({
    id,wx:(x-836)/836,wy:(y-470.5)/470.5,type:m.tileTypes[id],zone:id<outer?'main':'bridge',isFork:gates.includes(id)
  }))
}

// The resolution is authoritative. Reactions never rewrite an already played move.
function timeline12(r){
 const log=[],prompts=[],people=r.players
 const name=id=>people.get(id)?.name||'對手'
 const note=(ids,at,text)=>log.push({ids:[...new Set(ids.filter(Boolean))],at,text})
 const prompt=(kind,at,pid,foe)=>prompts.push({key:String(prompts.length),kind,at,pid,foe,hits:0,helpers:[]})
 let t=CUE.lead
 for(const e of r.turnEvents){
  const a=e.actorId,b=e.targetId,actor=name(a),target=name(b)
  const at=t+(CUE[e.type]||Math.min(510,e.durationMs*.5))
  if(e.type==='freeze'){
   if(!prompts.some(p=>p.kind==='ice'&&p.pid===b))prompt('ice',at,b,a)
   note([a,b],at,actor+' 凍住 '+target+'，本輪停走一次')
  }else if(e.type==='reflect'){
   note([a,b],at,target+' 擋下 '+actor+' 的'+SKILLS[e.skillId].name)
  }else if(e.type==='bomb'||e.type==='magnet'){
   note([a,b],at,actor+' 對 '+target+' 使用'+SKILLS[e.type].name+'，拿到 '+e.amount+' 枚'+(e.extra?'，另得賞金 '+e.extra:''))
   prompt(e.type,at,b,a)
  }else if(e.type==='swap'){
   note([a,b],at,actor+' 和 '+target+' 換位')
   prompt('swap',at,b,a)
  }else if(e.type==='shield')note([a],at,'護盾已開啟')
  else if(e.type==='trap_place')note([a],at,'已放下香蕉皮')
  else if(e.type==='frozen_skip')note([a],at,'冰凍停走，這回合擲出 '+e.rolled+' 點')
  else if(e.type==='move_turn'){
   const land=t+e.landMs
   if(!e.subEvents.length)note([a],land,'前進 '+e.path.length+' 格')
   for(const sub of e.subEvents){
    const ids=[a,sub.targetId,sub.ownerId,...(sub.recipients||[])]
    if(sub.type==='trap_hit'&&!sub.self)prompt('banana',land,a,sub.ownerId)
    if(sub.type==='stomp')prompt('stomp',land,sub.targetId,a)
    if(sub.type!=='fork_shortcut')note(ids,land+(sub.type==='surprise'?CUE.spin:0),sub.text)
   }
  }
  t+=e.durationMs
 }
 return {log,prompts,reply:[],end:t+1050}
}
function settle12(r){
 if(!r.live)return
 for(const x of r.live.prompts)if(x.kind==='ice'&&x.hits===5){
  const p=r.players.get(x.pid)
  p.coins+=5
  r.live.log.push({ids:[p.id,...x.helpers],text:p.name+' 破冰成功，回合獎勵 +5 枚',at:r.live.end})
 }
 r.lastLog=r.live.log
 r.live=null
}
function react12(r,pid,body,ms){
 const p=r.players.get(pid),l=r.live,x=l?.prompts.find(z=>z.key===body.key)
 if(!p||r.phase!=='resolving'||r.paused||body.round!==r.round||body.match!==r.matchNumber||!x||ms<x.at||ms>=l.end)throw Error('目前無法回應')
 const victim=r.players.get(x.pid)
 if(x.kind==='ice'){
  if(p.team!==victim.team||body.value!=='chip')throw Error('只能協助同隊破冰')
  if(x.hits>=5)return
  x.taps??={}
  const previous=x.taps[pid]||0
  const count=body.count??(previous+1)
  if(!Number.isInteger(count)||count<1||count>5)throw Error('敲擊次數不正確')
  if(count<=previous)return
  x.taps[pid]=count
  x.hits=Math.min(5,x.hits+count-previous)
  if(!x.helpers.includes(pid))x.helpers.push(pid)
  r.version++
  if(x.hits<5)return
 }else{
  if(x.pid!==pid||!['laugh','revenge','book'].includes(body.value))throw Error('請選擇自己的回應')
  if(x.done)return
  r.version++
 }
 x.done=true
 l.reply.push({key:x.key,kind:x.kind,from:x.pid,to:x.foe,by:pid,value:body.value,at:ms})
 l.log.push({ids:[x.pid,x.foe,...x.helpers],at:ms,text:x.kind==='ice'?victim.name+' 破冰回敬雪球！結算時 +5 枚':victim.name+' 回敬「'+({laugh:'笑死',revenge:'給我記住',book:'記仇了'})[body.value]+'」'})
 l.log.sort((a,b)=>a.at-b.at)
}

class GameRoom {
  constructor() {
    this.roomCode = String(randInt(1000, 9999));
    this.phase = "lobby";
    this.paused = false;
    this.pauseRemaining = 0;
    this.settings = {
      mapId: "winter",
      winMode: "party",
      maxRounds: 8,
      turnSeconds: 35,
      skillTier: "chaos",
      bestOf: 1,
    };
    this.seriesScore = { red: 0, blue: 0 };
    this.matchNumber = 1;
    this.round = 0;
    this.phaseEndsAt = 0;
    this.partyBag=[];this.tiles = buildTiles();
    this.treasures = [];
    this.traps = new Map();
    this.players = new Map();
    this.turnEvents = [];
    this.wantedPlayerId = null;
    this.activePartyBanner = null;
    this.lastMatchSummary = null;
    this.version = 1; this.serial = 0;
  }

  nowSec() { return Date.now() / 1000; }

  getAvailableSkills() {
    const all = Object.values(SKILLS);
    return this.settings.skillTier === "simple" ? all.filter((s) => s.tier === "simple") : all;
  }

  dealInitialSkills() {
    const pool = shuffle(this.getAvailableSkills().filter(s=>s.id!=='banana'));
    return pool.slice(0, Math.min(2, pool.length)).map((s) => s.id);
  }

  grantRandomSkill(p) {
    if (p.skills.length >= 3) return null;
    const s = pick(this.getAvailableSkills().filter(s=>!p.skills.includes(s.id)&&(s.id!=='banana'||p.pos!==0)));
    if(!s)return null;
    p.skills.push(s.id);
    return s;
  }

  addPlayer(name, team, avatarId, isBot = false) {
    const cleanName = String(name || "").trim().slice(0, 12) || `玩家${this.players.size + 1}`;
    const list = [...this.players.values()];
    const redCnt = list.filter((p) => p.team === "red").length;
    const blueCnt = list.filter((p) => p.team === "blue").length;
    const finalTeam = team === "red" || team === "blue"
      ? team
      : redCnt === blueCnt
        ? (Math.random() < 0.5 ? "red" : "blue")
        : (redCnt < blueCnt ? "red" : "blue");

    const usedAv = new Set(list.map((p) => p.avatar.id));
    let avatar = AVATARS.find((a) => a.id === avatarId);
    if (!avatar || usedAv.has(avatar.id)) {
      const avail = AVATARS.filter((a) => !usedAv.has(a.id));
      avatar = pick(avail.length ? avail : AVATARS);
    }

    const pid = (isBot ? "bot_" : "p_") + (++this.serial).toString(36).padStart(4,"0");
    const player = {
      id: pid, name: cleanName, team: finalTeam, avatar, isBot,
      pos: 0, route: [], history: [], turnStartPos: 0, coins: 20, treasures: 0, steps: 0, laps: 0,
      skills: this.dealInitialSkills(),
      routePref: "shortcut", // "shortcut" | "main"
      action: null, ready: false, frozen: false, shielded: false,
      sabotageCount: 0, hitCount: 0, stompCount: 0, blocks:0,
    };
    this.players.set(pid, player);
    this.version++;
    return player;
  }

  updateProfile(pid, name, team, avatarId) {
    const p = this.players.get(pid);
    if (!p) return null;
    if (name && String(name).trim()) p.name = String(name).trim().slice(0, 12);
    if ((team === "red" || team === "blue") && this.phase === "lobby") p.team = team;
    if (avatarId) {
      const av = AVATARS.find((a) => a.id === avatarId);
      if (av) p.avatar = av;
    }
    this.version++;
    return p;
  }

  removePlayer(pid) {
    const ok = this.players.delete(pid);
    if (ok) this.version++;
    return ok;
  }

  fillBots(targetPerTeam = 5) {
    const usedNames = new Set([...this.players.values()].map((p) => p.name));
    for (const team of ["red", "blue"]) {
      let cur = [...this.players.values()].filter((p) => p.team === team).length;
      while (cur < targetPerTeam) {
        const used = new Set([...this.players.values()].map(p=>p.avatar.id))
        const av = pick(AVATARS.filter(a=>!used.has(a.id)))
        let bname=av.name
        while(usedNames.has(bname))bname='小'+bname
        usedNames.add(bname)
        this.addPlayer(bname,team,av.id,true)
        cur++;
      }
    }
    this.version++;
  }

  clearBots() {
    for (const [k, v] of this.players.entries()) {
      if (v.isBot) this.players.delete(k);
    }
    this.version++;
  }

  shuffleTeams() {
    const list = shuffle([...this.players.values()]);
    const startRed = Math.random() < 0.5;
    list.forEach((p, idx) => {
      p.team = (idx % 2 === 0) === startRed ? "red" : "blue";
    });
    this.version++;
  }

  updateSettings(patch) {
    if (!["lobby", "round_over", "series_over"].includes(this.phase)) return;
    for (const k of ["winMode", "maxRounds", "turnSeconds", "skillTier", "bestOf"]) {
      if (patch[k] !== undefined) this.settings[k] = patch[k];
    }
    this.settings.maxRounds = Math.max(3, Math.min(20, Number(this.settings.maxRounds) || 8));
    this.settings.turnSeconds = Math.max(8, Math.min(40, Number(this.settings.turnSeconds) || 15));
    this.settings.bestOf = Number(this.settings.bestOf) || 3;

    this.partyBag=[];this.tiles = buildTiles();
    for (const p of this.players.values()) p.skills = this.dealInitialSkills();
    this.version++;
  }

  resetSeries() {
    this.opening={}; this.turnOrder=[]; this.startPool=[];
    this.seriesScore = { red: 0, blue: 0 };
    this.matchNumber = 1;
    this.phase = "lobby";
    this.round = 0;
    this.paused = false;
    this.wantedPlayerId = null;
    this.activePartyBanner = null;
    this.lastMatchSummary = null;
    this.version++;
  }

  returnToLobby() {
    this.phase = "lobby";
    this.round = 0;
    this.paused = false;
    this.version++;
  }

  isFeverTime() {
    return this.round >= Math.max(2, this.settings.maxRounds - 1);
  }

  spawnTreasures(desired = 3) {
    const occupied = new Set(this.treasures);
    const pPos = new Set([...this.players.values()].map((p) => p.pos));
    // Prefer shortcut bridges 50% of the time to reward risky shortcuts!
    const bridgeCands = this.tiles
      .filter((t) => t.zone !== "main" && !occupied.has(t.id) && !pPos.has(t.id))
      .map((t) => t.id);
    const mainCands = this.tiles
      .filter((t) => t.id !== 0 && t.zone === "main" && !occupied.has(t.id) && !pPos.has(t.id))
      .map((t) => t.id);

    while (this.treasures.length < desired && (bridgeCands.length || mainCands.length)) {
      const useBridge = bridgeCands.length > 0 && (Math.random() < 0.55 || mainCands.length === 0);
      const pool = useBridge ? bridgeCands : mainCands;
      const chosen = pick(pool);
      pool.splice(pool.indexOf(chosen), 1);
      this.treasures.push(chosen);
    }
  }

  startMatch(drawOrder=false) {
    if (this.players.size === 0) {
      this.fillBots(3);
    } else {
      const list = [...this.players.values()];
      if (!list.some((p) => p.team === "red")) this.addPlayer("紅隊小幫手", "red", null, true);
      if (!list.some((p) => p.team === "blue")) this.addPlayer("藍隊小幫手", "blue", null, true);
    }
    this.partyBag=[];this.tiles = buildTiles();
    this.round = 0;
    this.paused = false;
    this.traps.clear();this.live=null;this.lastLog=[];this.practice=false;
    this.treasures = [];
    this.turnEvents = [];
    this.wantedPlayerId = null;
    this.activePartyBanner = null;
    this.lastMatchSummary = null;
    for (const p of this.players.values()) {
      Object.assign(p, {
        pos: 0, route: [], history: [], turnStartPos: 0, coins: 20, treasures: 0, steps: 0, laps: 0,
        skills: this.dealInitialSkills(), routePref: "shortcut",
        action: null, ready: false, frozen: false, shielded: false,
        sabotageCount: 0, hitCount: 0, stompCount: 0, blocks:0,
      });
    }
    // Every side starts with one directly targetable card in the full ruleset.
    if(this.settings.skillTier==="chaos")for(const p of this.players.values()){
      if(!p.skills.some(id=>SKILLS[id].targetType==='enemy'))p.skills[0]=pick(['bomb','freeze','magnet'])
      if(p.skills.includes('swap'))p.skills[p.skills.indexOf('swap')]=pick(['bomb','magnet','freeze'].filter(id=>!p.skills.includes(id)))
    }
    this.spawnTreasures(3);
    this.opening={};this.turnOrder=[];this.startPool=[]
    if(!drawOrder)return this.startNextRound()
    this.phase='initiative'
    this.phaseEndsAt=this.nowSec()+15
    this.startPool=shuffle(Array.from({length:12},(_,i)=>i+1))
    this.version++
    for(const p of this.players.values())if(p.isBot)this.drawOrder(p.id)
  }

  drawOrder(pid) {
    if(this.phase!=='initiative'||this.paused||!this.players.has(pid)||Object.hasOwn(this.opening,pid))return false
    this.opening[pid]=this.startPool.pop()
    this.version++
    if(Object.keys(this.opening).length===this.players.size){
      this.turnOrder=[...this.players.keys()].sort((a,b)=>this.opening[b]-this.opening[a])
      this.startPool=[]
      this.phase='lineup'
      this.phaseEndsAt=this.nowSec()+5
    }
    return true
  }

  startNextRound() {
    settle12(this)
    if (this.practice || this.round >= this.settings.maxRounds) {
      this.finishMatch();
      return;
    }
    this.round++;
    this.turnId=this.roomCode+"-"+this.version+"-"+this.round
    if(this.round>1&&this.turnOrder?.length)this.turnOrder.push(this.turnOrder.shift())
    this.rollPool=shuffle(Array.from({length:12},(_,i)=>i+1))
    this.phase = "planning";
    this.paused = false;
    this.phaseEndsAt = this.nowSec() + ([...this.players.values()].some(p=>!p.isBot)?this.settings.turnSeconds:3);
    this.turnEvents = [];
    this.activePartyBanner = null;

    // Mid-game Party Drama Events!
    if (this.round === 3 || this.round === 6) {
      const sorted = [...this.players.values()].sort(
        (a, b) => (b.treasures * 30 + b.coins) - (a.treasures * 30 + a.coins)
      );
      if (sorted.length) {
        this.wantedPlayerId = sorted[0].id;
        this.activePartyBanner = `🎯 頭號通緝令！本回合鎖定【${sorted[0].name}】搶幣加倍！`;
      }
    } else if (this.round === 4) {
      this.wantedPlayerId = null;
      this.spawnTreasures(5);
      this.activePartyBanner = `🌠 流星寶箱大空投！吊橋捷徑出現大量超級寶箱！`;
    } else {
      this.wantedPlayerId = null;
    }

    this.spawnTreasures(this.isFeverTime() ? 4 : 3);
    if (this.isFeverTime() && !this.activePartyBanner) {
      this.activePartyBanner = `🔥 FEVER TIME 狂熱最後衝刺！棋格金幣與寶箱獎勵 ×2！`;
    }

    for (const p of this.players.values()) {
      p.turnStartPos = p.pos; p.queued = p.pos===0 && p.steps===0;
      p.action = null;
      p.ready = false;
      p.frozen = false;
      p.shielded = false;
      if (p.skills.length < 2) this.grantRandomSkill(p);
    }
    this.version++;
  }

  togglePause() {
    if (!["initiative", "lineup", "planning", "resolving"].includes(this.phase)) return;
    const now = this.nowSec();
    if (!this.paused) {
      this.paused = true;
      this.pauseRemaining = Math.max(0, this.phaseEndsAt - now);
    } else {
      this.paused = false;
      this.phaseEndsAt = now + this.pauseRemaining;
    }
    this.version++;
  }

  submitAction(pid, routePref = "shortcut", skillId = null, targetId = null) {
    if (this.phase !== "planning") return false;
    const p = this.players.get(pid);
    if (!p || p.ready || this.paused) return false;
    p.routePref = routePref==='detour'?'detour':routePref === "main" ? "main" : "shortcut";
    let sId = skillId && p.skills.includes(skillId) ? skillId : null;
    let tId = targetId;
    if (sId) {
      const sk = SKILLS[sId];
      if (sk && sk.targetType === "enemy") {
        const t = this.players.get(tId);
        if (!t || t.team === p.team) {
          const enemies = [...this.players.values()].filter((e) => e.team !== p.team);
          tId = enemies.length ? pick(enemies).id : null;
        }
      } else {
        tId = pid;
      }
    }
    const rolled = this.rollPool.pop();
    p.action = { rolled, routePref: p.routePref, skillId: sId, targetId: tId };
    p.ready = true;
    this.version++;

    const humans = [...this.players.values()].filter((pl) => !pl.isBot);
    if (humans.length && humans.every((pl) => pl.ready)) {
      this.resolveTurn();
    }
    return rolled;
  }

  unfreezePlayer(pid) {
    const p = this.players.get(pid);
    if (p && p.frozen) {
      p.frozen = false;
      this.version++;
      return true;
    }
    return false;
  }

  chooseBotAction(bot) {
    let skillId = null;
    let targetId = null;
    if (bot.skills.length && Math.random() < 0.65) {
      skillId = pick(bot.skills.filter(id=>id!=='banana'||bot.pos!==0))||null;
      if (SKILLS[skillId]?.targetType === "enemy") {
        const enemies = [...this.players.values()].filter(e=>e.team!==bot.team && (skillId!=="swap"||e.pos!==bot.pos));
        if(!enemies.length)skillId=null;
        // Bots love targeting Wanted players or richest enemies!
        enemies.sort((a, b) => {
          const wa = a.id === this.wantedPlayerId ? 100 : 0;
          const wb = b.id === this.wantedPlayerId ? 100 : 0;
          return (wb + b.treasures * 30 + b.coins) - (wa + a.treasures * 30 + a.coins);
        });
        targetId = enemies[0]?.id || null;
      } else {
        targetId = bot.id;
      }
    }
    const routePref = pick(["shortcut","main","detour"]);
    bot.routePref = routePref;
    bot.action = { rolled: this.rollPool.pop(), routePref, skillId, targetId };
    bot.ready = true;
  }

  // One shuffled deck across all event tiles. Keep each surprise to a single beat.
  partyLanding(p,mult) {
    if(!this.partyBag.length)this.partyBag=shuffle(['rain','gift','crab','treat','snow','stocking','robin','relay'])
    const kind=this.partyBag.pop(),group=[...this.players.values()]
    const mates=group.filter(q=>q.team===p.team&&q!==p).sort((a,b)=>a.coins-b.coins)
    const enemies=group.filter(q=>q.team!==p.team&&!q.shielded).sort((a,b)=>b.coins-a.coins)
    const ev={type:'surprise',kind,tileId:p.pos}
    let text=''
    if(kind==='treat'){
      ev.recipients=[...mates,p].map(q=>q.id)
      for(const q of [...mates,p])q.coins+=6
      text='☕ '+p.name+' 請喝熱可可！全隊每人 +6'
    }else if(kind==='snow'){
      let total=0;ev.recipients=enemies.filter(q=>q.coins>0).map(q=>q.id)
      for(const q of enemies){const hit=Math.min(q.coins,5);q.coins-=hit;total+=hit}
      ev.amount=total; text=total?'❄️ '+p.name+' 發動雪球戰！敵隊合計 −'+total:'❄️ 雪球全被躲過了！'
    }else if(kind==='stocking'){
      const q=mates[0]||p,sk=this.grantRandomSkill(q)
      ev.recipients=[q.id];ev.skillId=sk?.id;ev.prize=sk?.name||"20 金幣"
      if(!sk)q.coins+=20
      text='🧦 '+p.name+' 的聖誕襪送給 '+q.name+'！'+(sk?sk.name:'金幣 +20')
    }else if(kind==='robin'){
      const q=enemies[0],n=Math.min(q?.coins||0,20)
      ev.amount=n;ev.recipients=n?[q.id]:[]
      if(n){q.coins-=n;p.coins+=n;text='🦊 '+p.name+' 從 '+q.name+' 偷走 '+n+' 枚！'}
      else{p.coins+=10;text='🦊 撲了空！'+p.name+' 領到安慰金 +10'}
    }else if(kind==='relay'){
      const q=mates.at(-1)||p
      ev.recipients=q===p?[]:[q.id];p.coins+=12
      if(q!==p)q.coins+=12
      text=q===p?p.name+' 獨享煙火獎金 +12':p.name+' 放煙火，金幣最多的隊友 '+q.name+' 也分紅！各 +12（不限格）'
    }else if(kind==='gift'){
      const sk=this.grantRandomSkill(p)
      ev.skillId=sk?.id;ev.prize=sk?.name||"15 金幣"
      if(!sk)p.coins+=15
      text='🎁 '+p.name+' 拆到'+(sk?sk.name:'金幣 +15')+'！'
    }else if(kind==='crab'){
      const n=p.shielded?0:Math.min(p.coins,12);p.coins-=n;ev.amount=n;ev.blocked=p.shielded
      text=n?'🦀 螃蟹夾走 '+p.name+' 的 '+n+' 枚金幣！':'🦀 '+p.name+' 躲過了蟹鉗！'
    }else{
      ev.amount=25*mult;p.coins+=ev.amount;text='🌟 天降金幣雨！'+p.name+' +'+25*mult
    }
    return {...ev,text}
  }

  resolveTurn() {
    if (this.phase !== "planning") return;
    this.beforeStats=this.computeTeamScores();
    this.preTreasures=[...this.treasures];this.preTraps=[...this.traps].map(([tileId,v])=>({tileId,ownerTeam:v.ownerTeam,type:v.type}));
    this.phase = "resolving";
    const mult = this.isFeverTime() ? 2 : 1;
    const events = [];
    // Sample authoritative totals after each mutation. Present each sample at
    // the same offset as the impact, footfall or landing, even after a seek.
    let cursor=CUE.lead
    const track=this.scoreTrack=[]
    const record=(at,stats)=>{
      const prev=track.at(-1),red=stats.red.score,blue=stats.blue.score
      if(prev&&prev.red===red&&prev.blue===blue)return
      track.push({at,red,blue,dr:prev?red-prev.red:0,db:prev?blue-prev.blue:0})
    }
    record(0,this.beforeStats)
    const emit=event=>{
      events.push(event)
      if(['bomb','magnet','freeze'].includes(event.type)){
        record(cursor+CUE[event.type],this.computeTeamScores())
      }
      cursor+=event.durationMs
    }

    // Snapshot turnStartPos BEFORE any swaps/bombs/moves so camera can play sequentially!
    for (const p of this.players.values()) {
      p.turnStartPos = p.pos; p.queued = p.pos===0 && p.steps===0;
      if (!p.action) {
        if (p.isBot) this.chooseBotAction(p);
        else { p.action = { rolled: this.rollPool.pop(), routePref: p.routePref, skillId: null, targetId: null }; p.ready = true; }
      }
    }

    const order = this.turnOrder?.length ? this.turnOrder.map(id=>this.players.get(id)) : this.practice?[...this.players.values()]:shuffle([...this.players.values()]);

    // 1. Shields
    for (const p of order) {
      if (p.action.skillId === "shield" && p.skills.includes("shield")) {
        p.skills.splice(p.skills.indexOf("shield"), 1);
        p.shielded = true;
        emit({
          type: "shield", actorId: p.id, focusTile: p.pos, durationMs: 1080,
          text: `🛡️ ${p.name} 開啟【無敵護盾】！`,
        });
      }
    }

    // 2. Sabotage & Self Skills (Cinematic Spotlight!)
    const turboBonus = new Map();
    const frozenNow = new Set();
    for (const p of order) {
      const sid = p.action.skillId;
      if (!sid || (sid==="banana" && p.pos===0) || sid === "shield" || !p.skills.includes(sid)) continue;
      p.skills.splice(p.skills.indexOf(sid), 1);
      const target = p.action.targetId ? this.players.get(p.action.targetId) : null;

      if (sid === "turbo") {
        turboBonus.set(p.id, 3);
        emit({
          type: "turbo", actorId: p.id, focusTile: p.pos, durationMs: 1070,
          text: `🚀 ${p.name} 發動【超級衝刺】步數 +3！`,
        });
      } else if (sid === "banana") {
        this.traps.set(p.pos, { ownerId: p.id, ownerTeam: p.team, type: "banana" });
        emit({
          type: "trap_place", actorId: p.id, tileId: p.pos, focusTile: p.pos, durationMs: 1580,
          text: `🍌 ${p.name} 在地上偷放了【香蕉皮】！`,
        });
      } else if (target && target.id !== p.id) {
        if (target.shielded) {
          target.blocks++
          emit({
            type: "reflect", actorId: p.id, targetId: target.id, skillId: sid,
            fromTile: p.pos, focusTile: target.pos, durationMs: 2680,
            text: `🛡️ ${target.name} 完美擋下 ${p.name} 的【${SKILLS[sid].name}】！`,
          });
          continue;
        }
        p.sabotageCount++;
        target.hitCount++;
        const isWanted = target.id === this.wantedPlayerId;
        const bountyMult = isWanted ? 2 : 1;
        const bountyTag = isWanted ? "（🎯通緝賞金雙倍！）" : "";

        if (sid === "bomb") {
          const steal = Math.min(target.coins, 20 * bountyMult);
          target.coins -= steal; p.coins += steal + (isWanted ? 15 : 0);
          const oldPos = target.pos;
          for(let k=0;k<2;k++)if(target.history.length||target.pos!==0)retreat(target)
          emit({
            type: "bomb", actorId: p.id, targetId: target.id,
            fromTile: p.pos, victimFrom: oldPos, toTile: target.pos, focusTile: target.pos,
            amount: steal, extra:isWanted?15:0, durationMs: 2850,
            text: `💣 ${p.name} 炸飛了 ${target.name}！搶走 ${steal} 🪙${bountyTag}`,
          });
        } else if (sid === "swap") {
          const pOld = p.pos, tOld = target.pos;
          p.pos = tOld; target.pos = pOld;
          for(const key of ['history','route'])[p[key],target[key]]=[target[key],p[key]];
          emit({
            type: "swap", actorId: p.id, targetId: target.id,
            actorFrom: pOld, actorTo: p.pos, targetTo: target.pos, focusTile: p.pos,
            durationMs: 2380,
            text: `🔀 ${p.name} 與 ${target.name} 瞬間交換位置！`,
          });
        } else if (sid === "freeze") {
          frozenNow.add(target.id);
          target.frozen = true;
          if (isWanted) p.coins += 20;
          emit({
            type: "freeze", actorId: p.id, targetId: target.id,
            fromTile: p.pos, focusTile: target.pos, durationMs: 2410,
            text: `🧊 ${p.name} 把 ${target.name} 凍成冰磚！${bountyTag}`,
          });
        } else if (sid === "magnet") {
          const steal = Math.min(target.coins, 25 * bountyMult);
          target.coins -= steal; p.coins += steal;
          emit({
            type: "magnet", actorId: p.id, targetId: target.id,
            fromTile: target.pos, focusTile: p.pos, amount: steal, durationMs: 2250,
            text: `🧲 金幣磁鐵！${p.name} 從 ${target.name} 搶到 ${steal} 🪙！${bountyTag}`,
          });
        }
      }
    }

    // 3. Sequential Camera-Tracked Movement Beats!
    for (const p of order) {
      if (frozenNow.has(p.id)) {
        emit({
          type: "frozen_skip", rolled:p.action.rolled, actorId: p.id, focusTile: p.pos, durationMs: p.action.rolled===12?1960:1420,
          text: `🥶 ${p.name} 擲出 ${p.action.rolled} 點，冰凍停走一次！`,
        });
        continue;
      }
      p.frozen = false;
      const base = p.action.rolled;
      const bonus = turboBonus.get(p.id) || 0;
      const total = base + bonus;
      const startPos = p.pos;
      const exitMs=p.queued&&startPos===0?CUE.dock:0;
      const path = [],footfalls=[];
      const subEvents = [];
      let dramatic = false;
      let hitTrap = false, beforeDraw=null;

      for (let s = 0; s < total; s++) {
        if(s===0&&exitMs){
          p.steps++;path.push(0);footfalls.push(this.computeTeamScores())
          continue
        }
        const prevNode = this.tiles[p.pos],wasOnRoute=p.route.length>0;
        advance(p,p.action.routePref==='shortcut',p.action.routePref==='detour')
        const nxt=p.pos
        if (!wasOnRoute && prevNode?.isFork && p.action.routePref === "shortcut") {
          subEvents.push({ type: "fork_shortcut", tileId: nxt, text: `🌉 ${p.name} 衝上吊橋捷徑！` });
        }
        p.pos = nxt; p.steps++; path.push(nxt);

        if (nxt === 0) {
          p.laps++;
          const lc = 30 * mult;
          p.coins += lc;
          dramatic = true;
          subEvents.push({ type: "lap", tileId: 0, amount: lc, text: `🏁 ${p.name} 完成第 ${p.laps} 圈！+${lc} 🪙` });
        }

        const tIdx = this.treasures.indexOf(nxt);
        if (tIdx !== -1) {
          this.treasures.splice(tIdx, 1);
          p.treasures++;
          const tc = 25 * mult;
          p.coins += tc;
          dramatic = true;
          subEvents.push({ type: "treasure", tileId: nxt, amount: tc, text: `🎁 ${p.name} 奪得超級寶箱！+${tc} 🪙` });
          this.spawnTreasures(this.isFeverTime() ? 4 : 3);
        }

        const trap = this.traps.get(nxt);
        if (trap) {
          this.traps.delete(nxt);
          dramatic = true;
          if (p.shielded) {
            p.blocks++
            subEvents.push({ type: "trap_block", tileId: nxt, text: `🛡️ ${p.name} 靠護盾撞飛香蕉皮！` });
          } else {
            const owner=this.players.get(trap.ownerId),self=owner===p,ally=owner?.team===p.team
            const loss=owner&&!self?Math.min(p.coins,15):0
            if(owner&&!self){
              owner.coins+=loss;p.coins-=loss
              if(!ally){owner.sabotageCount++;p.hitCount++}
            }
            const whose=self?'自己':(ally?'隊友 ':'')+(owner?.name||'別人')
            const result=loss?'，轉給放置者 '+loss+' 🪙':'，停在這格！'
            subEvents.push({type:'trap_hit',ownerId:trap.ownerId,ownerTeam:trap.ownerTeam,self,ally,tileId:nxt,amount:loss,
              text:'🍌 '+p.name+' 踩到'+whose+'的香蕉皮'+result})
            hitTrap = true;
          }
        }
        footfalls.push(this.computeTeamScores())
        if(hitTrap)break
      }

      // Check Same-Tile Player Collisions (Stomp Enemies / High-Five Teammates!)
      if (!hitTrap) {
        // The pier and the lap flag share ID 0. Only a piece already on the
        // route can participate in a landing collision at the flag.
        const othersHere = [...this.players.values()].filter((o) =>
          o.id !== p.id && o.pos === p.pos && !(o.pos===0 && o.steps===0 && o.queued));
        for (const other of othersHere) {
          if (other.team !== p.team) {
            dramatic = true;
            if (other.shielded) {
              other.blocks++
              subEvents.push({ type: "reflect", tileId: p.pos, targetId: other.id, text: `🛡️ ${other.name} 護盾彈開了 ${p.name} 的踩踏！` });
            } else {
              const isWanted = other.id === this.wantedPlayerId;
              const steal = Math.min(other.coins, isWanted ? 30 : 15);
              other.coins -= steal;
              p.coins += steal;
              p.stompCount++;
              p.sabotageCount++;
              other.hitCount++;
              subEvents.push({
                type: "stomp", tileId: p.pos, targetId: other.id, amount: steal,
                text: `👟 ${p.name} 一屁股踩扁 ${other.name}！搶走 ${steal} 🪙${isWanted ? "（🎯賞金雙倍！）" : ""}`,
              });
            }
          } else {
            const gift = 10 * mult;
            p.coins += gift;
            other.coins += gift;
            subEvents.push({
              type: "highfive", tileId: p.pos, targetId: other.id, amount: gift,
              text: `🙌 ${p.name} 與隊友 ${other.name} 擊掌歡呼！各 +${gift} 🪙`,
            });
          }
        }

        // Tile landing effects
        const tt = this.tiles[p.pos].type;
        if (tt === "coin") {
          const g = 15 * mult; p.coins += g;
          subEvents.push({ type: "tile_coin", tileId: p.pos, amount: g, text: `🪙 ${p.name} 獲得 +${g} 金幣！` });
        } else if (tt === "bonus") {
          const g = 35 * mult; p.coins += g; dramatic = true;
          subEvents.push({ type: "tile_bonus", tileId: p.pos, amount: g, text: `🌟 ${p.name} 踩中祭壇大獎！+${g} 🪙` });
        } else if (tt === "item") {
          const sk = this.grantRandomSkill(p);
          if (sk) subEvents.push({ type: "tile_item", skillId:sk.id, tileId: p.pos, text: `🎴 ${p.name} 抽到【${sk.emoji}${sk.name}】！` });
        } else if (tt === "event") {
          dramatic=true
          beforeDraw=this.computeTeamScores()
          subEvents.push(this.partyLanding(p,mult))
        }
      }

      const headline = subEvents.length
        ? subEvents[subEvents.length - 1].text
        : `🎲 ${p.name} 擲出 ${base}${bonus ? `+${bonus}` : ""} 點前進！`;

      const stepMs=Math.max(280,395-Math.max(0,path.length-5)*17)
      const stride=i=>walkedMs(exitMs,stepMs,i)
      const landMs=CUE.dice+stride(path.length)
      footfalls.forEach((stats,i)=>record(cursor+CUE.dice+stride(i)+(stride(i+1)-stride(i))*(exitMs&&i===0 ? .94 : CUE.contact),stats))
      if(beforeDraw)record(cursor+landMs,beforeDraw)
      record(cursor+landMs+(beforeDraw?CUE.spin:0),this.computeTeamScores())
      const dur=landMs+(beforeDraw?CUE.party:dramatic?CUE.big:CUE.stop)
      emit({
        type: "move_turn",
        actorId: p.id,
        rolled: base, stepMs, exitMs, landMs,
        bonus,
        fromTile: startPos,
        path,
        finalTile: p.pos,
        subEvents,
        dramatic,
        durationMs: dur,
        treasures:[...this.treasures],traps:[...this.traps].map(([tileId,v])=>({tileId,ownerTeam:v.ownerTeam,type:v.type})),
        text: headline,
      });
    }

    this.turnEvents = events;this.live=timeline12(this)

    const totalMs = events.reduce((acc, e) => acc + (e.durationMs || 1200), 0) + 1200;
    this.phaseEndsAt = this.nowSec() + Math.max(3, totalMs / 1000);
    this.version++;
  }

  computeTeamScores() {
    const mode = this.settings.winMode;
    const stats = {
      red: { coins: 0, treasures: 0, steps: 0, laps: 0, score: 0 },
      blue: { coins: 0, treasures: 0, steps: 0, laps: 0, score: 0 },
    };
    for (const p of this.players.values()) {
      const t = stats[p.team];
      t.coins += p.coins; t.treasures += p.treasures; t.steps += p.steps; t.laps += p.laps;
    }
    for (const team of ["red", "blue"]) {
      const t = stats[team];
      if (mode === "coins") t.score = t.coins;
      else if (mode === "distance") t.score = t.steps;
      else if (mode === "treasures") t.score = t.treasures;
      else t.score = t.treasures * POINTS.treasure + t.coins + t.laps * POINTS.lap;
    }
    return stats;
  }

  finishMatch() {
    const stats = this.computeTeamScores();
    let winner = "red";
    if (stats.blue.score > stats.red.score) winner = "blue";
    else if (stats.blue.score === stats.red.score && stats.blue.coins > stats.red.coins) winner = "blue";

    if(stats.blue.score===stats.red.score&&stats.blue.coins===stats.red.coins)winner='tie'
    if(winner!=='tie')this.seriesScore[winner]++;
    const needed = Math.floor(this.settings.bestOf / 2) + 1;
    let seriesWinner = winner==="tie" && this.settings.bestOf===1?"tie":null;
    if (this.seriesScore.red >= needed) seriesWinner = "red";
    else if (this.seriesScore.blue >= needed) seriesWinner = "blue";

    const plist = [...this.players.values()];
    const awards = [];
    if (plist.length) {
      const points=p=>({party:p.treasures*30+p.coins+p.laps*25,coins:p.coins,treasures:p.treasures,distance:p.steps})[this.settings.winMode]
      const mvp = [...plist].sort((a,b)=>points(b)-points(a)||b.coins-a.coins)[0];
      awards.push({ title: "👑 本局 MVP", player: mvp.name, avatar: mvp.avatar.emoji, img: mvp.avatar.img, team: mvp.team, detail: `${mvp.treasures} 寶箱 · ${mvp.coins} 金幣` });
      const sab = [...plist].sort((a, b) => b.sabotageCount - a.sabotageCount)[0];
      if (sab.sabotageCount > 0) awards.push({ title: "😈 最佳損友", player: sab.name, avatar: sab.avatar.emoji, img: sab.avatar.img, team: sab.team, detail: `陷害＆踩人 ${sab.sabotageCount} 次` });
      const vic = [...plist].sort((a, b) => b.hitCount - a.hitCount)[0];
      if (vic.hitCount > 0) awards.push({ title: "🎯 全場焦點", player: vic.name, avatar: vic.avatar.emoji, img: vic.avatar.img, team: vic.team, detail: `受到攻擊 ${vic.hitCount} 次` });
      const guard=[...plist].sort((a,b)=>b.blocks-a.blocks)[0]
      if(guard.blocks)awards.push({title:'🛡️ 神級防守',player:guard.name,img:guard.avatar.id,team:guard.team,detail:'成功擋下 '+guard.blocks+' 次'})
      const rich=[...plist].sort((a,b)=>b.coins-a.coins)[0]
      awards.push({title:'💰 午休首富',player:rich.name,img:rich.avatar.id,team:rich.team,detail:rich.coins+' 枚金幣'})
      const run = [...plist].sort((a, b) => b.steps - a.steps)[0];
      awards.push({ title: "🏃 下班跑最快", player: run.name, avatar: run.avatar.emoji, img: run.avatar.img, team: run.team, detail: `狂奔 ${run.steps} 格` });
    }

    this.lastMatchSummary = { matchNumber: this.matchNumber, winner, seriesWinner, stats, awards };
    this.matchNumber++;
    this.phase = seriesWinner ? "series_over" : "round_over";
    this.version++;
  }

  tick() {
    if (this.paused) return false;
    const now = this.nowSec();
    if(this.phase==='initiative' && now>=this.phaseEndsAt){
      for(const id of this.players.keys())this.drawOrder(id)
      return true
    }
    if(this.phase==='lineup' && now>=this.phaseEndsAt){
      this.startNextRound()
      return true
    }
    if (this.phase === "planning" && now >= this.phaseEndsAt) {
      this.resolveTurn();
      return true;
    }
    if (this.phase === "resolving" && now >= this.phaseEndsAt) {
      this.startNextRound();
      return true;
    }
    return false;
  }

  getPublicState() {
    const now = this.nowSec();
    const timeLeft = this.paused ? this.pauseRemaining : Math.max(0, this.phaseEndsAt - now);
    return {
      version: this.version,turnId:this.turnId,
      opening: ['initiative','lineup'].includes(this.phase)?{...this.opening}:undefined,
      turnOrder: [...(this.turnOrder||[])],
      roomCode: this.roomCode,
      phase: this.phase,
      paused: this.paused,
      timeLeft: Math.round(timeLeft * 10) / 10,
      round: this.round,
      fever: this.round > 0 ? this.isFeverTime() : false,
      wantedPlayerId: this.wantedPlayerId,
      activePartyBanner: this.activePartyBanner,
      settings: this.settings,
      seriesScore: this.seriesScore,
      matchNumber: this.matchNumber,
      map: MAPS[this.settings.mapId],
      tiles: this.tiles,
      treasures: this.phase==="resolving"?this.preTreasures:this.treasures,
      traps: this.phase==="resolving"?this.preTraps:[...this.traps.entries()].map(([tileId, v]) => ({ tileId, ownerTeam: v.ownerTeam, type: v.type })),
      players: [...this.players.values()],
      scoreTrack: this.phase==="resolving"?this.scoreTrack:[],
      teamStats: this.phase==="resolving"?this.beforeStats:this.computeTeamScores(),
      turnEvents: this.turnEvents,
      lastMatchSummary: this.lastMatchSummary,
      skillsCatalog: SKILLS,
      avatarsCatalog: AVATARS,
      mapsCatalog: Object.values(MAPS).map(({ id, name, emoji, desc, accent }) => ({ id, name, emoji, desc, accent })),
    };
  }
}


export {GameRoom,walkedMs,CUE,scoreFrame,POINTS,MAPS,SKILLS,AVATARS,positions,outer,temple,bridges,branches,gates,tile}

// Shared by the self-contained edition and the LAN host.
export class Table {
 constructor(){
  this.room=new GameRoom()
  this.speed=1;this.time=Date.now()/1000;this.last=this.time
  this.room.nowSec=()=>this.time
 }
 step(now=Date.now()/1000){
  const r=this.room,dt=Math.max(0,now-this.last)
  this.last=now;this.time+=dt*(r.phase==='resolving'?this.speed:1)
  if(r.tick())this.speed=1
 }
 get(pid,host){
  const r=this.room,s=r.getPublicState()
  s.pid=pid;s.host=host;s.speed=this.speed
  s.elapsed=r.phase==='resolving'?Math.max(0,r.turnEvents.reduce((n,e)=>n+e.durationMs,1200)-1000*(r.paused?r.pauseRemaining:r.phaseEndsAt-this.time)):0
  s.players=s.players.map(p=>({...p,skills:pid===p.id?p.skills:[],action:pid===p.id?p.action:null,history:undefined}))
  const self=r.players.get(pid)
  s.practice=!!r.practice;s.restored=!!r.restored;s.recoveryId=r.recoveryId
  s.lastLog=(r.lastLog||[]).filter(x=>x.ids.includes(pid)).map(x=>x.text)
  if(r.phase==='resolving'&&r.live){
   const visible=x=>x.kind==='ice'?r.players.get(x.pid).team===self?.team:x.pid===pid
   s.live={end:r.live.end,prompts:r.live.prompts.filter(x=>host||visible(x)),reply:r.live.reply,log:r.live.log.filter(x=>x.ids.includes(pid))}
  }
  if(!host){
   if(r.phase==='resolving'){
    let offset=CUE.lead
    for(const ev of s.turnEvents){
     if(ev.type==='freeze'&&ev.targetId===pid){s.iceAt=offset+CUE.freeze;break}
     offset+=ev.durationMs
    }
   }
   s.turnEvents=[];s.tiles=[]
  }
  return s
 }
 send(body,pid,host,solo=false){
  const r=this.room,{op,value}=body
  const check=(ok,text)=>{if(!ok)throw Error(text)}
  const lobby=()=>check(r.phase==='lobby','比賽已開始')
  const people=()=>[...r.players.values()]
  if(op==='join'){
   lobby()
   check(!r.players.has(pid),'你已加入')
   const nick=String(body.nick||'').trim().slice(0,12)
   check(nick,'請輸入暱稱')
   check(!people().some(p=>p.name===nick),'暱稱重複，請換一個')
   check(people().length<10,'已滿十人')
   check(AVATARS[value]&&Number.isInteger(value)&&!people().some(p=>p.avatar.id===value),'角色已有人選')
   pid=r.addPlayer(nick,null,value).id
   if(solo){r.fillBots();r.shuffleTeams()}
   return pid
  }
  if(op==='leave'){
   lobby();if(r.players.has(pid))r.removePlayer(pid)
   if(solo)r.clearBots()
   return null
  }
  if((op==='roll'||op==='react')&&body.turnId!==undefined)check(body.turnId===r.turnId,'回合已結束')
  if(op==='react'){
   react12(r,pid,body,this.get(pid,host).elapsed)
   return pid
  }
  if(op==='draw'){
   check(r.drawOrder(pid),'本次擲骰已鎖定')
   return pid
  }
  if(op==='roll'){
   const p=r.players.get(pid)
   check(p&&r.phase==='planning'&&body.round===r.round&&!r.paused&&!p.ready,'本回合已鎖定')
   if(body.skill){
    check(p.skills.includes(body.skill),'沒有這張牌')
    check(body.skill!=='banana'||p.pos!==0,'起點安全區不能放香蕉皮')
    if(SKILLS[body.skill].targetType==='enemy'){
     const q=r.players.get(body.target)
     check(q&&q.team!==p.team,'請選擇一名對手')
     check(body.skill!=='swap'||q.pos!==p.pos,'同格無須交換，請更換對象或保留道具')
    }
   }
   check(r.submitAction(pid,body.route,body.skill,body.target),'無法出牌')
   return pid
  }
  check(host,'只有主機可以操作')
  if(op==='again'||op==='remix'){
   check(['series_over','round_over'].includes(r.phase)&&people().length===10,'請在結算後再開新局')
   const before=people().map(p=>p.team)
   r.resetSeries();this.speed=1;r.restored=false
   if(op==='remix'){
    r.shuffleTeams()
    const red=people().findIndex(p=>p.team==='red')
    if(people().every((p,i)=>(p.team===before[i])===(people()[red].team===before[red]))){
     const blue=people().findIndex(p=>p.team==='blue')
     people()[red].team='blue';people()[blue].team='red'
    }
   }
   r.startMatch(true)
   return pid
  }
  if(op==='reset'){r.resetSeries();r.restored=false;this.speed=1;return pid}
  if(op==='pause'){r.togglePause();if(!r.paused)r.restored=false;return pid}
  if(op==='fast'&&r.phase==='resolving'){this.speed=this.speed===1?2:1;r.version++;return pid}
  if(op==='skip'&&r.phase==='resolving'){r.paused=false;this.speed=1;r.startNextRound();return pid}
  lobby()
  if(op==='shuffle')r.shuffleTeams()
  if(op==='fill'){r.clearBots();r.shuffleTeams();r.fillBots()}
  if(op==='clear')r.clearBots()
  if(op==='kick')r.removePlayer(value)
  if(op==='pair'){
   const p=r.players.get(body.from),q=r.players.get(value)
   check(p&&q&&p.team!==q.team,'請選擇另一隊的成員')
   ;[p.team,q.team]=[q.team,p.team];r.version++
  }
  if(op==='set'){
   const opts={maxRounds:[3,5,8,12,15],turnSeconds:[15,25,35,40],winMode:['party','coins','treasures','distance'],skillTier:['simple','chaos']}
   check(Object.hasOwn(opts,body.key)&&opts[body.key].includes(value),'不支援的設定')
   r.updateSettings({[body.key]:value})
  }
  if(op==='start'){
   check(people().length===10,'請先補滿十位選手')
   check(people().filter(p=>p.team==='red').length===5,'請重新分隊')
   r.startMatch(true)
  }
  return pid
 }
}
