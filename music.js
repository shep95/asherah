/* Asherah Music: a looping player for the music tracks. Uses the same audio engine as Training. */
(() => {
  const M = window.MUSIC;
  const Engine = window.AsherahEngine;
  const panel = document.getElementById('panel-music');
  if (!M || !Engine || !panel) return;
  const $ = (s) => panel.querySelector(s);
  const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const tracks = M.tracks;

  panel.innerHTML = `
    <div class="mu-player glass">
      <canvas class="mu-vis" id="mu-vis" aria-hidden="true"></canvas>
      <div class="mu-now">
        <p class="wave-num" id="mu-idx"></p>
        <h2 id="mu-name"></h2>
        <p class="mu-mood" id="mu-mood"></p>
        <p class="mu-beat" id="mu-beat"></p>
      </div>
      <div class="mu-bar">
        <span class="mu-time" id="mu-time">0:00</span>
        <div class="mu-controls">
          <button class="mu-btn" id="mu-prev" aria-label="Previous track">⏮</button>
          <button class="mu-btn mu-btn--play" id="mu-play" aria-label="Play">▶</button>
          <button class="mu-btn" id="mu-next" aria-label="Next track">⏭</button>
        </div>
        <span class="mu-ears" id="mu-ears">L – · R –</span>
      </div>
      <p class="mu-note">headphones on for the beat · loops until you stop it · never while driving</p>
    </div>
    <ol class="mu-list" id="mu-list">
      ${tracks.map((t, i) => `
        <li><button class="mu-track glass" data-i="${i}">
          <span class="mu-track__n">${String(i + 1).padStart(2, '0')}</span>
          <span class="mu-track__t"><b>${esc(t.name)}</b><small>${esc(t.mood)}</small></span>
          <span class="mu-track__hz">${esc(String(+t.beat.toFixed(2)))} hz</span>
          <span class="mu-eq" aria-hidden="true"><i></i><i></i><i></i></span>
        </button></li>`).join('')}
    </ol>`;

  const engine = new Engine();
  let idx = 0, playing = false, started = 0, analyser = null;
  const els = {};
  ['vis', 'idx', 'name', 'mood', 'beat', 'time', 'prev', 'play', 'next', 'ears', 'list'].forEach((k) => { els[k] = $('#mu-' + k); });
  const items = [...panel.querySelectorAll('.mu-track')];

  function show() {
    const t = tracks[idx];
    els.idx.textContent = `track ${String(idx + 1).padStart(2, '0')} / ${String(tracks.length).padStart(2, '0')}`;
    els.name.textContent = t.name;
    els.mood.textContent = t.mood;
    els.beat.textContent = `${+t.beat.toFixed(3)} Hz beat · ${t.beatNote}`;
    els.ears.textContent = `L ${M.carrier} · R ${+(M.carrier + t.beat).toFixed(3)} Hz`;
    items.forEach((b, i) => { b.classList.toggle('is-current', i === idx); b.classList.toggle('is-playing', i === idx && playing); });
    els.play.textContent = playing ? '❚❚' : '▶';
    els.play.setAttribute('aria-label', playing ? 'Pause' : 'Play');
    els.play.classList.toggle('is-playing', playing);
  }

  function start() {
    const t = tracks[idx];
    engine.start({ carrier: M.carrier, beat: t.beat, mix: t.mix, toneVol: M.levels.tones, bgVol: M.levels.background, volume: M.levels.master });
    if (!analyser) { analyser = engine.ctx.createAnalyser(); analyser.fftSize = 2048; analyser.smoothingTimeConstant = 0.85; engine.master.connect(analyser); }
    playing = true; started = performance.now();
    media(); show();
  }
  function pause() { engine.pause(); playing = false; pausedAt = performance.now(); media(); show(); }
  let pausedAt = 0;
  function resume() { engine.resume(); started += performance.now() - pausedAt; playing = true; media(); show(); }
  function toggle() {
    if (playing) pause();
    else if (engine.ctx && engine.ctx.state === 'suspended' && !engine.stopped) resume();
    else start();
  }
  function go(i, autoplay = true) {
    idx = (i + tracks.length) % tracks.length;
    if (autoplay) start(); else show();
  }

  els.play.addEventListener('click', toggle);
  els.prev.addEventListener('click', () => go(idx - 1));
  els.next.addEventListener('click', () => go(idx + 1));
  items.forEach((b) => b.addEventListener('click', () => {
    const i = +b.dataset.i;
    if (i === idx && (playing || (engine.ctx && engine.ctx.state === 'suspended' && !engine.stopped))) toggle(); else go(i);
  }));
  document.addEventListener('asherah:play', (e) => {
    if (e.detail !== engine && playing) { engine.stop(false); playing = false; show(); }
  });

  function media() {
    if (!('mediaSession' in navigator)) return;
    const t = tracks[idx];
    try {
      navigator.mediaSession.metadata = new MediaMetadata({ title: t.name, artist: 'asherah', album: 'music',
        artwork: [{ src: '/assets/icons/icon-512.png', sizes: '512x512', type: 'image/png' }] });
      navigator.mediaSession.playbackState = playing ? 'playing' : 'paused';
      navigator.mediaSession.setActionHandler('play', toggle);
      navigator.mediaSession.setActionHandler('pause', toggle);
      navigator.mediaSession.setActionHandler('previoustrack', () => go(idx - 1));
      navigator.mediaSession.setActionHandler('nexttrack', () => go(idx + 1));
    } catch (_) {}
  }

  // clock
  setInterval(() => {
    if (!playing) return;
    const s = Math.floor((performance.now() - started) / 1000);
    els.time.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }, 500);

  // visualiser: real spectrum + waveform from the mix
  const cv = els.vis, cx = cv.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let freq, wave, ph = 0;
  function draw() {
    requestAnimationFrame(draw);
    if (panel.hidden) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const w = cv.clientWidth, h = cv.clientHeight;
    if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cx.clearRect(0, 0, w, h);
    const live = playing && analyser;
    if (live) {
      freq = freq || new Uint8Array(analyser.frequencyBinCount);
      wave = wave || new Uint8Array(analyser.fftSize);
      analyser.getByteFrequencyData(freq); analyser.getByteTimeDomainData(wave);
    }
    // bars (log-spaced)
    const n = Math.max(24, Math.floor(w / 9));
    const g = cx.createLinearGradient(0, h, 0, 0);
    g.addColorStop(0, 'rgba(243,154,91,.75)'); g.addColorStop(1, 'rgba(255,209,173,.15)');
    cx.fillStyle = g;
    for (let i = 0; i < n; i++) {
      let v;
      if (live) {
        const lo = Math.floor(Math.pow(i / n, 2.2) * 400) + 1, hi = Math.floor(Math.pow((i + 1) / n, 2.2) * 400) + 2;
        let m = 0; for (let k = lo; k < hi; k++) m = Math.max(m, freq[k]);
        v = m / 255;
      } else v = 0.04 + 0.03 * Math.sin(ph + i * 0.4);
      const bh = Math.max(2, v * h * 0.85);
      const bw = w / n - 3;
      cx.beginPath();
      if (cx.roundRect) cx.roundRect(i * (w / n) + 1.5, h - bh, bw, bh, 3); else cx.rect(i * (w / n) + 1.5, h - bh, bw, bh);
      cx.fill();
    }
    // waveform line
    cx.strokeStyle = 'rgba(255,230,210,.8)'; cx.lineWidth = 1.5; cx.beginPath();
    for (let x = 0; x <= w; x += 2) {
      const y = live ? (wave[Math.floor(x / w * (wave.length - 1))] - 128) / 128 : Math.sin(ph + x / 40) * 0.05;
      const yy = h * 0.45 + y * h * 0.4;
      x ? cx.lineTo(x, yy) : cx.moveTo(x, yy);
    }
    cx.stroke();
    if (!reduce) ph += 0.03;
  }
  requestAnimationFrame(draw);

  show();
  if (location.protocol === 'file:' || location.hostname === 'localhost') window.__asherahMusic = { engine, go, toggle, get playing() { return playing; } };
})();
