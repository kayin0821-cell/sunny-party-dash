#!/usr/bin/env python3
import json
import mimetypes
import os
import queue
import socket
import threading
import time
from http.server import BaseHTTPRequestHandler, HTTPServer
from socketserver import ThreadingMixIn
from urllib.parse import urlparse

from game_engine import GameRoom

PUBLIC_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "public")
PORT = int(os.environ.get("PORT", "8080"))

room = GameRoom()
room_lock = threading.Lock()
subscribers = set()
sub_lock = threading.Lock()


def get_lan_ip():
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("8.8.8.8", 80))
        ip = s.getsockname()[0]
        s.close()
        return ip
    except Exception:
        return "127.0.0.1"


LAN_IP = get_lan_ip()


def build_payload():
    state = room.get_public_state()
    state["lanIp"] = LAN_IP
    state["port"] = PORT
    return json.dumps(state, ensure_ascii=False)


def broadcast_state():
    data = build_payload()
    with sub_lock:
        dead = []
        for q in subscribers:
            try:
                q.put_nowait(data)
            except queue.Full:
                dead.append(q)
        for q in dead:
            subscribers.discard(q)


def game_loop():
    while True:
        time.sleep(0.25)
        changed = False
        with room_lock:
            changed = room.tick()
        if changed:
            broadcast_state()


class ThreadingHTTPServer(ThreadingMixIn, HTTPServer):
    daemon_threads = True
    allow_reuse_address = True


class PartyHandler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, fmt, *args):
        # Keep console clean; only log errors if needed
        pass

    def send_json(self, obj, status=200):
        body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()
        self.wfile.write(body)

    def read_json_body(self):
        length = int(self.headers.get("Content-Length", "0"))
        if length <= 0:
            return {}
        raw = self.rfile.read(length)
        try:
            return json.loads(raw.decode("utf-8"))
        except Exception:
            return {}

    def serve_file(self, rel_path):
        full = os.path.normpath(os.path.join(PUBLIC_DIR, rel_path.lstrip("/")))
        if not full.startswith(PUBLIC_DIR) or not os.path.isfile(full):
            self.send_response(404)
            self.send_header("Content-Length", "9")
            self.end_headers()
            self.wfile.write(b"Not Found")
            return
        ctype, _ = mimetypes.guess_type(full)
        if not ctype:
            ctype = "application/octet-stream"
        if ctype.startswith("text/") or ctype in ("application/javascript", "application/json"):
            ctype += "; charset=utf-8"
        with open(full, "rb") as f:
            data = f.read()
        self.send_response(200)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-cache")
        self.end_headers()
        self.wfile.write(data)

    def handle_sse(self):
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream; charset=utf-8")
        self.send_header("Cache-Control", "no-cache")
        self.send_header("Connection", "keep-alive")
        self.send_header("X-Accel-Buffering", "no")
        self.end_headers()

        q = queue.Queue(maxsize=32)
        with sub_lock:
            subscribers.add(q)

        try:
            # Push initial state immediately
            with room_lock:
                initial = build_payload()
            self.wfile.write(f"data: {initial}\n\n".encode("utf-8"))
            self.wfile.flush()

            while True:
                try:
                    msg = q.get(timeout=12)
                    self.wfile.write(f"data: {msg}\n\n".encode("utf-8"))
                    self.wfile.flush()
                except queue.Empty:
                    self.wfile.write(b": keepalive\n\n")
                    self.wfile.flush()
        except Exception:
            pass
        finally:
            with sub_lock:
                subscribers.discard(q)

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()

    def do_GET(self):
        path = urlparse(self.path).path
        if path in ("/", "/host"):
            return self.serve_file("host.html")
        if path in ("/play", "/mobile", "/join"):
            return self.serve_file("play.html")
        if path == "/events":
            return self.handle_sse()
        if path == "/api/state":
            with room_lock:
                state = room.get_public_state()
                state["lanIp"] = LAN_IP
                state["port"] = PORT
            return self.send_json(state)
        return self.serve_file(path)

    def do_POST(self):
        path = urlparse(self.path).path
        body = self.read_json_body()

        if path == "/api/join":
            with room_lock:
                player = room.add_player(
                    body.get("name"),
                    body.get("team"),
                    body.get("avatarId"),
                    is_bot=False,
                )
            broadcast_state()
            return self.send_json({"ok": True, "player": player})

        if path == "/api/profile":
            with room_lock:
                player = room.update_player_profile(
                    body.get("playerId"),
                    body.get("name"),
                    body.get("team"),
                    body.get("avatarId"),
                )
            broadcast_state()
            return self.send_json({"ok": bool(player), "player": player})

        if path == "/api/leave":
            with room_lock:
                ok = room.remove_player(body.get("playerId"))
            broadcast_state()
            return self.send_json({"ok": ok})

        if path == "/api/action":
            with room_lock:
                rolled = room.submit_action(
                    body.get("playerId"),
                    body.get("routePref", "shortcut"),
                    body.get("skillId"),
                    body.get("targetId"),
                )
            broadcast_state()
            return self.send_json({"ok": bool(rolled), "rolled": rolled or None})

        if path == "/api/unfreeze":
            with room_lock:
                ok = room.unfreeze_player(body.get("playerId"))
            broadcast_state()
            return self.send_json({"ok": ok})

        if path == "/api/host/settings":
            with room_lock:
                room.update_settings(body)
            broadcast_state()
            return self.send_json({"ok": True})

        if path == "/api/host/bots":
            mode = body.get("mode", "fill")
            with room_lock:
                if mode == "fill":
                    room.fill_bots(5)
                elif mode == "clear":
                    room.clear_bots()
                elif mode == "add_red":
                    room.add_player(f"紅隊機器人", team="red", is_bot=True)
                elif mode == "add_blue":
                    room.add_player(f"藍隊機器人", team="blue", is_bot=True)
            broadcast_state()
            return self.send_json({"ok": True})

        if path == "/api/host/start":
            with room_lock:
                room.start_match()
            broadcast_state()
            return self.send_json({"ok": True})

        if path == "/api/host/pause":
            with room_lock:
                room.toggle_pause()
            broadcast_state()
            return self.send_json({"ok": True})

        if path == "/api/host/skip":
            with room_lock:
                if room.phase == "planning":
                    room.resolve_turn()
                elif room.phase == "resolving":
                    room.start_next_round()
            broadcast_state()
            return self.send_json({"ok": True})

        if path == "/api/host/lobby":
            with room_lock:
                room.return_to_lobby()
            broadcast_state()
            return self.send_json({"ok": True})

        if path == "/api/host/reset":
            with room_lock:
                room.reset_series()
            broadcast_state()
            return self.send_json({"ok": True})

        if path == "/api/host/shuffle":
            with room_lock:
                room.shuffle_teams()
            broadcast_state()
            return self.send_json({"ok": True})

        return self.send_json({"ok": False, "error": "Unknown endpoint"}, status=404)


def main():
    t = threading.Thread(target=game_loop, daemon=True)
    t.start()
    server = ThreadingHTTPServer(("0.0.0.0", PORT), PartyHandler)
    print("====================================================")
    print("  ☀️  陽光派對大亂鬥 (Sunny Party Dash) 伺服器啟動！")
    print(f"  🖥️  大螢幕投影 (Host)  : http://localhost:{PORT}/")
    print(f"  📱  手機掃碼網址 (LAN) : http://{LAN_IP}:{PORT}/play")
    print("====================================================", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n伺服器已關閉。")


if __name__ == "__main__":
    main()
