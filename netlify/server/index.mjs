import crypto from "node:crypto";

export const config = {
  path: ["/api/*", "/events"],
};

const AVATARS = [
  { id: "fox", emoji: "🦊", img: "/assets/chars/fox.jpg", name: "陽光狐", color: "#FF8C42" },
  { id: "cat", emoji: "🐱", img: "/assets/chars/cat.jpg", name: "皇冠貓", color: "#FFB703" },
  { id: "shiba", emoji: "🐶", img: "/assets/chars/shiba.jpg", name: "元氣柴", color: "#E09F3E" },
  { id: "panda", emoji: "🐼", img: "/assets/chars/panda.jpg", name: "功夫熊貓", color: "#64748B" },
  { id: "bunny", emoji: "🐰", img: "/assets/chars/bunny.jpg", name: "星星兔", color: "#FB7185" },
  { id: "frog", emoji: "🐸", img: "/assets/chars/frog.jpg", name: "飛行蛙", color: "#22C55E" },
  { id: "penguin", emoji: "🐧", img: "/assets/chars/penguin.jpg", name: "圍巾企鵝", color: "#38BDF8" },
  { id: "bear", emoji: "🐻", img: "/assets/chars/bear.jpg", name: "船長熊", color: "#A16207" },
  { id: "lion", emoji: "🦁", img: "/assets/chars/lion.jpg", name: "小獅王", color: "#F59E0B" },
  { id: "hamster", emoji: "🐹", img: "/assets/chars/hamster.jpg", name: "抱星鼠", color: "#F472B6" },
];

const BOT_NAMES = [
  "瑪利歐弟", "路易吉哥", "耀西蛋", "碧姬糖", "庫巴醬",
  "奇諾比奧", "瓦利歐", "星星糖", "蘑菇頭", "無敵星",
];

const SKILLS = {
  turbo: { id: "turbo", name: "超級衝刺", emoji: "🚀", desc: "本回合骰子點數額外 +3 步！", targetType: "self", tier: "simple", color: "#F59E0B" },
  banana: { id: "banana", name: "香蕉皮陷阱", emoji: "🍌", desc: "在腳下埋香蕉皮，敵人經過滑倒停步並噴 15 金幣！", targetType: "self", tier: "simple", color: "#EAB308" },
  shield: { id: "shield", name: "無敵護盾", emoji: "🛡️", desc: "擋下本回合所有陷害與踩扁，還能碾過香蕉皮！", targetType: "self", tier: "simple", color: "#06B6D4" },
  bomb: { id: "bomb", name: "巨型炸彈", emoji: "💣", desc: "轟飛指定敵人退後 2 格，並搶走 20 金幣！", targetType: "enemy", tier: "chaos", color: "#EF4444" },
  swap: { id: "swap", name: "乾坤大挪移", emoji: "🔀", desc: "與指定敵人瞬間互換位置，搶寶箱神技！", targetType: "enemy", tier: "chaos", color: "#8B5CF6" },
  freeze: { id: "freeze", name: "極速冰凍", emoji: "🧊", desc: "把敵人凍成冰磚本回合禁足，對方手機也會結冰！", targetType: "enemy", tier: "chaos", color: "#38BDF8" },
  magnet: { id: "magnet", name: "磁力搶奪", emoji: "🧲", desc: "直接從指定敵人口袋吸走 25 金幣！", targetType: "enemy", tier: "chaos", color: "#EC4899" },
};

// 36-tile Archipelago Graph:
// 0..27 = Outer Island Loop (28 tiles clockwise)
// 28..31 = East Lagoon Suspension Bridge Shortcut (Fork at 7 -> 28..31 -> 17)
// 32..35 = West Shrine Bridge Shortcut (Fork at 20 -> 32..35 -> 4)
function createIslandGraph() {
  const nodes = [];
  // 28 outer perimeter nodes along a scenic organic island loop
  for (let i = 0; i < 28; i++) {
    const ang = Math.PI + (i / 28) * Math.PI * 2;
    const wobbleR = 1 + 0.05 * Math.sin(i * 1.6);
    const wx = Math.cos(ang) * 0.88 * wobbleR;
    const wy = Math.sin(ang) * 0.74 * wobbleR;
    const next = [(i + 1) % 28];
    let forkLabel = null;
    if (i === 7) {
      next.push(28); // [0]=main outer, [1]=shortcut bridge
      forkLabel = "東灣吊橋捷徑";
    } else if (i === 20) {
      next.push(32);
      forkLabel = "祭壇奪寶捷徑";
    }
    nodes.push({
      id: i,
      wx: Number(wx.toFixed(3)),
      wy: Number(wy.toFixed(3)),
      next,
      prev: (i + 27) % 28,
      zone: "main",
      isFork: next.length > 1,
      forkLabel,
    });
  }

  // East Suspension Bridge (7 -> 28 -> 29 -> 30 -> 31 -> 17)
  const eastPts = [
    [0.21, -0.44],
    [0.28, -0.14],
    [0.29, 0.17],
    [0.23, 0.46],
  ];
  eastPts.forEach(([wx, wy], idx) => {
    const id = 28 + idx;
    nodes.push({
      id,
      wx,
      wy,
      next: [idx === 3 ? 17 : id + 1],
      prev: idx === 0 ? 7 : id - 1,
      zone: "bridge",
      isFork: false,
      forkLabel: null,
    });
  });

  // West Shrine Shortcut (20 -> 32 -> 33 -> 34 -> 35 -> 4)
  const westPts = [
    [-0.35, 0.44],
    [-0.30, 0.14],
    [-0.31, -0.17],
    [-0.39, -0.45],
  ];
  westPts.forEach(([wx, wy], idx) => {
    const id = 32 + idx;
    nodes.push({
      id,
      wx,
      wy,
      next: [idx === 3 ? 4 : id + 1],
      prev: idx === 0 ? 20 : id - 1,
      zone: "shrine",
      isFork: false,
      forkLabel: null,
    });
  });

  return nodes;
}

const BASE_GRAPH = createIslandGraph();

const MAPS = {
  island: {
    id: "island", name: "陽光黃金島", emoji: "🏝️", bg: "/assets/bg-island.jpg", accent: "#0EA5E9",
    theme: "island",
    desc: "36格雙吊橋海島棋盤，抄跨海木橋搶寶箱超刺激！",
    tileTypes: [
      "start", "coin", "normal", "item", "coin", "boost", "event", "fork",
      "coin", "normal", "item", "coin", "warp", "coin", "bonus", "item",
      "coin", "normal", "boost", "event", "fork", "coin", "item", "normal",
      "coin", "event", "boost", "coin",
      // 28..31 East Bridge (High reward / high sabotage!)
      "item", "bonus", "coin", "boost",
      // 32..35 West Shrine Bridge
      "coin", "bonus", "item", "event",
    ],
  },
  lava: {
    id: "lava", name: "熔岩糖果廠", emoji: "🌋", bg: "/assets/bg-lava.jpg", accent: "#F97316",
    theme: "lava",
    desc: "雙鐵橋火山工廠！超多加速帶、傳送陣與高倍金幣！",
    tileTypes: [
      "start", "boost", "event", "item", "coin", "warp", "item", "fork",
      "boost", "coin", "event", "item", "bonus", "boost", "event", "warp",
      "coin", "item", "boost", "coin", "fork", "event", "item", "boost",
      "coin", "warp", "event", "coin",
      // 28..31 East Bridge
      "boost", "bonus", "event", "item",
      // 32..35 West Bridge
      "item", "bonus", "warp", "boost",
    ],
  },
  ice: {
    id: "ice", name: "極地冰雪國", emoji: "❄️", bg: "/assets/bg-ice.jpg", accent: "#38BDF8",
    theme: "ice",
    desc: "冰晶雙滑道雪島，滿滿寶箱與大獎格等你來踩扁對手！",
    tileTypes: [
      "start", "coin", "boost", "item", "bonus", "normal", "event", "fork",
      "coin", "item", "warp", "coin", "boost", "bonus", "coin", "item",
      "event", "coin", "boost", "item", "fork", "coin", "bonus", "event",
      "item", "coin", "warp", "coin",
      // 28..31 East Bridge
      "coin", "bonus", "item", "bonus",
      // 32..35 West Bridge
      "boost", "bonus", "coin", "item",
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
  return BASE_GRAPH.map((node, i) => ({
    ...node,
    type: m.tileTypes[i] || "normal",
  }));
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
      turnSeconds: 15,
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
    this.wantedPlayerId = null;
    this.activePartyBanner = null;
    this.lastMatchSummary = null;
    this.version = 1;
  }

  nowSec() { return Date.now() / 1000; }

  getAvailableSkills() {
    const all = Object.values(SKILLS);
    return this.settings.skillTier === "simple" ? all.filter((s) => s.tier === "simple") : all;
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
      pos: 0, turnStartPos: 0, coins: 20, treasures: 0, steps: 0, laps: 0,
      skills: this.dealInitialSkills(),
      routePref: "shortcut", // "shortcut" | "main"
      action: null, ready: false, frozen: false, shielded: false,
      sabotageCount: 0, hitCount: 0, stompCount: 0,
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
    this.settings.turnSeconds = Math.max(8, Math.min(40, Number(this.settings.turnSeconds) || 15));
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
    this.wantedPlayerId = null;
    this.activePartyBanner = null;
    this.lastMatchSummary = null;
    for (const p of this.players.values()) {
      Object.assign(p, {
        pos: 0, turnStartPos: 0, coins: 20, treasures: 0, steps: 0, laps: 0,
        skills: this.dealInitialSkills(), routePref: "shortcut",
        action: null, ready: false, frozen: false, shielded: false,
        sabotageCount: 0, hitCount: 0, stompCount: 0,
      });
    }
    this.spawnTreasures(3);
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
    this.activePartyBanner = null;

    // Mid-game Party Drama Events!
    if (this.round === 3 || this.round === 6) {
      const sorted = [...this.players.values()].sort(
        (a, b) => (b.treasures * 30 + b.coins) - (a.treasures * 30 + a.coins)
      );
      if (sorted.length) {
        this.wantedPlayerId = sorted[0].id;
        this.activePartyBanner = `🎯 頭號通緝令！本回合炸到或踩扁【${sorted[0].name}】賞金雙倍！`;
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
      this.activePartyBanner = `🔥 FEVER TIME 狂熱最後衝刺！所有金幣＆寶箱獎勵 ×2！`;
    }

    for (const p of this.players.values()) {
      p.turnStartPos = p.pos;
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

  submitAction(pid, routePref = "shortcut", skillId = null, targetId = null) {
    if (this.phase !== "planning") return false;
    const p = this.players.get(pid);
    if (!p) return false;
    p.routePref = routePref === "main" ? "main" : "shortcut";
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
    const rolled = randInt(1, 6);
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
      skillId = pick(bot.skills);
      if (SKILLS[skillId].targetType === "enemy") {
        const enemies = [...this.players.values()].filter((e) => e.team !== bot.team);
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
    const routePref = Math.random() < 0.7 ? "shortcut" : "main";
    bot.routePref = routePref;
    bot.action = { rolled: randInt(1, 6), routePref, skillId, targetId };
    bot.ready = true;
  }

  stepNextTile(curId, routePref) {
    const node = this.tiles[curId];
    if (!node || !node.next.length) return 0;
    if (node.next.length > 1 && routePref === "shortcut") return node.next[1];
    return node.next[0];
  }

  stepPrevTile(curId, stepsBack = 2) {
    let cur = curId;
    for (let i = 0; i < stepsBack; i++) {
      cur = this.tiles[cur]?.prev ?? 0;
    }
    return cur;
  }

  resolveTurn() {
    if (this.phase !== "planning") return;
    this.phase = "resolving";
    const mult = this.isFeverTime() ? 2 : 1;
    const events = [];

    // Snapshot turnStartPos BEFORE any swaps/bombs/moves so camera can play sequentially!
    for (const p of this.players.values()) {
      p.turnStartPos = p.pos;
      if (!p.action) {
        if (p.isBot) this.chooseBotAction(p);
        else { p.action = { rolled: randInt(1, 6), routePref: p.routePref, skillId: null, targetId: null }; p.ready = true; }
      }
    }

    const order = shuffle([...this.players.values()]);

    // 1. Shields
    for (const p of order) {
      if (p.action.skillId === "shield" && p.skills.includes("shield")) {
        p.skills.splice(p.skills.indexOf("shield"), 1);
        p.shielded = true;
        events.push({
          type: "shield", actorId: p.id, focusTile: p.pos, durationMs: 1050,
          text: `🛡️ ${p.name} 開啟【無敵護盾】！`,
        });
      }
    }

    // 2. Sabotage & Self Skills (Cinematic Spotlight!)
    const turboBonus = new Map();
    const frozenNow = new Set();
    for (const p of order) {
      const sid = p.action.skillId;
      if (!sid || sid === "shield" || !p.skills.includes(sid)) continue;
      p.skills.splice(p.skills.indexOf(sid), 1);
      const target = p.action.targetId ? this.players.get(p.action.targetId) : null;

      if (sid === "turbo") {
        turboBonus.set(p.id, 3);
        events.push({
          type: "turbo", actorId: p.id, focusTile: p.pos, durationMs: 1000,
          text: `🚀 ${p.name} 發動【超級衝刺】步數 +3！`,
        });
      } else if (sid === "banana") {
        this.traps.set(p.pos, { ownerId: p.id, ownerTeam: p.team, type: "banana" });
        events.push({
          type: "trap_place", actorId: p.id, tileId: p.pos, focusTile: p.pos, durationMs: 1100,
          text: `🍌 ${p.name} 在地上偷放了【香蕉皮】！`,
        });
      } else if (target && target.id !== p.id) {
        if (target.shielded) {
          events.push({
            type: "reflect", actorId: p.id, targetId: target.id, skillId: sid,
            fromTile: p.pos, focusTile: target.pos, durationMs: 1800,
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
          target.pos = this.stepPrevTile(oldPos, 2);
          events.push({
            type: "bomb", actorId: p.id, targetId: target.id,
            fromTile: p.pos, victimFrom: oldPos, toTile: target.pos, focusTile: target.pos,
            amount: steal, durationMs: 2350,
            text: `💣 ${p.name} 炸飛了 ${target.name}！搶走 ${steal} 🪙${bountyTag}`,
          });
        } else if (sid === "swap") {
          const pOld = p.pos, tOld = target.pos;
          p.pos = tOld; target.pos = pOld;
          events.push({
            type: "swap", actorId: p.id, targetId: target.id,
            actorFrom: pOld, actorTo: p.pos, targetTo: target.pos, focusTile: p.pos,
            durationMs: 2100,
            text: `🔀 ${p.name} 與 ${target.name} 瞬間交換位置！`,
          });
        } else if (sid === "freeze") {
          frozenNow.add(target.id);
          target.frozen = true;
          if (isWanted) p.coins += 20;
          events.push({
            type: "freeze", actorId: p.id, targetId: target.id,
            fromTile: p.pos, focusTile: target.pos, durationMs: 2000,
            text: `🧊 ${p.name} 把 ${target.name} 凍成冰磚！${bountyTag}`,
          });
        } else if (sid === "magnet") {
          const steal = Math.min(target.coins, 25 * bountyMult);
          target.coins -= steal; p.coins += steal;
          events.push({
            type: "magnet", actorId: p.id, targetId: target.id,
            fromTile: target.pos, focusTile: p.pos, amount: steal, durationMs: 1900,
            text: `🧲 ${p.name} 吸走 ${target.name} ${steal} 🪙！${bountyTag}`,
          });
        }
      }
    }

    // 3. Sequential Camera-Tracked Movement Beats!
    for (const p of order) {
      if (frozenNow.has(p.id)) {
        events.push({
          type: "frozen_skip", actorId: p.id, focusTile: p.pos, durationMs: 900,
          text: `🥶 ${p.name} 被凍在冰磚裡動彈不得！`,
        });
        continue;
      }
      p.frozen = false;
      const base = p.action.rolled || randInt(1, 6);
      const bonus = turboBonus.get(p.id) || 0;
      const total = base + bonus;
      const startPos = p.pos;
      const path = [];
      const subEvents = [];
      let dramatic = false;
      let hitTrap = false;

      for (let s = 0; s < total; s++) {
        const prevNode = this.tiles[p.pos];
        const nxt = this.stepNextTile(p.pos, p.action.routePref);
        if (prevNode?.isFork && p.action.routePref === "shortcut") {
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
        if (trap && trap.ownerTeam !== p.team) {
          this.traps.delete(nxt);
          dramatic = true;
          if (p.shielded) {
            subEvents.push({ type: "trap_block", tileId: nxt, text: `🛡️ ${p.name} 靠護盾撞飛香蕉皮！` });
          } else {
            const loss = Math.min(p.coins, 15);
            p.coins -= loss; p.hitCount++;
            const owner = this.players.get(trap.ownerId);
            if (owner) { owner.sabotageCount++; owner.coins += loss; }
            subEvents.push({ type: "trap_hit", tileId: nxt, amount: loss, text: `🍌 ${p.name} 踩到香蕉皮滑倒！-${loss} 🪙` });
            hitTrap = true;
            break;
          }
        }
      }

      // Check Same-Tile Player Collisions (Stomp Enemies / High-Five Teammates!)
      if (!hitTrap) {
        const othersHere = [...this.players.values()].filter((o) => o.id !== p.id && o.pos === p.pos);
        for (const other of othersHere) {
          if (other.team !== p.team) {
            dramatic = true;
            if (other.shielded) {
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
          if (sk) subEvents.push({ type: "tile_item", tileId: p.pos, text: `🎴 ${p.name} 抽到【${sk.emoji}${sk.name}】！` });
        } else if (tt === "boost") {
          const b1 = this.stepNextTile(p.pos, p.action.routePref);
          const b2 = this.stepNextTile(b1, p.action.routePref);
          path.push(b1, b2);
          p.pos = b2; p.steps += 2;
          subEvents.push({ type: "tile_boost", tileId: p.pos, text: `⚡ ${p.name} 踩上加速帶連衝 +2 格！` });
        } else if (tt === "warp") {
          // Teleport across outer ring
          const dest = (p.pos + 14) % 28;
          p.pos = dest; dramatic = true;
          subEvents.push({ type: "tile_warp", toTile: dest, text: `🌀 ${p.name} 躍入傳送陣瞬移過海！` });
        } else if (tt === "event") {
          const roll = pick(["rain", "gift", "crab"]);
          if (roll === "rain") {
            const g = 25 * mult; p.coins += g;
            subEvents.push({ type: "event_good", tileId: p.pos, amount: g, text: `🎉 天降金幣雨！${p.name} 撿到 ${g} 🪙` });
          } else if (roll === "gift") {
            const sk = this.grantRandomSkill(p);
            if (!sk) p.coins += 15;
            subEvents.push({ type: "event_good", tileId: p.pos, text: sk ? `🎁 ${p.name} 撿到神秘技能【${sk.name}】！` : `🎁 ${p.name} 獲得 +15 🪙` });
          } else {
            const l = Math.min(p.coins, 12); p.coins -= l;
            subEvents.push({ type: "event_bad", tileId: p.pos, amount: l, text: `🦀 巨無霸螃蟹夾走 ${p.name} ${l} 🪙！` });
          }
        }
      }

      const headline = subEvents.length
        ? subEvents[subEvents.length - 1].text
        : `🎲 ${p.name} 擲出 ${base}${bonus ? `+${bonus}` : ""} 點前進！`;

      const dur = 520 + path.length * 340 + (dramatic ? 1350 : 680);
      events.push({
        type: "move_turn",
        actorId: p.id,
        rolled: base,
        bonus,
        fromTile: startPos,
        path,
        finalTile: p.pos,
        subEvents,
        dramatic,
        durationMs: dur,
        text: headline,
      });
    }

    this.turnEvents = events;
    const totalMs = events.reduce((acc, e) => acc + (e.durationMs || 1200), 0) + 1200;
    this.phaseEndsAt = this.nowSec() + Math.min(52, Math.max(10, totalMs / 1000));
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
      else t.score = t.treasures * 30 + t.coins + t.laps * 25;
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
      const mvp = [...plist].sort((a, b) => (b.treasures * 30 + b.coins + b.laps * 25) - (a.treasures * 30 + a.coins + a.laps * 25))[0];
      awards.push({ title: "👑 本局 MVP", player: mvp.name, avatar: mvp.avatar.emoji, img: mvp.avatar.img, team: mvp.team, detail: `${mvp.treasures} 寶箱 · ${mvp.coins} 金幣` });
      const sab = [...plist].sort((a, b) => b.sabotageCount - a.sabotageCount)[0];
      if (sab.sabotageCount > 0) awards.push({ title: "😈 派對大魔王", player: sab.name, avatar: sab.avatar.emoji, img: sab.avatar.img, team: sab.team, detail: `陷害＆踩人 ${sab.sabotageCount} 次` });
      const vic = [...plist].sort((a, b) => b.hitCount - a.hitCount)[0];
      if (vic.hitCount > 0) awards.push({ title: "💥 全場受氣包", player: vic.name, avatar: vic.avatar.emoji, img: vic.avatar.img, team: vic.team, detail: `被炸/被踩 ${vic.hitCount} 次` });
      const run = [...plist].sort((a, b) => b.steps - a.steps)[0];
      awards.push({ title: "🏃 跨海飛毛腿", player: run.name, avatar: run.avatar.emoji, img: run.avatar.img, team: run.team, detail: `狂奔 ${run.steps} 格` });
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
      wantedPlayerId: this.wantedPlayerId,
      activePartyBanner: this.activePartyBanner,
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
const ttsCache = new Map(); // cacheKey -> Uint8Array WAV buffer
let ttsWindowStart = Date.now();
let ttsWindowCount = 0;
const TTS_MAX_PER_MINUTE = 12;

function pcm24kToWav(pcmBuf) {
  const sampleRate = 24000;
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const dataSize = pcmBuf.length;
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + dataSize, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write("data", 36);
  header.writeUInt32LE(dataSize, 40);
  return Buffer.concat([header, pcmBuf]);
}

async function synthesizeGeminiTaiwanTTS(text, voiceName = "Kore") {
  const apiKey = process.env.USER_GEMINI_TTS_KEY || process.env.GEMINI_TTS_KEY;
  if (!apiKey) return null;

  const cleanText = String(text || "").trim().slice(0, 90);
  if (!cleanText) return null;
  const cacheKey = `${voiceName}:${cleanText}`;
  if (ttsCache.has(cacheKey)) return ttsCache.get(cacheKey);

  const prompt = `請用道地台灣人講國語的口音、像台灣歡樂綜藝節目主持人一樣自然親切又帶點熱血幽默的語氣、清晰適中不急躁的語速，直接唸出括號內的台詞（不要加任何額外字詞）：「${cleanText}」`;

  const resp = await fetch(
    "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent",
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName: voiceName === "Puck" ? "Puck" : "Kore",
              },
            },
          },
        },
      }),
    }
  );

  if (!resp.ok) return null;
  const data = await resp.json();
  const inline = data?.candidates?.[0]?.content?.parts?.[0]?.inlineData;
  if (!inline?.data) return null;

  const rawBuf = Buffer.from(inline.data, "base64");
  const wavBuf = inline.mimeType?.includes("wav") ? rawBuf : pcm24kToWav(rawBuf);

  if (ttsCache.size >= 80) {
    const oldest = ttsCache.keys().next().value;
    ttsCache.delete(oldest);
  }
  ttsCache.set(cacheKey, wavBuf);
  return wavBuf;
}

function broadcast() {
  const payload = `data: ${JSON.stringify(room.getPublicState())}\n\n`;
  const bytes = enc.encode(payload);
  for (const ctrl of subscribers) {
    try { ctrl.enqueue(bytes); } catch { subscribers.delete(ctrl); }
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
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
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
          try { controller.enqueue(enc.encode(": keepalive\n\n")); }
          catch { clearInterval(keepalive); subscribers.delete(controller); }
        }, 12000);
      },
      cancel() {
        if (keepalive) clearInterval(keepalive);
        if (ctrlRef) subscribers.delete(ctrlRef);
      },
    });
    return new Response(stream, {
      headers: { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-cache", "connection": "keep-alive" },
    });
  }

  if (req.method === "GET" && path === "/api/state") return jsonResp(room.getPublicState());

  if (req.method === "GET" && path === "/api/tts-status") {
    const enabled = Boolean(process.env.USER_GEMINI_TTS_KEY || process.env.GEMINI_TTS_KEY);
    return jsonResp({ ok: true, geminiTts: enabled });
  }

  if (req.method === "POST" && path === "/api/tts") {
    // 1. Strict Same-Origin / Referer Check
    const origin = req.headers.get("origin") || "";
    const referer = req.headers.get("referer") || "";
    const host = req.headers.get("host") || "";
    const allowedOrigin =
      (host && (origin.includes(host) || referer.includes(host))) ||
      origin.includes("localhost") ||
      origin.includes("127.0.0.1");
    if (!allowedOrigin) {
      return jsonResp({ ok: false, error: "Forbidden origin" }, 403);
    }

    let body = {};
    try { body = await req.json(); } catch {}

    // 2. Room Session Code Check (only active Host screen knows current roomCode)
    if (!body.roomCode || String(body.roomCode) !== String(room.roomCode)) {
      return jsonResp({ ok: false, error: "Invalid room token" }, 403);
    }

    // 3. Strict Per-Minute Rate Limiter (uncached calls capped at 12/min)
    const cleanCheck = String(body.text || "").trim().slice(0, 90);
    const voiceCheck = body.voice === "Puck" ? "Puck" : "Kore";
    if (!ttsCache.has(`${voiceCheck}:${cleanCheck}`)) {
      const nowMs = Date.now();
      if (nowMs - ttsWindowStart > 60000) {
        ttsWindowStart = nowMs;
        ttsWindowCount = 0;
      }
      if (ttsWindowCount >= TTS_MAX_PER_MINUTE) {
        return jsonResp({ ok: false, error: "Rate limit exceeded" }, 429);
      }
      ttsWindowCount++;
    }

    try {
      const wav = await synthesizeGeminiTaiwanTTS(cleanCheck, voiceCheck);
      if (!wav) return jsonResp({ ok: false, error: "TTS unavailable" }, 503);
      return new Response(wav, {
        status: 200,
        headers: {
          "content-type": "audio/wav",
          "cache-control": "private, max-age=3600",
        },
      });
    } catch (e) {
      return jsonResp({ ok: false, error: String(e) }, 500);
    }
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
      const rolled = room.submitAction(body.playerId, body.routePref, body.skillId, body.targetId);
      broadcast();
      return jsonResp({ ok: Boolean(rolled), rolled: rolled || null });
    }
    if (path === "/api/unfreeze") {
      const ok = room.unfreezePlayer(body.playerId);
      broadcast();
      return jsonResp({ ok });
    }
    if (path === "/api/host/settings") { room.updateSettings(body); broadcast(); return jsonResp({ ok: true }); }
    if (path === "/api/host/bots") {
      const mode = body.mode || "fill";
      if (mode === "fill") room.fillBots(5);
      else if (mode === "clear") room.clearBots();
      else if (mode === "add_red") room.addPlayer("紅隊機器人", "red", null, true);
      else if (mode === "add_blue") room.addPlayer("藍隊機器人", "blue", null, true);
      broadcast();
      return jsonResp({ ok: true });
    }
    if (path === "/api/host/start") { ensureTicker(); room.startMatch(); broadcast(); return jsonResp({ ok: true }); }
    if (path === "/api/host/pause") { room.togglePause(); broadcast(); return jsonResp({ ok: true }); }
    if (path === "/api/host/skip") {
      if (room.phase === "planning") room.resolveTurn();
      else if (room.phase === "resolving") room.startNextRound();
      broadcast();
      return jsonResp({ ok: true });
    }
    if (path === "/api/host/lobby") { room.returnToLobby(); broadcast(); return jsonResp({ ok: true }); }
    if (path === "/api/host/reset") { room.resetSeries(); broadcast(); return jsonResp({ ok: true }); }
    if (path === "/api/host/shuffle") { room.shuffleTeams(); broadcast(); return jsonResp({ ok: true }); }
  }

  return jsonResp({ ok: false, error: "Not found" }, 404);
}
