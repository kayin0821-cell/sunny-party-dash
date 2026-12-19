// Sunny Party Dash 2.0 — 2.5D Archipelago World, 3D Chibi Figurines & Dynamic Follow-Camera Engine
class SunnyBoardRenderer {
  constructor(canvas, onSpotlightBanner) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onSpotlightBanner = onSpotlightBanner || (() => {});
    this.state = null;
    this.bgImages = {};
    this.charSprites = {}; // avatarId -> cropped offscreen canvas

    // Dynamic Camera (world coordinates in [-1..1] space)
    this.cam = { x: 0, y: 0, zoom: 1.0, targetX: 0, targetY: 0, targetZoom: 1.0 };
    this.spotlightActorId = null;

    // Sequential resolving playback state
    this.displayTile = {};   // pid -> logical tile id currently shown on board
    this.playerVisuals = {}; // pid -> { wx, wy, hop, tilt, squash, diceText, diceTimer }
    this.playbackTimers = [];
    this.isPlayingTimeline = false;

    // VFX
    this.particles = [];
    this.floats = [];
    this.projectiles = []; // in world coords { from:{wx,wy}, to:{wx,wy}, emoji, t }
    this.shake = 0;

    this.lastFrame = performance.now();
    this.preloadAssets();
    this.resize();
    window.addEventListener('resize', () => this.resize());
    requestAnimationFrame((t) => this.loop(t));
  }

  preloadAssets() {
    ['/assets/bg-island.jpg', '/assets/bg-lava.jpg', '/assets/bg-ice.jpg'].forEach((src) => {
      const img = new Image();
      img.src = src;
      this.bgImages[src] = img;
    });

    const charIds = ['fox', 'cat', 'shiba', 'panda', 'bunny', 'frog', 'penguin', 'bear', 'lion', 'hamster'];
    charIds.forEach((id) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        this.charSprites[id] = this.cutoutWhiteBackground(img);
      };
      img.src = `/assets/chars/${id}.jpg`;
    });
  }

  // BFS flood-fill from image borders to remove pure/near-white background cleanly
  // while preserving interior whites (eyes, fur, caps) inside the cartoon outline!
  cutoutWhiteBackground(img) {
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    const off = document.createElement('canvas');
    off.width = w;
    off.height = h;
    const octx = off.getContext('2d');
    octx.drawImage(img, 0, 0);
    const imgData = octx.getImageData(0, 0, w, h);
    const d = imgData.data;
    const visited = new Uint8Array(w * h);
    const q = new Int32Array(w * h);
    let head = 0, tail = 0;

    const isBgWhite = (idx) => {
      const p = idx * 4;
      return d[p] > 228 && d[p + 1] > 228 && d[p + 2] > 228;
    };

    const push = (x, y) => {
      if (x < 0 || x >= w || y < 0 || y >= h) return;
      const idx = y * w + x;
      if (visited[idx] || !isBgWhite(idx)) return;
      visited[idx] = 1;
      q[tail++] = idx;
    };

    for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
    for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }

    while (head < tail) {
      const idx = q[head++];
      d[idx * 4 + 3] = 0; // transparent!
      const x = idx % w;
      const y = (idx / w) | 0;
      push(x + 1, y);
      push(x - 1, y);
      push(x, y + 1);
      push(x, y - 1);
    }

    // Soften 1px fringe around removed background & find tight bounding box
    let minX = w, minY = h, maxX = 0, maxY = 0;
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = y * w + x;
        if (d[idx * 4 + 3] > 0) {
          if (visited[idx - 1] || visited[idx + 1] || visited[idx - w] || visited[idx + w]) {
            const p = idx * 4;
            if (d[p] > 210 && d[p + 1] > 210 && d[p + 2] > 210) d[p + 3] = 90;
          }
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    octx.putImageData(imgData, 0, 0);

    if (maxX <= minX || maxY <= minY) return off;
    const pad = 4;
    minX = Math.max(0, minX - pad);
    minY = Math.max(0, minY - pad);
    maxX = Math.min(w - 1, maxX + pad);
    maxY = Math.min(h - 1, maxY + pad);
    const cw = maxX - minX + 1;
    const ch = maxY - minY + 1;
    const cropped = document.createElement('canvas');
    cropped.width = cw;
    cropped.height = ch;
    cropped.getContext('2d').drawImage(off, minX, minY, cw, ch, 0, 0, cw, ch);
    return cropped;
  }

  resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = rect.width;
    this.h = rect.height;
    this.canvas.width = Math.floor(this.w * dpr);
    this.canvas.height = Math.floor(this.h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // Base board scale before camera zoom
  getBoardMetrics() {
    const rx = Math.min(this.w * 0.43, this.h * 0.68);
    const ry = Math.min(this.h * 0.37, rx * 0.62);
    return { cx: this.w * 0.5, cy: this.h * 0.54, rx, ry };
  }

  // Convert normalized world (wx, wy) through active Camera (cam.x, cam.y, cam.zoom) to screen px
  worldToScreen(wx, wy) {
    const { cx, cy, rx, ry } = this.getBoardMetrics();
    const z = this.cam.zoom;
    return {
      x: cx + (wx - this.cam.x) * rx * z,
      y: cy + (wy - this.cam.y) * ry * z,
      scale: z,
      unit: Math.min(rx, ry * 1.45) * 0.088 * z,
    };
  }

  clearPlaybackTimers() {
    this.playbackTimers.forEach((t) => clearTimeout(t));
    this.playbackTimers = [];
  }

  schedule(fn, delayMs) {
    const id = setTimeout(fn, delayMs);
    this.playbackTimers.push(id);
  }

  setState(newState) {
    const prevPhase = this.state?.phase;
    const prevRound = this.state?.round;
    this.state = newState;
    if (!newState) return;

    const ids = new Set();
    newState.players.forEach((p) => {
      ids.add(p.id);
      if (this.displayTile[p.id] === undefined || newState.phase !== 'resolving') {
        this.displayTile[p.id] = p.pos;
      }
      const t = newState.tiles[this.displayTile[p.id]] || newState.tiles[0];
      if (!this.playerVisuals[p.id]) {
        this.playerVisuals[p.id] = {
          wx: t.wx, wy: t.wy, hop: 0, tilt: 0, squash: 0, diceText: null, diceTimer: 0,
        };
      }
    });
    Object.keys(this.playerVisuals).forEach((id) => {
      if (!ids.has(id)) {
        delete this.playerVisuals[id];
        delete this.displayTile[id];
      }
    });

    // Overview camera whenever NOT in resolving phase
    if (newState.phase !== 'resolving') {
      this.clearPlaybackTimers();
      this.isPlayingTimeline = false;
      this.spotlightActorId = null;
      this.cam.targetX = 0;
      this.cam.targetY = 0;
      this.cam.targetZoom = 1.0;

      if (newState.phase === 'planning' && (prevPhase !== 'planning' || prevRound !== newState.round)) {
        if (newState.activePartyBanner) {
          window.partySFX?.alert();
          this.onSpotlightBanner(newState.activePartyBanner, 'event', 4200);
        } else {
          this.onSpotlightBanner('', 'hide');
        }
      }
    }
  }

  focusCameraOnTile(tileId, zoom = 1.65) {
    if (!this.state) return;
    const t = this.state.tiles[tileId];
    if (!t) return;
    this.cam.targetX = t.wx * 0.78;
    this.cam.targetY = t.wy * 0.78;
    this.cam.targetZoom = zoom;
  }

  // Sequential Movie-Director Choreography!
  playTurnEvents(events) {
    this.clearPlaybackTimers();
    if (!this.state || !events || !events.length) return;

    this.isPlayingTimeline = true;
    // Reset all tokens to their pre-turn positions so every action plays live on camera!
    this.state.players.forEach((p) => {
      const startTid = p.turnStartPos !== undefined ? p.turnStartPos : p.pos;
      this.displayTile[p.id] = startTid;
      const t = this.state.tiles[startTid] || this.state.tiles[0];
      if (this.playerVisuals[p.id]) {
        this.playerVisuals[p.id].wx = t.wx;
        this.playerVisuals[p.id].wy = t.wy;
      }
    });

    let cursorMs = 100;
    events.forEach((ev) => {
      const dur = ev.durationMs || 1000;
      this.schedule(() => this.executeBeat(ev, dur), cursorMs);
      cursorMs += dur;
    });

    // Zoom back out nicely at the end of the round
    this.schedule(() => {
      this.spotlightActorId = null;
      this.cam.targetX = 0;
      this.cam.targetY = 0;
      this.cam.targetZoom = 1.0;
      this.isPlayingTimeline = false;
      if (this.state) {
        this.state.players.forEach((p) => { this.displayTile[p.id] = p.pos; });
      }
    }, cursorMs + 150);
  }

  executeBeat(ev, dur) {
    if (!this.state) return;
    const getTile = (tid) => this.state.tiles[tid] || this.state.tiles[0];
    this.spotlightActorId = ev.actorId || null;

    if (ev.type === 'shield' || ev.type === 'turbo' || ev.type === 'trap_place') {
      this.focusCameraOnTile(ev.focusTile, 1.48);
      this.onSpotlightBanner(ev.text, ev.type === 'trap_place' ? 'sabotage' : 'shield', dur);
      const t = getTile(ev.focusTile);
      this.burstWorld(t.wx, t.wy, ev.type === 'shield' ? '#22D3EE' : '#FACC15', 14);
      window.partySFX?.shield();
    } else if (ev.type === 'reflect') {
      this.focusCameraOnTile(ev.focusTile, 1.65);
      this.onSpotlightBanner(ev.text, 'shield', dur);
      const from = getTile(ev.fromTile ?? ev.focusTile);
      const to = getTile(ev.focusTile);
      this.spawnProjectileWorld(from, to, '💥');
      this.schedule(() => {
        this.burstWorld(to.wx, to.wy, '#22D3EE', 22);
        this.addFloatWorld(to.wx, to.wy, '🛡️ 完美反彈！', '#06B6D4');
        window.partySFX?.shield();
      }, 360);
    } else if (ev.type === 'bomb') {
      const from = getTile(ev.fromTile);
      const vicTile = getTile(ev.victimFrom ?? ev.toTile);
      this.focusCameraOnTile(ev.fromTile, 1.55);
      this.onSpotlightBanner(ev.text, 'sabotage', dur);
      this.spawnProjectileWorld(from, vicTile, '💣');
      this.schedule(() => {
        this.focusCameraOnTile(ev.toTile, 1.78);
        this.displayTile[ev.targetId] = ev.toTile;
        if (this.playerVisuals[ev.targetId]) this.playerVisuals[ev.targetId].squash = 1.5;
        this.burstWorld(vicTile.wx, vicTile.wy, '#EF4444', 30);
        this.burstWorld(vicTile.wx, vicTile.wy, '#FACC15', 16);
        this.addFloatWorld(vicTile.wx, vicTile.wy, `💥 -${ev.amount}🪙`, '#DC2626');
        this.shake = 18;
        window.partySFX?.bomb();
      }, 420);
    } else if (ev.type === 'freeze') {
      const from = getTile(ev.fromTile);
      const to = getTile(ev.focusTile);
      this.focusCameraOnTile(ev.focusTile, 1.72);
      this.onSpotlightBanner(ev.text, 'sabotage', dur);
      this.spawnProjectileWorld(from, to, '🧊');
      this.schedule(() => {
        this.burstWorld(to.wx, to.wy, '#7DD3FC', 24);
        this.addFloatWorld(to.wx, to.wy, '🧊 結冰禁足！', '#0284C7');
        window.partySFX?.freeze();
      }, 380);
    } else if (ev.type === 'magnet') {
      const from = getTile(ev.fromTile);
      const to = getTile(ev.focusTile);
      this.focusCameraOnTile(ev.fromTile, 1.62);
      this.onSpotlightBanner(ev.text, 'sabotage', dur);
      this.spawnProjectileWorld(from, to, '🪙');
      this.addFloatWorld(from.wx, from.wy, `🧲 -${ev.amount}🪙`, '#DB2777');
      this.schedule(() => {
        this.focusCameraOnTile(ev.focusTile, 1.62);
        this.addFloatWorld(to.wx, to.wy, `+${ev.amount}🪙`, '#16A34A');
        window.partySFX?.coin();
      }, 420);
    } else if (ev.type === 'swap') {
      const tA = getTile(ev.actorTo);
      const tB = getTile(ev.targetTo);
      this.focusCameraOnTile(ev.actorTo, 1.55);
      this.onSpotlightBanner(ev.text, 'sabotage', dur);
      this.burstWorld(tA.wx, tA.wy, '#A855F7', 22);
      this.burstWorld(tB.wx, tB.wy, '#A855F7', 22);
      this.displayTile[ev.actorId] = ev.actorTo;
      this.displayTile[ev.targetId] = ev.targetTo;
      this.addFloatWorld(tA.wx, tA.wy, '🔀 乾坤大挪移！', '#7E22CE');
      window.partySFX?.swap();
    } else if (ev.type === 'frozen_skip') {
      this.focusCameraOnTile(ev.focusTile, 1.55);
      this.onSpotlightBanner(ev.text, 'sabotage', dur);
      const t = getTile(ev.focusTile);
      this.addFloatWorld(t.wx, t.wy, '🥶 動彈不得', '#0284C7');
      window.partySFX?.freeze();
    } else if (ev.type === 'move_turn') {
      const vis = this.playerVisuals[ev.actorId];
      const zoom = ev.dramatic ? 1.72 : 1.44;
      this.focusCameraOnTile(ev.fromTile, zoom);
      this.onSpotlightBanner(ev.text, ev.dramatic ? 'treasure' : 'good', dur);

      if (vis) {
        vis.diceText = ev.bonus ? `🎲 ${ev.rolled}+${ev.bonus}` : `🎲 ${ev.rolled}`;
        vis.diceTimer = 0.85;
      }
      window.partySFX?.dice();

      const steps = ev.path || [];
      const stepInterval = steps.length
        ? Math.min(180, Math.max(85, Math.floor((dur * 0.56) / steps.length)))
        : 120;

      steps.forEach((tid, sIdx) => {
        this.schedule(() => {
          this.displayTile[ev.actorId] = tid;
          this.focusCameraOnTile(tid, zoom);
          if (vis) vis.hop = 1.0;
          window.partySFX?.jump();
        }, 180 + sIdx * stepInterval);
      });

      // Trigger payoff subEvents right as they finish hopping!
      const landDelay = 200 + steps.length * stepInterval;
      this.schedule(() => {
        this.displayTile[ev.actorId] = ev.finalTile;
        this.focusCameraOnTile(ev.finalTile, zoom);
        const ft = getTile(ev.finalTile);
        (ev.subEvents || []).forEach((sub) => {
          if (sub.type === 'treasure') {
            this.burstWorld(ft.wx, ft.wy, '#FACC15', 34);
            this.addFloatWorld(ft.wx, ft.wy, `🎁 寶箱 +1！`, '#D97706');
            this.shake = 10;
            window.partySFX?.treasure();
          } else if (sub.type === 'stomp') {
            if (sub.targetId && this.playerVisuals[sub.targetId]) {
              this.playerVisuals[sub.targetId].squash = 1.6;
            }
            this.burstWorld(ft.wx, ft.wy, '#FB923C', 26);
            this.addFloatWorld(ft.wx, ft.wy, `👟 踩扁 +${sub.amount}🪙!`, '#DC2626');
            this.shake = 14;
            window.partySFX?.stomp();
          } else if (sub.type === 'highfive') {
            this.burstWorld(ft.wx, ft.wy, '#4ADE80', 20);
            this.addFloatWorld(ft.wx, ft.wy, `🙌 擊掌 +${sub.amount}🪙`, '#16A34A');
            window.partySFX?.coin();
          } else if (sub.type === 'trap_hit') {
            if (vis) vis.squash = 1.3;
            this.burstWorld(ft.wx, ft.wy, '#FDE047', 22);
            this.addFloatWorld(ft.wx, ft.wy, `🍌 滑倒 -${sub.amount}🪙`, '#DC2626');
            this.shake = 11;
            window.partySFX?.stomp();
          } else if (sub.type === 'tile_warp') {
            this.burstWorld(ft.wx, ft.wy, '#EC4899', 26);
            this.addFloatWorld(ft.wx, ft.wy, '🌀 瞬移！', '#DB2777');
            window.partySFX?.swap();
          } else if (['lap', 'tile_bonus', 'tile_coin', 'event_good'].includes(sub.type)) {
            this.burstWorld(ft.wx, ft.wy, '#FACC15', 14);
            if (sub.amount) this.addFloatWorld(ft.wx, ft.wy, `+${sub.amount}🪙`, '#D97706');
            window.partySFX?.coin();
          }
        });
      }, landDelay);
    }
  }

  burstWorld(wx, wy, color, count = 16) {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = (0.015 + Math.random() * 0.035);
      this.particles.push({
        wx, wy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 0.018,
        size: 4 + Math.random() * 5,
        color,
        life: 1.0,
        world: true,
      });
    }
  }

  spawnConfetti(count = 80) {
    const colors = ['#FF4D4D', '#3B82F6', '#FACC15', '#22C55E', '#EC4899', '#A855F7'];
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: Math.random() * this.w,
        y: -10 - Math.random() * 120,
        vx: (Math.random() - 0.5) * 3,
        vy: 2.2 + Math.random() * 4,
        size: 6 + Math.random() * 6,
        color: colors[i % colors.length],
        life: 2.4,
        world: false,
      });
    }
  }

  addFloatWorld(wx, wy, text, color) {
    this.floats.push({ wx, wy, offsetY: 0, text, color, life: 1.35 });
  }

  spawnProjectileWorld(fromTile, toTile, emoji) {
    this.projectiles.push({
      from: { wx: fromTile.wx, wy: fromTile.wy },
      to: { wx: toTile.wx, wy: toTile.wy },
      emoji,
      t: 0,
    });
  }

  getThemeColors() {
    const theme = this.state?.map?.theme || 'island';
    if (theme === 'lava') {
      return {
        cliff: '#451A03', shore: '#EA580C', turf: '#78350F', turfInner: '#9A3412',
        road: '#FDBA74', bridgePlank: '#64748B', bridgeRail: '#F97316',
        centerIcon: '🌋', propIcons: ['⚙️', '🔥', '🍬', '🏭'],
      };
    }
    if (theme === 'ice') {
      return {
        cliff: '#0369A1', shore: '#E0F2FE', turf: '#BAE6FD', turfInner: '#E0F2FE',
        road: '#FFFFFF', bridgePlank: '#7DD3FC', bridgeRail: '#38BDF8',
        centerIcon: '🏰', propIcons: ['🎄', '❄️', '⛄', '💎'],
      };
    }
    return {
      cliff: '#B45309', shore: '#FDE68A', turf: '#4ADE80', turfInner: '#86EFAC',
      road: '#FEF3C7', bridgePlank: '#D97706', bridgeRail: '#92400E',
      centerIcon: '⛲', propIcons: ['🌴', '🌺', '🐚', '🌴'],
    };
  }

  // Draw lush 2.5D island terrain ring, central lagoon shrine & suspension bridges
  drawIslandTerrain(sec, tc) {
    const ctx = this.ctx;
    const outerTiles = this.state.tiles.slice(0, 28);
    if (!outerTiles.length) return;
    const pts = outerTiles.map((t) => this.worldToScreen(t.wx, t.wy));
    const u = pts[0].unit;

    const traceSmoothLoop = (offsetY = 0) => {
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        const p0 = pts[i];
        const p1 = pts[(i + 1) % pts.length];
        const mx = (p0.x + p1.x) / 2;
        const my = (p0.y + p1.y) / 2 + offsetY;
        if (i === 0) ctx.moveTo(mx, my);
        else ctx.quadraticCurveTo(p0.x, p0.y + offsetY, mx, my);
      }
      ctx.closePath();
    };

    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // 1. Water foam shimmer around island ring
    const foamPulse = Math.sin(sec * 2.5) * 3;
    traceSmoothLoop(u * 0.42);
    ctx.lineWidth = u * 3.2 + foamPulse;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.36)';
    ctx.stroke();

    // 2. 3D Extruded Cliff/Rocky Base
    traceSmoothLoop(u * 0.42);
    ctx.lineWidth = u * 2.7;
    ctx.strokeStyle = tc.cliff;
    ctx.stroke();

    // 3. Sandy Shore / Rim
    traceSmoothLoop(u * 0.14);
    ctx.lineWidth = u * 2.65;
    ctx.strokeStyle = tc.shore;
    ctx.stroke();

    // 4. Lush Top Turf Embankment
    traceSmoothLoop(0);
    ctx.lineWidth = u * 2.25;
    ctx.strokeStyle = tc.turf;
    ctx.stroke();

    // 5. Cobblestone Main Road Ribbon
    traceSmoothLoop(0);
    ctx.lineWidth = u * 1.1;
    ctx.strokeStyle = tc.road;
    ctx.setLineDash([u * 0.45, u * 0.22]);
    ctx.stroke();
    ctx.setLineDash([]);

    // 6. Draw Twin Shortcut Suspension Bridges!
    const drawSuspensionBridge = (chainIds) => {
      const bpts = chainIds.map((id) => {
        const t = this.state.tiles[id];
        return this.worldToScreen(t.wx, t.wy);
      });
      // Drop shadow on water
      ctx.beginPath();
      bpts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y + u * 0.55) : ctx.lineTo(p.x, p.y + u * 0.55)));
      ctx.lineWidth = u * 1.45;
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.28)';
      ctx.stroke();

      // Bridge side rails
      ctx.beginPath();
      bpts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.lineWidth = u * 1.48;
      ctx.strokeStyle = tc.bridgeRail;
      ctx.stroke();

      // Wooden / Crystal Planks
      ctx.beginPath();
      bpts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.lineWidth = u * 1.12;
      ctx.strokeStyle = tc.bridgePlank;
      ctx.setLineDash([u * 0.32, u * 0.14]);
      ctx.stroke();
      ctx.setLineDash([]);
    };

    drawSuspensionBridge([7, 28, 29, 30, 31, 17]);
    drawSuspensionBridge([20, 32, 33, 34, 35, 4]);

    // 7. Central Scenic Landmark Island (at world 0, 0)
    const cPt = this.worldToScreen(-0.03, 0.0);
    ctx.beginPath();
    ctx.ellipse(cPt.x, cPt.y + u * 0.25, u * 1.75, u * 1.1, 0, 0, Math.PI * 2);
    ctx.fillStyle = tc.shore;
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cPt.x, cPt.y, u * 1.5, u * 0.92, 0, 0, Math.PI * 2);
    ctx.fillStyle = tc.turfInner;
    ctx.fill();
    ctx.font = `${Math.round(u * 1.5)}px "Apple Color Emoji", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tc.centerIcon, cPt.x, cPt.y - u * 0.15);

    // Decorative Island Trees / Props along outer corners
    const propSpots = [
      [-0.98, -0.52, 0], [0.96, -0.52, 1], [0.98, 0.52, 2], [-0.96, 0.52, 3],
      [-0.64, -0.84, 0], [0.64, -0.84, 3], [0.62, 0.84, 1], [-0.62, 0.84, 2],
    ];
    propSpots.forEach(([wx, wy, pIdx]) => {
      const sp = this.worldToScreen(wx, wy);
      const sway = Math.sin(sec * 2.2 + wx * 4) * 3;
      ctx.font = `${Math.round(u * 1.15)}px "Apple Color Emoji", sans-serif`;
      ctx.fillText(tc.propIcons[pIdx % tc.propIcons.length], sp.x + sway, sp.y);
    });

    // Fork Signposts at Tile 7 and Tile 20
    [7, 20].forEach((fid) => {
      const ft = this.state.tiles[fid];
      if (!ft) return;
      const fp = this.worldToScreen(ft.wx, ft.wy);
      ctx.save();
      ctx.font = `900 ${Math.max(10, Math.round(u * 0.42))}px "Nunito", "PingFang TC", sans-serif`;
      const lbl = '🌉 捷徑岔路';
      const tw = ctx.measureText(lbl).width + 12;
      ctx.fillStyle = '#78350F';
      ctx.beginPath();
      ctx.roundRect(fp.x - tw / 2, fp.y + u * 0.62, tw, u * 0.62, 6);
      ctx.fill();
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#FEF08A';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(lbl, fp.x, fp.y + u * 0.93);
      ctx.restore();
    });

    ctx.restore();
  }

  getSpacePalette(type) {
    switch (type) {
      case 'start':  return { rim: '#FACC15', side: '#B45309', inner: '#FFFBEB', icon: '🏁' };
      case 'coin':   return { rim: '#FDE047', side: '#CA8A04', inner: '#FEF08A', icon: '🪙' };
      case 'bonus':  return { rim: '#FB923C', side: '#C2410C', inner: '#FFEDD5', icon: '🌟' };
      case 'item':   return { rim: '#C084FC', side: '#6D28D9', inner: '#F3E8FF', icon: '🎴' };
      case 'boost':  return { rim: '#34D399', side: '#047857', inner: '#D1FAE5', icon: '⚡' };
      case 'warp':   return { rim: '#F472B6', side: '#BE185D', inner: '#FCE7F3', icon: '🌀' };
      case 'event':  return { rim: '#38BDF8', side: '#0369A1', inner: '#E0F2FE', icon: '❓' };
      case 'fork':   return { rim: '#FBBF24', side: '#92400E', inner: '#FEF3C7', icon: '🔀' };
      default:       return { rim: '#E2E8F0', side: '#64748B', inner: '#FFFFFF', icon: '' };
    }
  }

  // Draw sculpted 3D elliptical Mario Party board space pedestal
  drawBoardSpace(tile, sec, hasTreasure, trap) {
    const ctx = this.ctx;
    const pt = this.worldToScreen(tile.wx, tile.wy);
    const rx = pt.unit * 0.72;
    const ry = rx * 0.58;
    const depth = Math.max(5, ry * 0.45);
    const pal = this.getSpacePalette(tile.type);

    ctx.save();
    // Ground contact shadow
    ctx.beginPath();
    ctx.ellipse(pt.x, pt.y + depth + 3, rx * 1.06, ry * 1.06, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
    ctx.fill();

    // 3D Cylinder Side Wall
    ctx.beginPath();
    ctx.ellipse(pt.x, pt.y + depth, rx, ry, 0, 0, Math.PI);
    ctx.lineTo(pt.x - rx, pt.y);
    ctx.ellipse(pt.x, pt.y, rx, ry, 0, Math.PI, 0, true);
    ctx.closePath();
    ctx.fillStyle = pal.side;
    ctx.fill();

    // Top Outer Rim
    ctx.beginPath();
    ctx.ellipse(pt.x, pt.y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = pal.rim;
    ctx.fill();
    ctx.lineWidth = hasTreasure ? 3 : 1.8;
    ctx.strokeStyle = hasTreasure ? '#FFFFFF' : 'rgba(255,255,255,0.88)';
    ctx.stroke();

    // Top Inner Medallion
    ctx.beginPath();
    ctx.ellipse(pt.x, pt.y, rx * 0.76, ry * 0.76, 0, 0, Math.PI * 2);
    ctx.fillStyle = pal.inner;
    ctx.fill();

    if (pal.icon) {
      ctx.font = `${Math.max(11, Math.round(ry * 1.15))}px "Apple Color Emoji", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(pal.icon, pt.x, pt.y + 1);
    }

    // Banana Peel Trap on tile
    if (trap) {
      ctx.font = `${Math.max(14, Math.round(ry * 1.35))}px "Apple Color Emoji", sans-serif`;
      ctx.fillText('🍌', pt.x + rx * 0.35, pt.y - ry * 0.35);
    }

    // Glowing Floating Golden Treasure Chest!
    if (hasTreasure) {
      const bob = Math.sin(sec * 4.5 + tile.id) * (pt.unit * 0.16);
      ctx.beginPath();
      ctx.arc(pt.x, pt.y - ry * 1.1 + bob, rx * 0.85, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(250, 204, 21, 0.38)';
      ctx.fill();
      ctx.font = `${Math.max(18, Math.round(rx * 1.25))}px "Apple Color Emoji", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🎁', pt.x, pt.y - ry * 1.1 + bob);
    }
    ctx.restore();
  }

  // Draw 3D Chibi Standee Figurine on Glossy Team Pawn Base!
  drawPlayerFigurine(p, wx, wy, vis, sec) {
    const ctx = this.ctx;
    const pt = this.worldToScreen(wx, wy);
    const u = pt.unit;
    const isRed = p.team === 'red';
    const teamColor = isRed ? '#EF4444' : '#3B82F6';
    const teamDark = isRed ? '#991B1B' : '#1E3A8A';
    const isSpotlight = this.spotlightActorId === p.id;
    const isWanted = this.state?.wantedPlayerId === p.id;

    const hopPx = vis.hop * u * 0.85;
    const squash = vis.squash > 0 ? 1 : 0;
    const scaleX = squash ? 1.38 : (1 - vis.hop * 0.08);
    const scaleY = squash ? 0.42 : (1 + vis.hop * 0.12);

    ctx.save();

    // Spotlight golden floor ring!
    if (isSpotlight) {
      ctx.beginPath();
      ctx.ellipse(pt.x, pt.y + 2, u * 0.88, u * 0.52, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(254, 240, 138, 0.42)';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#FACC15';
      ctx.stroke();
    }

    // Ground shadow
    ctx.beginPath();
    ctx.ellipse(pt.x, pt.y + 3, u * 0.52, u * 0.28, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.36)';
    ctx.fill();

    // Translate to pawn base center (lifted by hop)
    ctx.translate(pt.x, pt.y - hopPx);

    // 3D Glossy Team Pedestal Disc
    const baseRx = u * 0.52;
    const baseRy = u * 0.28;
    ctx.beginPath();
    ctx.ellipse(0, 5, baseRx, baseRy, 0, 0, Math.PI * 2);
    ctx.fillStyle = teamDark;
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(0, 0, baseRx, baseRy, 0, 0, Math.PI * 2);
    ctx.fillStyle = teamColor;
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = p.ready && this.state.phase === 'planning' ? '#FDE047' : '#FFFFFF';
    ctx.stroke();

    // Apply squash/stretch & playful waddle tilt for the figurine standee
    ctx.save();
    ctx.rotate(vis.tilt);
    ctx.scale(scaleX, scaleY);

    const sprite = this.charSprites[p.avatar?.id];
    const figH = u * 1.72;
    if (sprite) {
      const aspect = sprite.width / sprite.height;
      const figW = figH * aspect;
      // Crisp white die-cut toy standee rim glow
      ctx.shadowColor = 'rgba(15, 23, 42, 0.35)';
      ctx.shadowBlur = 6;
      ctx.shadowOffsetY = 3;
      ctx.drawImage(sprite, -figW / 2, -figH + 2, figW, figH);
      ctx.shadowColor = 'transparent';
    } else {
      ctx.font = `${Math.round(u * 1.15)}px "Apple Color Emoji", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(p.avatar?.emoji || '🦊', 0, 2);
    }

    // Frozen 3D Ice Cube encasing figurine
    if (p.frozen) {
      ctx.fillStyle = 'rgba(125, 211, 252, 0.55)';
      ctx.strokeStyle = '#E0F2FE';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-u * 0.65, -figH, u * 1.3, figH + 6, 10);
      ctx.fill();
      ctx.stroke();
    }

    // Shield Forcefield Bubble
    if (p.shielded) {
      ctx.beginPath();
      ctx.arc(0, -figH * 0.48, u * 0.92, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(34, 211, 238, 0.22)';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#67E8F9';
      ctx.stroke();
    }
    ctx.restore();

    // Nameplate & Wanted Crown above head
    const labelY = -(figH * scaleY) - 12;
    ctx.font = `900 ${Math.max(11, Math.round(u * 0.36))}px "Nunito", "PingFang TC", sans-serif`;
    const labelText = isWanted ? `🎯 ${p.name}` : p.name;
    const tw = Math.max(40, ctx.measureText(labelText).width + 14);
    const ph = Math.max(17, Math.round(u * 0.5));

    ctx.fillStyle = isWanted ? '#F59E0B' : (isRed ? 'rgba(220,38,38,0.92)' : 'rgba(37,99,235,0.92)');
    ctx.beginPath();
    ctx.roundRect(-tw / 2, labelY - ph / 2, tw, ph, ph / 2);
    ctx.fill();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = '#FFFFFF';
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(labelText, 0, labelY + 0.5);

    // Ready green check badge during planning
    if (this.state.phase === 'planning' && p.ready && !p.isBot) {
      ctx.fillStyle = '#22C55E';
      ctx.beginPath();
      ctx.arc(tw / 2 + 4, labelY, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFF';
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText('✓', tw / 2 + 4, labelY + 1);
    }

    // 3D Dice Popup right above active roller!
    if (vis.diceTimer > 0 && vis.diceText) {
      const popScale = Math.min(1.15, 0.7 + vis.diceTimer * 0.6);
      ctx.save();
      ctx.translate(0, labelY - ph - 14);
      ctx.scale(popScale, popScale);
      ctx.font = `900 ${Math.max(15, Math.round(u * 0.56))}px "Nunito", sans-serif`;
      const dw = ctx.measureText(vis.diceText).width + 18;
      ctx.fillStyle = '#FEF08A';
      ctx.strokeStyle = '#D97706';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-dw / 2, -16, dw, 32, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#78350F';
      ctx.fillText(vis.diceText, 0, 1);
      ctx.restore();
    }

    ctx.restore();
  }

  loop(now) {
    const dt = Math.min(0.05, (now - this.lastFrame) / 1000);
    this.lastFrame = now;
    this.render(now / 1000, dt);
    requestAnimationFrame((t) => this.loop(t));
  }

  render(sec, dt) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);

    // Smooth camera spring interpolation
    const camLerp = Math.min(1, dt * 5.2);
    this.cam.x += (this.cam.targetX - this.cam.x) * camLerp;
    this.cam.y += (this.cam.targetY - this.cam.y) * camLerp;
    this.cam.zoom += (this.cam.targetZoom - this.cam.zoom) * camLerp;

    ctx.save();
    if (this.shake > 0.2) {
      ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
      this.shake *= 0.86;
    }

    // 1. Draw Sunny Backdrop (with subtle parallax pan matching camera!)
    const bgSrc = this.state?.map?.bg || '/assets/bg-island.jpg';
    const bgImg = this.bgImages[bgSrc];
    if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
      const overscan = 1.06 + (this.cam.zoom - 1) * 0.18;
      const scale = Math.max(this.w / bgImg.naturalWidth, this.h / bgImg.naturalHeight) * overscan;
      const dw = bgImg.naturalWidth * scale;
      const dh = bgImg.naturalHeight * scale;
      const px = (this.w - dw) / 2 - this.cam.x * 45;
      const py = (this.h - dh) / 2 - this.cam.y * 35;
      ctx.drawImage(bgImg, px, py, dw, dh);
    } else {
      const grad = ctx.createLinearGradient(0, 0, 0, this.h);
      grad.addColorStop(0, '#38BDF8');
      grad.addColorStop(1, '#0284C7');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.w, this.h);
    }

    if (!this.state || !this.state.tiles?.length) {
      ctx.restore();
      return;
    }

    // 2. Draw 2.5D Island Landmass, Roads, Bridges & Scenic Props
    const tc = this.getThemeColors();
    this.drawIslandTerrain(sec, tc);

    // 3. Draw 36 Sculpted 3D Board Spaces sorted back-to-front by wy
    const sortedTiles = [...this.state.tiles].sort((a, b) => a.wy - b.wy);
    const treasureSet = new Set(this.state.treasures || []);
    const trapMap = {};
    (this.state.traps || []).forEach((tr) => { trapMap[tr.tileId] = tr; });

    sortedTiles.forEach((tile) => {
      this.drawBoardSpace(tile, sec, treasureSet.has(tile.id), trapMap[tile.id]);
    });

    // 4. Update & Draw 3D Chibi Player Figurines sorted back-to-front by wy
    const byTile = {};
    this.state.players.forEach((p) => {
      const tid = this.displayTile[p.id] ?? p.pos;
      if (!byTile[tid]) byTile[tid] = [];
      byTile[tid].push(p);
    });

    const drawList = [];
    this.state.players.forEach((p) => {
      const tid = this.displayTile[p.id] ?? p.pos;
      const tile = this.state.tiles[tid] || this.state.tiles[0];
      const group = byTile[tid] || [p];
      const idx = group.indexOf(p);
      const spread = group.length > 1 ? 0.042 : 0;
      const ang = (Math.PI * 2 * idx) / group.length;
      const targetWx = tile.wx + Math.cos(ang) * spread;
      const targetWy = tile.wy + Math.sin(ang) * (spread * 0.7);

      const vis = this.playerVisuals[p.id];
      const dist = Math.hypot(targetWx - vis.wx, targetWy - vis.wy);
      vis.wx += (targetWx - vis.wx) * Math.min(1, dt * 11.5);
      vis.wy += (targetWy - vis.wy) * Math.min(1, dt * 11.5);

      if (dist > 0.012) {
        vis.hop = Math.abs(Math.sin(sec * 22)) * 0.95;
        vis.tilt = Math.sin(sec * 22) * 0.14;
      } else {
        vis.hop = Math.max(0, vis.hop * 0.82) + Math.abs(Math.sin(sec * 3.2 + idx)) * 0.08;
        vis.tilt *= 0.8;
      }
      if (vis.squash > 0) vis.squash = Math.max(0, vis.squash - dt);
      if (vis.diceTimer > 0) vis.diceTimer = Math.max(0, vis.diceTimer - dt);

      drawList.push({ p, wx: vis.wx, wy: vis.wy, vis });
    });

    drawList.sort((a, b) => a.wy - b.wy);
    drawList.forEach(({ p, wx, wy, vis }) => {
      this.drawPlayerFigurine(p, wx, wy, vis, sec);
    });

    // 5. Projectiles (in world space so they track with camera zoom!)
    this.projectiles = this.projectiles.filter((pr) => {
      pr.t += dt * 2.5;
      if (pr.t >= 1) return false;
      const wx = pr.from.wx + (pr.to.wx - pr.from.wx) * pr.t;
      const wy = pr.from.wy + (pr.to.wy - pr.from.wy) * pr.t;
      const sp = this.worldToScreen(wx, wy);
      const arcY = Math.sin(pr.t * Math.PI) * sp.unit * 2.6;
      ctx.save();
      ctx.font = `${Math.round(sp.unit * 1.3)}px "Apple Color Emoji", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(pr.emoji, sp.x, sp.y - arcY);
      ctx.restore();
      return true;
    });

    // 6. Particles
    this.particles = this.particles.filter((pt) => {
      if (pt.world) {
        pt.wx += pt.vx;
        pt.wy += pt.vy;
        pt.vy += 0.0012;
        pt.life -= dt * 1.35;
        if (pt.life <= 0) return false;
        const sp = this.worldToScreen(pt.wx, pt.wy);
        ctx.save();
        ctx.globalAlpha = Math.min(1, pt.life);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y - sp.unit * 0.5, pt.size * Math.sqrt(this.cam.zoom), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        return true;
      }
      pt.x += pt.vx;
      pt.y += pt.vy;
      pt.vy += 0.14;
      pt.life -= dt * 1.2;
      if (pt.life <= 0) return false;
      ctx.save();
      ctx.globalAlpha = Math.min(1, pt.life);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return true;
    });

    // 7. Floating numbers in world space
    this.floats = this.floats.filter((fl) => {
      fl.offsetY += dt * 46;
      fl.life -= dt * 0.9;
      if (fl.life <= 0) return false;
      const sp = this.worldToScreen(fl.wx, fl.wy);
      ctx.save();
      ctx.globalAlpha = Math.min(1, fl.life);
      ctx.font = `900 ${Math.round(20 * Math.sqrt(this.cam.zoom))}px "Nunito", "PingFang TC", sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = '#FFFFFF';
      ctx.strokeText(fl.text, sp.x, sp.y - sp.unit * 1.8 - fl.offsetY);
      ctx.fillStyle = fl.color;
      ctx.fillText(fl.text, sp.x, sp.y - sp.unit * 1.8 - fl.offsetY);
      ctx.restore();
      return true;
    });

    ctx.restore();
  }
}

window.SunnyBoardRenderer = SunnyBoardRenderer;
