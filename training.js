/* Asherah Training: binaural beats + background sound, generated live with the Web Audio API. */
(() => {
  const T = window.TRAINING;
  if (!T) return;
  const $ = (s, el = document) => el.querySelector(s);
  const esc = (s = '') => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (_) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} }
  };

  const BACKGROUNDS = {
    session: { label: 'Session default (from the files)' },
    storm: { label: 'Storm left / Stream right', mix: { rainL: 0.7, thunderL: 0.8, streamR: 0.7 } },
    surf: { label: 'Sea surf', mix: { surf: 0.6 } },
    rain: { label: 'Rain', mix: { rain: 0.6 } },
    pink: { label: 'Pink + white noise', mix: { pink: 0.5, white: 0.15 } },
    none: { label: 'Tones only', mix: {} }
  };

  /* ---------------- Audio engine ---------------- */
  class Engine {
    constructor() {
      this.ctx = null;
      this.layers = [];
      this.timers = [];
    }
    init() {
      if (this.ctx) return;
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      const c = this.ctx;
      this.master = c.createGain(); this.master.gain.value = 0;
      this.master.connect(c.destination);
      this.toneBus = c.createGain(); this.toneBus.connect(this.master);
      this.bgBus = c.createGain(); this.bgBus.connect(this.master);
      this.noise = {
        white: this.makeNoise('white'),
        pink: this.makeNoise('pink'),
        brown: this.makeNoise('brown')
      };
    }
    makeNoise(kind) {
      const c = this.ctx; const len = c.sampleRate * 4;
      const buf = c.createBuffer(1, len, c.sampleRate); const d = buf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        if (kind === 'white') d[i] = w * 0.5;
        else if (kind === 'pink') {
          b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759;
          b2 = 0.969 * b2 + w * 0.153852; b3 = 0.8665 * b3 + w * 0.3104856;
          b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
          d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926;
        } else { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
      }
      return buf;
    }
    src(kind) {
      const s = this.ctx.createBufferSource(); s.buffer = this.noise[kind]; s.loop = true;
      s.loopStart = Math.random(); s.start(0, Math.random() * 3); return s;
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
      for (const [k, vol] of Object.entries(mix)) {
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
        }
      }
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
        this.timers.push(setTimeout(drop, 60 + Math.random() * 120));
      };
      drop();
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
        // rolling rumbles
        let tt = t + 0.8;
        while (tt < t + dur - 1) {
          g.gain.setTargetAtTime(peak * (0.25 + Math.random() * 0.7), tt, 0.25);
          tt += 0.4 + Math.random() * 1.1;
        }
        g.gain.setTargetAtTime(0.0001, t + dur - 1, 0.6);
        s.connect(lp); lp.connect(g); g.connect(out);
        s.start(t, Math.random() * 3); s.stop(t + dur + 2);
        this.timers.push(setTimeout(clap, (18 + Math.random() * 40) * 1000));
      };
      this.timers.push(setTimeout(clap, (4 + Math.random() * 8) * 1000));
    }
    stream(out, pan) {
      const c = this.ctx; out.connect(this.pan(pan));
      // rushing water: brown + pink through moving band-passes
      [['brown', 450, 0.5], ['pink', 1100, 0.35], ['pink', 2600, 0.15]].forEach(([k, f, v]) => {
        const s = this.src(k);
        const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = 0.9;
        const lfo = c.createOscillator(); lfo.frequency.value = 0.15 + Math.random() * 0.3;
        const d = c.createGain(); d.gain.value = f * 0.35; lfo.connect(d); d.connect(bp.frequency);
        const g = c.createGain(); g.gain.value = v;
        s.connect(bp); bp.connect(g); g.connect(out); lfo.start();
        this.layers.push(s, lfo);
      });
      // bubbles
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
        this.timers.push(setTimeout(bubble, 40 + Math.random() * 220));
      };
      bubble();
    }

    start({ carrier, beat, mix, toneVol, bgVol, volume }) {
      this.init();
      this.stop(true);
      this.stopped = false;
      const c = this.ctx;
      if (c.state === 'suspended') c.resume();
      this.toneBus.gain.value = toneVol;
      this.bgBus.gain.value = bgVol;
      this.startTones(carrier, beat);
      this.startBackground(mix);
      const t = c.currentTime;
      this.master.gain.cancelScheduledValues(t);
      this.master.gain.setValueAtTime(0, t);
      this.master.gain.linearRampToValueAtTime(volume, t + 4);
    }
    setVol(bus, v) { if (this.ctx) this[bus].gain.setTargetAtTime(v, this.ctx.currentTime, 0.1); }
    pause() { if (this.ctx) this.ctx.suspend(); }
    resume() { if (this.ctx) this.ctx.resume(); }
    stop(now) {
      this.stopped = true;
      this.timers.forEach(clearTimeout); this.timers = [];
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

  /* ---------------- Session logic ---------------- */
  const engine = new Engine();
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
      <h2>Before you start</h2>
      <ul>
        <li><strong>Use stereo headphones.</strong> The left and right ears get different tones. Speakers won’t work.</li>
        <li><strong>Never listen while driving</strong> or doing anything that needs your attention.</li>
        <li>If you have <strong>epilepsy or seizures</strong>, hearing problems, a heart or mental health condition, or take medication that affects the mind, <strong>talk to a doctor first.</strong></li>
        <li>This is <strong>not medical treatment</strong>. Stop if you feel unwell.</li>
        <li>Keep the volume low. The tones are meant to be only just audible.</li>
      </ul>
      <button class="btn" id="tr-accept">I understand, let’s go</button>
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
          <p class="tr-cue" id="tr-cue" aria-live="polite">Put your headphones on, then press play.</p>
          <div class="tr-ears">
            <span>L <b id="tr-l">–</b> Hz</span><span>R <b id="tr-r">–</b> Hz</span>
          </div>
          <div class="tr-controls">
            <button class="btn" id="tr-play">▶ Play</button>
            <button class="btn btn--ghost" id="tr-stop">■ Stop</button>
          </div>
        </div>
      </div>

      <div class="tr-settings">
        <label>Length
          <select id="tr-length"></select>
        </label>
        <label>Background
          <select id="tr-bg">${Object.entries(BACKGROUNDS).map(([k, b]) => `<option value="${k}">${esc(b.label)}</option>`).join('')}</select>
        </label>
        <label>Volume <input type="range" id="tr-vol" min="0" max="1" step="0.01" value="0.6"></label>
        <label>Tones <input type="range" id="tr-tone" min="0" max="0.6" step="0.01" value="0.12"></label>
        <label>Background level <input type="range" id="tr-bgvol" min="0" max="1" step="0.01" value="0.5"></label>
        <label>Left tone (carrier) <input type="range" id="tr-carrier" min="100" max="400" step="1"><span id="tr-carrier-v"></span></label>
        <label class="tr-check"><input type="checkbox" id="tr-loop"> Loop the session</label>
        <label class="tr-check"><input type="checkbox" id="tr-voice"> Read cues aloud</label>
      </div>
    </div>

    <div class="tr-journal glass" id="tr-journal" hidden>
      <h3>Session done</h3>
      <p>Write down anything you noticed: feelings, pictures, sounds, ideas. It’s only saved on this device.</p>
      <textarea id="tr-note" rows="4" placeholder="What did you notice?"></textarea>
      <div class="tr-controls"><button class="btn" id="tr-save">Save</button><button class="btn btn--ghost" id="tr-skip">Skip</button></div>
    </div>

    <div class="tr-history glass" id="tr-history"></div>

    <details class="tr-data glass">
      <summary>Where the numbers come from</summary>
      <p>Every beat frequency below is taken from the uploaded files. Nothing is invented.</p>
      <ul>
        <li><strong>How the beat works:</strong> each ear gets a different tone, and the brain “hears” the difference. The Manual’s example is 100 Hz in one ear and 125 Hz in the other, making a 25 Hz beat. The Army report (¶7) uses a left ear 10 Hz below the right. Here the left ear plays the carrier tone (100 Hz by default, from the Manual) and the right ear plays carrier + beat.</li>
        ${Object.values(T.sources).map((x) => `<li><strong>${esc(String(x.hz))} Hz:</strong> ${esc(x.ref)}</li>`).join('')}
        <li><strong>Volume:</strong> Army report ¶7: tones played “at a virtually subliminal, marginally audible level”.</li>
        <li><strong>Backgrounds:</strong> pink and white noise (Army report ¶29), sea surf (¶7), rainfall (Lucid Dreaming booklet). “Storm left / Stream right” (rain and thunder in the left ear, flowing water in the right) is Asherah’s own design, not from the files.</li>
        <li><strong>Not in the files:</strong> any frequency for Focus 12, 15 or 21, so those sessions stay locked.</li>
      </ul>
    </details>
  `;

  const els = {};
  ['safety', 'accept', 'stats', 'grid', 'player', 'level', 'name', 'source', 'close', 'ring', 'orb', 'hz', 'time', 'stage', 'cue', 'l', 'r',
    'play', 'stop', 'length', 'bg', 'vol', 'tone', 'bgvol', 'carrier', 'carrier-v', 'loop', 'voice', 'journal', 'note', 'save', 'skip', 'history']
    .forEach((k) => { els[k] = $('#tr-' + k); });
  const RING = 2 * Math.PI * 54;
  els.ring.style.strokeDasharray = RING;

  const settings = Object.assign({ vol: 0.6, tone: 0.12, bgvol: 0.5, carrier: T.carrier, loop: false, voice: false, bg: 'session' }, store.get('asherah-settings', {}));
  els.vol.value = settings.vol; els.tone.value = settings.tone; els.bgvol.value = settings.bgvol;
  els.carrier.value = settings.carrier; els['carrier-v'].textContent = settings.carrier + ' Hz';
  els.loop.checked = settings.loop; els.voice.checked = settings.voice; els.bg.value = settings.bg;
  const saveSettings = () => store.set('asherah-settings', settings);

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
      return `<button class="tr-card ${open ? '' : 'is-locked'}" data-id="${s.id}" ${open ? '' : 'aria-disabled="true"'}>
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
    els.history.innerHTML = `<h3>Your journal</h3>` + (items.length
      ? `<ul>${items.map((e) => `<li><span>${new Date(e.date).toLocaleDateString()} · ${esc(byId[e.id] ? byId[e.id].name : e.id)} · ${Math.round(e.minutes)} min${e.complete ? '' : ' (stopped early)'}</span>${e.note ? `<p>${esc(e.note)}</p>` : ''}</li>`).join('')}</ul>`
      : '<p class="empty">No sessions yet. Start with “Hemi-Sync Introduction”.</p>');
  }

  function openSession(id) {
    const s = byId[id];
    if (!s || !isOpen(s)) return;
    if (cur && cur.running) stopSession(false);
    cur = { s, elapsed: 0, running: false, cueIdx: 0 };
    els.level.textContent = s.level; els.name.textContent = s.name; els.source.textContent = 'Source: ' + s.source;
    els.length.innerHTML = s.lengths.map((m) => `<option value="${m}" ${m === s.defaultLength ? 'selected' : ''}>${m} min</option>`).join('');
    els.length.disabled = s.lengths.length === 1;
    els.stage.textContent = s.stages[0].label;
    els.cue.textContent = 'Put your headphones on, then press play.';
    els.play.textContent = '▶ Play';
    updateReadout(0);
    els.player.hidden = false; els.journal.hidden = true;
    els.player.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function lengthSec() { return Number(els.length.value) * 60; }
  function currentMix() {
    if (settings.bg === 'session') return cur.s.background || {};
    return BACKGROUNDS[settings.bg].mix;
  }

  function updateReadout(frac) {
    const { beat, label } = beatAt(cur.s, frac);
    const car = Number(settings.carrier);
    els.hz.textContent = beat < 10 ? beat.toFixed(1) : beat.toFixed(beat % 1 ? 2 : 0);
    els.l.textContent = car.toFixed(0);
    els.r.textContent = (car + beat).toFixed(beat % 1 ? 2 : 0);
    els.stage.textContent = label;
    els.ring.style.strokeDashoffset = RING * (1 - frac);
    els.time.textContent = cur.running || cur.elapsed ? fmt(lengthSec() - cur.elapsed) : fmt(lengthSec());
    return beat;
  }

  function speak(text) {
    if (!settings.voice || !('speechSynthesis' in window)) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text); u.rate = 0.85; u.pitch = 0.95; u.volume = 0.8;
    speechSynthesis.speak(u);
  }

  function tick() {
    if (!cur || !cur.running) return;
    const now = performance.now();
    cur.elapsed += (now - cur.lastTick) / 1000; cur.lastTick = now;
    const L = lengthSec();
    if (cur.elapsed >= L) {
      if (settings.loop) {
        logSession(true, L / 60, false);
        cur.elapsed = 0; cur.cueIdx = 0;
      } else { finish(); return; }
    }
    const frac = cur.elapsed / L;
    const beat = updateReadout(frac);
    engine.setBeat(Number(settings.carrier), beat);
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
      cur.running = false; engine.pause(); els.play.textContent = '▶ Resume';
      document.body.classList.remove('is-training'); return;
    }
    if (cur.elapsed > 0 && engine.ctx && engine.ctx.state === 'suspended' && !cur.ended) {
      engine.resume();
    } else {
      cur.elapsed = 0; cur.cueIdx = 0; cur.ended = false;
      const { beat } = beatAt(cur.s, 0);
      engine.start({ carrier: Number(settings.carrier), beat, mix: currentMix(), toneVol: Number(settings.tone), bgVol: Number(settings.bgvol), volume: Number(settings.vol) });
    }
    cur.running = true; cur.lastTick = performance.now();
    els.play.textContent = '❚❚ Pause';
    els.length.disabled = true;
    document.body.classList.add('is-training');
  }

  function stopSession(showJournal = true) {
    if (!cur) return;
    const mins = cur.elapsed / 60;
    const wasActive = cur.running || cur.elapsed > 0;
    cur.running = false; cur.ended = true;
    engine.stop(false);
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    document.body.classList.remove('is-training');
    els.play.textContent = '▶ Play';
    els.length.disabled = cur.s.lengths.length === 1;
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
  els.length.addEventListener('change', () => { if (cur) updateReadout(0); });
  els.vol.addEventListener('input', () => { settings.vol = +els.vol.value; if (cur && cur.running) engine.master.gain.setTargetAtTime(settings.vol, engine.ctx.currentTime, 0.1); saveSettings(); });
  els.tone.addEventListener('input', () => { settings.tone = +els.tone.value; engine.setVol('toneBus', settings.tone); saveSettings(); });
  els.bgvol.addEventListener('input', () => { settings.bgvol = +els.bgvol.value; engine.setVol('bgBus', settings.bgvol); saveSettings(); });
  els.carrier.addEventListener('input', () => { settings.carrier = +els.carrier.value; els['carrier-v'].textContent = settings.carrier + ' Hz'; if (cur) { const b = updateReadout(cur.elapsed / lengthSec()); engine.setBeat(settings.carrier, b); } saveSettings(); });
  els.loop.addEventListener('change', () => { settings.loop = els.loop.checked; saveSettings(); });
  els.voice.addEventListener('change', () => { settings.voice = els.voice.checked; saveSettings(); });
  els.bg.addEventListener('change', () => {
    settings.bg = els.bg.value; saveSettings();
    if (cur && cur.running) { // swap background live
      engine.stopped = true; engine.timers.forEach(clearTimeout); engine.timers = [];
      const keep = [engine.left, engine.right];
      engine.layers.filter((n) => !keep.includes(n)).forEach((n) => { try { n.stop(); } catch (_) {} });
      engine.layers = keep; engine.stopped = false;
      engine.bgBus.disconnect(); engine.bgBus = engine.ctx.createGain(); engine.bgBus.gain.value = settings.bgvol; engine.bgBus.connect(engine.master);
      engine.startBackground(currentMix());
    }
  });

  renderStats(); renderGrid(); renderHistory();
  window.__asherahTraining = { engine, beatAt, byId, seek: (sec) => { if (cur) cur.elapsed = sec; } };
})();
