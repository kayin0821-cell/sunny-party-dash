// Sunny Party Dash — Studio-Grade Polyphonic Tropical Ensemble, Convolution Reverb, Foley SFX & Live Voice Announcer
class PartySFX {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.dryBus = null;
    this.reverbBus = null;
    this.noiseBuf = null;
    this.muted = false;
    this.bgmOn = false;
    this.voiceOn = false;
    this.geminiTtsAvailable = false;
    this.roomCode = null;
    this.geminiVoices = [
      { id: 'Kore', label: 'AI台灣女主持' },
      { id: 'Puck', label: 'AI台灣男主持' },
    ];
    this.geminiVoiceIdx = -1;
    this.currentAudio = null;
    this.isAiSpeaking = false;
    this.ttsSeq = 0;
    this.twVoices = [];
    this.twVoiceIdx = -1;
    this.twVoice = null;
    this.bgmTimer = null;
    this.bgmStep = 0;
    this.initVoices();
    this.checkGeminiTts();
  }

  async checkGeminiTts() {
    try {
      const r = await fetch('/api/tts-status');
      const d = await r.json();
      this.geminiTtsAvailable = Boolean(d && d.geminiTts);
    } catch (_) {
      this.geminiTtsAvailable = false;
    this.roomCode = null;
    }
  }

  initVoices() {
    if (!('speechSynthesis' in window)) return;
    const pickVoice = () => {
      const voices = window.speechSynthesis.getVoices() || [];
      if (!voices.length) return;
      const twAll = voices.filter((v) => /zh[-_]TW/i.test(v.lang) || /Taiwan|臺灣|台灣|HsiaoChen|YunJhe|HsiaoYu|Meijia/i.test(v.name));
      // Rank official Microsoft Natural Online Taiwan voices #1, then Google Taiwan, then Apple Premium/Meijia
      const score = (v) => {
        if (/HsiaoChen.*Natural/i.test(v.name)) return 100;
        if (/YunJhe.*Natural/i.test(v.name)) return 95;
        if (/HsiaoYu.*Natural/i.test(v.name)) return 90;
        if (/Natural|Online/i.test(v.name)) return 85;
        if (/Google.*(國語|臺灣|Taiwan)/i.test(v.name)) return 75;
        if (/Premium|Enhanced|Siri/i.test(v.name)) return 65;
        if (/Meijia|美佳/i.test(v.name)) return 40;
        return 20;
      };
      this.twVoices = [...twAll].sort((a, b) => score(b) - score(a));
      if (!this.twVoices.length) {
        const zhFallback = voices.find((v) => /^zh/i.test(v.lang));
        if (zhFallback) this.twVoices = [zhFallback];
      }
      if (this.twVoiceIdx >= 0 && this.twVoices.length) {
        this.twVoice = this.twVoices[this.twVoiceIdx % this.twVoices.length];
      } else {
        this.twVoice = this.twVoices[0] || null;
      }
    };
    pickVoice();
    window.speechSynthesis.onvoiceschanged = pickVoice;
  }

  getShortVoiceLabel(v) {
    if (!v) return '預設';
    if (/HsiaoChen/i.test(v.name)) return '曉臻(自然)';
    if (/YunJhe/i.test(v.name)) return '允哲(自然)';
    if (/HsiaoYu/i.test(v.name)) return '曉雨(自然)';
    if (/Google/i.test(v.name)) return 'Google台灣';
    if (/Meijia|美佳/i.test(v.name)) return '美佳';
    return v.name.slice(0, 8);
  }

  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();

      // Master Glue Compressor + Warmth Output
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.knee.value = 18;
      comp.ratio.value = 4;
      comp.attack.value = 0.005;
      comp.release.value = 0.18;
      comp.connect(this.ctx.destination);
      this.master = comp;

      this.dryBus = this.ctx.createGain();
      this.dryBus.gain.value = 0.85;
      this.dryBus.connect(this.master);

      // Stereo Concert-Room Impulse Response Reverb (Warm acoustic space!)
      const convolver = this.ctx.createConvolver();
      convolver.buffer = this.buildReverbImpulse(1.35, 2.8);
      const revGain = this.ctx.createGain();
      revGain.gain.value = 0.28;
      convolver.connect(revGain);
      revGain.connect(this.master);
      this.reverbBus = convolver;

      // Cached 1.5s white/pink noise buffer for drums, shakers & explosions
      const len = Math.floor(this.ctx.sampleRate * 1.5);
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const nd = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) nd[i] = Math.random() * 2 - 1;
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  buildReverbImpulse(durationSec, decay) {
    const sr = this.ctx.sampleRate;
    const len = Math.floor(sr * durationSec);
    const buf = this.ctx.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const env = Math.pow(1 - i / len, decay);
        const white = Math.random() * 2 - 1;
        // Damped high frequencies for warm wooden hall sound
        lp = lp * 0.72 + white * 0.28;
        data[i] = lp * env;
      }
    }
    return buf;
  }

  // Acoustic Tropical Marimba / Steelpan Voice (Fundamental + 4x Wooden Overtone + Mallet Click)
  marimba(freq, dur = 0.28, vol = 0.15, delay = 0, pan = 0) {
    if (this.muted || !freq) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;

    const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (panner) panner.pan.setValueAtTime(pan, t0);
    const out = panner || this.dryBus;
    if (panner) {
      panner.connect(this.dryBus);
      panner.connect(this.reverbBus);
    }

    // Resonant wood fundamental
    const osc1 = ctx.createOscillator();
    const g1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, t0);
    g1.gain.setValueAtTime(0.0001, t0);
    g1.gain.linearRampToValueAtTime(vol, t0 + 0.006);
    g1.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
    osc1.connect(g1);
    g1.connect(out);
    osc1.start(t0);
    osc1.stop(t0 + dur + 0.02);

    // 4th harmonic mallet chime (gives authentic marimba wood sparkle!)
    const osc2 = ctx.createOscillator();
    const g2 = ctx.createGain();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 3.98, t0);
    g2.gain.setValueAtTime(0.0001, t0);
    g2.gain.linearRampToValueAtTime(vol * 0.34, t0 + 0.003);
    g2.gain.exponentialRampToValueAtTime(0.0005, t0 + Math.min(0.065, dur * 0.4));
    osc2.connect(g2);
    g2.connect(out);
    osc2.start(t0);
    osc2.stop(t0 + 0.08);
  }

  // Warm Brass / Electric Piano Pad Voice (Detuned dual oscillators through warm lowpass filter)
  warmVoice(freq, dur = 0.35, vol = 0.08, delay = 0, cutoff = 1800, slideTo = null) {
    if (this.muted || !freq) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;

    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(cutoff, t0);
    filt.frequency.exponentialRampToValueAtTime(Math.max(280, cutoff * 0.45), t0 + dur);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.018);
    g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
    filt.connect(g);
    g.connect(this.dryBus);
    g.connect(this.reverbBus);

    [-4, 4].forEach((cents) => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.detune.setValueAtTime(cents, t0);
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
      osc.connect(filt);
      osc.start(t0);
      osc.stop(t0 + dur + 0.03);
    });
  }

  // Acoustic Percussion Kit (Kick, Shaker/Hat, Woodblock/Bongo)
  kick(vol = 0.22, delay = 0) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, t0);
    osc.frequency.exponentialRampToValueAtTime(42, t0 + 0.13);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.16);
    osc.connect(g);
    g.connect(this.dryBus);
    osc.start(t0);
    osc.stop(t0 + 0.18);
  }

  shaker(vol = 0.045, dur = 0.055, delay = 0) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx || !this.noiseBuf) return;
    const t0 = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(7200, t0);
    hp.Q.value = 1.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
    src.connect(hp);
    hp.connect(g);
    g.connect(this.dryBus);
    src.start(t0, Math.random() * 0.5, dur + 0.02);
  }

  bongo(high = true, vol = 0.11, delay = 0) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const f = high ? 420 : 275;
    this.marimba(f, 0.09, vol, delay, high ? 0.25 : -0.25);
  }

  // --- FOLEY GAMEPLAY SFX ---

  // Crisp wooden/grass footstep on every single tile step!
  step(stepIndex = 0) {
    if (this.muted) return;
    const pitches = [290, 340];
    this.marimba(pitches[stepIndex % 2], 0.075, 0.11, 0);
    this.shaker(0.028, 0.035, 0);
  }

  // Tumbling wooden dice rattle + bright chime!
  dice() {
    [0, 0.06, 0.12, 0.19].forEach((d, i) => {
      this.bongo(i % 2 === 0, 0.13, d);
    });
    this.marimba(880, 0.22, 0.14, 0.24);
  }

  // Sparkling layered chime coin cascade
  coin() {
    this.marimba(1046.5, 0.14, 0.13, 0, -0.15);
    this.marimba(1318.5, 0.24, 0.14, 0.065, 0.15);
    this.marimba(1568.0, 0.32, 0.12, 0.13, 0);
  }

  jump() {
    this.warmVoice(310, 0.13, 0.09, 0, 1600, 620);
  }

  // Cartoon squash impact + comic bounce!
  stomp() {
    this.kick(0.32, 0);
    this.warmVoice(360, 0.22, 0.16, 0.02, 1400, 95);
    this.marimba(220, 0.16, 0.15, 0.1, 0);
  }

  // Lush Brass + Marimba Major-9th Treasure Fanfare!
  treasure() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, i) => {
      this.marimba(n, 0.34, 0.15, i * 0.07, (i - 2) * 0.15);
      if (i >= 2) this.warmVoice(n * 0.5, 0.42, 0.07, i * 0.07, 2200);
    });
  }

  // Deep Cinematic Explosion (Sub-bass punch + Filtered Crunch + Debris)
  bomb() {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx || !this.noiseBuf) return;
    const t0 = ctx.currentTime;
    this.kick(0.38, 0);
    this.warmVoice(140, 0.45, 0.18, 0, 900, 36);

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1600, t0);
    lp.frequency.exponentialRampToValueAtTime(140, t0 + 0.52);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.3, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.55);
    src.connect(lp);
    lp.connect(g);
    g.connect(this.dryBus);
    g.connect(this.reverbBus);
    src.start(t0, 0, 0.58);
  }

  // Crystalline Ice Shimmer
  freeze() {
    [1318.5, 1568, 2093, 1760].forEach((f, i) => {
      this.marimba(f, 0.18, 0.11, i * 0.045, (i % 2 ? 0.3 : -0.3));
    });
    this.shaker(0.07, 0.16, 0.04);
  }

  shield() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this.warmVoice(f, 0.28, 0.065, i * 0.035, 2400);
    });
  }

  swap() {
    this.warmVoice(392, 0.18, 0.11, 0, 2000, 784);
    this.warmVoice(784, 0.2, 0.11, 0.12, 2000, 523);
  }

  alert() {
    [587.33, 880, 1174.66].forEach((f, i) => {
      this.warmVoice(f, 0.24, 0.1, i * 0.09, 2400);
      this.marimba(f, 0.24, 0.13, i * 0.09);
    });
  }

  tick(urgent = false) {
    this.marimba(urgent ? 987.77 : 659.25, 0.1, urgent ? 0.14 : 0.08);
  }

  victory() {
    // Full Grand Party Brass + Marimba Chord Progression!
    const chords = [
      { t: 0.00, dur: 0.14, notes: [523.25, 659.25, 783.99] },
      { t: 0.16, dur: 0.14, notes: [523.25, 659.25, 783.99] },
      { t: 0.32, dur: 0.14, notes: [587.33, 739.99, 880.00] },
      { t: 0.48, dur: 0.48, notes: [523.25, 659.25, 783.99, 1046.5] },
    ];
    chords.forEach((c) => {
      this.kick(0.24, c.t);
      c.notes.forEach((n, idx) => {
        this.warmVoice(n, c.dur + 0.12, 0.08, c.t, 2600);
        this.marimba(n * 2, c.dur, 0.09, c.t + idx * 0.015);
      });
    });
  }

  // Unmistakable bright "Ding-Dong! Look at your phone!" bell cue at the start of every turn!
  turnBell() {
    this.marimba(783.99, 0.28, 0.19, 0, -0.2);
    this.warmVoice(783.99, 0.32, 0.08, 0, 2400);
    this.marimba(1046.5, 0.45, 0.22, 0.18, 0.2);
    this.warmVoice(1046.5, 0.5, 0.09, 0.18, 2600);
  }

  // Convert stiff HUD banner text into natural colloquial Taiwanese Mandarin!
  toTaiwanColloquial(rawText) {
    let s = rawText
      .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}★]/gu, '')
      .replace(/\s+/g, ' ')
      .trim();

    let m;
    if ((m = s.match(/^(.+?) 炸飛了 (.+?)！搶走 (\d+)/))) {
      return `哎唷喂呀，${m[1]}拿炸彈把${m[2]}炸飛了，還順手搶走${m[3]}枚金幣！`;
    }
    if ((m = s.match(/^(.+?) 一屁股踩扁 (.+?)！搶走 (\d+)/))) {
      return `太狠了吧，${m[1]}一屁股把${m[2]}踩扁，搶走了${m[3]}枚金幣！`;
    }
    if ((m = s.match(/^(.+?) 把 (.+?) 凍成冰磚/))) {
      return `好冷喔，${m[1]}把${m[2]}凍成冰棒了，快點敲手機救自己啊！`;
    }
    if ((m = s.match(/^(.+?) 與 (.+?) 瞬間交換位置/))) {
      return `乾坤大挪移！${m[1]}直接跟${m[2]}交換位置啦！`;
    }
    if ((m = s.match(/^(.+?) 吸走 (.+?) (\d+)/))) {
      return `吸金大法！${m[1]}從${m[2]}口袋吸走了${m[3]}枚金幣！`;
    }
    if ((m = s.match(/^(.+?) 奪得超級寶箱/))) {
      return `太幸運啦，恭喜${m[1]}搶到超級大寶箱！`;
    }
    if ((m = s.match(/^(.+?) 踩到香蕉皮滑倒/))) {
      return `小心腳下啊，${m[1]}踩到香蕉皮滑了一大跤！`;
    }
    if ((m = s.match(/^(.+?) 完美擋下 (.+?) 的/))) {
      return `漂亮！${m[1]}開無敵護盾，直接擋掉了${m[2]}的偷襲！`;
    }
    if ((m = s.match(/^(.+?) 完成第 (\d+) 圈/))) {
      return `${m[1]}跑完第${m[2]}圈囉，領取過起點大紅包！`;
    }
    if (s.includes('頭號通緝令')) {
      const w = s.match(/【(.+?)】/);
      return `注意注意，頭號通緝令來了！這回合誰打到${w ? w[1] : '第一名'}，賞金直接雙倍喔！大家快看手機丟骰子！`;
    }
    if (s.includes('流星寶箱大空投')) {
      return `哇，天降流星寶箱啦！吊橋捷徑上滿滿都是寶箱，大家快拿起手機丟骰子！`;
    }
    if (s.includes('FEVER TIME')) {
      return `最後狂熱衝刺時間，所有金幣跟寶箱分數通通兩倍！快拿起手機丟骰子喔！`;
    }

    return s
      .replace(/\+(\d+)/g, '加$1')
      .replace(/-(\d+)/g, '扣$1')
      .replace(/×2/g, '兩倍');
  }

  // Natural Taiwanese Mandarin Party Announcer
  // When AI Taiwan Host is active: never falls back to robotic browser voice, never cuts off mid-sentence!
  async announce(rawText, isColloquialAlready = false, priority = 'normal') {
    if (!this.voiceOn || this.muted || !rawText) return;
    const spoken = isColloquialAlready ? rawText : this.toTaiwanColloquial(rawText);
    if (!spoken) return;

    // 1. Official Gemini 2.5 Flash Neural Taiwan Host Mode
    if (this.geminiTtsAvailable && this.geminiVoiceIdx >= 0) {
      // Let an already-playing dramatic line finish naturally unless high-priority override
      if (this.isAiSpeaking && priority !== 'high') return;

      const seq = ++this.ttsSeq;
      if (this.currentAudio) {
        try { this.currentAudio.pause(); } catch (_) {}
        this.currentAudio = null;
      }
      this.isAiSpeaking = true;

      try {
        const gv = this.geminiVoices[this.geminiVoiceIdx % this.geminiVoices.length];
        const resp = await fetch('/api/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: spoken, voice: gv.id, roomCode: this.roomCode }),
        });
        if (!resp.ok || seq !== this.ttsSeq) {
          if (seq === this.ttsSeq) this.isAiSpeaking = false;
          return; // Stay clean (no jarring robotic voice mixed in!)
        }
        const blob = await resp.blob();
        if (seq !== this.ttsSeq) return;
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        audio.volume = 1.0;
        const cleanup = () => {
          URL.revokeObjectURL(url);
          if (this.currentAudio === audio) {
            this.currentAudio = null;
            this.isAiSpeaking = false;
          }
        };
        audio.onended = cleanup;
        audio.onerror = cleanup;
        this.currentAudio = audio;
        await audio.play().catch(() => cleanup());
      } catch (_) {
        if (seq === this.ttsSeq) this.isAiSpeaking = false;
      }
      return;
    }

    // 2. Local browser voice mode (only used if Gemini Key is not configured)
    if (!('speechSynthesis' in window)) return;
    if (!this.twVoice) this.initVoices();
    try {
      window.speechSynthesis.cancel();
      const ut = new SpeechSynthesisUtterance(spoken);
      if (this.twVoice) ut.voice = this.twVoice;
      ut.lang = 'zh-TW';
      ut.rate = 0.93;
      ut.pitch = 1.0;
      ut.volume = 0.98;
      window.speechSynthesis.speak(ut);
    } catch (_) {}
  }

  // Cycle through AI Taiwan Host voices (or local voices if Gemini Key isn't configured yet)
  async cycleVoice() {
    await this.checkGeminiTts();
    if (this.geminiTtsAvailable) {
      this.geminiVoiceIdx++;
      if (this.geminiVoiceIdx >= this.geminiVoices.length) {
        this.geminiVoiceIdx = -1;
        this.voiceOn = false;
        this.isAiSpeaking = false;
        if (this.currentAudio) { try { this.currentAudio.pause(); } catch (_) {} }
        return { on: false, label: '關' };
      }
      this.voiceOn = true;
      const gv = this.geminiVoices[this.geminiVoiceIdx];
      this.announce('哈囉大家好，歡迎來到陽光派對大亂鬥，祝大家今天手氣超旺抱走大獎喔！', true, 'high');
      return { on: true, label: gv.label };
    }

    this.initVoices();
    const maxChoices = Math.min(3, Math.max(1, this.twVoices.length));
    this.twVoiceIdx++;
    if (this.twVoiceIdx >= maxChoices) {
      this.twVoiceIdx = -1;
      this.voiceOn = false;
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
      return { on: false, label: '關' };
    }
    this.voiceOn = true;
    this.twVoice = this.twVoices[this.twVoiceIdx] || null;
    const label = this.getShortVoiceLabel(this.twVoice);
    this.announce(`哈囉大家好，我是台灣實況主播${label.replace(/\(.*\)/, '')}，祝大家手氣旺旺拿大獎！`, true);
    return { on: true, label };
  }

  // Rich Multi-Track Sunny Island Ensemble BGM (Marimba Lead + Warm Seventh Chords + Bass + Tropical Drums)
  toggleBgm(forceState = null) {
    this.bgmOn = forceState !== null ? forceState : !this.bgmOn;
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    if (this.bgmOn && !this.muted) {
      this.ensure();
      // 32-step (2-bar 16th/8th groove) Sunny Mario Party Tropical Progression: Cmaj7 -> Am7 -> Fmaj7 -> G7
      const lead = [
        659.25, 0, 783.99, 880.00, 783.99, 0, 659.25, 523.25,
        587.33, 659.25, 0, 880.00, 783.99, 0, 659.25, 0,
        698.46, 0, 880.00, 1046.5, 880.00, 783.99, 698.46, 659.25,
        587.33, 659.25, 783.99, 0, 1046.5, 0, 783.99, 0,
      ];
      const chords = {
        0:  [261.63, 329.63, 392.00, 493.88], // Cmaj7
        8:  [220.00, 261.63, 329.63, 392.00], // Am7
        16: [174.61, 261.63, 349.23, 440.00], // Fmaj7
        24: [196.00, 293.66, 349.23, 493.88], // G7
      };
      const bass = [
        130.81, 0, 0, 130.81, 196.00, 0, 130.81, 0,
        110.00, 0, 0, 110.00, 164.81, 0, 110.00, 0,
        87.31,  0, 0, 87.31,  130.81, 0, 174.61, 0,
        98.00,  0, 0, 98.00,  146.83, 0, 196.00, 0,
      ];

      this.bgmStep = 0;
      this.bgmTimer = setInterval(() => {
        if (this.muted || !this.bgmOn) return;
        const s = this.bgmStep % 32;

        // 1. Drums & Tropical Percussion
        if (s % 4 === 0) this.kick(0.14);
        if (s % 2 === 1) this.shaker(0.032, 0.045);
        if (s % 8 === 3 || s % 8 === 6) this.bongo(s % 8 === 3, 0.055);

        // 2. Warm Rhodes Chord Stab on bar changes & syncopations
        if (chords[s]) {
          chords[s].forEach((cf) => this.warmVoice(cf, 0.55, 0.024, 0, 1400));
        }

        // 3. Acoustic Bassline
        if (bass[s]) {
          this.warmVoice(bass[s], 0.22, 0.065, 0, 580);
        }

        // 4. Tropical Marimba Melody
        if (lead[s]) {
          this.marimba(lead[s], 0.24, 0.085, 0, Math.sin(s * 0.5) * 0.25);
        }

        this.bgmStep++;
      }, 165);
    }
    return this.bgmOn;
  }
}

window.partySFX = new PartySFX();
