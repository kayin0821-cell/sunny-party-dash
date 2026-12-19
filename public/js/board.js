// Sunny Party Dash 2.5 — 6-Bone Skeletal Limb-Stride Character Rig, 3D Props & Deliberate Follow-Camera Engine
class SunnyBoardRenderer {
  constructor(canvas, onSpotlightBanner) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onSpotlightBanner = onSpotlightBanner || (() => {});
    this.state = null;
    this.bgImages = {};
    this.charSprites = {}; // id -> cropped full sprite
    this.charRigs = {};    // id -> { head, torso, leftArm, rightArm, leftLeg, rightLeg, w, h }
    this.propSprites = {}; // 'itembox' | 'bomb' -> cutout canvas

    this.cam = { x: 0, y: 0, zoom: 1.0, targetX: 0, targetY: 0, targetZoom: 1.0 };
    this.spotlightActorId = null;

    this.displayTile = {};
    this.playerVisuals = {}; // pid -> { wx, wy, walkPhase, isWalking, facing, facingScale, squash, cheer, diceVal, diceBonus, diceTimer }
    this.playbackTimers = [];
    this.isPlayingTimeline = false;

    this.particles = [];
    this.floats = [];
    this.projectiles = [];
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
        const clean = this.cutoutWhiteBackground(img);
        this.charSprites[id] = clean;
        this.charRigs[id] = this.buildCharacterRig(clean);
      };
      img.src = `/assets/chars/${id}.jpg`;
    });

    [
      ['itembox', '/assets/props/itembox.jpg'],
      ['bomb', '/assets/props/bomb.jpg'],
    ].forEach(([key, src]) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        this.propSprites[key] = this.cutoutWhiteBackground(img);
      };
      img.src = src;
    });
  }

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
      return d[p] > 226 && d[p + 1] > 226 && d[p + 2] > 226;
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
      d[idx * 4 + 3] = 0;
      const x = idx % w;
      const y = (idx / w) | 0;
      push(x + 1, y); push(x - 1, y); push(x, y + 1); push(x, y - 1);
    }

    let minX = w, minY = h, maxX = 0, maxY = 0;
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = y * w + x;
        if (d[idx * 4 + 3] > 0) {
          if (visited[idx - 1] || visited[idx + 1] || visited[idx - w] || visited[idx + w]) {
            const p = idx * 4;
            if (d[p] > 208 && d[p + 1] > 208 && d[p + 2] > 208) d[p + 3] = 85;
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

  // Slice cutout chibi sprite into 6 soft-feathered skeletal bone parts!
  buildCharacterRig(srcCanvas) {
    const w = srcCanvas.width;
    const h = srcCanvas.height;
    const srcData = srcCanvas.getContext('2d').getImageData(0, 0, w, h).data;

    const extractPart = (x0f, x1f, y0f, y1f, feather = 0.045) => {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const cctx = c.getContext('2d');
      const out = cctx.createImageData(w, h);
      const od = out.data;

      const smooth = (val, edge0, edge1) => {
        if (edge0 === edge1) return 1;
        const t = Math.max(0, Math.min(1, (val - edge0) / (edge1 - edge0)));
        return t * t * (3 - 2 * t);
      };

      for (let y = 0; y < h; y++) {
        const ny = y / h;
        if (ny < y0f - feather || ny > y1f + feather) continue;
        const wy = (y0f > 0 ? smooth(ny, y0f - feather, y0f + feather) : 1) *
                   (y1f < 1 ? (1 - smooth(ny, y1f - feather, y1f + feather)) : 1);
        for (let x = 0; x < w; x++) {
          const nx = x / w;
          if (nx < x0f - feather || nx > x1f + feather) continue;
          const p = (y * w + x) * 4;
          if (srcData[p + 3] === 0) continue;
          const wx = (x0f > 0 ? smooth(nx, x0f - feather, x0f + feather) : 1) *
                     (x1f < 1 ? (1 - smooth(nx, x1f - feather, x1f + feather)) : 1);
          const mask = wx * wy;
          if (mask <= 0.01) continue;
          od[p] = srcData[p];
          od[p + 1] = srcData[p + 1];
          od[p + 2] = srcData[p + 2];
          od[p + 3] = Math.round(srcData[p + 3] * mask);
        }
      }
      cctx.putImageData(out, 0, 0);
      return c;
    };

    return {
      w, h,
      head:     extractPart(0.00, 1.00, 0.00, 0.55, 0.04),
      torso:    extractPart(0.20, 0.80, 0.45, 0.79, 0.045),
      leftArm:  extractPart(0.00, 0.27, 0.45, 0.80, 0.035),
      rightArm: extractPart(0.73, 1.00, 0.45, 0.80, 0.035),
      leftLeg:  extractPart(0.08, 0.51, 0.73, 1.00, 0.035),
      rightLeg: extractPart(0.49, 0.92, 0.73, 1.00, 0.035),
    };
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

  getBoardMetrics() {
    const rx = Math.min(this.w * 0.43, this.h * 0.68);
    const ry = Math.min(this.h * 0.37, rx * 0.62);
    return { cx: this.w * 0.5, cy: this.h * 0.54, rx, ry };
  }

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
          wx: t.wx, wy: t.wy,
          walkPhase: Math.random() * Math.PI * 2,
          isWalking: false,
          facing: 1,
          facingScale: 1,
          squash: 0,
          cheer: 0,
          diceVal: null,
          diceBonus: 0,
          diceTimer: 0,
        };
      }
    });
    Object.keys(this.playerVisuals).forEach((id) => {
      if (!ids.has(id)) {
        delete this.playerVisuals[id];
        delete this.displayTile[id];
      }
    });

    if (newState.phase !== 'resolving') {
      this.clearPlaybackTimers();
      this.isPlayingTimeline = false;
      this.spotlightActorId = null;
      this.cam.targetX = 0;
      this.cam.targetY = 0;
      this.cam.targetZoom = 1.0;

      if (newState.phase === 'planning' && (prevPhase !== 'planning' || prevRound !== newState.round)) {
        window.partySFX?.turnBell();
        if (newState.activePartyBanner) {
          window.partySFX?.alert();
          window.partySFX?.announce(newState.activePartyBanner, false, 'high');
          this.onSpotlightBanner(`${newState.activePartyBanner} ｜ 📱 快看手機丟骰子！`, 'event', 5200);
        } else {
          // Fixed reusable colloquial prompt so RAM cache hits 100% after round 1 (zero extra API quota!)
          const cue = newState.round === 1
            ? '第一回合開始囉，大家快拿起手機，選技能丟骰子吧！'
            : '下一回合開始囉，大家快看手機丟骰子！';
          window.partySFX?.announce(cue, true, 'high');
          this.onSpotlightBanner(`📱 第 ${newState.round} 回合開始！快看手機選技能＆丟骰子！🎲`, 'phone', 4500);
        }
      }
    }
  }

  focusCameraOnTile(tileId, zoom = 1.62) {
    if (!this.state) return;
    const t = this.state.tiles[tileId];
    if (!t) return;
    this.cam.targetX = t.wx * 0.78;
    this.cam.targetY = t.wy * 0.78;
    this.cam.targetZoom = zoom;
  }

  playTurnEvents(events) {
    this.clearPlaybackTimers();
    if (!this.state || !events || !events.length) return;

    this.isPlayingTimeline = true;
    this.state.players.forEach((p) => {
      const startTid = p.turnStartPos !== undefined ? p.turnStartPos : p.pos;
      this.displayTile[p.id] = startTid;
      const t = this.state.tiles[startTid] || this.state.tiles[0];
      if (this.playerVisuals[p.id]) {
        this.playerVisuals[p.id].wx = t.wx;
        this.playerVisuals[p.id].wy = t.wy;
        this.playerVisuals[p.id].isWalking = false;
      }
    });

    // Pick at most 2 top dramatic highlights in this round for voice commentary so we stay well within Gemini Free Tier RPM!
    const scoreDrama = (e) => {
      if (e.type === 'bomb' || e.type === 'swap') return 100;
      if (e.type === 'freeze' || e.type === 'magnet' || e.type === 'reflect') return 85;
      if (e.type === 'move_turn' && e.dramatic) {
        if ((e.subEvents || []).some((s) => s.type === 'treasure' || s.type === 'stomp')) return 95;
        return 70;
      }
      return 0;
    };
    const topVoiceSet = new Set(
      events
        .map((e, i) => ({ i, sc: scoreDrama(e) }))
        .filter((x) => x.sc > 0)
        .sort((a, b) => b.sc - a.sc)
        .slice(0, 2)
        .map((x) => x.i)
    );

    let cursorMs = 150;
    events.forEach((ev, idx) => {
      const dur = ev.durationMs || 1200;
      const shouldSpeak = topVoiceSet.has(idx);
      this.schedule(() => this.executeBeat(ev, dur, shouldSpeak), cursorMs);
      cursorMs += dur;
    });

    this.schedule(() => {
      this.spotlightActorId = null;
      this.cam.targetX = 0;
      this.cam.targetY = 0;
      this.cam.targetZoom = 1.0;
      this.isPlayingTimeline = false;
      if (this.state) {
        this.state.players.forEach((p) => { this.displayTile[p.id] = p.pos; });
      }
    }, cursorMs + 250);
  }

  executeBeat(ev, dur, shouldSpeak = false) {
    if (!this.state) return;
    const getTile = (tid) => this.state.tiles[tid] || this.state.tiles[0];
    this.spotlightActorId = ev.actorId || null;

    if (ev.type === 'shield' || ev.type === 'turbo' || ev.type === 'trap_place') {
      this.focusCameraOnTile(ev.focusTile, 1.52);
      this.onSpotlightBanner(ev.text, ev.type === 'trap_place' ? 'sabotage' : 'shield', dur);
      const t = getTile(ev.focusTile);
      if (this.playerVisuals[ev.actorId]) this.playerVisuals[ev.actorId].cheer = 0.8;
      this.burstWorld(t.wx, t.wy, ev.type === 'shield' ? '#22D3EE' : '#FACC15', 16);
      window.partySFX?.shield();
    } else if (ev.type === 'reflect') {
      this.focusCameraOnTile(ev.focusTile, 1.65);
      this.onSpotlightBanner(ev.text, 'shield', dur);
      if (shouldSpeak) window.partySFX?.announce(ev.text);
      const from = getTile(ev.fromTile ?? ev.focusTile);
      const to = getTile(ev.focusTile);
      this.spawnProjectileWorld(from, to, 'spark');
      this.schedule(() => {
        this.burstWorld(to.wx, to.wy, '#22D3EE', 24);
        this.addFloatWorld(to.wx, to.wy, '無敵反彈！', '#06B6D4');
        window.partySFX?.shield();
      }, 500);
    } else if (ev.type === 'bomb') {
      const from = getTile(ev.fromTile);
      const vicTile = getTile(ev.victimFrom ?? ev.toTile);
      this.focusCameraOnTile(ev.fromTile, 1.55);
      if (this.playerVisuals[ev.actorId]) this.playerVisuals[ev.actorId].cheer = 0.9;
      this.onSpotlightBanner(ev.text, 'sabotage', dur);
      if (shouldSpeak) window.partySFX?.announce(ev.text);
      this.schedule(() => {
        this.spawnProjectileWorld(from, vicTile, 'bomb');
        this.focusCameraOnTile(ev.victimFrom ?? ev.toTile, 1.72);
      }, 320);
      this.schedule(() => {
        this.focusCameraOnTile(ev.toTile, 1.78);
        this.displayTile[ev.targetId] = ev.toTile;
        if (this.playerVisuals[ev.targetId]) this.playerVisuals[ev.targetId].squash = 1.65;
        this.burstWorld(vicTile.wx, vicTile.wy, '#EF4444', 32);
        this.burstWorld(vicTile.wx, vicTile.wy, '#FACC15', 18);
        this.addFloatWorld(vicTile.wx, vicTile.wy, `-${ev.amount} 金幣!`, '#DC2626');
        this.shake = 18;
        window.partySFX?.bomb();
      }, 880);
    } else if (ev.type === 'freeze') {
      const from = getTile(ev.fromTile);
      const to = getTile(ev.focusTile);
      this.focusCameraOnTile(ev.focusTile, 1.68);
      this.onSpotlightBanner(ev.text, 'sabotage', dur);
      if (shouldSpeak) window.partySFX?.announce(ev.text);
      this.spawnProjectileWorld(from, to, 'ice');
      this.schedule(() => {
        this.burstWorld(to.wx, to.wy, '#7DD3FC', 26);
        this.addFloatWorld(to.wx, to.wy, '結冰禁足！', '#0284C7');
        window.partySFX?.freeze();
      }, 520);
    } else if (ev.type === 'magnet') {
      const from = getTile(ev.fromTile);
      const to = getTile(ev.focusTile);
      this.focusCameraOnTile(ev.fromTile, 1.58);
      this.onSpotlightBanner(ev.text, 'sabotage', dur);
      if (shouldSpeak) window.partySFX?.announce(ev.text);
      this.spawnProjectileWorld(from, to, 'coin');
      this.addFloatWorld(from.wx, from.wy, `-${ev.amount} 金幣`, '#DB2777');
      this.schedule(() => {
        this.focusCameraOnTile(ev.focusTile, 1.58);
        if (this.playerVisuals[ev.actorId]) this.playerVisuals[ev.actorId].cheer = 0.8;
        this.addFloatWorld(to.wx, to.wy, `+${ev.amount} 金幣`, '#16A34A');
        window.partySFX?.coin();
      }, 600);
    } else if (ev.type === 'swap') {
      const tA = getTile(ev.actorTo);
      const tB = getTile(ev.targetTo);
      this.focusCameraOnTile(ev.actorTo, 1.52);
      this.onSpotlightBanner(ev.text, 'sabotage', dur);
      if (shouldSpeak) window.partySFX?.announce(ev.text);
      this.schedule(() => {
        this.burstWorld(tA.wx, tA.wy, '#A855F7', 24);
        this.burstWorld(tB.wx, tB.wy, '#A855F7', 24);
        this.displayTile[ev.actorId] = ev.actorTo;
        this.displayTile[ev.targetId] = ev.targetTo;
        this.addFloatWorld(tA.wx, tA.wy, '位置互換！', '#7E22CE');
        window.partySFX?.swap();
      }, 420);
    } else if (ev.type === 'frozen_skip') {
      this.focusCameraOnTile(ev.focusTile, 1.52);
      this.onSpotlightBanner(ev.text, 'sabotage', dur);
      const t = getTile(ev.focusTile);
      this.addFloatWorld(t.wx, t.wy, '冰凍中...', '#0284C7');
      window.partySFX?.freeze();
    } else if (ev.type === 'move_turn') {
      const vis = this.playerVisuals[ev.actorId];
      const zoom = ev.dramatic ? 1.7 : 1.52;
      this.focusCameraOnTile(ev.fromTile, zoom);
      this.onSpotlightBanner(ev.text, ev.dramatic ? 'treasure' : 'good', dur);
      if (ev.dramatic && shouldSpeak) window.partySFX?.announce(ev.text);

      // 1. Pre-walk 520ms Dice Tumble Hold!
      if (vis) {
        vis.diceVal = ev.rolled;
        vis.diceBonus = ev.bonus || 0;
        vis.diceTimer = 1.05;
        vis.cheer = 0.45;
      }
      window.partySFX?.dice();

      // 2. Deliberate 340ms per-tile stride!
      const steps = ev.path || [];
      const stepMs = 340;

      steps.forEach((tid, sIdx) => {
        this.schedule(() => {
          this.displayTile[ev.actorId] = tid;
          this.focusCameraOnTile(tid, zoom);
          if (vis) {
            vis.isWalking = true;
            // Dust puff behind feet
            this.spawnDustPuff(vis.wx, vis.wy);
          }
          window.partySFX?.step(sIdx);
        }, 520 + sIdx * stepMs);
      });

      // 3. Landing & Payoff Reaction Hold!
      const landDelay = 520 + steps.length * stepMs;
      this.schedule(() => {
        if (vis) vis.isWalking = false;
        this.displayTile[ev.actorId] = ev.finalTile;
        this.focusCameraOnTile(ev.finalTile, zoom);
        const ft = getTile(ev.finalTile);

        (ev.subEvents || []).forEach((sub) => {
          if (sub.type === 'treasure') {
            if (vis) vis.cheer = 1.4;
            this.burstWorld(ft.wx, ft.wy, '#FACC15', 36);
            this.addFloatWorld(ft.wx, ft.wy, `奪得超級寶箱!`, '#D97706');
            this.shake = 10;
            window.partySFX?.treasure();
          } else if (sub.type === 'stomp') {
            if (vis) vis.cheer = 1.1;
            if (sub.targetId && this.playerVisuals[sub.targetId]) {
              this.playerVisuals[sub.targetId].squash = 1.75;
            }
            this.burstWorld(ft.wx, ft.wy, '#FB923C', 28);
            this.addFloatWorld(ft.wx, ft.wy, `踩扁 +${sub.amount}!`, '#DC2626');
            this.shake = 15;
            window.partySFX?.stomp();
          } else if (sub.type === 'highfive') {
            if (vis) vis.cheer = 1.1;
            this.burstWorld(ft.wx, ft.wy, '#4ADE80', 22);
            this.addFloatWorld(ft.wx, ft.wy, `隊友擊掌 +${sub.amount}`, '#16A34A');
            window.partySFX?.coin();
          } else if (sub.type === 'trap_hit') {
            if (vis) vis.squash = 1.45;
            this.burstWorld(ft.wx, ft.wy, '#FDE047', 24);
            this.addFloatWorld(ft.wx, ft.wy, `滑倒 -${sub.amount}`, '#DC2626');
            this.shake = 12;
            window.partySFX?.stomp();
          } else if (sub.type === 'tile_warp') {
            this.burstWorld(ft.wx, ft.wy, '#EC4899', 28);
            this.addFloatWorld(ft.wx, ft.wy, '傳送瞬移！', '#DB2777');
            window.partySFX?.swap();
          } else if (['lap', 'tile_bonus', 'tile_coin', 'event_good'].includes(sub.type)) {
            if (vis) vis.cheer = 0.8;
            this.burstWorld(ft.wx, ft.wy, '#FACC15', 16);
            if (sub.amount) this.addFloatWorld(ft.wx, ft.wy, `+${sub.amount}`, '#D97706');
            window.partySFX?.coin();
          }
        });
      }, landDelay);
    }
  }

  spawnDustPuff(wx, wy) {
    for (let i = 0; i < 3; i++) {
      this.particles.push({
        wx: wx + (Math.random() - 0.5) * 0.02,
        wy: wy + (Math.random() - 0.5) * 0.015,
        vx: (Math.random() - 0.5) * 0.008,
        vy: -0.005 - Math.random() * 0.006,
        size: 5 + Math.random() * 4,
        color: 'rgba(255, 253, 240, 0.85)',
        life: 0.55,
        world: true,
      });
    }
  }

  burstWorld(wx, wy, color, count = 16) {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 0.014 + Math.random() * 0.032;
      this.particles.push({
        wx, wy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 0.016,
        size: 4 + Math.random() * 5,
        color,
        life: 1.0,
        world: true,
      });
    }
  }

  spawnConfetti(count = 85) {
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
    this.floats.push({ wx, wy, offsetY: 0, text, color, life: 1.4 });
  }

  spawnProjectileWorld(fromTile, toTile, kind) {
    this.projectiles.push({
      from: { wx: fromTile.wx, wy: fromTile.wy },
      to: { wx: toTile.wx, wy: toTile.wy },
      kind,
      t: 0,
    });
  }

  getThemeColors() {
    const theme = this.state?.map?.theme || 'island';
    if (theme === 'lava') {
      return {
        curbDark: '#451A03', curbMid: '#9A3412', walkTop: '#FED7AA', walkLine: '#F97316',
        plankTop: '#94A3B8', plankSide: '#475569', rope: '#F59E0B', post: '#78350F',
      };
    }
    if (theme === 'ice') {
      return {
        curbDark: '#0369A1', curbMid: '#38BDF8', walkTop: '#F0F9FF', walkLine: '#BAE6FD',
        plankTop: '#BAE6FD', plankSide: '#0284C7', rope: '#E0F2FE', post: '#075985',
      };
    }
    return {
      curbDark: '#92400E', curbMid: '#F59E0B', walkTop: '#FEF3C7', walkLine: '#FDE68A',
      plankTop: '#D97706', plankSide: '#78350F', rope: '#FDE047', post: '#78350F',
    };
  }

  // Clean Architectural 3D Promenade Causeway & Detailed 3D Plank Suspension Bridges (ZERO Background Emojis!)
  drawIslandArchitecture(sec, tc) {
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

    // 1. Soft water drop-shadow beneath outer stone causeway
    traceSmoothLoop(u * 0.36);
    ctx.lineWidth = u * 1.95;
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.28)';
    ctx.stroke();

    // 2. 3D Extruded Stone Causeway Wall
    traceSmoothLoop(u * 0.22);
    ctx.lineWidth = u * 1.78;
    ctx.strokeStyle = tc.curbDark;
    ctx.stroke();

    // 3. Beveled Gold/Sandstone Trim
    traceSmoothLoop(u * 0.08);
    ctx.lineWidth = u * 1.74;
    ctx.strokeStyle = tc.curbMid;
    ctx.stroke();

    // 4. Smooth Sunlit Promenade Walkway Top
    traceSmoothLoop(0);
    ctx.lineWidth = u * 1.44;
    ctx.strokeStyle = tc.walkTop;
    ctx.stroke();

    // Subtle inner stone inlay line
    traceSmoothLoop(0);
    ctx.lineWidth = u * 1.1;
    ctx.strokeStyle = tc.walkLine;
    ctx.stroke();

    // 5. Detailed 3D Wooden / Steel / Crystal Plank Suspension Bridges!
    const drawPlankBridge = (chainIds) => {
      const bpts = chainIds.map((id) => {
        const t = this.state.tiles[id];
        return this.worldToScreen(t.wx, t.wy);
      });

      // Water shadow
      ctx.beginPath();
      bpts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y + u * 0.45) : ctx.lineTo(p.x, p.y + u * 0.45)));
      ctx.lineWidth = u * 1.4;
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.26)';
      ctx.stroke();

      // Left & Right support cables underneath planks
      for (let s = 0; s < bpts.length - 1; s++) {
        const a = bpts[s];
        const b = bpts[s + 1];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const len = Math.hypot(dx, dy) || 1;
        const nx = (-dy / len) * u * 0.56;
        const ny = (dx / len) * u * 0.34;

        // Twin rope rails
        ctx.strokeStyle = tc.plankSide;
        ctx.lineWidth = Math.max(2.5, u * 0.12);
        [-1, 1].forEach((side) => {
          ctx.beginPath();
          ctx.moveTo(a.x + nx * side, a.y + ny * side);
          ctx.lineTo(b.x + nx * side, b.y + ny * side);
          ctx.stroke();
        });

        // Individual 3D Shaded Bridge Planks along segment!
        const plankCount = 5;
        for (let k = 1; k < plankCount; k++) {
          const t = k / plankCount;
          const px = a.x + dx * t;
          const py = a.y + dy * t;
          // Plank thickness shadow
          ctx.beginPath();
          ctx.moveTo(px - nx * 0.95, py - ny * 0.95 + 3);
          ctx.lineTo(px + nx * 0.95, py + ny * 0.95 + 3);
          ctx.lineWidth = u * 0.24;
          ctx.strokeStyle = tc.plankSide;
          ctx.stroke();
          // Plank top face
          ctx.beginPath();
          ctx.moveTo(px - nx * 0.95, py - ny * 0.95);
          ctx.lineTo(px + nx * 0.95, py + ny * 0.95);
          ctx.lineWidth = u * 0.21;
          ctx.strokeStyle = tc.plankTop;
          ctx.stroke();
        }
      }

      // 3D Bridge Bollard Posts + Hanging Rope Handrails
      for (let s = 0; s < bpts.length - 1; s++) {
        const a = bpts[s];
        const b = bpts[s + 1];
        const mx = (a.x + b.x) / 2;
        const my = (a.y + b.y) / 2 + u * 0.08;
        ctx.beginPath();
        ctx.moveTo(a.x - u * 0.48, a.y - u * 0.35);
        ctx.quadraticCurveTo(mx - u * 0.48, my - u * 0.15, b.x - u * 0.48, b.y - u * 0.35);
        ctx.moveTo(a.x + u * 0.48, a.y - u * 0.35);
        ctx.quadraticCurveTo(mx + u * 0.48, my - u * 0.15, b.x + u * 0.48, b.y - u * 0.35);
        ctx.lineWidth = Math.max(2, u * 0.08);
        ctx.strokeStyle = tc.rope;
        ctx.stroke();
      }
    };

    drawPlankBridge([7, 28, 29, 30, 31, 17]);
    drawPlankBridge([20, 32, 33, 34, 35, 4]);

    // Clean 3D Wooden Signpost Badges at Fork Tiles (7 & 20)
    [7, 20].forEach((fid) => {
      const ft = this.state.tiles[fid];
      if (!ft) return;
      const fp = this.worldToScreen(ft.wx, ft.wy);
      const lbl = '捷徑岔路';
      ctx.save();
      ctx.font = `900 ${Math.max(10, Math.round(u * 0.36))}px "Nunito", "PingFang TC", sans-serif`;
      const tw = ctx.measureText(lbl).width + 16;
      // Wooden post
      ctx.fillStyle = '#78350F';
      ctx.fillRect(fp.x - 2.5, fp.y + u * 0.35, 5, u * 0.38);
      // 3D Plaque
      ctx.fillStyle = '#92400E';
      ctx.beginPath();
      ctx.roundRect(fp.x - tw / 2, fp.y + u * 0.62, tw, u * 0.54, 7);
      ctx.fill();
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#FEF08A';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(lbl, fp.x, fp.y + u * 0.89);
      ctx.restore();
    });

    ctx.restore();
  }

  // Custom Shaded 3D Vector Emblem Helpers (ZERO Emojis on Board!)
  draw3DCoinEmblem(ctx, x, y, r) {
    const g = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
    g.addColorStop(0, '#FEF08A');
    g.addColorStop(0.5, '#FACC15');
    g.addColorStop(1, '#CA8A04');
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.72, 0, 0, Math.PI * 2);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = '#A16207';
    ctx.stroke();
    // Inner vertical Mario coin slot!
    ctx.fillStyle = '#FEF9C3';
    ctx.strokeStyle = '#B45309';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(x - r * 0.18, y - r * 0.38, r * 0.36, r * 0.76, 2);
    ctx.fill();
    ctx.stroke();
  }

  draw3DStarEmblem(ctx, x, y, r, fill = '#FACC15', stroke = '#B45309') {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const rad = i % 2 === 0 ? r : r * 0.46;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const px = x + Math.cos(a) * rad;
      const py = y + Math.sin(a) * rad * 0.78;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }

  draw3DTreasureChest(ctx, x, y, u, sec, seed = 0) {
    const bob = Math.sin(sec * 3.8 + seed) * (u * 0.14);
    const cy = y - u * 0.62 + bob;
    const cw = u * 0.92;
    const ch = u * 0.68;

    ctx.save();
    // Golden radiant halo behind chest
    const rg = ctx.createRadialGradient(x, cy, 2, x, cy, u * 0.95);
    rg.addColorStop(0, 'rgba(254, 240, 138, 0.85)');
    rg.addColorStop(0.55, 'rgba(250, 204, 21, 0.32)');
    rg.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(x, cy, u * 0.95, 0, Math.PI * 2);
    ctx.fill();

    // Floating shadow on pad
    ctx.beginPath();
    ctx.ellipse(x, y - u * 0.08, cw * 0.52, cw * 0.24, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.32)';
    ctx.fill();

    // 3D Chest Base Box (rich crimson-mahogany + bold dark outline)
    ctx.fillStyle = '#991B1B';
    ctx.strokeStyle = '#451A03';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.roundRect(x - cw / 2, cy - ch * 0.15, cw, ch * 0.62, 6);
    ctx.fill();
    ctx.stroke();

    // 3D Domed Chest Lid
    const lidG = ctx.createLinearGradient(x, cy - ch * 0.62, x, cy);
    lidG.addColorStop(0, '#EF4444');
    lidG.addColorStop(1, '#B91C1C');
    ctx.fillStyle = lidG;
    ctx.beginPath();
    ctx.roundRect(x - cw * 0.53, cy - ch * 0.55, cw * 1.06, ch * 0.45, [10, 10, 3, 3]);
    ctx.fill();
    ctx.stroke();

    // Gleaming Gold Trim Straps & Center Lock Clasp
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(x - cw * 0.34, cy - ch * 0.53, cw * 0.12, ch * 0.98);
    ctx.fillRect(x + cw * 0.22, cy - ch * 0.53, cw * 0.12, ch * 0.98);
    ctx.fillRect(x - cw * 0.52, cy - ch * 0.14, cw * 1.04, ch * 0.13);

    // Center Golden Lock Plate
    ctx.fillStyle = '#FEF08A';
    ctx.strokeStyle = '#92400E';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x - cw * 0.14, cy - ch * 0.22, cw * 0.28, ch * 0.3, 4);
    ctx.fill();
    ctx.stroke();

    // Orbiting 4-point sparkle
    const sx = x + Math.cos(sec * 3 + seed) * cw * 0.62;
    const sy = cy - ch * 0.45 + Math.sin(sec * 4 + seed) * 4;
    this.draw3DStarEmblem(ctx, sx, sy, u * 0.18, '#FEF9C3', '#F59E0B');
    ctx.restore();
  }

  draw3DBananaTrap(ctx, x, y, u) {
    ctx.save();
    ctx.translate(x + u * 0.22, y - u * 0.18);
    const r = u * 0.34;
    ctx.strokeStyle = '#451A03';
    ctx.lineWidth = 2.2;
    // 3 splayed glossy yellow peels
    [-0.9, 0, 0.9].forEach((ang) => {
      ctx.save();
      ctx.rotate(ang);
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.ellipse(0, r * 0.45, r * 0.28, r * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    });
    // upright banana stem tip
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.2, r * 0.24, r * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#78350F';
    ctx.beginPath();
    ctx.arc(0, -r * 0.6, r * 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  getSpacePalette(type) {
    switch (type) {
      case 'start':  return { rim: '#FACC15', side: '#B45309', inner: '#FFFBEB' };
      case 'coin':   return { rim: '#FDE047', side: '#B45309', inner: '#FEF9C3' };
      case 'bonus':  return { rim: '#FB923C', side: '#9A3412', inner: '#FFEDD5' };
      case 'item':   return { rim: '#C084FC', side: '#581C87', inner: '#F3E8FF' };
      case 'boost':  return { rim: '#34D399', side: '#065F46', inner: '#D1FAE5' };
      case 'warp':   return { rim: '#F472B6', side: '#9D174D', inner: '#FCE7F3' };
      case 'event':  return { rim: '#38BDF8', side: '#075985', inner: '#E0F2FE' };
      case 'fork':   return { rim: '#FBBF24', side: '#78350F', inner: '#FEF3C7' };
      default:       return { rim: '#E2E8F0', side: '#475569', inner: '#FFFFFF' };
    }
  }

  drawBoardSpace(tile, sec, hasTreasure, trap) {
    const ctx = this.ctx;
    const pt = this.worldToScreen(tile.wx, tile.wy);
    const u = pt.unit;
    const rx = u * 0.68;
    const ry = rx * 0.58;
    const depth = Math.max(5, ry * 0.46);
    const pal = this.getSpacePalette(tile.type);

    ctx.save();
    // Contact shadow
    ctx.beginPath();
    ctx.ellipse(pt.x, pt.y + depth + 2.5, rx * 1.08, ry * 1.08, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.3)';
    ctx.fill();

    // 3D Cylinder Wall
    ctx.beginPath();
    ctx.ellipse(pt.x, pt.y + depth, rx, ry, 0, 0, Math.PI);
    ctx.lineTo(pt.x - rx, pt.y);
    ctx.ellipse(pt.x, pt.y, rx, ry, 0, Math.PI, 0, true);
    ctx.closePath();
    ctx.fillStyle = pal.side;
    ctx.fill();

    // Beveled Top Rim
    ctx.beginPath();
    ctx.ellipse(pt.x, pt.y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = pal.rim;
    ctx.fill();
    ctx.lineWidth = hasTreasure ? 3 : 1.8;
    ctx.strokeStyle = hasTreasure ? '#FEF08A' : 'rgba(255,255,255,0.9)';
    ctx.stroke();

    // Top Inner Medallion
    ctx.beginPath();
    ctx.ellipse(pt.x, pt.y, rx * 0.76, ry * 0.76, 0, 0, Math.PI * 2);
    ctx.fillStyle = pal.inner;
    ctx.fill();

    // Sculpted 3D Inlay Graphics per space type (NO cheap emojis!)
    if (tile.type === 'coin') {
      this.draw3DCoinEmblem(ctx, pt.x, pt.y, rx * 0.44);
    } else if (tile.type === 'bonus' || tile.type === 'start') {
      this.draw3DStarEmblem(
        ctx, pt.x, pt.y, rx * 0.52,
        tile.type === 'start' ? '#EF4444' : '#F97316',
        '#7C2D12'
      );
    } else if (tile.type === 'boost') {
      // Glowing double turbo chevrons
      ctx.strokeStyle = '#059669';
      ctx.lineWidth = Math.max(2.2, u * 0.09);
      ctx.lineCap = 'round';
      [-0.14, 0.14].forEach((off) => {
        ctx.beginPath();
        ctx.moveTo(pt.x - rx * 0.22 + off * rx, pt.y - ry * 0.32);
        ctx.lineTo(pt.x + rx * 0.14 + off * rx, pt.y);
        ctx.lineTo(pt.x - rx * 0.22 + off * rx, pt.y + ry * 0.32);
        ctx.stroke();
      });
    } else if (tile.type === 'warp') {
      // Animated spinning magic portal rings
      ctx.strokeStyle = '#DB2777';
      ctx.lineWidth = 2;
      for (let r = 0.22; r <= 0.56; r += 0.17) {
        ctx.beginPath();
        ctx.ellipse(pt.x, pt.y, rx * r, ry * r, sec * 2.5, 0, Math.PI * 1.5);
        ctx.stroke();
      }
    } else if (tile.type === 'event' || tile.type === 'fork') {
      ctx.font = `900 ${Math.max(11, Math.round(ry * 1.05))}px "Nunito", sans-serif`;
      ctx.fillStyle = tile.type === 'fork' ? '#B45309' : '#0284C7';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tile.type === 'fork' ? '⇄' : '?', pt.x, pt.y + 1);
    } else if (tile.type === 'item') {
      // Hovering Nano Banana 3D Rainbow Question Cube!
      const cube = this.propSprites.itembox;
      if (cube && !hasTreasure) {
        const hover = Math.sin(sec * 3.4 + tile.id) * (u * 0.11);
        const cs = u * 0.78;
        ctx.drawImage(cube, pt.x - cs / 2, pt.y - cs * 0.92 + hover, cs, cs);
      } else {
        this.draw3DStarEmblem(ctx, pt.x, pt.y, rx * 0.42, '#A855F7', '#581C87');
      }
    }

    if (trap) {
      this.draw3DBananaTrap(ctx, pt.x, pt.y, u);
    }

    if (hasTreasure) {
      this.draw3DTreasureChest(ctx, pt.x, pt.y, u, sec, tile.id);
    }

    ctx.restore();
  }

  // Draw 3D Isometric Tumbling Dice Cube (real shaded 3D pips!)
  draw3DDicePopup(ctx, x, y, u, val, bonus, timer) {
    const s = Math.max(24, u * 0.76);
    const pop = Math.min(1.12, 0.75 + timer * 0.5);
    const spinTumble = timer > 0.72 ? Math.sin(timer * 38) * 0.25 : 0;
    const shownVal = timer > 0.72 ? (1 + ((Math.floor(timer * 24)) % 6)) : val;

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(pop, pop);
    ctx.rotate(spinTumble);

    // 3D Rounded Golden-Rim White Dice Cube
    ctx.shadowColor = 'rgba(15, 23, 42, 0.35)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 4;

    ctx.fillStyle = '#E2E8F0';
    ctx.beginPath();
    ctx.roundRect(-s / 2, -s / 2 + 4, s, s, s * 0.22);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-s / 2, -s / 2, s, s, s * 0.22);
    ctx.fill();
    ctx.stroke();
    ctx.shadowColor = 'transparent';

    // Draw classic dice pips 1..6
    const pipR = Math.max(2.2, s * 0.088);
    const o = s * 0.25;
    const pipLayouts = {
      1: [[0, 0]],
      2: [[-o, -o], [o, o]],
      3: [[-o, -o], [0, 0], [o, o]],
      4: [[-o, -o], [o, -o], [-o, o], [o, o]],
      5: [[-o, -o], [o, -o], [0, 0], [-o, o], [o, o]],
      6: [[-o, -o], [o, -o], [-o, 0], [o, 0], [-o, o], [o, o]],
    };
    ctx.fillStyle = shownVal === 1 || shownVal === 4 ? '#EF4444' : '#1E293B';
    (pipLayouts[shownVal] || pipLayouts[6]).forEach(([px, py]) => {
      ctx.beginPath();
      ctx.arc(px, py, shownVal === 1 ? pipR * 1.35 : pipR, 0, Math.PI * 2);
      ctx.fill();
    });

    if (bonus > 0 && timer <= 0.72) {
      ctx.font = `900 ${Math.round(s * 0.48)}px "Nunito", sans-serif`;
      ctx.fillStyle = '#F59E0B';
      ctx.strokeStyle = '#FFF';
      ctx.lineWidth = 3;
      ctx.strokeText(`+${bonus}`, s * 0.85, 2);
      ctx.fillText(`+${bonus}`, s * 0.85, 2);
    }
    ctx.restore();
  }

  // Draw 6-Bone Articulated Skeletal Character Figurine!
  drawPlayerFigurine(p, wx, wy, vis, sec) {
    const ctx = this.ctx;
    const pt = this.worldToScreen(wx, wy);
    const u = pt.unit;
    const isRed = p.team === 'red';
    const teamColor = isRed ? '#EF4444' : '#3B82F6';
    const teamDark = isRed ? '#991B1B' : '#1E3A8A';
    const isSpotlight = this.spotlightActorId === p.id;
    const isWanted = this.state?.wantedPlayerId === p.id;

    // Stride physics: vertical bounce happens TWICE per full left-right stride cycle!
    const strideSin = vis.isWalking ? Math.sin(vis.walkPhase) : 0;
    const strideBounce = vis.isWalking
      ? Math.abs(Math.sin(vis.walkPhase)) * u * 0.24
      : (vis.cheer > 0 ? Math.abs(Math.sin(sec * 14)) * u * 0.32 : 0);

    const isSquashed = vis.squash > 0;
    const squashFactor = isSquashed ? Math.min(1, vis.squash * 1.5) : 0;
    const rootScaleX = 1 + squashFactor * 0.42;
    const rootScaleY = 1 - squashFactor * 0.58;

    ctx.save();

    if (isSpotlight) {
      ctx.beginPath();
      ctx.ellipse(pt.x, pt.y + 2, u * 0.92, u * 0.54, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(254, 240, 138, 0.45)';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#FACC15';
      ctx.stroke();
    }

    // Contact shadow on board space
    ctx.beginPath();
    ctx.ellipse(pt.x, pt.y + 3, u * 0.52, u * 0.28, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.36)';
    ctx.fill();

    // Pawn Pedestal Base (stays grounded; character strides on top of it!)
    ctx.translate(pt.x, pt.y);
    const baseRx = u * 0.5;
    const baseRy = u * 0.27;
    ctx.beginPath();
    ctx.ellipse(0, 4.5, baseRx, baseRy, 0, 0, Math.PI * 2);
    ctx.fillStyle = teamDark;
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, 0, baseRx, baseRy, 0, 0, Math.PI * 2);
    ctx.fillStyle = teamColor;
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = p.ready && this.state.phase === 'planning' ? '#FDE047' : '#FFFFFF';
    ctx.stroke();

    const rig = this.charRigs[p.avatar?.id];
    const figH = u * 1.78;

    // Articulated Character Root
    ctx.save();
    ctx.translate(0, -strideBounce);
    // Paper Mario smooth directional 3D flip + squash/stretch
    const flipX = Math.abs(vis.facingScale) < 0.15 ? 0.15 * Math.sign(vis.facingScale || 1) : vis.facingScale;
    ctx.scale(flipX * rootScaleX, rootScaleY);

    if (rig) {
      const aspect = rig.w / rig.h;
      const figW = figH * aspect;

      // Helper to draw a bone layer rotated & offset around its anatomical pivot (pxf, pyf in 0..1)
      const drawBone = (partCanvas, pxf, pyf, rotRad, offX = 0, offY = 0) => {
        const pivX = (pxf - 0.5) * figW;
        const pivY = -figH + pyf * figH;
        ctx.save();
        ctx.translate(pivX + offX, pivY + offY);
        ctx.rotate(rotRad);
        ctx.drawImage(partCanvas, -pxf * figW, -pyf * figH, figW, figH);
        ctx.restore();
      };

      const breath = Math.sin(sec * 2.8 + p.id.charCodeAt(2)) * 0.025;
      const walkLean = vis.isWalking ? 0.09 : 0;

      // Leg stride angles & alternating knee lift!
      const leftLegRot  = vis.isWalking ? strideSin * 0.42 : 0;
      const rightLegRot = vis.isWalking ? -strideSin * 0.42 : 0;
      const leftLift    = vis.isWalking ? -Math.max(0, strideSin) * figH * 0.11 : 0;
      const rightLift   = vis.isWalking ? -Math.max(0, -strideSin) * figH * 0.11 : 0;
      const leftStrideX = vis.isWalking ? strideSin * figW * 0.07 : 0;
      const rightStrideX = vis.isWalking ? -strideSin * figW * 0.07 : 0;

      // Arm swing (counter-phase to legs, or raised cheering!)
      const isCheering = vis.cheer > 0;
      const leftArmRot  = isCheering
        ? -0.58 + Math.sin(sec * 18) * 0.18
        : (vis.isWalking ? -strideSin * 0.36 : -breath * 1.4);
      const rightArmRot = isCheering
        ? 0.58 - Math.sin(sec * 18) * 0.18
        : (vis.isWalking ? strideSin * 0.36 : breath * 1.4);

      // Head independent nod & phase-lagged bob
      const headRot = vis.isWalking
        ? Math.sin(vis.walkPhase - 0.5) * 0.085
        : Math.sin(sec * 2.1 + p.id.charCodeAt(3)) * 0.04;
      const headBobY = vis.isWalking
        ? -Math.abs(Math.sin(vis.walkPhase - 0.35)) * figH * 0.035
        : breath * figH * 0.4;

      ctx.shadowColor = 'rgba(15, 23, 42, 0.28)';
      ctx.shadowBlur = 5;
      ctx.shadowOffsetY = 2;

      // Draw 6 bones in proper anatomical depth order!
      drawBone(rig.leftLeg,  0.36, 0.75, leftLegRot,  leftStrideX,  leftLift);
      drawBone(rig.rightLeg, 0.64, 0.75, rightLegRot, rightStrideX, rightLift);
      drawBone(rig.leftArm,  0.24, 0.50, leftArmRot,  0, headBobY * 0.5);
      drawBone(rig.torso,    0.50, 0.74, walkLean,    0, breath * figH * 0.25);
      drawBone(rig.rightArm, 0.76, 0.50, rightArmRot, 0, headBobY * 0.5);
      drawBone(rig.head,     0.50, 0.50, headRot,     0, headBobY);

      ctx.shadowColor = 'transparent';
    } else {
      ctx.fillStyle = teamColor;
      ctx.beginPath();
      ctx.arc(0, -figH * 0.45, u * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }

    if (p.frozen) {
      ctx.fillStyle = 'rgba(125, 211, 252, 0.55)';
      ctx.strokeStyle = '#E0F2FE';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-u * 0.66, -figH, u * 1.32, figH + 6, 10);
      ctx.fill();
      ctx.stroke();
    }

    if (p.shielded) {
      ctx.beginPath();
      ctx.arc(0, -figH * 0.48, u * 0.94, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(34, 211, 238, 0.22)';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#67E8F9';
      ctx.stroke();
    }
    ctx.restore();

    // Nameplate & Wanted Badge above head
    const labelY = -(figH * rootScaleY) - strideBounce - 13;
    ctx.font = `900 ${Math.max(11, Math.round(u * 0.36))}px "Nunito", "PingFang TC", sans-serif`;
    const labelText = isWanted ? `★通緝 ${p.name}` : p.name;
    const tw = Math.max(40, ctx.measureText(labelText).width + 14);
    const ph = Math.max(17, Math.round(u * 0.5));

    ctx.fillStyle = isWanted ? '#F59E0B' : (isRed ? 'rgba(220,38,38,0.93)' : 'rgba(37,99,235,0.93)');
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

    if (this.state.phase === 'planning' && p.ready && !p.isBot) {
      ctx.fillStyle = '#22C55E';
      ctx.beginPath();
      ctx.arc(tw / 2 + 4, labelY, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFF';
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText('✓', tw / 2 + 4, labelY + 1);
    }

    // 3D Tumbling Dice Cube above active character!
    if (vis.diceTimer > 0 && vis.diceVal) {
      this.draw3DDicePopup(ctx, 0, labelY - ph - u * 0.48, u, vis.diceVal, vis.diceBonus, vis.diceTimer);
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

    // Smooth cinematic camera glide
    const camLerp = Math.min(1, dt * 4.2);
    this.cam.x += (this.cam.targetX - this.cam.x) * camLerp;
    this.cam.y += (this.cam.targetY - this.cam.y) * camLerp;
    this.cam.zoom += (this.cam.targetZoom - this.cam.zoom) * camLerp;

    ctx.save();
    if (this.shake > 0.2) {
      ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
      this.shake *= 0.86;
    }

    // 1. Clean Nano Banana 3D Backdrop (with smooth parallax)
    const bgSrc = this.state?.map?.bg || '/assets/bg-island.jpg';
    const bgImg = this.bgImages[bgSrc];
    if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
      const overscan = 1.07 + (this.cam.zoom - 1) * 0.18;
      const scale = Math.max(this.w / bgImg.naturalWidth, this.h / bgImg.naturalHeight) * overscan;
      const dw = bgImg.naturalWidth * scale;
      const dh = bgImg.naturalHeight * scale;
      const px = (this.w - dw) / 2 - this.cam.x * 48;
      const py = (this.h - dh) / 2 - this.cam.y * 36;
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

    // 2. 3D Architectural Promenade Causeway & Plank Suspension Bridges
    const tc = this.getThemeColors();
    this.drawIslandArchitecture(sec, tc);

    // 3. 36 Sculpted 3D Board Spaces + 3D Props
    const sortedTiles = [...this.state.tiles].sort((a, b) => a.wy - b.wy);
    const treasureSet = new Set(this.state.treasures || []);
    const trapMap = {};
    (this.state.traps || []).forEach((tr) => { trapMap[tr.tileId] = tr; });

    sortedTiles.forEach((tile) => {
      this.drawBoardSpace(tile, sec, treasureSet.has(tile.id), trapMap[tile.id]);
    });

    // 4. Update & Draw 6-Bone Skeletal Figurines (deliberate walking speed!)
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
      const dx = targetWx - vis.wx;
      const dy = targetWy - vis.wy;
      const dist = Math.hypot(dx, dy);

      // Update facing direction whenever moving horizontally!
      if (Math.abs(dx) > 0.008) {
        vis.facing = dx >= 0 ? 1 : -1;
      }
      vis.facingScale += (vis.facing - vis.facingScale) * Math.min(1, dt * 14);

      // Steady, readable walking glide tuned to 340ms per tile!
      const moveAlpha = Math.min(1, dt * 6.8);
      vis.wx += dx * moveAlpha;
      vis.wy += dy * moveAlpha;

      if (dist > 0.008 || vis.isWalking) {
        vis.walkPhase += dt * 18.5; // crisp alternating left-right steps!
      }
      if (vis.squash > 0) vis.squash = Math.max(0, vis.squash - dt);
      if (vis.cheer > 0) vis.cheer = Math.max(0, vis.cheer - dt);
      if (vis.diceTimer > 0) vis.diceTimer = Math.max(0, vis.diceTimer - dt);

      drawList.push({ p, wx: vis.wx, wy: vis.wy, vis });
    });

    drawList.sort((a, b) => a.wy - b.wy);
    drawList.forEach(({ p, wx, wy, vis }) => {
      this.drawPlayerFigurine(p, wx, wy, vis, sec);
    });

    // 5. 3D Projectiles (Nano Banana 3D Bomb, 3D Coins, Ice Crystal, Sparks — NO Emojis!)
    this.projectiles = this.projectiles.filter((pr) => {
      pr.t += dt * 1.95; // slower, readable projectile arc (~520ms)
      if (pr.t >= 1) return false;
      const wx = pr.from.wx + (pr.to.wx - pr.from.wx) * pr.t;
      const wy = pr.from.wy + (pr.to.wy - pr.from.wy) * pr.t;
      const sp = this.worldToScreen(wx, wy);
      const arcY = Math.sin(pr.t * Math.PI) * sp.unit * 2.8;
      const py = sp.y - arcY;

      ctx.save();
      ctx.translate(sp.x, py);
      ctx.rotate(pr.t * Math.PI * 3);
      if (pr.kind === 'bomb' && this.propSprites.bomb) {
        const bs = sp.unit * 1.35;
        ctx.drawImage(this.propSprites.bomb, -bs / 2, -bs / 2, bs, bs);
      } else if (pr.kind === 'coin') {
        this.draw3DCoinEmblem(ctx, 0, 0, sp.unit * 0.45);
      } else if (pr.kind === 'ice') {
        ctx.fillStyle = '#7DD3FC';
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2.5;
        const r = sp.unit * 0.45;
        ctx.fillRect(-r, -r, r * 2, r * 2);
        ctx.strokeRect(-r, -r, r * 2, r * 2);
      } else {
        this.draw3DStarEmblem(ctx, 0, 0, sp.unit * 0.5, '#FACC15', '#EA580C');
      }
      ctx.restore();
      return true;
    });

    // 6. Particles
    this.particles = this.particles.filter((pt) => {
      if (pt.world) {
        pt.wx += pt.vx;
        pt.wy += pt.vy;
        pt.vy += 0.001;
        pt.life -= dt * 1.3;
        if (pt.life <= 0) return false;
        const sp = this.worldToScreen(pt.wx, pt.wy);
        ctx.save();
        ctx.globalAlpha = Math.min(1, pt.life);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y - sp.unit * 0.35, pt.size * Math.sqrt(this.cam.zoom), 0, Math.PI * 2);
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

    // 7. Floating Callouts
    this.floats = this.floats.filter((fl) => {
      fl.offsetY += dt * 40;
      fl.life -= dt * 0.85;
      if (fl.life <= 0) return false;
      const sp = this.worldToScreen(fl.wx, fl.wy);
      ctx.save();
      ctx.globalAlpha = Math.min(1, fl.life);
      ctx.font = `900 ${Math.round(20 * Math.sqrt(this.cam.zoom))}px "Nunito", "PingFang TC", sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = '#FFFFFF';
      ctx.strokeText(fl.text, sp.x, sp.y - sp.unit * 1.9 - fl.offsetY);
      ctx.fillStyle = fl.color;
      ctx.fillText(fl.text, sp.x, sp.y - sp.unit * 1.9 - fl.offsetY);
      ctx.restore();
      return true;
    });

    ctx.restore();
  }
}

window.SunnyBoardRenderer = SunnyBoardRenderer;
