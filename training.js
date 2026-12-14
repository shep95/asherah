/* Asherah Training: binaural beats + background sound, generated live with the Web Audio API. */
(() => {
  const T = window.TRAINING;
  if (!T) return;
  const $ = (s, el = document) => el.querySelector(s);
  const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (_) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} }
  };


  /* ---------------- Audio engine ---------------- */
  class Engine {
    constructor() {
      this.ctx = null;
      this.layers = [];
      this.timers = new Set();
    }
    /* setTimeout that forgets itself once it fires, so hours of looping don't pile up ids */
    later(fn, ms) {
      const id = setTimeout(() => { this.timers.delete(id); fn(); }, ms);
      this.timers.add(id);
    }
    init() {
      if (this.ctx) return;
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      const c = this.ctx;
      this.master = c.createGain(); this.master.gain.value = 0;
      // iOS: treat as media playback so the silent switch doesn't mute it (Safari 16.4+)
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (_) {}
      // Phones/tablets: send the mix through an <audio> element so it keeps playing
      // with the screen locked and shows lock-screen controls. Desktop plays direct.
      const mobile = matchMedia('(pointer: coarse)').matches;
      if (mobile && c.createMediaStreamDestination) {
        const dest = c.createMediaStreamDestination();
        this.master.connect(dest);
        this.el = new Audio();
        this.el.srcObject = dest.stream;
        this.el.setAttribute('playsinline', '');
      } else {
        this.master.connect(c.destination);
      }
      this.toneBus = c.createGain(); this.toneBus.connect(this.master);
      this.bgBus = c.createGain(); this.bgBus.connect(this.master);
      this.noise = {
        white: this.makeNoise('white'),
        pink: this.makeNoise('pink'),
        brown: this.makeNoise('brown')
      };
    }
    /* Noise buffers loop with no seam: we generate a little extra past the end and crossfade
       it into the start, so the last sample flows straight into the first. */
    makeNoise(kind) {
      const c = this.ctx; const len = c.sampleRate * 8; const F = Math.floor(c.sampleRate * 0.5);
      const g = new Float32Array(len + F);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
      for (let i = 0; i < len + F; i++) {
        const w = Math.random() * 2 - 1;
        if (kind === 'white') g[i] = w * 0.5;
        else if (kind === 'pink') {
          b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759;
          b2 = 0.969 * b2 + w * 0.153852; b3 = 0.8665 * b3 + w * 0.3104856;
          b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
          g[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926;
        } else { last = (last + 0.02 * w) / 1.02; g[i] = last * 3.5; }
      }
      const buf = c.createBuffer(1, len, c.sampleRate); const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = g[i];
      for (let i = 0; i < F; i++) { const x = (i / F) * Math.PI / 2; d[i] = g[i] * Math.sin(x) + g[len + i] * Math.cos(x); }
      return buf;
    }
    src(kind) {
      const s = this.ctx.createBufferSource(); s.buffer = this.noise[kind]; s.loop = true;
      s.start(0, Math.random() * 7); return s;
    }
    pan(v) { const p = this.ctx.createStereoPanner(); p.pan.value = v; p.connect(this.bgBus); return p; }

    /* Binaural tones: pure left + pure right, beat = right - left */
    startTones(carrier, beat) {
      const c = this.ctx;
      const merger = c.createChannelMerger(2);
      this.left = c.createOscillator(); this.right = c.createOscillator();
      this.left.type = this.right.type = 'sine';
      this.left.frequency.value = carrier; this.right.frequency.value = carrier + beat;
      this.left.connect(merger, 0, 0); this.right.connect(merger, 0, 1);
      merger.connect(this.toneBus);
      this.left.start(); this.right.start();
      this.layers.push(this.left, this.right);
    }
    setBeat(carrier, beat) {
      if (!this.left) return;
      const t = this.ctx.currentTime;
      this.left.frequency.setTargetAtTime(carrier, t, 0.3);
      this.right.frequency.setTargetAtTime(carrier + beat, t, 0.3);
    }

    /* Background layers */
    startBackground(mix) {
      const c = this.ctx;
      for (const [k, v] of Object.entries(mix)) {
        const vol = typeof v === 'object' ? v.vol : v;
        if (!vol) continue;
        const g = c.createGain(); g.gain.value = vol;
        if (k === 'white' || k === 'pink') {
          const s = this.src(k); s.connect(g); g.connect(this.bgBus); this.layers.push(s);
        } else if (k === 'surf') {
          this.surf(g, 0);
        } else if (k === 'rain') {
          this.rain(g, 0);
        } else if (k === 'rainL') {
          this.rain(g, -1);
        } else if (k === 'thunderL') {
          this.thunder(g, -1);
        } else if (k === 'streamR') {
          this.stream(g, 1);
        } else if (k === 'music') {
          this.music(g, typeof v === 'object' ? v : {});
        }
      }
    }

    /* reverb: generated impulse response, no files */
    reverb(seconds = 4.5) {
      const c = this.ctx; const len = Math.floor(c.sampleRate * seconds);
      const ir = c.createBuffer(2, len, c.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const d = ir.getChannelData(ch);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
      }
      const cv = c.createConvolver(); cv.buffer = ir; return cv;
    }

    /* Metamusic: ambient music built on the carrier's harmonic series so it stays in tune with
       the binaural tones. A slow pad moves through a chord progression, a soft bass holds the
       root and bell notes play a gentle melody. The music is the same in both ears, so it never
       adds a second beat. `opt` lets a track pick its key (root), speed and brightness. */
    music(out, opt = {}) {
      const c = this.ctx; out.connect(this.bgBus);
      const root = opt.root || this.carrier || 100;
      const bar = opt.bar || 14;            // seconds per chord
      const wet = c.createGain(); wet.gain.value = 0.6;
      const rv = this.reverb(); rv.connect(wet); wet.connect(out);
      const dry = c.createGain(); dry.gain.value = 0.55; dry.connect(out);

      // chord progression as ratios over the root (just intonation, harmonic series friendly)
      const chords = opt.chords || [
        [2, 5 / 2, 3, 4],          // I
        [2, 8 / 3, 10 / 3, 4],     // IV
        [9 / 4, 3, 15 / 4, 9 / 2], // V
        [2, 12 / 5, 3, 18 / 5]     // vi
      ];
      const pad = c.createGain(); pad.gain.value = 0.0001;
      pad.gain.setTargetAtTime(0.55, c.currentTime + 0.5, 3);
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = opt.bright || 1300; lp.Q.value = 0.5;
      const sweep = c.createOscillator(); sweep.frequency.value = 0.03;
      const sweepAmt = c.createGain(); sweepAmt.gain.value = 500; sweep.connect(sweepAmt); sweepAmt.connect(lp.frequency); sweep.start();
      pad.connect(lp); lp.connect(dry); lp.connect(rv);
      this.layers.push(sweep);
      const voices = [];
      chords[0].forEach((h, i) => {
        [-5, 5].forEach((cents) => {
          const o = c.createOscillator(); o.type = i === 0 ? 'triangle' : 'sawtooth';
          o.frequency.value = root * h; o.detune.value = cents;
          const g = c.createGain(); g.gain.value = (i === 0 ? 0.16 : 0.07);
          const lfo = c.createOscillator(); lfo.frequency.value = 0.05 + Math.random() * 0.08;
          const amt = c.createGain(); amt.gain.value = g.gain.value * 0.4; lfo.connect(amt); amt.connect(g.gain);
          o.connect(g); g.connect(pad); o.start(); lfo.start();
          this.layers.push(o, lfo); voices.push([o, i]);
        });
      });
      // bass: the root itself, soft sine, breathing with each chord
      const bass = c.createOscillator(); bass.type = 'sine'; bass.frequency.value = root;
      const bg = c.createGain(); bg.gain.value = 0.0001; bass.connect(bg); bg.connect(dry); bass.start();
      this.layers.push(bass);
      const bassRoots = opt.bass || [1, 4 / 3, 3 / 2, 6 / 5 * 1];

      let step = 0;
      const change = () => {
        if (!this.ctx || this.stopped) return;
        const t = c.currentTime;
        const ch = chords[step % chords.length];
        voices.forEach(([o, i]) => o.frequency.setTargetAtTime(root * ch[i], t, 0.9));
        const br = bassRoots[step % bassRoots.length];
        bass.frequency.setTargetAtTime(root * br * (br > 1.3 ? 0.5 : 1), t, 0.6);
        bg.gain.cancelScheduledValues(t);
        bg.gain.setTargetAtTime(0.32, t, 0.8);
        bg.gain.setTargetAtTime(0.18, t + bar * 0.6, 2);
        step++;
        this.later(change, bar * 1000);
      };
      change();

      // bells: a slow melody picked from the current chord, an octave or two above
      const bell = () => {
        if (!this.ctx || this.stopped) return;
        const t = c.currentTime + 0.05;
        const ch = chords[(step - 1 + chords.length) % chords.length];
        const f = root * ch[Math.floor(Math.random() * ch.length)] * (Math.random() < 0.4 ? 4 : 2);
        const g = c.createGain(); g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(opt.bell || 0.12, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 6);
        [1, 2.76, 5.4].forEach((m, k) => {
          const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = f * m;
          const og = c.createGain(); og.gain.value = [1, 0.22, 0.06][k];
          o.connect(og); og.connect(g); o.start(t); o.stop(t + 6.5);
        });
        g.connect(dry); g.connect(rv);
        const gap = opt.bellGap || 3.5;
        this.later(bell, (gap * 0.6 + Math.random() * gap) * 1000);
      };
      this.later(bell, 2500);
    }

    thunder(out, pan) {
      const c = this.ctx; out.connect(this.pan(pan));
      const clap = () => {
        if (!this.ctx || this.stopped) return;
        const t = c.currentTime + 0.05;
        const dur = 5 + Math.random() * 6;
        const s = c.createBufferSource(); s.buffer = this.noise.brown; s.loop = true;
        const lp = c.createBiquadFilter(); lp.type = 'lowpass';
        lp.frequency.setValueAtTime(700, t); lp.frequency.exponentialRampToValueAtTime(90, t + dur);
        const g = c.createGain(); g.gain.setValueAtTime(0.0001, t);
        const peak = 0.6 + Math.random() * 0.6;
        g.gain.exponentialRampToValueAtTime(peak, t + 0.15 + Math.random() * 0.6);
        let tt = t + 0.8;
        while (tt < t + dur - 1) { g.gain.setTargetAtTime(peak * (0.25 + Math.random() * 0.7), tt, 0.25); tt += 0.4 + Math.random() * 1.1; }
        g.gain.setTargetAtTime(0.0001, t + dur - 1, 0.6);
        s.connect(lp); lp.connect(g); g.connect(out);
        s.start(t, Math.random() * 3); s.stop(t + dur + 2);
        this.later(clap, (18 + Math.random() * 40) * 1000);
      };
      this.later(clap, (4 + Math.random() * 8) * 1000);
    }

    stream(out, pan) {
      const c = this.ctx; out.connect(this.pan(pan));
      [['brown', 450, 0.5], ['pink', 1100, 0.35], ['pink', 2600, 0.15]].forEach(([k, f, v]) => {
        const s = this.src(k);
        const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = 0.9;
        const lfo = c.createOscillator(); lfo.frequency.value = 0.15 + Math.random() * 0.3;
        const d = c.createGain(); d.gain.value = f * 0.35; lfo.connect(d); d.connect(bp.frequency);
        const g = c.createGain(); g.gain.value = v;
        s.connect(bp); bp.connect(g); g.connect(out); lfo.start();
        this.layers.push(s, lfo);
      });
      const bubble = () => {
        if (!this.ctx || this.stopped) return;
        const t = c.currentTime + 0.02;
        const o = c.createOscillator(); o.type = 'sine';
        const f0 = 350 + Math.random() * 900;
        o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f0 * (1.6 + Math.random()), t + 0.06);
        const g = c.createGain(); g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(0.05 + Math.random() * 0.07, t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0005, t + 0.07);
        o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.1);
        this.later(bubble, 40 + Math.random() * 220);
      };
      bubble();
    }
    surf(out, pan) {
      const c = this.ctx; out.connect(this.pan(pan));
      const s = this.src('pink');
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
      const wave = c.createGain(); wave.gain.value = 0.35;
      const lfo = c.createOscillator(); lfo.frequency.value = 0.09; // one wave every ~11 s
      const depth = c.createGain(); depth.gain.value = 0.3;
      lfo.connect(depth); depth.connect(wave.gain);
      const flfo = c.createGain(); flfo.gain.value = 500; lfo.connect(flfo); flfo.connect(lp.frequency);
      s.connect(lp); lp.connect(wave); wave.connect(out);
      lfo.start(); this.layers.push(s, lfo);
    }
    rain(out, pan) {
      const c = this.ctx; out.connect(this.pan(pan));
      // steady hiss
      const s = this.src('white');
      const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 900;
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 7000;
      const hiss = c.createGain(); hiss.gain.value = 0.35;
      s.connect(hp); hp.connect(lp); lp.connect(hiss); hiss.connect(out);
      this.layers.push(s);
      // body
      const b = this.src('pink');
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1800; bp.Q.value = 0.6;
      const body = c.createGain(); body.gain.value = 0.25;
      b.connect(bp); bp.connect(body); body.connect(out); this.layers.push(b);
      // individual drops
      const drop = () => {
        if (!this.ctx || this.stopped) return;
        const n = 2 + Math.floor(Math.random() * 5);
        for (let i = 0; i < n; i++) {
          const t = c.currentTime + Math.random() * 0.25;
          const d = c.createBufferSource(); d.buffer = this.noise.white;
          const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2500 + Math.random() * 4500; f.Q.value = 8;
          const g = c.createGain(); g.gain.setValueAtTime(0, t);
          g.gain.linearRampToValueAtTime(0.25 + Math.random() * 0.35, t + 0.002);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.03 + Math.random() * 0.05);
          d.connect(f); f.connect(g); g.connect(out); d.start(t, Math.random() * 3, 0.1);
        }
        this.later(drop, 60 + Math.random() * 120);
      };
      drop();
    }

    start({ carrier, beat, mix, toneVol, bgVol, volume }) {
      this.init();
      document.dispatchEvent(new CustomEvent('asherah:play', { detail: this }));
      this.stop(true);
      this.stopped = false;
      const c = this.ctx;
      if (c.state === 'suspended') c.resume();
      if (this.el) this.el.play().catch(() => {});
      this.toneBus.gain.value = toneVol;
      this.bgBus.gain.value = bgVol;
      this.carrier = carrier;
      this.startTones(carrier, beat);
      this.startBackground(mix);
      const t = c.currentTime;
      this.master.gain.cancelScheduledValues(t);
      this.master.gain.setValueAtTime(0, t);
      this.master.gain.linearRampToValueAtTime(volume, t + 4);
    }
    setVol(bus, v) { if (this.ctx) this[bus].gain.setTargetAtTime(v, this.ctx.currentTime, 0.1); }
    pause() { if (this.ctx) this.ctx.suspend(); if (this.el) this.el.pause(); }
    resume() { if (this.ctx) this.ctx.resume(); if (this.el) this.el.play().catch(() => {}); }
    stop(now) {
      this.stopped = true;
      this.timers.forEach(clearTimeout); this.timers.clear();
      if (!this.ctx) return;
      const c = this.ctx; const t = c.currentTime;
      const layers = this.layers; this.layers = []; this.left = this.right = null;
      const kill = () => layers.forEach((n) => { try { n.stop(); } catch (_) {} });
      if (now) { kill(); return; }
      this.master.gain.cancelScheduledValues(t);
      this.master.gain.setValueAtTime(this.master.gain.value, t);
      this.master.gain.linearRampToValueAtTime(0, t + 2);
      setTimeout(kill, 2200);
      if (c.state === 'suspended') c.resume();
    }
  }

  window.AsherahEngine = Engine;

  /* ---------------- Session logic ---------------- */
  const engine = new Engine();
  // only one thing plays at a time: if the Music tab starts, stop this session
  document.addEventListener('asherah:play', (e) => { if (e.detail !== engine && cur && (cur.running || cur.elapsed > 0)) stopSession(false); });
  const sessions = T.sessions;
  const byId = Object.fromEntries(sessions.map((s) => [s.id, s]));
  let log = store.get('asherah-log', []);
  let cur = null; // { s, lengthSec, elapsed, running, cueIdx, lastTick, loop, bg }

  const done = (id) => log.some((e) => e.id === id && e.complete);
  const isOpen = (s) => !s.locked && (!s.requires || done(s.requires));

  function beatAt(s, frac) {
    let st = s.stages[0];
    let next = null;
    for (let i = 0; i < s.stages.length; i++) {
      if (frac >= s.stages[i].at) { st = s.stages[i]; next = s.stages[i + 1]; }
    }
    const end = next ? next.at : 1;
    const p = Math.min(1, Math.max(0, (frac - st.at) / Math.max(0.0001, end - st.at)));
    return { beat: st.from + (st.to - st.from) * p, label: st.label };
  }
  const cueTime = (s, cue, lengthSec) => (cue.sec != null ? cue.sec : cue.at * lengthSec);
  const fmt = (sec) => {
    sec = Math.max(0, Math.round(sec));
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s).padStart(2, '0');
  };

  /* ---------------- UI ---------------- */
  const panel = $('#panel-training');
  panel.innerHTML = `
    <div class="tr-safety glass" id="tr-safety" hidden>
      <h2>before you start.</h2>
      <ul>
        <li><strong>Use stereo headphones.</strong> The left and right ears get different tones. Speakers won’t work.</li>
        <li><strong>Never listen while driving</strong> or doing anything that needs your attention.</li>
        <li>If you have <strong>epilepsy or seizures</strong>, hearing problems, a heart or mental health condition, or take medication that affects the mind, <strong>talk to a doctor first.</strong></li>
        <li>This is <strong>not medical treatment</strong>. Stop if you feel unwell.</li>
        <li>Start with your volume low and turn it up until the music feels comfortable.</li>
      </ul>
      <button class="btn" id="tr-accept">i understand · begin →</button>
    </div>

    <div class="tr-stats" id="tr-stats"></div>
    <div class="tr-grid" id="tr-grid"></div>

    <div class="tr-player glass" id="tr-player" hidden>
      <div class="tr-player__top">
        <div>
          <p class="wave-num" id="tr-level"></p>
          <h3 id="tr-name"></h3>
          <p class="tr-source" id="tr-source"></p>
        </div>
        <button class="tr-close" id="tr-close" aria-label="Close player">✕</button>
      </div>

      <canvas class="tr-wave" id="tr-wave" aria-hidden="true"></canvas>
      <div class="tr-main">
        <div class="tr-orb-wrap">
          <svg class="tr-ring" viewBox="0 0 120 120" aria-hidden="true">
            <circle cx="60" cy="60" r="54" class="tr-ring__bg"/>
            <circle cx="60" cy="60" r="54" class="tr-ring__fg" id="tr-ring"/>
          </svg>
          <div class="tr-orb" id="tr-orb"></div>
          <div class="tr-readout">
            <span class="tr-hz" id="tr-hz">–</span>
            <span class="tr-hzlabel">Hz beat</span>
            <span class="tr-time" id="tr-time">0:00</span>
          </div>
        </div>

        <div class="tr-side">
          <p class="tr-stage" id="tr-stage">Ready</p>
          <p class="tr-cue" id="tr-cue" aria-live="polite">headphones on · then press play</p>
          <div class="tr-ears">
            <span>L <b id="tr-l">–</b> Hz</span><span>R <b id="tr-r">–</b> Hz</span>
          </div>
          <div class="tr-controls">
            <button class="btn tr-playbtn" id="tr-play">▶ play</button>
            <button class="btn btn--ghost" id="tr-stop">■ stop</button>
          </div>
        </div>
      </div>

      <p class="tr-fixed" id="tr-fixed"></p>
    </div>

    <div class="tr-journal glass" id="tr-journal" hidden>
      <h3>session done.</h3>
      <p>Write down anything you noticed: feelings, pictures, sounds, ideas. It’s only saved on this device.</p>
      <textarea id="tr-note" rows="4" placeholder="What did you notice?"></textarea>
      <div class="tr-controls"><button class="btn" id="tr-save">save</button><button class="btn btn--ghost" id="tr-skip">skip</button></div>
    </div>

    <div class="tr-history glass" id="tr-history"></div>
    <p class="tr-privacy">your journal and progress are stored only in this browser · <button class="tr-clear" id="tr-clear">delete my data</button></p>

    <details class="tr-data glass">
      <summary>where the numbers come from →</summary>
      <p>Every beat frequency below is taken from the uploaded files. Nothing is invented.</p>
      <ul>
        <li><strong>How the beat works:</strong> each ear gets a different tone, and the brain “hears” the difference. The Manual’s example is 100 Hz in one ear and 125 Hz in the other, making a 25 Hz beat. The Army report (¶7) uses a left ear 10 Hz below the right. Here the left ear plays the carrier tone (100 Hz by default, from the Manual) and the right ear plays carrier + beat.</li>
        ${Object.values(T.sources).map((x) => `<li><strong>${esc(String(x.hz))} Hz:</strong> ${esc(x.ref)}</li>`).join('')}
        <li><strong>Volume:</strong> Army report ¶7: tones played “at a virtually subliminal, marginally audible level”.</li>
        <li><strong>Music:</strong> Wave V: “Music, verbal guidance, or subtle sound effects are combined with Hemi-Sync signals.” The Manual calls this Metamusic. The music here is tuned to the 100 Hz carrier’s harmonics and is the same in both ears, so it never changes the beat.</li>
        <li><strong>Storm and stream:</strong> rain and thunder in the left ear, flowing water in the right. This is Asher’s design, not from the files.</li>
        <li><strong>Backgrounds:</strong> pink and white noise (Army report ¶29), sea surf (¶7), rainfall (Lucid Dreaming booklet). Each session uses the one its source names.</li>
        <li><strong>Lengths:</strong> 30 and 45 minutes from the Manual (“thirty-to forty-five-minute” exercises), 90 minutes from the Lucid Dreaming booklet.</li>
        <li><strong>Voice:</strong> the recordings use spoken guidance, so every cue is read aloud.</li>
        <li><strong>Everything is fixed.</strong> Tones, beats, background, mix and length are set by the data and can’t be changed.</li>
        <li><strong>Not in the files:</strong> any frequency for Focus 12, 15 or 21, so those sessions stay locked.</li>
      </ul>
    </details>
  `;

  const els = {};
  ['safety', 'accept', 'stats', 'grid', 'player', 'level', 'name', 'source', 'close', 'ring', 'orb', 'hz', 'time', 'stage', 'cue', 'l', 'r',
    'play', 'stop', 'fixed', 'wave', 'clear', 'journal', 'note', 'save', 'skip', 'history']
    .forEach((k) => { els[k] = $('#tr-' + k); });
  const RING = 2 * Math.PI * 54;
  els.ring.style.strokeDasharray = RING;

  const FIXED = { carrier: T.carrier, master: T.levels.master, tones: T.levels.tones, background: T.levels.background };

  function renderStats() {
    const complete = log.filter((e) => e.complete);
    const mins = Math.round(log.reduce((a, e) => a + e.minutes, 0));
    const days = [...new Set(complete.map((e) => e.date.slice(0, 10)))].sort().reverse();
    const dayKey = (t) => new Date(t).toISOString().slice(0, 10);
    let streak = 0;
    let t = Date.now();
    if (!days.includes(dayKey(t))) t -= 864e5; // streak still alive if you trained yesterday
    while (days.includes(dayKey(t))) { streak++; t -= 864e5; }
    els.stats.innerHTML = `
      <div class="tr-stat"><b>${complete.length}</b><span>sessions</span></div>
      <div class="tr-stat"><b>${mins}</b><span>minutes</span></div>
      <div class="tr-stat"><b>${streak}</b><span>day streak</span></div>`;
  }

  function renderGrid() {
    els.grid.innerHTML = sessions.map((s, i) => {
      const open = isOpen(s);
      const count = log.filter((e) => e.id === s.id && e.complete).length;
      const status = s.locked ? 'No data' : open ? (count ? `Done ×${count}` : 'Open') : `Finish ${byId[s.requires].name} first`;
      return `<button class="tr-card lantern ${open ? '' : 'is-locked'}" data-id="${esc(s.id)}" ${open ? '' : 'aria-disabled="true"'}>
        <span class="tr-card__num">${String(i + 1).padStart(2, '0')}</span>
        <span class="tr-card__level">${esc(s.level)}</span>
        <span class="tr-card__name">${esc(s.name)}</span>
        <span class="tr-card__sum">${esc(s.summary)}</span>
        <span class="tr-card__status">${open ? '' : '🔒 '}${esc(status)}</span>
      </button>`;
    }).join('');
  }

  function renderHistory() {
    const items = log.slice().reverse().slice(0, 12);
    els.history.innerHTML = `<h3>your journal</h3>` + (items.length
      ? `<ul>${items.map((e) => `<li><span>${new Date(e.date).toLocaleDateString()} · ${esc(byId[e.id] ? byId[e.id].name : e.id)} · ${Math.round(e.minutes)} min${e.complete ? '' : ' (stopped early)'}</span>${e.note ? `<p>${esc(e.note)}</p>` : ''}</li>`).join('')}</ul>`
      : '<p class="empty">No sessions yet. Start with “Hemi-Sync Introduction”.</p>');
  }

  function openSession(id) {
    const s = byId[id];
    if (!s || !isOpen(s)) return;
    if (cur && cur.running) stopSession(false);
    cur = { s, elapsed: 0, running: false, cueIdx: 0 };
    els.level.textContent = s.level; els.name.textContent = s.name; els.source.textContent = 'Source: ' + s.source;
    els.fixed.textContent = `${s.length} minutes · left ear ${T.carrier} Hz · fixed settings. ${s.lengthSource}`;
    els.stage.textContent = s.stages[0].label;
    els.cue.textContent = 'headphones on · then press play';
    els.play.textContent = '▶ play';
    updateReadout(0);
    els.player.hidden = false; els.journal.hidden = true;
    els.player.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function lengthSec() { return cur.s.length * 60; }
  const currentMix = () => cur.s.background || {};

  function updateReadout(frac) {
    const { beat, label } = beatAt(cur.s, frac);
    const car = FIXED.carrier;
    els.hz.textContent = beat < 10 ? beat.toFixed(1) : beat.toFixed(beat % 1 ? 2 : 0);
    els.l.textContent = car.toFixed(0);
    els.r.textContent = (car + beat).toFixed(beat % 1 ? 2 : 0);
    els.stage.textContent = label;
    els.ring.style.strokeDashoffset = RING * (1 - frac);
    els.time.textContent = cur.running || cur.elapsed ? fmt(lengthSec() - cur.elapsed) : fmt(lengthSec());
    return beat;
  }

  // prefer an on-device english voice so cues still speak with no internet
  let voiceCache = null;
  function pickVoice() {
    if (voiceCache) return voiceCache;
    const vs = speechSynthesis.getVoices();
    if (!vs.length) return null;
    const en = vs.filter((v) => /^en/i.test(v.lang));
    voiceCache = en.find((v) => v.localService && v.default) || en.find((v) => v.localService) || vs.find((v) => v.localService) || null;
    return voiceCache;
  }
  if ('speechSynthesis' in window) speechSynthesis.addEventListener && speechSynthesis.addEventListener('voiceschanged', () => { voiceCache = null; });

  /* keep the screen awake during a session, and show lock-screen controls */
  let wakeLock = null;
  async function holdAwake(on) {
    try {
      if (on && 'wakeLock' in navigator && !wakeLock) {
        wakeLock = await navigator.wakeLock.request('screen');
        wakeLock.addEventListener('release', () => { wakeLock = null; });
      } else if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
    } catch (_) { wakeLock = null; }
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && cur && cur.running) holdAwake(true); });
  function mediaSession(state) {
    if (!('mediaSession' in navigator) || !cur) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: cur.s.name.toLowerCase(), artist: 'asherah · training', album: cur.s.level.toLowerCase(),
        artwork: [{ src: '/assets/icons/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/assets/icons/icon-512.png', sizes: '512x512', type: 'image/png' }]
      });
      navigator.mediaSession.playbackState = state;
      navigator.mediaSession.setActionHandler('play', () => { if (cur && !cur.running) play(); });
      navigator.mediaSession.setActionHandler('pause', () => { if (cur && cur.running) play(); });
      navigator.mediaSession.setActionHandler('stop', () => stopSession(true));
    } catch (_) {}
  }

  function speak(text) {
    if (!('speechSynthesis' in window)) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text); u.rate = 0.85; u.pitch = 0.95; u.volume = 0.8;
    const v = pickVoice(); if (v) u.voice = v;
    speechSynthesis.speak(u);
  }

  function tick() {
    if (!cur || !cur.running) return;
    const now = performance.now();
    cur.elapsed += (now - cur.lastTick) / 1000; cur.lastTick = now;
    const L = lengthSec();
    if (cur.elapsed >= L) {
      finish(); return;
    }
    const frac = cur.elapsed / L;
    const beat = updateReadout(frac);
    engine.setBeat(FIXED.carrier, beat);
    const cues = cur.s.cues;
    while (cur.cueIdx < cues.length && cueTime(cur.s, cues[cur.cueIdx], L) <= cur.elapsed) {
      const cue = cues[cur.cueIdx];
      els.cue.textContent = cue.text;
      els.cue.classList.remove('is-new'); void els.cue.offsetWidth; els.cue.classList.add('is-new');
      speak(cue.text);
      cur.cueIdx++;
    }
  }
  setInterval(tick, 250);

  function play() {
    if (!cur) return;
    if (!store.get('asherah-safety', false)) { els.safety.hidden = false; els.safety.scrollIntoView({ behavior: 'smooth' }); return; }
    if (cur.running) { // pause
      cur.running = false; engine.pause(); els.play.textContent = '▶ resume'; els.play.classList.remove('is-playing');
      holdAwake(false); mediaSession('paused');
      document.body.classList.remove('is-training'); return;
    }
    if (cur.elapsed > 0 && engine.ctx && engine.ctx.state === 'suspended' && !cur.ended) {
      engine.resume();
    } else {
      cur.elapsed = 0; cur.cueIdx = 0; cur.ended = false;
      const { beat } = beatAt(cur.s, 0);
      engine.start({ carrier: FIXED.carrier, beat, mix: currentMix(), toneVol: FIXED.tones, bgVol: FIXED.background, volume: FIXED.master });
    }
    cur.running = true; cur.lastTick = performance.now();
    els.play.textContent = '❚❚ pause';
    els.play.classList.add('is-playing');
    holdAwake(true); mediaSession('playing');
    document.body.classList.add('is-training');
  }

  function stopSession(showJournal = true) {
    if (!cur) return;
    const mins = cur.elapsed / 60;
    const wasActive = cur.running || cur.elapsed > 0;
    cur.running = false; cur.ended = true;
    engine.stop(false);
    holdAwake(false); mediaSession('none');
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    document.body.classList.remove('is-training');
    els.play.textContent = '▶ play'; els.play.classList.remove('is-playing');
    if (wasActive && mins > 0.5) logSession(mins >= lengthSec() / 60 * 0.8, mins, showJournal);
    cur.elapsed = 0; cur.cueIdx = 0;
    updateReadout(0);
    els.cue.textContent = 'Stopped. Press play to start again.';
  }

  function finish() {
    cur.elapsed = lengthSec();
    els.cue.textContent = 'Session complete. Take your time before getting up.';
    stopSession(true);
  }

  function logSession(complete, minutes, showJournal) {
    const entry = { id: cur.s.id, date: new Date().toISOString(), minutes, complete, note: '' };
    log.push(entry); store.set('asherah-log', log);
    renderStats(); renderGrid(); renderHistory();
    if (showJournal) { els.journal.hidden = false; els.note.value = ''; els.journal.dataset.idx = log.length - 1; els.note.focus({ preventScroll: true }); }
  }

  /* events */
  els.grid.addEventListener('click', (e) => { const b = e.target.closest('.tr-card'); if (b) openSession(b.dataset.id); });
  els.accept.addEventListener('click', () => { store.set('asherah-safety', true); els.safety.hidden = true; play(); });
  els.play.addEventListener('click', play);
  els.stop.addEventListener('click', () => stopSession(true));
  els.close.addEventListener('click', () => { stopSession(false); els.player.hidden = true; });
  els.save.addEventListener('click', () => { const i = +els.journal.dataset.idx; if (log[i]) { log[i].note = els.note.value.trim(); store.set('asherah-log', log); } els.journal.hidden = true; renderHistory(); });
  els.skip.addEventListener('click', () => { els.journal.hidden = true; });

  els.clear.addEventListener('click', () => {
    if (!confirm('delete your journal, progress and safety acknowledgement from this device?')) return;
    if (cur) { cur.running = false; cur.elapsed = 0; engine.stop(true); document.body.classList.remove('is-training'); }
    ['asherah-log', 'asherah-safety', 'asherah-settings', 'asherah-mode'].forEach((k) => { try { localStorage.removeItem(k); } catch (_) {} });
    log = [];
    els.player.hidden = true; els.journal.hidden = true;
    renderStats(); renderGrid(); renderHistory();
    if (window.asherahToast) window.asherahToast('deleted · nothing left on this device');
  });

  /* three-wave visualiser (from shepherd.freq): calm when idle, wider + faster while playing,
     speed follows the current beat */
  const cv = els.wave, cx = cv.getContext('2d');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let wt = 0, amp = 0.05;
  const draw = () => {
    if (!els.player.hidden) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = cv.clientWidth, h = cv.clientHeight;
      if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
      cx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cx.clearRect(0, 0, w, h);
      const playing = cur && cur.running;
      const beat = cur ? beatAt(cur.s, cur.elapsed / lengthSec()).beat : 7;
      amp += ((playing ? 0.26 : 0.05) - amp) * 0.04;
      wt += reduceMotion ? 0 : (playing ? 0.012 + beat * 0.0016 : 0.012);
      [[1, 0.020, 1, 0, 'rgba(243,154,91,.85)', 1.6], [0.58, 0.013, 0.5, 1.2, 'rgba(243,154,91,.35)', 1.2], [0.28, 0.040, 1.52, 2.4, 'rgba(255,209,173,.22)', 1]]
        .forEach(([k, f, sp, ph, col, lw]) => {
          cx.beginPath();
          for (let x = 0; x <= w; x += 2) {
            const env = Math.sin(Math.PI * x / w);
            const y = h / 2 + h * amp * k * env * Math.sin(f * x + wt * sp * 10 + ph);
            x ? cx.lineTo(x, y) : cx.moveTo(x, y);
          }
          cx.strokeStyle = col; cx.lineWidth = lw; cx.stroke();
        });
    }
    requestAnimationFrame(draw);
  };
  requestAnimationFrame(draw);

  renderStats(); renderGrid(); renderHistory();
  // test hook: only on localhost/file, never on the live site
  if (location.protocol === 'file:' || location.hostname === 'localhost') {
    window.__asherahTraining = { engine, beatAt, byId, seek: (sec) => { if (cur) cur.elapsed = sec; } };
  }
})();
