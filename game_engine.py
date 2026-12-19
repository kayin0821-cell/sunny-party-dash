import math
import random
import time
import uuid

AVATARS = [
    {"id": "fox", "emoji": "🦊", "img": "/assets/chars/fox.jpg", "name": "陽光狐", "color": "#FF8C42"},
    {"id": "cat", "emoji": "🐱", "img": "/assets/chars/cat.jpg", "name": "皇冠貓", "color": "#FFB703"},
    {"id": "shiba", "emoji": "🐶", "img": "/assets/chars/shiba.jpg", "name": "元氣柴", "color": "#E09F3E"},
    {"id": "panda", "emoji": "🐼", "img": "/assets/chars/panda.jpg", "name": "功夫熊貓", "color": "#64748B"},
    {"id": "bunny", "emoji": "🐰", "img": "/assets/chars/bunny.jpg", "name": "星星兔", "color": "#FB7185"},
    {"id": "frog", "emoji": "🐸", "img": "/assets/chars/frog.jpg", "name": "飛行蛙", "color": "#22C55E"},
    {"id": "penguin", "emoji": "🐧", "img": "/assets/chars/penguin.jpg", "name": "圍巾企鵝", "color": "#38BDF8"},
    {"id": "bear", "emoji": "🐻", "img": "/assets/chars/bear.jpg", "name": "船長熊", "color": "#A16207"},
    {"id": "lion", "emoji": "🦁", "img": "/assets/chars/lion.jpg", "name": "小獅王", "color": "#F59E0B"},
    {"id": "hamster", "emoji": "🐹", "img": "/assets/chars/hamster.jpg", "name": "抱星鼠", "color": "#F472B6"},
]

BOT_NAMES = [
    "瑪利歐弟", "路易吉哥", "耀西蛋", "碧姬糖", "庫巴醬",
    "奇諾比奧", "瓦利歐", "星星糖", "蘑菇頭", "無敵星"
]

SKILLS = {
    "turbo": {"id": "turbo", "name": "超級衝刺", "emoji": "🚀", "desc": "本回合骰子點數額外 +3 步！", "targetType": "self", "tier": "simple", "color": "#F59E0B"},
    "banana": {"id": "banana", "name": "香蕉皮陷阱", "emoji": "🍌", "desc": "在腳下埋香蕉皮，敵人經過滑倒停步並噴 15 金幣！", "targetType": "self", "tier": "simple", "color": "#EAB308"},
    "shield": {"id": "shield", "name": "無敵護盾", "emoji": "🛡️", "desc": "擋下本回合所有陷害與踩扁，還能碾過香蕉皮！", "targetType": "self", "tier": "simple", "color": "#06B6D4"},
    "bomb": {"id": "bomb", "name": "巨型炸彈", "emoji": "💣", "desc": "轟飛指定敵人退後 2 格，並搶走 20 金幣！", "targetType": "enemy", "tier": "chaos", "color": "#EF4444"},
    "swap": {"id": "swap", "name": "乾坤大挪移", "emoji": "🔀", "desc": "與指定敵人瞬間互換位置，搶寶箱神技！", "targetType": "enemy", "tier": "chaos", "color": "#8B5CF6"},
    "freeze": {"id": "freeze", "name": "極速冰凍", "emoji": "🧊", "desc": "把敵人凍成冰磚本回合禁足，對方手機也會結冰！", "targetType": "enemy", "tier": "chaos", "color": "#38BDF8"},
    "magnet": {"id": "magnet", "name": "磁力搶奪", "emoji": "🧲", "desc": "直接從指定敵人口袋吸走 25 金幣！", "targetType": "enemy", "tier": "chaos", "color": "#EC4899"},
}


def create_island_graph():
    nodes = []
    for i in range(28):
        ang = math.pi + (i / 28.0) * math.pi * 2.0
        wobble = 1.0 + 0.05 * math.sin(i * 1.6)
        wx = round(math.cos(ang) * 0.88 * wobble, 3)
        wy = round(math.sin(ang) * 0.74 * wobble, 3)
        nxt = [(i + 1) % 28]
        fork_label = None
        if i == 7:
            nxt.append(28)
            fork_label = "東灣吊橋捷徑"
        elif i == 20:
            nxt.append(32)
            fork_label = "祭壇奪寶捷徑"
        nodes.append({
            "id": i, "wx": wx, "wy": wy, "next": nxt, "prev": (i + 27) % 28,
            "zone": "main", "isFork": len(nxt) > 1, "forkLabel": fork_label,
        })

    east_pts = [(0.21, -0.44), (0.28, -0.14), (0.29, 0.17), (0.23, 0.46)]
    for idx, (wx, wy) in enumerate(east_pts):
        nid = 28 + idx
        nodes.append({
            "id": nid, "wx": wx, "wy": wy, "next": [17 if idx == 3 else nid + 1],
            "prev": 7 if idx == 0 else nid - 1, "zone": "bridge", "isFork": False, "forkLabel": None,
        })

    west_pts = [(-0.35, 0.44), (-0.30, 0.14), (-0.31, -0.17), (-0.39, -0.45)]
    for idx, (wx, wy) in enumerate(west_pts):
        nid = 32 + idx
        nodes.append({
            "id": nid, "wx": wx, "wy": wy, "next": [4 if idx == 3 else nid + 1],
            "prev": 20 if idx == 0 else nid - 1, "zone": "shrine", "isFork": False, "forkLabel": None,
        })
    return nodes


BASE_GRAPH = create_island_graph()

MAPS = {
    "island": {
        "id": "island", "name": "陽光黃金島", "emoji": "🏝️", "bg": "/assets/bg-island.jpg",
        "accent": "#0EA5E9", "theme": "island", "desc": "36格雙吊橋海島棋盤，抄跨海木橋搶寶箱超刺激！",
        "tileTypes": [
            "start", "coin", "normal", "item", "coin", "boost", "event", "fork",
            "coin", "normal", "item", "coin", "warp", "coin", "bonus", "item",
            "coin", "normal", "boost", "event", "fork", "coin", "item", "normal",
            "coin", "event", "boost", "coin",
            "item", "bonus", "coin", "boost",
            "coin", "bonus", "item", "event",
        ],
    },
    "lava": {
        "id": "lava", "name": "熔岩糖果廠", "emoji": "🌋", "bg": "/assets/bg-lava.jpg",
        "accent": "#F97316", "theme": "lava", "desc": "雙鐵橋火山工廠！超多加速帶、傳送陣與高倍金幣！",
        "tileTypes": [
            "start", "boost", "event", "item", "coin", "warp", "item", "fork",
            "boost", "coin", "event", "item", "bonus", "boost", "event", "warp",
            "coin", "item", "boost", "coin", "fork", "event", "item", "boost",
            "coin", "warp", "event", "coin",
            "boost", "bonus", "event", "item",
            "item", "bonus", "warp", "boost",
        ],
    },
    "ice": {
        "id": "ice", "name": "極地冰雪國", "emoji": "❄️", "bg": "/assets/bg-ice.jpg",
        "accent": "#38BDF8", "theme": "ice", "desc": "冰晶雙滑道雪島，滿滿寶箱與大獎格等你來踩扁對手！",
        "tileTypes": [
            "start", "coin", "boost", "item", "bonus", "normal", "event", "fork",
            "coin", "item", "warp", "coin", "boost", "bonus", "coin", "item",
            "event", "coin", "boost", "item", "fork", "coin", "bonus", "event",
            "item", "coin", "warp", "coin",
            "coin", "bonus", "item", "bonus",
            "boost", "bonus", "coin", "item",
        ],
    },
}


def build_tiles(map_id):
    m = MAPS.get(map_id, MAPS["island"])
    return [{**node, "type": m["tileTypes"][i]} for i, node in enumerate(BASE_GRAPH)]


class GameRoom:
    def __init__(self):
        self.room_code = str(random.randint(1000, 9999))
        self.phase = "lobby"
        self.paused = False
        self.pause_remaining = 0.0
        self.settings = {
            "mapId": "island", "winMode": "party", "maxRounds": 8,
            "turnSeconds": 15, "skillTier": "simple", "bestOf": 3,
        }
        self.series_score = {"red": 0, "blue": 0}
        self.match_number = 1
        self.round = 0
        self.phase_ends_at = 0.0
        self.tiles = build_tiles(self.settings["mapId"])
        self.treasures = []
        self.traps = {}
        self.players = {}
        self.turn_events = []
        self.wanted_player_id = None
        self.active_party_banner = None
        self.last_match_summary = None
        self.state_version = 1

    def get_available_skills(self):
        if self.settings["skillTier"] == "simple":
            return [s for s in SKILLS.values() if s["tier"] == "simple"]
        return list(SKILLS.values())

    def deal_initial_skills(self):
        pool = self.get_available_skills()
        return [s["id"] for s in random.sample(pool, k=min(2, len(pool)))]

    def grant_random_skill(self, player):
        if len(player["skills"]) >= 3:
            return None
        s = random.choice(self.get_available_skills())
        player["skills"].append(s["id"])
        return s

    def add_player(self, name, team=None, avatar_id=None, is_bot=False):
        name = (name or "").strip()[:12] or f"玩家{len(self.players)+1}"
        red_cnt = sum(1 for p in self.players.values() if p["team"] == "red")
        blue_cnt = sum(1 for p in self.players.values() if p["team"] == "blue")
        if team not in ("red", "blue"):
            team = random.choice(["red", "blue"]) if red_cnt == blue_cnt else ("red" if red_cnt < blue_cnt else "blue")

        used_avatars = {p["avatar"]["id"] for p in self.players.values()}
        avatar = next((a for a in AVATARS if a["id"] == avatar_id), None)
        if not avatar:
            avail = [a for a in AVATARS if a["id"] not in used_avatars] or AVATARS
            avatar = random.choice(avail)

        pid = ("bot_" if is_bot else "p_") + uuid.uuid4().hex[:8]
        self.players[pid] = {
            "id": pid, "name": name, "team": team, "avatar": avatar, "isBot": is_bot,
            "pos": 0, "turnStartPos": 0, "coins": 20, "treasures": 0, "steps": 0, "laps": 0,
            "skills": self.deal_initial_skills(), "routePref": "shortcut",
            "action": None, "ready": False, "frozen": False, "shielded": False,
            "sabotageCount": 0, "hitCount": 0, "stompCount": 0,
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
                avail = [n for n in BOT_NAMES if n not in used_names]
                bname = random.choice(avail) if avail else f"機器人{cur+1}"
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
        for p in self.players.values():
            p["skills"] = self.deal_initial_skills()
        self.state_version += 1

    def reset_series(self):
        self.series_score = {"red": 0, "blue": 0}
        self.match_number = 1
        self.phase = "lobby"
        self.round = 0
        self.paused = False
        self.wanted_player_id = None
        self.active_party_banner = None
        self.last_match_summary = None
        self.state_version += 1

    def return_to_lobby(self):
        self.phase = "lobby"
        self.round = 0
        self.paused = False
        self.state_version += 1

    def is_fever_time(self):
        return self.round >= max(2, self.settings["maxRounds"] - 1)

    def spawn_treasures(self, desired_count=3):
        occupied = set(self.treasures)
        player_pos = {p["pos"] for p in self.players.values()}
        bridge_cands = [t["id"] for t in self.tiles if t["zone"] != "main" and t["id"] not in occupied and t["id"] not in player_pos]
        main_cands = [t["id"] for t in self.tiles if t["id"] != 0 and t["zone"] == "main" and t["id"] not in occupied and t["id"] not in player_pos]
        while len(self.treasures) < desired_count and (bridge_cands or main_cands):
            use_bridge = bool(bridge_cands) and (random.random() < 0.55 or not main_cands)
            pool = bridge_cands if use_bridge else main_cands
            pick_id = random.choice(pool)
            pool.remove(pick_id)
            self.treasures.append(pick_id)

    def start_match(self):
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
        self.wanted_player_id = None
        self.active_party_banner = None
        self.last_match_summary = None
        for p in self.players.values():
            p.update({
                "pos": 0, "turnStartPos": 0, "coins": 20, "treasures": 0, "steps": 0, "laps": 0,
                "skills": self.deal_initial_skills(), "routePref": "shortcut",
                "action": None, "ready": False, "frozen": False, "shielded": False,
                "sabotageCount": 0, "hitCount": 0, "stompCount": 0,
            })
        self.spawn_treasures(3)
        self.start_next_round()

    def start_next_round(self):
        self.round += 1
        if self.round > self.settings["maxRounds"]:
            self.finish_match()
            return
        self.phase = "planning"
        self.paused = False
        self.phase_ends_at = time.time() + self.settings["turnSeconds"]
        self.turn_events = []
        self.active_party_banner = None

        if self.round in (3, 6):
            sorted_p = sorted(self.players.values(), key=lambda x: x["treasures"] * 30 + x["coins"], reverse=True)
            if sorted_p:
                self.wanted_player_id = sorted_p[0]["id"]
                self.active_party_banner = f"🎯 頭號通緝令！本回合炸到或踩扁【{sorted_p[0]['name']}】賞金雙倍！"
        elif self.round == 4:
            self.wanted_player_id = None
            self.spawn_treasures(5)
            self.active_party_banner = "🌠 流星寶箱大空投！吊橋捷徑出現大量超級寶箱！"
        else:
            self.wanted_player_id = None

        self.spawn_treasures(4 if self.is_fever_time() else 3)
        if self.is_fever_time() and not self.active_party_banner:
            self.active_party_banner = "🔥 FEVER TIME 狂熱最後衝刺！所有金幣＆寶箱獎勵 ×2！"

        for p in self.players.values():
            p["turnStartPos"] = p["pos"]
            p["action"] = None
            p["ready"] = False
            p["shielded"] = False
            if not p["skills"]:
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

    def submit_action(self, pid, route_pref="shortcut", skill_id=None, target_id=None):
        if self.phase != "planning":
            return False
        p = self.players.get(pid)
        if not p:
            return False
        p["routePref"] = "main" if route_pref == "main" else "shortcut"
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
        rolled = random.randint(1, 6)
        p["action"] = {"rolled": rolled, "routePref": p["routePref"], "skillId": skill_id, "targetId": target_id}
        p["ready"] = True
        self.state_version += 1

        humans = [pl for pl in self.players.values() if not pl["isBot"]]
        if humans and all(pl["ready"] for pl in humans):
            self.resolve_turn()
        return rolled

    def unfreeze_player(self, pid):
        p = self.players.get(pid)
        if p and p["frozen"]:
            p["frozen"] = False
            self.state_version += 1
            return True
        return False

    def choose_bot_action(self, bot):
        skill_id = None
        target_id = None
        if bot["skills"] and random.random() < 0.65:
            skill_id = random.choice(bot["skills"])
            if SKILLS[skill_id]["targetType"] == "enemy":
                enemies = [e for e in self.players.values() if e["team"] != bot["team"]]
                if enemies:
                    enemies.sort(key=lambda e: (100 if e["id"] == self.wanted_player_id else 0) + e["treasures"] * 30 + e["coins"], reverse=True)
                    target_id = enemies[0]["id"]
            else:
                target_id = bot["id"]
        rpref = "shortcut" if random.random() < 0.7 else "main"
        bot["routePref"] = rpref
        bot["action"] = {"rolled": random.randint(1, 6), "routePref": rpref, "skillId": skill_id, "targetId": target_id}
        bot["ready"] = True

    def step_next_tile(self, cur_id, route_pref):
        node = self.tiles[cur_id]
        if len(node["next"]) > 1 and route_pref == "shortcut":
            return node["next"][1]
        return node["next"][0]

    def step_prev_tile(self, cur_id, steps_back=2):
        cur = cur_id
        for _ in range(steps_back):
            cur = self.tiles[cur]["prev"]
        return cur

    def resolve_turn(self):
        if self.phase != "planning":
            return
        self.phase = "resolving"
        mult = 2 if self.is_fever_time() else 1
        events = []

        for p in self.players.values():
            p["turnStartPos"] = p["pos"]
            if not p["action"]:
                if p["isBot"]:
                    self.choose_bot_action(p)
                else:
                    p["action"] = {"rolled": random.randint(1, 6), "routePref": p["routePref"], "skillId": None, "targetId": None}
                    p["ready"] = True

        order = list(self.players.values())
        random.shuffle(order)

        for p in order:
            if p["action"]["skillId"] == "shield" and "shield" in p["skills"]:
                p["skills"].remove("shield")
                p["shielded"] = True
                events.append({"type": "shield", "actorId": p["id"], "focusTile": p["pos"], "durationMs": 1050, "text": f"🛡️ {p['name']} 開啟【無敵護盾】！"})

        turbo_bonus = {}
        frozen_now = set()
        for p in order:
            sid = p["action"]["skillId"]
            if not sid or sid == "shield" or sid not in p["skills"]:
                continue
            p["skills"].remove(sid)
            tid = p["action"]["targetId"]
            target = self.players.get(tid) if tid else None

            if sid == "turbo":
                turbo_bonus[p["id"]] = 3
                events.append({"type": "turbo", "actorId": p["id"], "focusTile": p["pos"], "durationMs": 1000, "text": f"🚀 {p['name']} 發動【超級衝刺】步數 +3！"})
            elif sid == "banana":
                self.traps[p["pos"]] = {"ownerId": p["id"], "ownerTeam": p["team"], "type": "banana"}
                events.append({"type": "trap_place", "actorId": p["id"], "tileId": p["pos"], "focusTile": p["pos"], "durationMs": 1100, "text": f"🍌 {p['name']} 在地上偷放了【香蕉皮】！"})
            elif target and target["id"] != p["id"]:
                if target["shielded"]:
                    events.append({"type": "reflect", "actorId": p["id"], "targetId": target["id"], "skillId": sid, "fromTile": p["pos"], "focusTile": target["pos"], "durationMs": 1800, "text": f"🛡️ {target['name']} 完美擋下 {p['name']} 的【{SKILLS[sid]['name']}】！"})
                    continue
                p["sabotageCount"] += 1
                target["hitCount"] += 1
                is_wanted = target["id"] == self.wanted_player_id
                bmult = 2 if is_wanted else 1
                btag = "（🎯通緝賞金雙倍！）" if is_wanted else ""

                if sid == "bomb":
                    steal = min(target["coins"], 20 * bmult)
                    target["coins"] -= steal
                    p["coins"] += steal + (15 if is_wanted else 0)
                    old_pos = target["pos"]
                    target["pos"] = self.step_prev_tile(old_pos, 2)
                    events.append({"type": "bomb", "actorId": p["id"], "targetId": target["id"], "fromTile": p["pos"], "victimFrom": old_pos, "toTile": target["pos"], "focusTile": target["pos"], "amount": steal, "durationMs": 2350, "text": f"💣 {p['name']} 炸飛了 {target['name']}！搶走 {steal} 🪙{btag}"})
                elif sid == "swap":
                    p_old, t_old = p["pos"], target["pos"]
                    p["pos"], target["pos"] = t_old, p_old
                    events.append({"type": "swap", "actorId": p["id"], "targetId": target["id"], "actorFrom": p_old, "actorTo": p["pos"], "targetTo": target["pos"], "focusTile": p["pos"], "durationMs": 2100, "text": f"🔀 {p['name']} 與 {target['name']} 瞬間交換位置！"})
                elif sid == "freeze":
                    frozen_now.add(target["id"])
                    target["frozen"] = True
                    if is_wanted:
                        p["coins"] += 20
                    events.append({"type": "freeze", "actorId": p["id"], "targetId": target["id"], "fromTile": p["pos"], "focusTile": target["pos"], "durationMs": 2000, "text": f"🧊 {p['name']} 把 {target['name']} 凍成冰磚！{btag}"})
                elif sid == "magnet":
                    steal = min(target["coins"], 25 * bmult)
                    target["coins"] -= steal
                    p["coins"] += steal
                    events.append({"type": "magnet", "actorId": p["id"], "targetId": target["id"], "fromTile": target["pos"], "focusTile": p["pos"], "amount": steal, "durationMs": 1900, "text": f"🧲 {p['name']} 吸走 {target['name']} {steal} 🪙！{btag}"})

        for p in order:
            if p["id"] in frozen_now:
                events.append({"type": "frozen_skip", "actorId": p["id"], "focusTile": p["pos"], "durationMs": 900, "text": f"🥶 {p['name']} 被凍在冰磚裡動彈不得！"})
                continue
            p["frozen"] = False
            base = p["action"].get("rolled") or random.randint(1, 6)
            bonus = turbo_bonus.get(p["id"], 0)
            total = base + bonus
            start_pos = p["pos"]
            path = []
            sub_events = []
            dramatic = False
            hit_trap = False

            for _ in range(total):
                prev_node = self.tiles[p["pos"]]
                nxt = self.step_next_tile(p["pos"], p["action"]["routePref"])
                if prev_node["isFork"] and p["action"]["routePref"] == "shortcut":
                    sub_events.append({"type": "fork_shortcut", "tileId": nxt, "text": f"🌉 {p['name']} 衝上吊橋捷徑！"})
                p["pos"] = nxt
                p["steps"] += 1
                path.append(nxt)

                if nxt == 0:
                    p["laps"] += 1
                    lc = 30 * mult
                    p["coins"] += lc
                    dramatic = True
                    sub_events.append({"type": "lap", "tileId": 0, "amount": lc, "text": f"🏁 {p['name']} 完成第 {p['laps']} 圈！+{lc} 🪙"})

                if nxt in self.treasures:
                    self.treasures.remove(nxt)
                    p["treasures"] += 1
                    tc = 25 * mult
                    p["coins"] += tc
                    dramatic = True
                    sub_events.append({"type": "treasure", "tileId": nxt, "amount": tc, "text": f"🎁 {p['name']} 奪得超級寶箱！+{tc} 🪙"})
                    self.spawn_treasures(4 if self.is_fever_time() else 3)

                if nxt in self.traps and self.traps[nxt]["ownerTeam"] != p["team"]:
                    trap = self.traps.pop(nxt)
                    dramatic = True
                    if p["shielded"]:
                        sub_events.append({"type": "trap_block", "tileId": nxt, "text": f"🛡️ {p['name']} 靠護盾撞飛香蕉皮！"})
                    else:
                        loss = min(p["coins"], 15)
                        p["coins"] -= loss
                        p["hitCount"] += 1
                        owner = self.players.get(trap["ownerId"])
                        if owner:
                            owner["sabotageCount"] += 1
                            owner["coins"] += loss
                        sub_events.append({"type": "trap_hit", "tileId": nxt, "amount": loss, "text": f"🍌 {p['name']} 踩到香蕉皮滑倒！-{loss} 🪙"})
                        hit_trap = True
                        break

            if not hit_trap:
                others_here = [o for o in self.players.values() if o["id"] != p["id"] and o["pos"] == p["pos"]]
                for other in others_here:
                    if other["team"] != p["team"]:
                        dramatic = True
                        if other["shielded"]:
                            sub_events.append({"type": "reflect", "tileId": p["pos"], "targetId": other["id"], "text": f"🛡️ {other['name']} 護盾彈開了 {p['name']} 的踩踏！"})
                        else:
                            is_w = other["id"] == self.wanted_player_id
                            steal = min(other["coins"], 30 if is_w else 15)
                            other["coins"] -= steal
                            p["coins"] += steal
                            p["stompCount"] += 1
                            p["sabotageCount"] += 1
                            other["hitCount"] += 1
                            sub_events.append({"type": "stomp", "tileId": p["pos"], "targetId": other["id"], "amount": steal, "text": f"👟 {p['name']} 一屁股踩扁 {other['name']}！搶走 {steal} 🪙{'（🎯賞金雙倍！）' if is_w else ''}"})
                    else:
                        gift = 10 * mult
                        p["coins"] += gift
                        other["coins"] += gift
                        sub_events.append({"type": "highfive", "tileId": p["pos"], "targetId": other["id"], "amount": gift, "text": f"🙌 {p['name']} 與隊友 {other['name']} 擊掌歡呼！各 +{gift} 🪙"})

                tt = self.tiles[p["pos"]]["type"]
                if tt == "coin":
                    g = 15 * mult; p["coins"] += g
                    sub_events.append({"type": "tile_coin", "tileId": p["pos"], "amount": g, "text": f"🪙 {p['name']} 獲得 +{g} 金幣！"})
                elif tt == "bonus":
                    g = 35 * mult; p["coins"] += g; dramatic = True
                    sub_events.append({"type": "tile_bonus", "tileId": p["pos"], "amount": g, "text": f"🌟 {p['name']} 踩中祭壇大獎！+{g} 🪙"})
                elif tt == "item":
                    sk = self.grant_random_skill(p)
                    if sk:
                        sub_events.append({"type": "tile_item", "tileId": p["pos"], "text": f"🎴 {p['name']} 抽到【{sk['emoji']}{sk['name']}】！"})
                elif tt == "boost":
                    b1 = self.step_next_tile(p["pos"], p["action"]["routePref"])
                    b2 = self.step_next_tile(b1, p["action"]["routePref"])
                    path.extend([b1, b2])
                    p["pos"] = b2; p["steps"] += 2
                    sub_events.append({"type": "tile_boost", "tileId": p["pos"], "text": f"⚡ {p['name']} 踩上加速帶連衝 +2 格！"})
                elif tt == "warp":
                    dest = (p["pos"] + 14) % 28
                    p["pos"] = dest; dramatic = True
                    sub_events.append({"type": "tile_warp", "toTile": dest, "text": f"🌀 {p['name']} 躍入傳送陣瞬移過海！"})
                elif tt == "event":
                    roll = random.choice(["rain", "gift", "crab"])
                    if roll == "rain":
                        g = 25 * mult; p["coins"] += g
                        sub_events.append({"type": "event_good", "tileId": p["pos"], "amount": g, "text": f"🎉 天降金幣雨！{p['name']} 撿到 {g} 🪙"})
                    elif roll == "gift":
                        sk = self.grant_random_skill(p)
                        if not sk:
                            p["coins"] += 15
                        sub_events.append({"type": "event_good", "tileId": p["pos"], "text": f"🎁 {p['name']} 撿到神秘技能【{sk['name']}】！" if sk else f"🎁 {p['name']} 獲得 +15 🪙"})
                    else:
                        l = min(p["coins"], 12); p["coins"] -= l
                        sub_events.append({"type": "event_bad", "tileId": p["pos"], "amount": l, "text": f"🦀 巨無霸螃蟹夾走 {p['name']} {l} 🪙！"})

            headline = sub_events[-1]["text"] if sub_events else f"🎲 {p['name']} 擲出 {base}{f'+{bonus}' if bonus else ''} 點前進！"
            dur = 520 + len(path) * 340 + (1350 if dramatic else 680)
            events.append({
                "type": "move_turn", "actorId": p["id"], "rolled": base, "bonus": bonus,
                "fromTile": start_pos, "path": path, "finalTile": p["pos"],
                "subEvents": sub_events, "dramatic": dramatic, "durationMs": dur, "text": headline,
            })

        self.turn_events = events
        total_ms = sum(e.get("durationMs", 1200) for e in events) + 1200
        self.phase_ends_at = time.time() + min(52.0, max(10.0, total_ms / 1000.0))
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
                t["score"] = t["treasures"] * 30 + t["coins"] + t["laps"] * 25
        return stats

    def finish_match(self):
        stats = self.compute_team_scores()
        if stats["red"]["score"] > stats["blue"]["score"]:
            winner = "red"
        elif stats["blue"]["score"] > stats["red"]["score"]:
            winner = "blue"
        else:
            winner = "red" if stats["red"]["coins"] >= stats["blue"]["coins"] else "blue"

        self.series_score[winner] += 1
        needed = (self.settings["bestOf"] // 2) + 1
        series_winner = "red" if self.series_score["red"] >= needed else ("blue" if self.series_score["blue"] >= needed else None)

        plist = list(self.players.values())
        awards = []
        if plist:
            mvp = max(plist, key=lambda p: p["treasures"] * 30 + p["coins"] + p["laps"] * 25)
            awards.append({"title": "👑 本局 MVP", "player": mvp["name"], "avatar": mvp["avatar"]["emoji"], "img": mvp["avatar"]["img"], "team": mvp["team"], "detail": f"{mvp['treasures']} 寶箱 · {mvp['coins']} 金幣"})
            sab = max(plist, key=lambda p: p["sabotageCount"])
            if sab["sabotageCount"] > 0:
                awards.append({"title": "😈 派對大魔王", "player": sab["name"], "avatar": sab["avatar"]["emoji"], "img": sab["avatar"]["img"], "team": sab["team"], "detail": f"陷害＆踩人 {sab['sabotageCount']} 次"})
            vic = max(plist, key=lambda p: p["hitCount"])
            if vic["hitCount"] > 0:
                awards.append({"title": "💥 全場受氣包", "player": vic["name"], "avatar": vic["avatar"]["emoji"], "img": vic["avatar"]["img"], "team": vic["team"], "detail": f"被炸/被踩 {vic['hitCount']} 次"})
            run = max(plist, key=lambda p: p["steps"])
            awards.append({"title": "🏃 跨海飛毛腿", "player": run["name"], "avatar": run["avatar"]["emoji"], "img": run["avatar"]["img"], "team": run["team"], "detail": f"狂奔 {run['steps']} 格"})

        self.last_match_summary = {"matchNumber": self.match_number, "winner": winner, "seriesWinner": series_winner, "stats": stats, "awards": awards}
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
        if self.phase == "resolving" and now >= self.phase_ends_at:
            self.start_next_round()
            return True
        return False

    def get_public_state(self):
        now = time.time()
        time_left = self.pause_remaining if self.paused else max(0.0, self.phase_ends_at - now)
        return {
            "version": self.state_version, "roomCode": self.room_code,
            "phase": self.phase, "paused": self.paused, "timeLeft": round(time_left, 1),
            "round": self.round, "fever": self.is_fever_time() if self.round > 0 else False,
            "wantedPlayerId": self.wanted_player_id, "activePartyBanner": self.active_party_banner,
            "settings": self.settings, "seriesScore": self.series_score, "matchNumber": self.match_number,
            "map": MAPS[self.settings["mapId"]], "tiles": self.tiles,
            "treasures": self.treasures,
            "traps": [{"tileId": tid, "ownerTeam": v["ownerTeam"], "type": v["type"]} for tid, v in self.traps.items()],
            "players": list(self.players.values()), "teamStats": self.compute_team_scores(),
            "turnEvents": self.turn_events, "lastMatchSummary": self.last_match_summary,
            "skillsCatalog": SKILLS, "avatarsCatalog": AVATARS,
            "mapsCatalog": [{"id": m["id"], "name": m["name"], "emoji": m["emoji"], "desc": m["desc"], "accent": m["accent"]} for m in MAPS.values()],
        }
