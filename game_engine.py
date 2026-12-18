import random
import time
import uuid

AVATARS = [
    {"id": "fox", "emoji": "🦊", "name": "陽光狐", "color": "#FF8C42"},
    {"id": "cat", "emoji": "🐱", "name": "橘貓咪", "color": "#FFB703"},
    {"id": "shiba", "emoji": "🐶", "name": "柴柴犬", "color": "#E09F3E"},
    {"id": "panda", "emoji": "🐼", "name": "功夫熊貓", "color": "#64748B"},
    {"id": "bunny", "emoji": "🐰", "name": "跳跳兔", "color": "#FB7185"},
    {"id": "frog", "emoji": "🐸", "name": "大眼蛙", "color": "#22C55E"},
    {"id": "penguin", "emoji": "🐧", "name": "冰企鵝", "color": "#38BDF8"},
    {"id": "bear", "emoji": "🐻", "name": "蜂蜜熊", "color": "#A16207"},
    {"id": "lion", "emoji": "🦁", "name": "小獅王", "color": "#F59E0B"},
    {"id": "hamster", "emoji": "🐹", "name": "圓圓鼠", "color": "#F472B6"},
]

BOT_NAMES = [
    "瑪利歐弟", "路易吉哥", "耀西蛋", "碧姬糖", "庫巴醬",
    "奇諾比奧", "瓦利歐", "星星糖", "蘑菇頭", "無敵星"
]

SKILLS = {
    "turbo": {
        "id": "turbo",
        "name": "超級衝刺",
        "emoji": "🚀",
        "desc": "本回合移動步數 +3！",
        "targetType": "self",
        "tier": "simple",
        "color": "#F59E0B",
    },
    "banana": {
        "id": "banana",
        "name": "香蕉皮陷阱",
        "emoji": "🍌",
        "desc": "在原地留下香蕉皮，敵人踩到滑倒扣15金幣並停步！",
        "targetType": "self",
        "tier": "simple",
        "color": "#EAB308",
    },
    "shield": {
        "id": "shield",
        "name": "無敵護盾",
        "emoji": "🛡️",
        "desc": "本回合擋下敵人陷害並反彈，且免疫陷阱！",
        "targetType": "self",
        "tier": "simple",
        "color": "#06B6D4",
    },
    "bomb": {
        "id": "bomb",
        "name": "隱形炸彈",
        "emoji": "💣",
        "desc": "丟向一名敵人，炸退2格並搶走20金幣！",
        "targetType": "enemy",
        "tier": "chaos",
        "color": "#EF4444",
    },
    "swap": {
        "id": "swap",
        "name": "乾坤大挪移",
        "emoji": "🔀",
        "desc": "與指定敵人瞬間交換位置，搶寶神技！",
        "targetType": "enemy",
        "tier": "chaos",
        "color": "#8B5CF6",
    },
    "freeze": {
        "id": "freeze",
        "name": "極速冰凍",
        "emoji": "🧊",
        "desc": "凍住敵人本回合無法移動，對方手機也會結冰！",
        "targetType": "enemy",
        "tier": "chaos",
        "color": "#38BDF8",
    },
    "magnet": {
        "id": "magnet",
        "name": "磁力搶奪",
        "emoji": "🧲",
        "desc": "從指定敵人身上直接吸走25金幣！",
        "targetType": "enemy",
        "tier": "chaos",
        "color": "#EC4899",
    },
}

# 24-tile isometric board layouts (gx, gy on an 8x8 grid)
# All 3 maps share a clean 24-tile perimeter loop with distinct tile themes & events
LOOP_COORDS = [
    (1, 1), (2, 1), (3, 1), (4, 1), (5, 1), (6, 1), (7, 1),
    (7, 2), (7, 3), (7, 4), (7, 5), (7, 6),
    (7, 7), (6, 7), (5, 7), (4, 7), (3, 7), (2, 7), (1, 7),
    (1, 6), (1, 5), (1, 4), (1, 3), (1, 2),
]

MAPS = {
    "island": {
        "id": "island",
        "name": "陽光黃金島",
        "emoji": "🏝️",
        "bg": "/assets/bg-island.jpg",
        "accent": "#0EA5E9",
        "desc": "金幣滿滿的經典海島棋盤，新手最容易上手！",
        "tileTypes": [
            "start", "coin", "normal", "item", "coin", "boost", "event",
            "coin", "normal", "warp", "coin", "item",
            "bonus", "coin", "event", "normal", "coin", "boost", "item",
            "coin", "normal", "warp", "event", "coin"
        ],
    },
    "lava": {
        "id": "lava",
        "name": "熔岩糖果廠",
        "emoji": "🌋",
        "bg": "/assets/bg-lava.jpg",
        "accent": "#F97316",
        "desc": "超多加速帶、傳送門與隨機事件，戰況瞬間翻盤！",
        "tileTypes": [
            "start", "boost", "event", "item", "coin", "warp", "event",
            "boost", "item", "coin", "event", "warp",
            "bonus", "boost", "item", "event", "coin", "warp", "event",
            "boost", "coin", "item", "event", "coin"
        ],
    },
    "ice": {
        "id": "ice",
        "name": "極地冰雪國",
        "emoji": "❄️",
        "bg": "/assets/bg-ice.jpg",
        "accent": "#38BDF8",
        "desc": "冰晶寶箱與高分金幣格齊聚，搶寶大戰一觸即發！",
        "tileTypes": [
            "start", "coin", "boost", "item", "bonus", "normal", "event",
            "coin", "warp", "item", "coin", "boost",
            "bonus", "coin", "event", "item", "coin", "boost", "warp",
            "coin", "bonus", "item", "event", "coin"
        ],
    },
}


def build_tiles(map_id):
    m = MAPS.get(map_id, MAPS["island"])
    tiles = []
    for i, (gx, gy) in enumerate(LOOP_COORDS):
        tiles.append({
            "id": i,
            "gx": gx,
            "gy": gy,
            "type": m["tileTypes"][i],
        })
    return tiles


class GameRoom:
    def __init__(self):
        self.room_code = str(random.randint(1000, 9999))
        self.phase = "lobby"  # lobby | planning | resolving | round_over | series_over
        self.paused = False
        self.pause_remaining = 0.0

        # Configurable host settings
        self.settings = {
            "mapId": "island",
            "winMode": "party",      # coins | distance | treasures | party
            "maxRounds": 8,          # 5 | 8 | 12
            "turnSeconds": 18,       # 15 | 18 | 25
            "skillTier": "simple",   # simple | chaos
            "bestOf": 3,             # 1 | 3 | 5
        }

        self.series_score = {"red": 0, "blue": 0}
        self.match_number = 1

        # Match runtime state
        self.round = 0
        self.phase_ends_at = 0.0
        self.tiles = build_tiles(self.settings["mapId"])
        self.treasures = []      # list of tile ids with active treasure chests
        self.traps = {}          # tile_id -> {"ownerId", "ownerTeam", "type": "banana"}
        self.players = {}        # player_id -> dict
        self.turn_events = []    # event script for host animation during resolving
        self.last_match_summary = None
        self.state_version = 1

    def get_available_skills(self):
        tier = self.settings["skillTier"]
        if tier == "simple":
            return [s for s in SKILLS.values() if s["tier"] == "simple"]
        return list(SKILLS.values())

    def deal_move_cards(self):
        # 3 tactical move choices per turn: low, mid, high/dice
        c1 = random.choice([1, 2])
        c2 = random.choice([3, 4])
        c3 = random.choice([5, 6, 0])  # 0 means Lucky Dice (1~6)
        cards = [
            {"value": c1, "label": f"走 {c1} 步", "isDice": False},
            {"value": c2, "label": f"走 {c2} 步", "isDice": False},
            {"value": c3, "label": "幸運骰子" if c3 == 0 else f"走 {c3} 步", "isDice": c3 == 0},
        ]
        return cards

    def deal_initial_skills(self):
        pool = self.get_available_skills()
        chosen = random.sample(pool, k=min(2, len(pool)))
        return [s["id"] for s in chosen]

    def grant_random_skill(self, player):
        if len(player["skills"]) >= 3:
            return None
        pool = self.get_available_skills()
        s = random.choice(pool)
        player["skills"].append(s["id"])
        return s

    def add_player(self, name, team=None, avatar_id=None, is_bot=False):
        name = (name or "").strip()[:12] or f"玩家{len(self.players)+1}"
        # Auto-balance team if not specified
        red_cnt = sum(1 for p in self.players.values() if p["team"] == "red")
        blue_cnt = sum(1 for p in self.players.values() if p["team"] == "blue")
        if team not in ("red", "blue"):
            if red_cnt == blue_cnt:
                team = random.choice(["red", "blue"])
            else:
                team = "red" if red_cnt < blue_cnt else "blue"

        used_avatars = {p["avatar"]["id"] for p in self.players.values()}
        avatar = next((a for a in AVATARS if a["id"] == avatar_id), None)
        if not avatar:
            avail = [a for a in AVATARS if a["id"] not in used_avatars] or AVATARS
            avatar = random.choice(avail)

        pid = ("bot_" if is_bot else "p_") + uuid.uuid4().hex[:8]
        self.players[pid] = {
            "id": pid,
            "name": name,
            "team": team,
            "avatar": avatar,
            "isBot": is_bot,
            "pos": 0,
            "coins": 20,
            "treasures": 0,
            "steps": 0,
            "laps": 0,
            "skills": self.deal_initial_skills(),
            "moveCards": self.deal_move_cards(),
            "action": None,         # {"moveIdx": 0, "skillId": None, "targetId": None}
            "ready": False,
            "frozen": False,        # ice overlay on phone!
            "shielded": False,
            "sabotageCount": 0,
            "hitCount": 0,
        }
        self.state_version += 1
        return self.players[pid]

    def update_player_profile(self, pid, name=None, team=None, avatar_id=None):
        p = self.players.get(pid)
        if not p:
            return None
        if name is not None and name.strip():
            p["name"] = name.strip()[:12]
        if team in ("red", "blue") and self.phase == "lobby":
            p["team"] = team
        if avatar_id:
            av = next((a for a in AVATARS if a["id"] == avatar_id), None)
            if av:
                p["avatar"] = av
        self.state_version += 1
        return p

    def remove_player(self, pid):
        if pid in self.players:
            del self.players[pid]
            self.state_version += 1
            return True
        return False

    def fill_bots(self, target_per_team=5):
        used_names = {p["name"] for p in self.players.values()}
        for team in ("red", "blue"):
            cur = sum(1 for p in self.players.values() if p["team"] == team)
            while cur < target_per_team:
                avail_names = [n for n in BOT_NAMES if n not in used_names]
                bname = random.choice(avail_names) if avail_names else f"機器人{cur+1}"
                used_names.add(bname)
                self.add_player(bname, team=team, is_bot=True)
                cur += 1
        self.state_version += 1

    def clear_bots(self):
        for pid in [k for k, v in self.players.items() if v["isBot"]]:
            del self.players[pid]
        self.state_version += 1

    def shuffle_teams(self):
        plist = list(self.players.values())
        random.shuffle(plist)
        start_red = random.choice([True, False])
        for idx, p in enumerate(plist):
            p["team"] = "red" if ((idx % 2 == 0) == start_red) else "blue"
        self.state_version += 1

    def update_settings(self, patch):
        if self.phase not in ("lobby", "round_over", "series_over"):
            return
        for k in ("mapId", "winMode", "maxRounds", "turnSeconds", "skillTier", "bestOf"):
            if k in patch:
                self.settings[k] = patch[k]
        self.settings["maxRounds"] = max(3, min(20, int(self.settings["maxRounds"])))
        self.settings["turnSeconds"] = max(8, min(40, int(self.settings["turnSeconds"])))
        self.settings["bestOf"] = int(self.settings["bestOf"])
        if self.settings["mapId"] not in MAPS:
            self.settings["mapId"] = "island"
        self.tiles = build_tiles(self.settings["mapId"])
        # Refresh lobby player skills to match tier
        for p in self.players.values():
            p["skills"] = self.deal_initial_skills()
        self.state_version += 1

    def reset_series(self):
        self.series_score = {"red": 0, "blue": 0}
        self.match_number = 1
        self.phase = "lobby"
        self.round = 0
        self.paused = False
        self.last_match_summary = None
        self.state_version += 1

    def return_to_lobby(self):
        self.phase = "lobby"
        self.round = 0
        self.paused = False
        self.state_version += 1

    def start_match(self):
        # Ensure at least 1 player per team (auto-add 1 bot if empty)
        if not self.players:
            self.fill_bots(3)
        else:
            if not any(p["team"] == "red" for p in self.players.values()):
                self.add_player("紅隊小幫手", team="red", is_bot=True)
            if not any(p["team"] == "blue" for p in self.players.values()):
                self.add_player("藍隊小幫手", team="blue", is_bot=True)

        self.tiles = build_tiles(self.settings["mapId"])
        self.round = 0
        self.paused = False
        self.traps = {}
        self.treasures = []
        self.turn_events = []
        self.last_match_summary = None

        for p in self.players.values():
            p["pos"] = 0
            p["coins"] = 20
            p["treasures"] = 0
            p["steps"] = 0
            p["laps"] = 0
            p["skills"] = self.deal_initial_skills()
            p["action"] = None
            p["ready"] = False
            p["frozen"] = False
            p["shielded"] = False
            p["sabotageCount"] = 0
            p["hitCount"] = 0

        self.spawn_treasures(2)
        self.start_next_round()

    def spawn_treasures(self, desired_count=2):
        occupied = set(self.treasures)
        player_pos = {p["pos"] for p in self.players.values()}
        candidates = [
            t["id"] for t in self.tiles
            if t["id"] != 0 and t["id"] not in occupied and t["id"] not in player_pos
        ]
        while len(self.treasures) < desired_count and candidates:
            pick = random.choice(candidates)
            candidates.remove(pick)
            self.treasures.append(pick)

    def is_fever_time(self):
        return self.round >= max(2, self.settings["maxRounds"] - 1)

    def start_next_round(self):
        self.round += 1
        if self.round > self.settings["maxRounds"]:
            self.finish_match()
            return

        self.phase = "planning"
        self.paused = False
        self.phase_ends_at = time.time() + self.settings["turnSeconds"]
        self.turn_events = []

        # Fever time puts 3 treasures on the board!
        self.spawn_treasures(3 if self.is_fever_time() else 2)

        for p in self.players.values():
            p["moveCards"] = self.deal_move_cards()
            p["action"] = None
            p["ready"] = False
            p["shielded"] = False
            # Give a free skill every 2 rounds if empty so everyone can sabotage!
            if len(p["skills"]) == 0:
                self.grant_random_skill(p)

        self.state_version += 1

    def toggle_pause(self):
        if self.phase not in ("planning", "resolving"):
            return
        now = time.time()
        if not self.paused:
            self.paused = True
            self.pause_remaining = max(0.0, self.phase_ends_at - now)
        else:
            self.paused = False
            self.phase_ends_at = now + self.pause_remaining
        self.state_version += 1

    def submit_action(self, pid, move_idx=0, skill_id=None, target_id=None):
        if self.phase != "planning":
            return False
        p = self.players.get(pid)
        if not p:
            return False
        move_idx = max(0, min(len(p["moveCards"]) - 1, int(move_idx)))
        if skill_id and skill_id not in p["skills"]:
            skill_id = None
        if skill_id:
            sk = SKILLS.get(skill_id)
            if sk and sk["targetType"] == "enemy":
                if target_id not in self.players or self.players[target_id]["team"] == p["team"]:
                    enemies = [e["id"] for e in self.players.values() if e["team"] != p["team"]]
                    target_id = random.choice(enemies) if enemies else None
            else:
                target_id = pid
        p["action"] = {
            "moveIdx": move_idx,
            "skillId": skill_id,
            "targetId": target_id,
        }
        p["ready"] = True
        self.state_version += 1

        # If all human players are ready, resolve immediately!
        humans = [pl for pl in self.players.values() if not pl["isBot"]]
        if humans and all(pl["ready"] for pl in humans):
            self.resolve_turn()
        return True

    def unfreeze_player(self, pid):
        p = self.players.get(pid)
        if p and p["frozen"]:
            p["frozen"] = False
            self.state_version += 1
            return True
        return False

    def choose_bot_action(self, bot):
        # Smart bot: pick move card that lands on a treasure or coin tile if possible
        best_idx = 0
        best_score = -999
        board_len = len(self.tiles)
        for i, card in enumerate(bot["moveCards"]):
            val = card["value"] if not card["isDice"] else 3
            dest = (bot["pos"] + val) % board_len
            sc = val * 2
            if dest in self.treasures:
                sc += 100
            if self.tiles[dest]["type"] in ("coin", "bonus", "boost"):
                sc += 20
            if dest in self.traps and self.traps[dest]["ownerTeam"] != bot["team"]:
                sc -= 40
            if sc > best_score:
                best_score = sc
                best_idx = i

        # 65% chance bot uses a skill if it has one
        skill_id = None
        target_id = None
        if bot["skills"] and random.random() < 0.65:
            skill_id = random.choice(bot["skills"])
            sk = SKILLS[skill_id]
            if sk["targetType"] == "enemy":
                enemies = [e for e in self.players.values() if e["team"] != bot["team"]]
                if enemies:
                    # Target richest/leading enemy
                    enemies.sort(key=lambda e: e["treasures"] * 30 + e["coins"], reverse=True)
                    target_id = enemies[0]["id"]
            else:
                target_id = bot["id"]

        bot["action"] = {"moveIdx": best_idx, "skillId": skill_id, "targetId": target_id}
        bot["ready"] = True

    def resolve_turn(self):
        if self.phase != "planning":
            return
        self.phase = "resolving"
        board_len = len(self.tiles)
        mult = 2 if self.is_fever_time() else 1
        events = []

        # Fill missing actions (bots + AFK humans)
        for p in self.players.values():
            if not p["action"]:
                if p["isBot"]:
                    self.choose_bot_action(p)
                else:
                    p["action"] = {"moveIdx": 0, "skillId": None, "targetId": None}
                    p["ready"] = True

        # Snapshot turn order (randomized for fairness)
        order = list(self.players.values())
        random.shuffle(order)

        # 1. Shields first
        for p in order:
            act = p["action"]
            if act["skillId"] == "shield" and "shield" in p["skills"]:
                p["skills"].remove("shield")
                p["shielded"] = True
                events.append({
                    "type": "shield",
                    "actorId": p["id"],
                    "text": f"🛡️ {p['name']} 開啟了【無敵護盾】！",
                })

        # 2. Sabotage & Self Skills
        turbo_bonus = {}
        frozen_this_turn = set()
        for p in order:
            act = p["action"]
            sid = act["skillId"]
            if not sid or sid == "shield" or sid not in p["skills"]:
                continue
            p["skills"].remove(sid)
            tid = act["targetId"]
            target = self.players.get(tid) if tid else None

            if sid == "turbo":
                turbo_bonus[p["id"]] = 3
                events.append({
                    "type": "turbo",
                    "actorId": p["id"],
                    "text": f"🚀 {p['name']} 啟動【超級衝刺】步數 +3！",
                })
            elif sid == "banana":
                self.traps[p["pos"]] = {
                    "ownerId": p["id"],
                    "ownerTeam": p["team"],
                    "type": "banana",
                }
                events.append({
                    "type": "trap_place",
                    "actorId": p["id"],
                    "tileId": p["pos"],
                    "text": f"🍌 {p['name']} 在格子上偷放了【香蕉皮】！",
                })
            elif target and target["id"] != p["id"]:
                # Check if target has shield -> REFLECT!
                if target["shielded"]:
                    events.append({
                        "type": "reflect",
                        "actorId": p["id"],
                        "targetId": target["id"],
                        "skillId": sid,
                        "text": f"🛡️ {target['name']} 的護盾完美擋下 {p['name']} 的【{SKILLS[sid]['name']}】！",
                    })
                    continue

                p["sabotageCount"] += 1
                target["hitCount"] += 1

                if sid == "bomb":
                    steal = min(target["coins"], 20)
                    target["coins"] -= steal
                    p["coins"] += steal
                    old_pos = target["pos"]
                    target["pos"] = (target["pos"] - 2) % board_len
                    events.append({
                        "type": "bomb",
                        "actorId": p["id"],
                        "targetId": target["id"],
                        "fromTile": old_pos,
                        "toTile": target["pos"],
                        "amount": steal,
                        "text": f"💣 {p['name']} 用炸彈把 {target['name']} 轟退2格並搶走 {steal} 金幣！",
                    })
                elif sid == "swap":
                    p_old, t_old = p["pos"], target["pos"]
                    p["pos"], target["pos"] = t_old, p_old
                    events.append({
                        "type": "swap",
                        "actorId": p["id"],
                        "targetId": target["id"],
                        "actorTo": p["pos"],
                        "targetTo": target["pos"],
                        "text": f"🔀 {p['name']} 發動【乾坤大挪移】跟 {target['name']} 交換位置！",
                    })
                elif sid == "freeze":
                    frozen_this_turn.add(target["id"])
                    target["frozen"] = True
                    events.append({
                        "type": "freeze",
                        "actorId": p["id"],
                        "targetId": target["id"],
                        "text": f"🧊 {p['name']} 冰凍了 {target['name']}！快狂點手機敲冰塊！",
                    })
                elif sid == "magnet":
                    steal = min(target["coins"], 25)
                    target["coins"] -= steal
                    p["coins"] += steal
                    events.append({
                        "type": "magnet",
                        "actorId": p["id"],
                        "targetId": target["id"],
                        "amount": steal,
                        "text": f"🧲 {p['name']} 用磁鐵從 {target['name']} 身上吸走 {steal} 金幣！",
                    })

        # 3. Movement Phase
        for p in order:
            if p["id"] in frozen_this_turn:
                events.append({
                    "type": "frozen_skip",
                    "actorId": p["id"],
                    "text": f"🥶 {p['name']} 被凍成冰棒，這回合原地發抖！",
                })
                continue

            # Clear old freeze if they didn't tap it off
            p["frozen"] = False

            act = p["action"]
            card = p["moveCards"][act["moveIdx"]]
            base_steps = random.randint(1, 6) if card["isDice"] else card["value"]
            total_steps = base_steps + turbo_bonus.get(p["id"], 0)
            path = []
            start_pos = p["pos"]
            hit_trap = False

            for s in range(total_steps):
                nxt = (p["pos"] + 1) % board_len
                p["pos"] = nxt
                p["steps"] += 1
                path.append(nxt)

                # Passed start -> Lap Bonus!
                if nxt == 0:
                    p["laps"] += 1
                    lap_coins = 25 * mult
                    p["coins"] += lap_coins
                    events.append({
                        "type": "lap",
                        "actorId": p["id"],
                        "tileId": 0,
                        "amount": lap_coins,
                        "text": f"🏁 {p['name']} 跑完第 {p['laps']} 圈！獲得 {lap_coins} 金幣獎勵！",
                    })

                # Check Treasure Chest while passing/landing!
                if nxt in self.treasures:
                    self.treasures.remove(nxt)
                    p["treasures"] += 1
                    t_coins = 20 * mult
                    p["coins"] += t_coins
                    events.append({
                        "type": "treasure",
                        "actorId": p["id"],
                        "tileId": nxt,
                        "amount": t_coins,
                        "text": f"🎁 {p['name']} 搶到超級寶箱！寶箱 +1、金幣 +{t_coins}！",
                    })
                    self.spawn_treasures(3 if self.is_fever_time() else 2)

                # Check enemy trap
                if nxt in self.traps and self.traps[nxt]["ownerTeam"] != p["team"]:
                    trap = self.traps.pop(nxt)
                    if p["shielded"]:
                        events.append({
                            "type": "trap_block",
                            "actorId": p["id"],
                            "tileId": nxt,
                            "text": f"🛡️ {p['name']} 靠護盾直接碾過香蕉皮！",
                        })
                    else:
                        loss = min(p["coins"], 15)
                        p["coins"] -= loss
                        p["hitCount"] += 1
                        owner = self.players.get(trap["ownerId"])
                        if owner:
                            owner["sabotageCount"] += 1
                        events.append({
                            "type": "trap_hit",
                            "actorId": p["id"],
                            "tileId": nxt,
                            "amount": loss,
                            "text": f"🍌 哎呀！{p['name']} 踩到香蕉皮滑倒，噴掉 {loss} 金幣！",
                        })
                        hit_trap = True
                        break

            events.append({
                "type": "move",
                "actorId": p["id"],
                "fromTile": start_pos,
                "path": path,
                "steps": len(path),
                "isDice": card["isDice"],
                "text": f"🐾 {p['name']} 前進了 {len(path)} 格！",
            })

            if not hit_trap:
                tile = self.tiles[p["pos"]]
                ttype = tile["type"]
                if ttype == "coin":
                    gain = 15 * mult
                    p["coins"] += gain
                    events.append({
                        "type": "tile_coin",
                        "actorId": p["id"],
                        "tileId": p["pos"],
                        "amount": gain,
                        "text": f"🪙 {p['name']} 踩到金幣格，+{gain} 金幣！",
                    })
                elif ttype == "bonus":
                    gain = 30 * mult
                    p["coins"] += gain
                    events.append({
                        "type": "tile_bonus",
                        "actorId": p["id"],
                        "tileId": p["pos"],
                        "amount": gain,
                        "text": f"🌟 {p['name']} 踩中黃金大獎格，+{gain} 金幣！",
                    })
                elif ttype == "item":
                    sk = self.grant_random_skill(p)
                    if sk:
                        events.append({
                            "type": "tile_item",
                            "actorId": p["id"],
                            "tileId": p["pos"],
                            "text": f"🎴 {p['name']} 抽到了道具卡【{sk['emoji']}{sk['name']}】！",
                        })
                elif ttype == "boost":
                    extra = 2
                    p["pos"] = (p["pos"] + extra) % board_len
                    p["steps"] += extra
                    events.append({
                        "type": "tile_boost",
                        "actorId": p["id"],
                        "toTile": p["pos"],
                        "text": f"⚡ {p['name']} 踩上加速帶，再衝刺 +2 格！",
                    })
                elif ttype == "warp":
                    dest = (p["pos"] + 12) % board_len
                    p["pos"] = dest
                    events.append({
                        "type": "tile_warp",
                        "actorId": p["id"],
                        "toTile": dest,
                        "text": f"🌀 {p['name']} 掉進傳送門，瞬移到棋盤對面！",
                    })
                elif ttype == "event":
                    roll = random.choice(["rain", "gift", "slip"])
                    if roll == "rain":
                        gain = 20 * mult
                        p["coins"] += gain
                        events.append({
                            "type": "event_good",
                            "actorId": p["id"],
                            "tileId": p["pos"],
                            "amount": gain,
                            "text": f"🎉 隨機事件！天降金幣雨，{p['name']} 撿到 {gain} 金幣！",
                        })
                    elif roll == "gift":
                        sk = self.grant_random_skill(p)
                        msg = f"🎁 隨機事件！{p['name']} 撿到神秘道具【{sk['name']}】！" if sk else f"🎁 隨機事件！{p['name']} 獲得 15 金幣！"
                        if not sk:
                            p["coins"] += 15
                        events.append({
                            "type": "event_good",
                            "actorId": p["id"],
                            "tileId": p["pos"],
                            "text": msg,
                        })
                    else:
                        loss = min(p["coins"], 10)
                        p["coins"] -= loss
                        events.append({
                            "type": "event_bad",
                            "actorId": p["id"],
                            "tileId": p["pos"],
                            "amount": loss,
                            "text": f"🦀 隨機事件！小螃蟹夾走 {p['name']} {loss} 金幣！",
                        })

        self.turn_events = events
        juicy_cnt = sum(1 for e in events if e["type"] != "move")
        resolve_dur = min(14.0, max(8.5, 4.0 + juicy_cnt * 1.25))
        self.phase_ends_at = time.time() + resolve_dur
        self.state_version += 1

    def compute_team_scores(self):
        mode = self.settings["winMode"]
        stats = {
            "red": {"coins": 0, "treasures": 0, "steps": 0, "laps": 0, "score": 0},
            "blue": {"coins": 0, "treasures": 0, "steps": 0, "laps": 0, "score": 0},
        }
        for p in self.players.values():
            t = stats[p["team"]]
            t["coins"] += p["coins"]
            t["treasures"] += p["treasures"]
            t["steps"] += p["steps"]
            t["laps"] += p["laps"]

        for team in ("red", "blue"):
            t = stats[team]
            if mode == "coins":
                t["score"] = t["coins"]
            elif mode == "distance":
                t["score"] = t["steps"]
            elif mode == "treasures":
                t["score"] = t["treasures"]
            else:
                t["score"] = t["treasures"] * 30 + t["coins"] + t["laps"] * 20
        return stats

    def finish_match(self):
        stats = self.compute_team_scores()
        if stats["red"]["score"] > stats["blue"]["score"]:
            winner = "red"
        elif stats["blue"]["score"] > stats["red"]["score"]:
            winner = "blue"
        else:
            # Tiebreaker by total coins
            winner = "red" if stats["red"]["coins"] >= stats["blue"]["coins"] else "blue"

        self.series_score[winner] += 1
        needed = (self.settings["bestOf"] // 2) + 1
        series_winner = None
        if self.series_score["red"] >= needed:
            series_winner = "red"
        elif self.series_score["blue"] >= needed:
            series_winner = "blue"

        plist = list(self.players.values())
        awards = []
        if plist:
            mvp = max(plist, key=lambda p: p["treasures"] * 30 + p["coins"] + p["laps"] * 20)
            awards.append({"title": "👑 本局 MVP", "player": mvp["name"], "avatar": mvp["avatar"]["emoji"], "team": mvp["team"], "detail": f"{mvp['treasures']} 寶箱 · {mvp['coins']} 金幣"})
            saboteur = max(plist, key=lambda p: p["sabotageCount"])
            if saboteur["sabotageCount"] > 0:
                awards.append({"title": "😈 最會陰人王", "player": saboteur["name"], "avatar": saboteur["avatar"]["emoji"], "team": saboteur["team"], "detail": f"成功陷害 {saboteur['sabotageCount']} 次"})
            victim = max(plist, key=lambda p: p["hitCount"])
            if victim["hitCount"] > 0:
                awards.append({"title": "💥 人形避雷針", "player": victim["name"], "avatar": victim["avatar"]["emoji"], "team": victim["team"], "detail": f"被炸/踩雷 {victim['hitCount']} 次"})
            runner = max(plist, key=lambda p: p["steps"])
            awards.append({"title": "🏃 陽光飛毛腿", "player": runner["name"], "avatar": runner["avatar"]["emoji"], "team": runner["team"], "detail": f"狂奔 {runner['steps']} 格"})

        self.last_match_summary = {
            "matchNumber": self.match_number,
            "winner": winner,
            "seriesWinner": series_winner,
            "stats": stats,
            "awards": awards,
        }
        self.match_number += 1
        self.phase = "series_over" if series_winner else "round_over"
        self.state_version += 1

    def tick(self):
        if self.paused:
            return False
        now = time.time()
        if self.phase == "planning" and now >= self.phase_ends_at:
            self.resolve_turn()
            return True
        elif self.phase == "resolving" and now >= self.phase_ends_at:
            self.start_next_round()
            return True
        return False

    def get_public_state(self):
        now = time.time()
        time_left = self.pause_remaining if self.paused else max(0.0, self.phase_ends_at - now)
        return {
            "version": self.state_version,
            "roomCode": self.room_code,
            "phase": self.phase,
            "paused": self.paused,
            "timeLeft": round(time_left, 1),
            "round": self.round,
            "fever": self.is_fever_time() if self.round > 0 else False,
            "settings": self.settings,
            "seriesScore": self.series_score,
            "matchNumber": self.match_number,
            "map": MAPS[self.settings["mapId"]],
            "tiles": self.tiles,
            "treasures": self.treasures,
            "traps": [
                {"tileId": tid, "ownerTeam": v["ownerTeam"], "type": v["type"]}
                for tid, v in self.traps.items()
            ],
            "players": list(self.players.values()),
            "teamStats": self.compute_team_scores(),
            "turnEvents": self.turn_events,
            "lastMatchSummary": self.last_match_summary,
            "skillsCatalog": SKILLS,
            "avatarsCatalog": AVATARS,
            "mapsCatalog": [
                {"id": m["id"], "name": m["name"], "emoji": m["emoji"], "desc": m["desc"], "accent": m["accent"]}
                for m in MAPS.values()
            ],
        }
