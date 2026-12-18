// 2.5D Isometric Sunny Mario Party Canvas Board Renderer
class SunnyBoardRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.state = null;
    this.bgImages = {};
    this.particles = [];
    this.floats = [];
    this.projectiles = [];
    this.shake = 0;
    this.playerVisuals = {}; // pid -> { x, y, bounce, scaleX, scaleY }
    this.lastFrame = performance.now();
    this.preloadBackgrounds();
    this.resize();
    window.addEventListener('resize', () => this.resize());
    requestAnimationFrame((t) => this.loop(t));
  }

  preloadBackgrounds() {
    ['/assets/bg-island.jpg', '/assets/bg-lava.jpg', '/assets/bg-ice.jpg'].forEach((src) => {
      const img = new Image();
      img.src = src;
      this.bgImages[src] = img;
    });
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

  // Convert board grid (gx, gy in 1..7) to 2.5D isometric screen point
  gridToScreen(gx, gy) {
    const inGame = this.state && ['planning', 'resolving'].includes(this.state.phase);
    const usableW = inGame ? this.w * 0.72 : this.w;
    const cx = inGame ? usableW * 0.52 : this.w * 0.5;
    const cy = this.h * 0.56;
    const tileW = Math.min(usableW / 9.2, (this.h - 120) / 5.7);
    const tileH = tileW * 0.54;
    const rx = gx - 4;
    const ry = gy - 4;
    return {
      x: cx + (rx - ry) * (tileW * 0.62),
      y: cy + (rx + ry) * (tileH * 0.62),
      tileW: tileW * 0.54,
      tileH: tileH * 0.54,
    };
  }

  setState(newState) {
    this.state = newState;
    if (!newState) return;
    // Ensure visual entries exist for all players
    const ids = new Set();
    newState.players.forEach((p) => {
      ids.add(p.id);
      const tile = newState.tiles[p.pos] || newState.tiles[0];
      const pt = this.gridToScreen(tile.gx, tile.gy);
      if (!this.playerVisuals[p.id]) {
        this.playerVisuals[p.id] = { x: pt.x, y: pt.y, hop: 0 };
      }
    });
    Object.keys(this.playerVisuals).forEach((id) => {
      if (!ids.has(id)) delete this.playerVisuals[id];
    });
  }

  playTurnEvents(events) {
    if (!events || !events.length || !this.state) return;
    events.forEach((ev, idx) => {
      setTimeout(() => {
        if (!this.state) return;
        const actor = this.state.players.find((p) => p.id === ev.actorId);
        const target = ev.targetId ? this.state.players.find((p) => p.id === ev.targetId) : null;
        const getPt = (p) => {
          if (!p) return { x: this.w / 2, y: this.h / 2 };
          const t = this.state.tiles[p.pos] || this.state.tiles[0];
          return this.gridToScreen(t.gx, t.gy);
        };

        if (ev.type === 'bomb' && actor && target) {
          this.spawnProjectile(getPt(actor), getPt(target), '💣', '#EF4444');
          setTimeout(() => {
            this.burst(getPt(target), '#FF6B35', 24);
            this.addFloat(getPt(target), `💥 -${ev.amount}🪙`, '#FF3B30');
            this.shake = 14;
            window.partySFX?.bomb();
          }, 320);
        } else if (ev.type === 'freeze' && actor && target) {
          this.spawnProjectile(getPt(actor), getPt(target), '🧊', '#38BDF8');
          setTimeout(() => {
            this.burst(getPt(target), '#7DD3FC', 20);
            this.addFloat(getPt(target), '🧊 冰凍！', '#0EA5E9');
            window.partySFX?.freeze();
          }, 300);
        } else if (ev.type === 'magnet' && actor && target) {
          this.spawnProjectile(getPt(target), getPt(actor), '🪙', '#FACC15');
          this.addFloat(getPt(target), `🧲 -${ev.amount}🪙`, '#EC4899');
          window.partySFX?.coin();
        } else if (ev.type === 'swap' && actor && target) {
          this.burst(getPt(actor), '#A855F7', 16);
          this.burst(getPt(target), '#A855F7', 16);
          this.addFloat(getPt(actor), '🔀 交換!', '#9333EA');
          window.partySFX?.swap();
        } else if (ev.type === 'shield' && actor) {
          this.burst(getPt(actor), '#22D3EE', 14);
          this.addFloat(getPt(actor), '🛡️ 護盾!', '#06B6D4');
          window.partySFX?.shield();
        } else if (ev.type === 'treasure' && actor) {
          const pt = getPt(actor);
          this.burst(pt, '#FACC15', 30);
          this.addFloat(pt, `🎁 +1 寶箱!`, '#F59E0B');
          this.shake = 8;
          window.partySFX?.treasure();
        } else if (ev.type === 'trap_hit' && actor) {
          const pt = getPt(actor);
          this.burst(pt, '#FDE047', 18);
          this.addFloat(pt, `🍌 -${ev.amount}🪙`, '#DC2626');
          this.shake = 10;
          window.partySFX?.bomb();
        } else if (['tile_coin', 'tile_bonus', 'lap', 'event_good'].includes(ev.type) && actor) {
          const pt = getPt(actor);
          this.burst(pt, '#FACC15', 12);
          if (ev.amount) this.addFloat(pt, `+${ev.amount}🪙`, '#F59E0B');
          window.partySFX?.coin();
        } else if (ev.type === 'move' && actor) {
          window.partySFX?.jump();
        }
      }, idx * 550);
    });
  }

  burst(pt, color, count = 16) {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 2 + Math.random() * 5;
      this.particles.push({
        x: pt.x,
        y: pt.y - 16,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 2.5,
        size: 4 + Math.random() * 5,
        color,
        life: 1.0,
      });
    }
  }

  spawnConfetti(count = 60) {
    const colors = ['#FF4D4D', '#3B82F6', '#FACC15', '#22C55E', '#EC4899', '#A855F7'];
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: Math.random() * this.w,
        y: -10 - Math.random() * 120,
        vx: (Math.random() - 0.5) * 3,
        vy: 2 + Math.random() * 4,
        size: 6 + Math.random() * 6,
        color: colors[i % colors.length],
        life: 2.2,
      });
    }
  }

  addFloat(pt, text, color) {
    this.floats.push({ x: pt.x, y: pt.y - 38, text, color, life: 1.2 });
  }

  spawnProjectile(from, to, emoji, color) {
    this.projectiles.push({ from, to, emoji, color, t: 0 });
  }

  drawIsoTile(x, y, rx, ry, topColor, sideColor, strokeColor, icon, isHighlight) {
    const ctx = this.ctx;
    const depth = Math.max(10, ry * 0.48);

    // Drop shadow
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x, y - ry + depth + 6);
    ctx.lineTo(x + rx, y + depth + 6);
    ctx.lineTo(x, y + ry + depth + 6);
    ctx.lineTo(x - rx, y + depth + 6);
    ctx.closePath();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
    ctx.fill();

    // Left extruded side
    ctx.beginPath();
    ctx.moveTo(x - rx, y);
    ctx.lineTo(x, y + ry);
    ctx.lineTo(x, y + ry + depth);
    ctx.lineTo(x - rx, y + depth);
    ctx.closePath();
    ctx.fillStyle = sideColor;
    ctx.fill();

    // Right extruded side (slightly darker)
    ctx.beginPath();
    ctx.moveTo(x + rx, y);
    ctx.lineTo(x, y + ry);
    ctx.lineTo(x, y + ry + depth);
    ctx.lineTo(x + rx, y + depth);
    ctx.closePath();
    ctx.fillStyle = strokeColor;
    ctx.fill();

    // Top diamond face
    ctx.beginPath();
    ctx.moveTo(x, y - ry);
    ctx.lineTo(x + rx, y);
    ctx.lineTo(x, y + ry);
    ctx.lineTo(x - rx, y);
    ctx.closePath();
    ctx.fillStyle = topColor;
    ctx.fill();
    ctx.lineWidth = isHighlight ? 3.5 : 2;
    ctx.strokeStyle = isHighlight ? '#FEF08A' : 'rgba(255,255,255,0.85)';
    ctx.stroke();

    // Glossy inner shine
    ctx.beginPath();
    ctx.moveTo(x, y - ry * 0.72);
    ctx.lineTo(x + rx * 0.65, y - ry * 0.08);
    ctx.lineTo(x, y + ry * 0.15);
    ctx.lineTo(x - rx * 0.65, y - ry * 0.08);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fill();

    if (icon) {
      ctx.font = `${Math.round(ry * 0.92)}px "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(icon, x, y + 1);
    }
    ctx.restore();
  }

  getTileStyle(type) {
    switch (type) {
      case 'start':  return ['#FFFFFF', '#E2E8F0', '#94A3B8', '🏁'];
      case 'coin':   return ['#FDE047', '#EAB308', '#CA8A04', '🪙'];
      case 'bonus':  return ['#FDBA74', '#F97316', '#C2410C', '🌟'];
      case 'item':   return ['#C4B5FD', '#8B5CF6', '#6D28D9', '🎴'];
      case 'boost':  return ['#6EE7B7', '#10B981', '#047857', '⚡'];
      case 'warp':   return ['#F9A8D4', '#EC4899', '#BE185D', '🌀'];
      case 'event':  return ['#7DD3FC', '#0EA5E9', '#0369A1', '❓'];
      default:       return ['#F8FAFC', '#CBD5E1', '#94A3B8', ''];
    }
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

    ctx.save();
    if (this.shake > 0.2) {
      ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
      this.shake *= 0.86;
    }

    // 1. Draw sunny backdrop image
    const bgSrc = this.state?.map?.bg || '/assets/bg-island.jpg';
    const bgImg = this.bgImages[bgSrc];
    if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
      const scale = Math.max(this.w / bgImg.naturalWidth, this.h / bgImg.naturalHeight);
      const dw = bgImg.naturalWidth * scale;
      const dh = bgImg.naturalHeight * scale;
      ctx.drawImage(bgImg, (this.w - dw) / 2, (this.h - dh) / 2, dw, dh);
    } else {
      const grad = ctx.createLinearGradient(0, 0, 0, this.h);
      grad.addColorStop(0, '#38BDF8');
      grad.addColorStop(1, '#0284C7');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.w, this.h);
    }

    if (!this.state) {
      ctx.restore();
      return;
    }

    // 2. Center island emblem glow (inside the board loop)
    const center = this.gridToScreen(4, 4);
    ctx.save();
    const rg = ctx.createRadialGradient(center.x, center.y, 10, center.x, center.y, center.tileW * 4.5);
    rg.addColorStop(0, 'rgba(255,255,255,0.28)');
    rg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(center.x, center.y, center.tileW * 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 3. Draw board tiles sorted back-to-front by (gx + gy)
    const sortedTiles = [...this.state.tiles].sort((a, b) => (a.gx + a.gy) - (b.gx + b.gy));
    const treasureSet = new Set(this.state.treasures || []);
    const trapMap = {};
    (this.state.traps || []).forEach((tr) => { trapMap[tr.tileId] = tr; });

    sortedTiles.forEach((tile) => {
      const pt = this.gridToScreen(tile.gx, tile.gy);
      const [top, side, dark, icon] = this.getTileStyle(tile.type);
      const hasTreasure = treasureSet.has(tile.id);
      this.drawIsoTile(pt.x, pt.y, pt.tileW, pt.tileH, top, side, dark, icon, hasTreasure);

      // Draw Trap (Banana Peel)
      if (trapMap[tile.id]) {
        ctx.save();
        ctx.font = `${Math.round(pt.tileH * 0.95)}px "Apple Color Emoji", sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('🍌', pt.x + pt.tileW * 0.25, pt.y - 6);
        ctx.restore();
      }

      // Draw Bobbing Treasure Chest
      if (hasTreasure) {
        const bob = Math.sin(sec * 4.5 + tile.id) * 6;
        ctx.save();
        // Golden aura
        ctx.beginPath();
        ctx.arc(pt.x, pt.y - 22 + bob, pt.tileH * 0.85, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(250, 204, 21, 0.35)';
        ctx.fill();
        ctx.font = `${Math.round(pt.tileH * 1.35)}px "Apple Color Emoji", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🎁', pt.x, pt.y - 22 + bob);
        ctx.restore();
      }
    });

    // 4. Center Fever Badge / Map Label
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (this.state.fever) {
      const pulse = 1 + Math.sin(sec * 8) * 0.06;
      ctx.translate(center.x, center.y);
      ctx.scale(pulse, pulse);
      ctx.font = '900 30px "Nunito", "PingFang TC", sans-serif';
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#991B1B';
      ctx.strokeText('🔥 FEVER TIME ×2 🔥', 0, -6);
      ctx.fillStyle = '#FEF08A';
      ctx.fillText('🔥 FEVER TIME ×2 🔥', 0, -6);
    } else {
      ctx.font = '900 22px "Nunito", "PingFang TC", sans-serif';
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(15,23,42,0.55)';
      ctx.strokeText(`${this.state.map.emoji} ${this.state.map.name}`, center.x, center.y);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(`${this.state.map.emoji} ${this.state.map.name}`, center.x, center.y);
    }
    ctx.restore();

    // 5. Group players by tile so overlapping tokens fan out cleanly
    const byTile = {};
    this.state.players.forEach((p) => {
      if (!byTile[p.pos]) byTile[p.pos] = [];
      byTile[p.pos].push(p);
    });

    // Smoothly interpolate player positions and sort by y for painter's order
    const drawList = [];
    this.state.players.forEach((p) => {
      const tile = this.state.tiles[p.pos] || this.state.tiles[0];
      const base = this.gridToScreen(tile.gx, tile.gy);
      const group = byTile[p.pos] || [p];
      const idx = group.indexOf(p);
      const spread = group.length > 1 ? 16 : 0;
      const angle = (Math.PI * 2 * idx) / group.length;
      const targetX = base.x + Math.cos(angle) * spread;
      const targetY = base.y + Math.sin(angle) * (spread * 0.55);

      const vis = this.playerVisuals[p.id] || { x: targetX, y: targetY, hop: 0 };
      const dist = Math.hypot(targetX - vis.x, targetY - vis.y);
      vis.x += (targetX - vis.x) * Math.min(1, dt * 8.5);
      vis.y += (targetY - vis.y) * Math.min(1, dt * 8.5);
      vis.hop = dist > 4 ? Math.abs(Math.sin(sec * 18)) * 18 : Math.abs(Math.sin(sec * 3.5 + p.pos)) * 4;
      this.playerVisuals[p.id] = vis;
      drawList.push({ p, x: vis.x, y: vis.y, hop: vis.hop });
    });

    drawList.sort((a, b) => a.y - b.y);
    drawList.forEach(({ p, x, y, hop }) => {
      this.drawPlayerToken(p, x, y, hop);
    });

    // 6. Projectiles
    this.projectiles = this.projectiles.filter((pr) => {
      pr.t += dt * 3.1;
      if (pr.t >= 1) return false;
      const px = pr.from.x + (pr.to.x - pr.from.x) * pr.t;
      const py = pr.from.y + (pr.to.y - pr.from.y) * pr.t - Math.sin(pr.t * Math.PI) * 90;
      ctx.save();
      ctx.font = '32px "Apple Color Emoji", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(pr.emoji, px, py);
      ctx.restore();
      return true;
    });

    // 7. Particles
    this.particles = this.particles.filter((pt) => {
      pt.x += pt.vx;
      pt.y += pt.vy;
      pt.vy += 0.14;
      pt.life -= dt * 1.4;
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

    // 8. Floating texts
    this.floats = this.floats.filter((fl) => {
      fl.y -= dt * 42;
      fl.life -= dt * 0.9;
      if (fl.life <= 0) return false;
      ctx.save();
      ctx.globalAlpha = Math.min(1, fl.life);
      ctx.font = '900 20px "Nunito", "PingFang TC", sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#FFFFFF';
      ctx.strokeText(fl.text, fl.x, fl.y);
      ctx.fillStyle = fl.color;
      ctx.fillText(fl.text, fl.x, fl.y);
      ctx.restore();
      return true;
    });

    ctx.restore();
  }

  drawPlayerToken(p, x, y, hop) {
    const ctx = this.ctx;
    const isRed = p.team === 'red';
    const teamColor = isRed ? '#EF4444' : '#3B82F6';
    const teamDark = isRed ? '#B91C1C' : '#1D4ED8';
    const r = 20;

    ctx.save();
    // Ground shadow
    ctx.beginPath();
    ctx.ellipse(x, y + 3, r * 0.85, r * 0.42, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(15,23,42,0.32)';
    ctx.fill();

    const py = y - 16 - hop;

    // Glossy 3D pawn disc
    ctx.beginPath();
    ctx.arc(x, py + 4, r, 0, Math.PI * 2);
    ctx.fillStyle = teamDark;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(x, py, r, 0, Math.PI * 2);
    ctx.fillStyle = teamColor;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = p.ready && this.state.phase === 'planning' ? '#FDE047' : '#FFFFFF';
    ctx.stroke();

    // Inner bright circle
    ctx.beginPath();
    ctx.arc(x, py, r - 4, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFDF5';
    ctx.fill();

    // Avatar Emoji
    ctx.font = '24px "Apple Color Emoji", "Segoe UI Emoji", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(p.avatar?.emoji || '🦊', x, py + 1);

    // Shield bubble
    if (p.shielded) {
      ctx.beginPath();
      ctx.arc(x, py, r + 6, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(34, 211, 238, 0.28)';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#67E8F9';
      ctx.stroke();
    }

    // Frozen cube
    if (p.frozen) {
      ctx.fillStyle = 'rgba(125, 211, 252, 0.58)';
      ctx.strokeStyle = '#E0F2FE';
      ctx.lineWidth = 2.5;
      ctx.fillRect(x - r - 2, py - r - 2, (r + 2) * 2, (r + 2) * 2);
      ctx.strokeRect(x - r - 2, py - r - 2, (r + 2) * 2, (r + 2) * 2);
    }

    // Ready checkmark badge during planning
    if (this.state.phase === 'planning' && p.ready && !p.isBot) {
      ctx.fillStyle = '#22C55E';
      ctx.beginPath();
      ctx.arc(x + r - 2, py - r + 2, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFF';
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText('✓', x + r - 2, py - r + 3);
    }

    // Crisp Name Pill
    ctx.font = '800 12px "Nunito", "PingFang TC", sans-serif';
    const tw = Math.max(44, ctx.measureText(p.name).width + 12);
    const pillY = py - r - 15;
    ctx.fillStyle = isRed ? 'rgba(220,38,38,0.92)' : 'rgba(37,99,235,0.92)';
    ctx.beginPath();
    ctx.roundRect(x - tw / 2, pillY - 9, tw, 18, 9);
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(p.name, x, pillY + 1);

    ctx.restore();
  }
}

window.SunnyBoardRenderer = SunnyBoardRenderer;
