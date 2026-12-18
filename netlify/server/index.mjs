import crypto from "node:crypto";

export const config = {
  path: ["/api/*", "/events"],
};

const AVATARS = [
  { id: "fox", emoji: "🦊", name: "陽光狐", color: "#FF8C42" },
  { id: "cat", emoji: "🐱", name: "橘貓咪", color: "#FFB703" },
  { id: "shiba", emoji: "🐶", name: "柴柴犬", color: "#E09F3E" },
  { id: "panda", emoji: "🐼", name: "功夫熊貓", color: "#64748B" },
  { id: "bunny", emoji: "🐰", name: "跳跳兔", color: "#FB7185" },
  { id: "frog", emoji: "🐸", name: "大眼蛙", color: "#22C55E" },
  { id: "penguin", emoji: "🐧", name: "冰企鵝", color: "#38BDF8" },
  { id: "bear", emoji: "🐻", name: "蜂蜜熊", color: "#A16207" },
  { id: "lion", emoji: "🦁", name: "小獅王", color: "#F59E0B" },
  { id: "hamster", emoji: "🐹", name: "圓圓鼠", color: "#F472B6" },
];

const BOT_NAMES = [
  "瑪利歐弟", "路易吉哥", "耀西蛋", "碧姬糖", "庫巴醬",
  "奇諾比奧", "瓦利歐", "星星糖", "蘑菇頭", "無敵星",
];

const SKILLS = {
  turbo: { id: "turbo", name: "超級衝刺", emoji: "🚀", desc: "本回合移動步數 +3！", targetType: "self", tier: "simple", color: "#F59E0B" },
  banana: { id: "banana", name: "香蕉皮陷阱", emoji: "🍌", desc: "在原地留下香蕉皮，敵人踩到滑倒扣15金幣並停步！", targetType: "self", tier: "simple", color: "#EAB308" },
  shield: { id: "shield", name: "無敵護盾", emoji: "🛡️", desc: "本回合擋下敵人陷害並反彈，且免疫陷阱！", targetType: "self", tier: "simple", color: "#06B6D4" },
  bomb: { id: "bomb", name: "隱形炸彈", emoji: "💣", desc: "丟向一名敵人，炸退2格並搶走20金幣！", targetType: "enemy", tier: "chaos", color: "#EF4444" },
  swap: { id: "swap", name: "乾坤大挪移", emoji: "🔀", desc: "與指定敵人瞬間交換位置，搶寶神技！", targetType: "enemy", tier: "chaos", color: "#8B5CF6" },
  freeze: { id: "freeze", name: "極速冰凍", emoji: "🧊", desc: "凍住敵人本回合無法移動，對方手機也會結冰！", targetType: "enemy", tier: "chaos", color: "#38BDF8" },
  magnet: { id: "magnet", name: "磁力搶奪", emoji: "🧲", desc: "從指定敵人身上直接吸走25金幣！", targetType: "enemy", tier: "chaos", color: "#EC4899" },
};

const LOOP_COORDS = [
  [1, 1], [2, 1], [3, 1], [4, 1], [5, 1], [6, 1], [7, 1],
  [7, 2], [7, 3], [7, 4], [7, 5], [7, 6],
  [7, 7], [6, 7], [5, 7], [4, 7], [3, 7], [2, 7], [1, 7],
  [1, 6], [1, 5], [1, 4], [1, 3], [1, 2],
];

const MAPS = {
  island: {
    id: "island", name: "陽光黃金島", emoji: "🏝️", bg: "/assets/bg-island.jpg", accent: "#0EA5E9",
    desc: "金幣滿滿的經典海島棋盤，新手最容易上手！",
    tileTypes: [
      "start", "coin", "normal", "item", "coin", "boost", "event",
      "coin", "normal", "warp", "coin", "item",
      "bonus", "coin", "event", "normal", "coin", "boost", "item",
      "coin", "normal", "warp", "event", "coin",
    ],
  },
  lava: {
    id: "lava", name: "熔岩糖果廠", emoji: "🌋", bg: "/assets/bg-lava.jpg", accent: "#F97316",
    desc: "超多加速帶、傳送門與隨機事件，戰況瞬間翻盤！",
    tileTypes: [
      "start", "boost", "event", "item", "coin", "warp", "event",
      "boost", "item", "coin", "event", "warp",
      "bonus", "boost", "item", "event", "coin", "warp", "event",
      "boost", "coin", "item", "event", "coin",
    ],
  },
  ice: {
    id: "ice", name: "極地冰雪國", emoji: "❄️", bg: "/assets/bg-ice.jpg", accent: "#38BDF8",
    desc: "冰晶寶箱與高分金幣格齊聚，搶寶大戰一觸即發！",
    tileTypes: [
      "start", "coin", "boost", "item", "bonus", "normal", "event",
      "coin", "warp", "item", "coin", "boost",
      "bonus", "coin", "event", "item", "coin", "boost", "warp",
      "coin", "bonus", "item", "event", "coin",
    ],
  },
};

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

function buildTiles(mapId) {
  const m = MAPS[mapId] || MAPS.island;
  return LOOP_COORDS.map(([gx, gy], i) => ({ id: i, gx, gy, type: m.tileTypes[i] }));
}

class GameRoom {
  constructor() {
    this.roomCode = String(randInt(1000, 9999));
    this.phase = "lobby";
    this.paused = false;
    this.pauseRemaining = 0;
    this.settings = {
      mapId: "island",
      winMode: "party",
      maxRounds: 8,
      turnSeconds: 18,
      skillTier: "simple",
      bestOf: 3,
    };
    this.seriesScore = { red: 0, blue: 0 };
    this.matchNumber = 1;
    this.round = 0;
    this.phaseEndsAt = 0;
    this.tiles = buildTiles(this.settings.mapId);
    this.treasures = [];
    this.traps = new Map();
    this.players = new Map();
    this.turnEvents = [];
    this.lastMatchSummary = null;
    this.version = 1;
  }

  nowSec() {
    return Date.now() / 1000;
  }

  getAvailableSkills() {
    const all = Object.values(SKILLS);
    return this.settings.skillTier === "simple" ? all.filter((s) => s.tier === "simple") : all;
  }

  dealMoveCards() {
    const c1 = pick([1, 2]);
    const c2 = pick([3, 4]);
    const c3 = pick([5, 6, 0]);
    return [
      { value: c1, label: `走 ${c1} 步`, isDice: false },
      { value: c2, label: `走 ${c2} 步`, isDice: false },
      { value: c3, label: c3 === 0 ? "幸運骰子" : `走 ${c3} 步`, isDice: c3 === 0 },
    ];
  }

  dealInitialSkills() {
    const pool = shuffle(this.getAvailableSkills());
    return pool.slice(0, Math.min(2, pool.length)).map((s) => s.id);
  }

  grantRandomSkill(p) {
    if (p.skills.length >= 3) return null;
    const s = pick(this.getAvailableSkills());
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
    if (!avatar) {
      const avail = AVATARS.filter((a) => !usedAv.has(a.id));
      avatar = pick(avail.length ? avail : AVATARS);
    }

    const pid = (isBot ? "bot_" : "p_") + crypto.randomBytes(4).toString("hex");
    const player = {
      id: pid, name: cleanName, team: finalTeam, avatar, isBot,
      pos: 0, coins: 20, treasures: 0, steps: 0, laps: 0,
      skills: this.dealInitialSkills(),
      moveCards: this.dealMoveCards(),
      action: null, ready: false, frozen: false, shielded: false,
      sabotageCount: 0, hitCount: 0,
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
        const avail = BOT_NAMES.filter((n) => !usedNames.has(n));
        const bname = avail.length ? pick(avail) : `機器人${cur + 1}`;
        usedNames.add(bname);
        this.addPlayer(bname, team, null, true);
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
    for (const k of ["mapId", "winMode", "maxRounds", "turnSeconds", "skillTier", "bestOf"]) {
      if (patch[k] !== undefined) this.settings[k] = patch[k];
    }
    this.settings.maxRounds = Math.max(3, Math.min(20, Number(this.settings.maxRounds) || 8));
    this.settings.turnSeconds = Math.max(8, Math.min(40, Number(this.settings.turnSeconds) || 18));
    this.settings.bestOf = Number(this.settings.bestOf) || 3;
    if (!MAPS[this.settings.mapId]) this.settings.mapId = "island";
    this.tiles = buildTiles(this.settings.mapId);
    for (const p of this.players.values()) p.skills = this.dealInitialSkills();
    this.version++;
  }

  resetSeries() {
    this.seriesScore = { red: 0, blue: 0 };
    this.matchNumber = 1;
    this.phase = "lobby";
    this.round = 0;
    this.paused = false;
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

  spawnTreasures(desired = 2) {
    const occupied = new Set(this.treasures);
    const pPos = new Set([...this.players.values()].map((p) => p.pos));
    let cands = this.tiles.map((t) => t.id).filter((id) => id !== 0 && !occupied.has(id) && !pPos.has(id));
    while (this.treasures.length < desired && cands.length) {
      const chosen = pick(cands);
      cands = cands.filter((x) => x !== chosen);
      this.treasures.push(chosen);
    }
  }

  startMatch() {
    if (this.players.size === 0) {
      this.fillBots(3);
    } else {
      const list = [...this.players.values()];
      if (!list.some((p) => p.team === "red")) this.addPlayer("紅隊小幫手", "red", null, true);
      if (!list.some((p) => p.team === "blue")) this.addPlayer("藍隊小幫手", "blue", null, true);
    }
    this.tiles = buildTiles(this.settings.mapId);
    this.round = 0;
    this.paused = false;
    this.traps.clear();
    this.treasures = [];
    this.turnEvents = [];
    this.lastMatchSummary = null;
    for (const p of this.players.values()) {
      Object.assign(p, {
        pos: 0, coins: 20, treasures: 0, steps: 0, laps: 0,
        skills: this.dealInitialSkills(), action: null, ready: false,
        frozen: false, shielded: false, sabotageCount: 0, hitCount: 0,
      });
    }
    this.spawnTreasures(2);
    this.startNextRound();
  }

  startNextRound() {
    this.round++;
    if (this.round > this.settings.maxRounds) {
      this.finishMatch();
      return;
    }
    this.phase = "planning";
    this.paused = false;
    this.phaseEndsAt = this.nowSec() + this.settings.turnSeconds;
    this.turnEvents = [];
    this.spawnTreasures(this.isFeverTime() ? 3 : 2);
    for (const p of this.players.values()) {
      p.moveCards = this.dealMoveCards();
      p.action = null;
      p.ready = false;
      p.shielded = false;
      if (p.skills.length === 0) this.grantRandomSkill(p);
    }
    this.version++;
  }

  togglePause() {
    if (!["planning", "resolving"].includes(this.phase)) return;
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

  submitAction(pid, moveIdx = 0, skillId = null, targetId = null) {
    if (this.phase !== "planning") return false;
    const p = this.players.get(pid);
    if (!p) return false;
    const mIdx = Math.max(0, Math.min(p.moveCards.length - 1, Number(moveIdx) || 0));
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
    p.action = { moveIdx: mIdx, skillId: sId, targetId: tId };
    p.ready = true;
    this.version++;

    const humans = [...this.players.values()].filter((pl) => !pl.isBot);
    if (humans.length && humans.every((pl) => pl.ready)) {
      this.resolveTurn();
    }
    return true;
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
    const n = this.tiles.length;
    let bestIdx = 0;
    let bestScore = -999;
    bot.moveCards.forEach((c, i) => {
      const val = c.isDice ? 3 : c.value;
      const dest = (bot.pos + val) % n;
      let sc = val * 2;
      if (this.treasures.includes(dest)) sc += 100;
      if (["coin", "bonus", "boost"].includes(this.tiles[dest].type)) sc += 20;
      const tr = this.traps.get(dest);
      if (tr && tr.ownerTeam !== bot.team) sc -= 40;
      if (sc > bestScore) { bestScore = sc; bestIdx = i; }
    });
    let skillId = null;
    let targetId = null;
    if (bot.skills.length && Math.random() < 0.65) {
      skillId = pick(bot.skills);
      if (SKILLS[skillId].targetType === "enemy") {
        const enemies = [...this.players.values()].filter((e) => e.team !== bot.team);
        enemies.sort((a, b) => (b.treasures * 30 + b.coins) - (a.treasures * 30 + a.coins));
        targetId = enemies[0]?.id || null;
      } else {
        targetId = bot.id;
      }
    }
    bot.action = { moveIdx: bestIdx, skillId, targetId };
    bot.ready = true;
  }

  resolveTurn() {
    if (this.phase !== "planning") return;
    this.phase = "resolving";
    const n = this.tiles.length;
    const mult = this.isFeverTime() ? 2 : 1;
    const events = [];

    for (const p of this.players.values()) {
      if (!p.action) {
        if (p.isBot) this.chooseBotAction(p);
        else { p.action = { moveIdx: 0, skillId: null, targetId: null }; p.ready = true; }
      }
    }

    const order = shuffle([...this.players.values()]);

    // 1. Shields
    for (const p of order) {
      if (p.action.skillId === "shield" && p.skills.includes("shield")) {
        p.skills.splice(p.skills.indexOf("shield"), 1);
        p.shielded = true;
        events.push({ type: "shield", actorId: p.id, text: `🛡️ ${p.name} 開啟了【無敵護盾】！` });
      }
    }

    // 2. Skills
    const turboBonus = new Map();
    const frozenNow = new Set();
    for (const p of order) {
      const sid = p.action.skillId;
      if (!sid || sid === "shield" || !p.skills.includes(sid)) continue;
      p.skills.splice(p.skills.indexOf(sid), 1);
      const target = p.action.targetId ? this.players.get(p.action.targetId) : null;

      if (sid === "turbo") {
        turboBonus.set(p.id, 3);
        events.push({ type: "turbo", actorId: p.id, text: `🚀 ${p.name} 啟動【超級衝刺】步數 +3！` });
      } else if (sid === "banana") {
        this.traps.set(p.pos, { ownerId: p.id, ownerTeam: p.team, type: "banana" });
        events.push({ type: "trap_place", actorId: p.id, tileId: p.pos, text: `🍌 ${p.name} 在格子上偷放了【香蕉皮】！` });
      } else if (target && target.id !== p.id) {
        if (target.shielded) {
          events.push({ type: "reflect", actorId: p.id, targetId: target.id, skillId: sid, text: `🛡️ ${target.name} 的護盾完美擋下 ${p.name} 的【${SKILLS[sid].name}】！` });
          continue;
        }
        p.sabotageCount++;
        target.hitCount++;
        if (sid === "bomb") {
          const steal = Math.min(target.coins, 20);
          target.coins -= steal; p.coins += steal;
          const oldPos = target.pos;
          target.pos = (target.pos - 2 + n) % n;
          events.push({ type: "bomb", actorId: p.id, targetId: target.id, fromTile: oldPos, toTile: target.pos, amount: steal, text: `💣 ${p.name} 用炸彈把 ${target.name} 轟退2格並搶走 ${steal} 金幣！` });
        } else if (sid === "swap") {
          const tmp = p.pos; p.pos = target.pos; target.pos = tmp;
          events.push({ type: "swap", actorId: p.id, targetId: target.id, actorTo: p.pos, targetTo: target.pos, text: `🔀 ${p.name} 發動【乾坤大挪移】跟 ${target.name} 交換位置！` });
        } else if (sid === "freeze") {
          frozenNow.add(target.id);
          target.frozen = true;
          events.push({ type: "freeze", actorId: p.id, targetId: target.id, text: `🧊 ${p.name} 冰凍了 ${target.name}！快狂點手機敲冰塊！` });
        } else if (sid === "magnet") {
          const steal = Math.min(target.coins, 25);
          target.coins -= steal; p.coins += steal;
          events.push({ type: "magnet", actorId: p.id, targetId: target.id, amount: steal, text: `🧲 ${p.name} 用磁鐵從 ${target.name} 身上吸走 ${steal} 金幣！` });
        }
      }
    }

    // 3. Movement
    for (const p of order) {
      if (frozenNow.has(p.id)) {
        events.push({ type: "frozen_skip", actorId: p.id, text: `🥶 ${p.name} 被凍成冰棒，這回合原地發抖！` });
        continue;
      }
      p.frozen = false;
      const card = p.moveCards[p.action.moveIdx] || p.moveCards[0];
      const base = card.isDice ? randInt(1, 6) : card.value;
      const total = base + (turboBonus.get(p.id) || 0);
      const startPos = p.pos;
      const path = [];
      let hitTrap = false;

      for (let s = 0; s < total; s++) {
        const nxt = (p.pos + 1) % n;
        p.pos = nxt; p.steps++; path.push(nxt);

        if (nxt === 0) {
          p.laps++;
          const lc = 25 * mult;
          p.coins += lc;
          events.push({ type: "lap", actorId: p.id, tileId: 0, amount: lc, text: `🏁 ${p.name} 跑完第 ${p.laps} 圈！獲得 ${lc} 金幣獎勵！` });
        }

        const tIdx = this.treasures.indexOf(nxt);
        if (tIdx !== -1) {
          this.treasures.splice(tIdx, 1);
          p.treasures++;
          const tc = 20 * mult;
          p.coins += tc;
          events.push({ type: "treasure", actorId: p.id, tileId: nxt, amount: tc, text: `🎁 ${p.name} 搶到超級寶箱！寶箱 +1、金幣 +${tc}！` });
          this.spawnTreasures(this.isFeverTime() ? 3 : 2);
        }

        const trap = this.traps.get(nxt);
        if (trap && trap.ownerTeam !== p.team) {
          this.traps.delete(nxt);
          if (p.shielded) {
            events.push({ type: "trap_block", actorId: p.id, tileId: nxt, text: `🛡️ ${p.name} 靠護盾直接碾過香蕉皮！` });
          } else {
            const loss = Math.min(p.coins, 15);
            p.coins -= loss; p.hitCount++;
            const owner = this.players.get(trap.ownerId);
            if (owner) owner.sabotageCount++;
            events.push({ type: "trap_hit", actorId: p.id, tileId: nxt, amount: loss, text: `🍌 哎呀！${p.name} 踩到香蕉皮滑倒，噴掉 ${loss} 金幣！` });
            hitTrap = true;
            break;
          }
        }
      }

      events.push({ type: "move", actorId: p.id, fromTile: startPos, path, steps: path.length, isDice: card.isDice, text: `🐾 ${p.name} 前進了 ${path.length} 格！` });

      if (!hitTrap) {
        const tt = this.tiles[p.pos].type;
        if (tt === "coin") {
          const g = 15 * mult; p.coins += g;
          events.push({ type: "tile_coin", actorId: p.id, tileId: p.pos, amount: g, text: `🪙 ${p.name} 踩到金幣格，+${g} 金幣！` });
        } else if (tt === "bonus") {
          const g = 30 * mult; p.coins += g;
          events.push({ type: "tile_bonus", actorId: p.id, tileId: p.pos, amount: g, text: `🌟 ${p.name} 踩中黃金大獎格，+${g} 金幣！` });
        } else if (tt === "item") {
          const sk = this.grantRandomSkill(p);
          if (sk) events.push({ type: "tile_item", actorId: p.id, tileId: p.pos, text: `🎴 ${p.name} 抽到了道具卡【${sk.emoji}${sk.name}】！` });
        } else if (tt === "boost") {
          p.pos = (p.pos + 2) % n; p.steps += 2;
          events.push({ type: "tile_boost", actorId: p.id, toTile: p.pos, text: `⚡ ${p.name} 踩上加速帶，再衝刺 +2 格！` });
        } else if (tt === "warp") {
          p.pos = (p.pos + 12) % n;
          events.push({ type: "tile_warp", actorId: p.id, toTile: p.pos, text: `🌀 ${p.name} 掉進傳送門，瞬移到棋盤對面！` });
        } else if (tt === "event") {
          const roll = pick(["rain", "gift", "slip"]);
          if (roll === "rain") {
            const g = 20 * mult; p.coins += g;
            events.push({ type: "event_good", actorId: p.id, tileId: p.pos, amount: g, text: `🎉 隨機事件！天降金幣雨，${p.name} 撿到 ${g} 金幣！` });
          } else if (roll === "gift") {
            const sk = this.grantRandomSkill(p);
            if (!sk) p.coins += 15;
            events.push({ type: "event_good", actorId: p.id, tileId: p.pos, text: sk ? `🎁 隨機事件！${p.name} 撿到神秘道具【${sk.name}】！` : `🎁 隨機事件！${p.name} 獲得 15 金幣！` });
          } else {
            const l = Math.min(p.coins, 10); p.coins -= l;
            events.push({ type: "event_bad", actorId: p.id, tileId: p.pos, amount: l, text: `🦀 隨機事件！小螃蟹夾走 ${p.name} ${l} 金幣！` });
          }
        }
      }
    }

    this.turnEvents = events;
    const juicyCount = events.filter((e) => e.type !== "move").length;
    const resolveDur = Math.min(14, Math.max(8.5, 4.0 + juicyCount * 1.25));
    this.phaseEndsAt = this.nowSec() + resolveDur;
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
      else t.score = t.treasures * 30 + t.coins + t.laps * 20;
    }
    return stats;
  }

  finishMatch() {
    const stats = this.computeTeamScores();
    let winner = "red";
    if (stats.blue.score > stats.red.score) winner = "blue";
    else if (stats.blue.score === stats.red.score && stats.blue.coins > stats.red.coins) winner = "blue";

    this.seriesScore[winner]++;
    const needed = Math.floor(this.settings.bestOf / 2) + 1;
    let seriesWinner = null;
    if (this.seriesScore.red >= needed) seriesWinner = "red";
    else if (this.seriesScore.blue >= needed) seriesWinner = "blue";

    const plist = [...this.players.values()];
    const awards = [];
    if (plist.length) {
      const mvp = [...plist].sort((a, b) => (b.treasures * 30 + b.coins + b.laps * 20) - (a.treasures * 30 + a.coins + a.laps * 20))[0];
      awards.push({ title: "👑 本局 MVP", player: mvp.name, avatar: mvp.avatar.emoji, team: mvp.team, detail: `${mvp.treasures} 寶箱 · ${mvp.coins} 金幣` });
      const sab = [...plist].sort((a, b) => b.sabotageCount - a.sabotageCount)[0];
      if (sab.sabotageCount > 0) awards.push({ title: "😈 最會陰人王", player: sab.name, avatar: sab.avatar.emoji, team: sab.team, detail: `成功陷害 ${sab.sabotageCount} 次` });
      const vic = [...plist].sort((a, b) => b.hitCount - a.hitCount)[0];
      if (vic.hitCount > 0) awards.push({ title: "💥 人形避雷針", player: vic.name, avatar: vic.avatar.emoji, team: vic.team, detail: `被炸/踩雷 ${vic.hitCount} 次` });
      const run = [...plist].sort((a, b) => b.steps - a.steps)[0];
      awards.push({ title: "🏃 陽光飛毛腿", player: run.name, avatar: run.avatar.emoji, team: run.team, detail: `狂奔 ${run.steps} 格` });
    }

    this.lastMatchSummary = { matchNumber: this.matchNumber, winner, seriesWinner, stats, awards };
    this.matchNumber++;
    this.phase = seriesWinner ? "series_over" : "round_over";
    this.version++;
  }

  tick() {
    if (this.paused) return false;
    const now = this.nowSec();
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
      version: this.version,
      roomCode: this.roomCode,
      phase: this.phase,
      paused: this.paused,
      timeLeft: Math.round(timeLeft * 10) / 10,
      round: this.round,
      fever: this.round > 0 ? this.isFeverTime() : false,
      settings: this.settings,
      seriesScore: this.seriesScore,
      matchNumber: this.matchNumber,
      map: MAPS[this.settings.mapId],
      tiles: this.tiles,
      treasures: this.treasures,
      traps: [...this.traps.entries()].map(([tileId, v]) => ({ tileId, ownerTeam: v.ownerTeam, type: v.type })),
      players: [...this.players.values()],
      teamStats: this.computeTeamScores(),
      turnEvents: this.turnEvents,
      lastMatchSummary: this.lastMatchSummary,
      skillsCatalog: SKILLS,
      avatarsCatalog: AVATARS,
      mapsCatalog: Object.values(MAPS).map(({ id, name, emoji, desc, accent }) => ({ id, name, emoji, desc, accent })),
    };
  }
}

const room = new GameRoom();
const subscribers = new Set();
const enc = new TextEncoder();

function broadcast() {
  const payload = `data: ${JSON.stringify(room.getPublicState())}\n\n`;
  const bytes = enc.encode(payload);
  for (const ctrl of subscribers) {
    try {
      ctrl.enqueue(bytes);
    } catch {
      subscribers.delete(ctrl);
    }
  }
}

let ticker = null;
function ensureTicker() {
  if (ticker) return;
  ticker = setInterval(() => {
    if (room.tick()) broadcast();
    if (subscribers.size === 0 && room.phase === "lobby") {
      clearInterval(ticker);
      ticker = null;
    }
  }, 250);
}

function jsonResp(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

export default async function handler(req) {
  const url = new URL(req.url);
  const path = url.pathname;
  if (room.tick()) broadcast();

  if (req.method === "GET" && path === "/events") {
    ensureTicker();
    let keepalive = null;
    let ctrlRef = null;
    const stream = new ReadableStream({
      start(controller) {
        ctrlRef = controller;
        subscribers.add(controller);
        controller.enqueue(enc.encode(`data: ${JSON.stringify(room.getPublicState())}\n\n`));
        keepalive = setInterval(() => {
          try {
            controller.enqueue(enc.encode(": keepalive\n\n"));
          } catch {
            clearInterval(keepalive);
            subscribers.delete(controller);
          }
        }, 12000);
      },
      cancel() {
        if (keepalive) clearInterval(keepalive);
        if (ctrlRef) subscribers.delete(ctrlRef);
      },
    });
    return new Response(stream, {
      headers: {
        "content-type": "text/event-stream; charset=utf-8",
        "cache-control": "no-cache",
        "connection": "keep-alive",
      },
    });
  }

  if (req.method === "GET" && path === "/api/state") {
    return jsonResp(room.getPublicState());
  }

  if (req.method === "POST") {
    let body = {};
    try { body = await req.json(); } catch {}

    if (path === "/api/join") {
      const player = room.addPlayer(body.name, body.team, body.avatarId, false);
      broadcast();
      return jsonResp({ ok: true, player });
    }
    if (path === "/api/profile") {
      const player = room.updateProfile(body.playerId, body.name, body.team, body.avatarId);
      broadcast();
      return jsonResp({ ok: Boolean(player), player });
    }
    if (path === "/api/leave") {
      const ok = room.removePlayer(body.playerId);
      broadcast();
      return jsonResp({ ok });
    }
    if (path === "/api/action") {
      const ok = room.submitAction(body.playerId, body.moveIdx, body.skillId, body.targetId);
      broadcast();
      return jsonResp({ ok });
    }
    if (path === "/api/unfreeze") {
      const ok = room.unfreezePlayer(body.playerId);
      broadcast();
      return jsonResp({ ok });
    }
    if (path === "/api/host/settings") {
      room.updateSettings(body);
      broadcast();
      return jsonResp({ ok: true });
    }
    if (path === "/api/host/bots") {
      const mode = body.mode || "fill";
      if (mode === "fill") room.fillBots(5);
      else if (mode === "clear") room.clearBots();
      else if (mode === "add_red") room.addPlayer("紅隊機器人", "red", null, true);
      else if (mode === "add_blue") room.addPlayer("藍隊機器人", "blue", null, true);
      broadcast();
      return jsonResp({ ok: true });
    }
    if (path === "/api/host/start") {
      ensureTicker();
      room.startMatch();
      broadcast();
      return jsonResp({ ok: true });
    }
    if (path === "/api/host/pause") {
      room.togglePause();
      broadcast();
      return jsonResp({ ok: true });
    }
    if (path === "/api/host/skip") {
      if (room.phase === "planning") room.resolveTurn();
      else if (room.phase === "resolving") room.startNextRound();
      broadcast();
      return jsonResp({ ok: true });
    }
    if (path === "/api/host/lobby") {
      room.returnToLobby();
      broadcast();
      return jsonResp({ ok: true });
    }
    if (path === "/api/host/reset") {
      room.resetSeries();
      broadcast();
      return jsonResp({ ok: true });
    }
    if (path === "/api/host/shuffle") {
      room.shuffleTeams();
      broadcast();
      return jsonResp({ ok: true });
    }
  }

  return jsonResp({ ok: false, error: "Not found" }, 404);
}
