(() => {
  const D = window.LEARN;
  const $ = (s, el = document) => el.querySelector(s);
  const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const paras = (text) => esc(text).split(/\n{2,}/).map((p) => `<p>${p.replace(/\n/g, '<br>')}</p>`).join('');

  /* ---------- Tabs ---------- */
  const tabs = [...document.querySelectorAll('[role="tab"]')];
  function showTab(tab, push = true) {
    tabs.forEach((t) => {
      const on = t === tab;
      t.setAttribute('aria-selected', on);
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
    });
    if (push) history.replaceState(null, '', '#' + tab.id.replace('tab-', ''));
  }
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => showTab(t));
    t.addEventListener('keydown', (e) => {
      const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (d) { const n = tabs[(i + d + tabs.length) % tabs.length]; n.focus(); showTab(n); }
    });
  });
  const start = /^[a-z]+$/.test(location.hash.slice(1)) ? document.getElementById('tab-' + location.hash.slice(1)) : null;
  showTab(start || tabs[0], false);
  window.addEventListener('hashchange', () => {
    const h = location.hash.slice(1);
    const t = /^[a-z]+$/.test(h) ? document.getElementById('tab-' + h) : null;
    if (t) { showTab(t, false); document.querySelector('.tabs').scrollIntoView({ block: 'start' }); }
  });

  /* ---------- Report ---------- */
  const report = $('#report');
  const toc = $('#toc');
  let html = '';
  let tocHtml = '';
  let lastPage = null;
  D.report.paragraphs.forEach((p, i) => {
    if (p.heading) {
      const id = 'r-' + slug(p.heading) + '-' + i;
      html += `<h3 class="r-heading" id="${id}">${esc(p.heading)}</h3>`;
      tocHtml += `<li><a href="#${id}">${esc(p.heading)}</a></li>`;
    }
    const pageTag = p.page !== lastPage ? `<span class="r-page">Page ${p.page}</span>` : '';
    lastPage = p.page;
    html += `<article class="r-para">
      ${pageTag}
      <div class="r-orig">${p.num ? `<span class="r-num">${esc(p.num)}.</span>` : ''}${paras(p.original)}</div>
      <div class="r-simple">${p.num ? `<span class="r-num">${esc(p.num)}.</span>` : ''}${paras(p.simple)}</div>
    </article>`;
  });
  report.innerHTML = html;
  toc.innerHTML = tocHtml;
  if (!tocHtml) $('.toc').hidden = true;

  // Clicking a TOC link shouldn't change the tab hash in a confusing way
  toc.addEventListener('click', (e) => {
    const a = e.target.closest('a');
    if (!a) return;
    e.preventDefault();
    document.querySelector(a.getAttribute('href')).scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  /* ---------- Asher's notes ---------- */
  const N = window.NOTES;
  const notesEl = $('#notes');
  if (N) {
    $('#notes-title').textContent = N.title;
    $('#notes-meta').textContent = `${N.author} · ${N.source}`;
    notesEl.innerHTML = N.blocks.map((b) => `
      ${b.heading ? `<h3 class="r-heading">${esc(b.heading)}</h3>` : ''}
      <article class="r-para">
        <div class="r-orig">${b.num ? `<span class="r-num">${esc(b.num)}.</span>` : ''}${paras(b.original)}</div>
        <div class="r-simple">${b.num ? `<span class="r-num">${esc(b.num)}.</span>` : ''}${paras(b.simple)}</div>
      </article>`).join('');
  }

  const modeBtns = [...document.querySelectorAll('.mode button')];
  const MODES = ['original', 'simple', 'both'];
  const setMode = (m) => {
    if (!MODES.includes(m)) return;
    report.className = 'report mode-' + m;
    notesEl.className = 'report notes mode-' + m;
    modeBtns.forEach((b) => b.setAttribute('aria-checked', b.dataset.mode === m));
    try { localStorage.setItem('asherah-mode', m); } catch (_) {}
  };
  modeBtns.forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));
  try { const m = localStorage.getItem('asherah-mode'); if (m) setMode(m); } catch (_) {}

  /* ---------- Waves ---------- */
  const intro = D.guides.intro;
  if (intro) $('#intro').innerHTML = `<h2>${esc(intro.title)}</h2>${intro.body.map((b) => `<p>${esc(b)}</p>`).join('')}`;

  const items = [...D.guides.waves, ...(D.guides.extras || [])];
  $('#wave-pills').innerHTML = items.map((w) =>
    `<a href="#${esc(w.id)}" class="pill">${esc(w.wave ? `${w.wave}: ${w.name}` : w.title)}</a>`).join('');
  $('#wave-pills').addEventListener('click', (e) => {
    const a = e.target.closest('a');
    if (!a) return;
    e.preventDefault();
    document.getElementById(a.getAttribute('href').slice(1)).scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  const quotes = (qs) => (qs && qs.length)
    ? qs.map((q) => `<blockquote>“${esc(q.text)}”<cite>${esc(q.source)}</cite></blockquote>`).join('') : '';

  $('#waves').innerHTML = items.map((w) => {
    const title = w.wave ? `<span class="wave-num">${esc(w.wave)}</span>${esc(w.name)}` : esc(w.title);
    const body = w.exercises
      ? `<div class="exercises">${w.exercises.map((x) => `
          <div class="exercise">
            <h4>${esc(x.name)}</h4>
            <p><strong>What it's for:</strong> ${esc(x.what)}</p>
            <p><strong>What you do:</strong> ${esc(x.how)}</p>
            ${x.tip ? `<p class="tip"><strong>Tip:</strong> ${esc(x.tip)}</p>` : ''}
          </div>`).join('')}</div>`
      : `<div class="sections">${(w.sections || []).map((s) => `<h4>${esc(s.heading)}</h4><p>${esc(s.body)}</p>`).join('')}</div>`;
    const ideas = w.key_ideas && w.key_ideas.length
      ? `<div class="ideas"><h4>Key ideas</h4><ul>${w.key_ideas.map((k) => `<li>${esc(k)}</li>`).join('')}</ul></div>` : '';
    return `<article class="glass lantern wave" id="${esc(w.id)}">
      <h3>${title}</h3>
      <p class="wave-summary">${esc(w.summary)}</p>
      ${body}${ideas}${quotes(w.quotes)}
    </article>`;
  }).join('');

  /* ---------- Glossary ---------- */
  const seen = new Map();
  [...(D.guides.terms || []), ...(D.report.glossary || [])].forEach((t) => {
    const k = t.term.trim().toLowerCase();
    if (!seen.has(k)) seen.set(k, t);
  });
  const terms = [...seen.values()].sort((a, b) => a.term.localeCompare(b.term));
  const termsEl = $('#terms');
  const renderTerms = (q = '') => {
    const f = q.trim().toLowerCase();
    const list = terms.filter((t) => !f || t.term.toLowerCase().includes(f) || t.definition.toLowerCase().includes(f));
    termsEl.innerHTML = list.length
      ? list.map((t) => `<div class="term"><dt>${esc(t.term)}</dt><dd>${esc(t.definition)}</dd></div>`).join('')
      : '<p class="empty">No terms match.</p>';
  };
  renderTerms();
  $('#term-search').addEventListener('input', (e) => renderTerms(e.target.value));
})();
