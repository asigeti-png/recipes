'use strict';
/* Asi's recipe book. Data: data/recipes.json. Hash routes: #/ and #/r/<id>. */
var app = document.getElementById('app');
var recipes = [];
var DIETS = ['חלבי', 'בשרי', 'פרווה'];
var TIMES = [['all', 'כל זמן'], ['30', 'עד 30 דק׳'], ['60', 'עד שעה'], ['long', 'מעל שעה']];
var filt = { q: '', diet: 'all', meal: 'all', time: 'all' };
var awakeCleanup = null;

function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function safeUrl(u) { return /^https?:\/\//i.test(u || '') ? u : '#'; }
function fmt(n) {
  if (n >= 100) return String(Math.round(n));
  if (n >= 10) return String(Math.round(n * 2) / 2);
  return String(Math.round(n * 10) / 10);
}
function gfmt(n) { return String(n >= 50 ? Math.round(n / 5) * 5 : Math.round(n)); }
function amountText(ing, f) {
  if (ing.qty == null) return ing.note || 'לפי הצורך';
  var b = (fmt(ing.qty * f) + ' ' + (ing.unit || '')).trim();
  b = ing.approx ? 'כ-' + b : b;
  if (ing.dens && ing.unit === 'מ״ל') b += ', כ-' + gfmt(ing.qty * f * ing.dens) + ' גרם';
  return b;
}
function totalMin(r) { return (r.prepMin || 0) + (r.restMin || 0) + (r.cookMin || 0); }

/* ---------- load ---------- */
function load() {
  return fetch('data/recipes.json', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error('bad'); return r.json(); })
    .then(function (d) { recipes = d.filter(function (r) { return r && r.id && r.title && Array.isArray(r.sections); }); })
    .catch(function () { app.innerHTML = '<p class="empty">לא הצלחתי לטעון את המתכונים.</p>'; recipes = []; });
}

/* ---------- gallery ---------- */
function chips(label, items, key) {
  return '<div class="chips" role="group" aria-label="' + esc(label) + '">' + items.map(function (it) {
    return '<button type="button" class="chip' + (filt[key] === it[0] ? ' on' : '') + '" data-k="' + key + '" data-v="' + esc(it[0]) + '" aria-pressed="' + (filt[key] === it[0]) + '">' + esc(it[1]) + '</button>';
  }).join('') + '</div>';
}
function matches(r) {
  if (filt.diet !== 'all' && r.diet !== filt.diet) return false;
  if (filt.meal !== 'all' && r.meal !== filt.meal) return false;
  var t = totalMin(r);
  if (filt.time === '30' && !(t > 0 && t <= 30)) return false;
  if (filt.time === '60' && !(t > 0 && t <= 60)) return false;
  if (filt.time === 'long' && !(t > 60)) return false;
  var s = filt.q.trim().toLowerCase();
  if (s) {
    var hay = [r.title, r.creator && r.creator.name, r.meal, r.diet].concat(r.tags || []);
    r.sections.forEach(function (x) { x.items.forEach(function (i) { hay.push(i.name); }); });
    hay = hay.join(' ').toLowerCase();
    return s.split(/\s+/).every(function (w) { return hay.indexOf(w) >= 0; });
  }
  return true;
}
function renderGallery() {
  if (awakeCleanup) { awakeCleanup(); awakeCleanup = null; }
  document.title = 'המתכונים של אסי';
  var meals = []; recipes.forEach(function (r) { if (r.meal && meals.indexOf(r.meal) < 0) meals.push(r.meal); });
  app.innerHTML = '<header class="top"><div class="brand"><img src="icons/app-v3-192.png" alt="" width="52" height="52"><h1>המתכונים של אסי</h1></div><p>כל המתכונים במקום אחד, בגרמים ובמיליליטרים.</p></header>' +
    '<input type="search" id="q" placeholder="חיפוש מתכון, מצרך או יוצר" aria-label="חיפוש מתכון, מצרך או יוצר" value="' + esc(filt.q) + '">' +
    '<div class="filters" id="filters"></div><p class="count" id="count"></p><ul class="grid" id="grid"></ul><p class="foot">כמויות בגרמים ובמ״ל. כ- מסמן ערך מקורב.</p>';
  var q = document.getElementById('q');
  q.addEventListener('input', function () { filt.q = q.value; paint(); });
  function paint() {
    document.getElementById('filters').innerHTML =
      chips('סוג', [['all', 'הכל']].concat(DIETS.map(function (d) { return [d, d]; })), 'diet') +
      (meals.length > 1 ? chips('סוג ארוחה', [['all', 'כל הארוחות']].concat(meals.map(function (d) { return [d, d]; })), 'meal') : '') +
      chips('זמן הכנה', TIMES, 'time');
    var shown = recipes.filter(matches);
    document.getElementById('count').innerHTML = (shown.length === recipes.length ? recipes.length + ' מתכונים' : shown.length + ' מתוך ' + recipes.length + ' מתכונים') +
      (shown.length === 0 ? '<br><span class="empty">' + (recipes.length ? 'אין מתכון שמתאים לחיפוש.' : 'עדיין אין מתכונים.') + '</span> <button type="button" class="linkbtn" id="clr">נקה סינון</button>' : '');
    document.getElementById('grid').innerHTML = shown.map(function (r) {
      var meta = [r.diet, r.meal, totalMin(r) ? totalMin(r) + ' דק׳' : null].filter(Boolean).join(' · ');
      return '<li><a class="card" href="#/r/' + encodeURIComponent(r.id) + '"><span class="img">' + (r.photo ? '<img src="' + esc(r.photo.src) + '" alt="' + esc(r.photo.alt) + '" loading="lazy">' : '') + '</span>' +
        '<span class="t">' + esc(r.title) + '</span><span class="m">' + esc(meta) + '</span>' + (r.creator ? '<span class="m">' + esc(r.creator.name) + '</span>' : '') + '</a></li>';
    }).join('');
    var clr = document.getElementById('clr');
    if (clr) clr.addEventListener('click', function () { filt = { q: '', diet: 'all', meal: 'all', time: 'all' }; q.value = ''; paint(); });
  }
  document.getElementById('filters').addEventListener('click', function (e) {
    var b = e.target.closest('.chip'); if (!b) return;
    filt[b.getAttribute('data-k')] = b.getAttribute('data-v'); paint();
  });
  paint();
}

/* ---------- recipe ---------- */
var curTitle = '';
var TIME_RE = /(חצי שעה|רבע שעה|שעה וחצי|שעתיים|(\d+(?:[.,]\d+)?)(?:\s*(?:עד|-|\u2013|\u05BE)\s*(\d+(?:[.,]\d+)?))?\s*(דקות|דקה|שעות|שעה|שניות|שנייה|שניה)|(?<![א-ת])שעה(?![א-ת]))/g;
function timeSecs(m) {
  var w = m[1];
  if (w === 'חצי שעה') return 1800; if (w === 'רבע שעה') return 900; if (w === 'שעה וחצי') return 5400; if (w === 'שעתיים') return 7200; if (w === 'שעה') return 3600;
  var n = parseFloat(String(m[2]).replace(',', '.')), u = m[4];
  if (u === 'שעה' || u === 'שעות') return Math.round(n * 3600);
  if (u === 'שניות' || u === 'שנייה' || u === 'שניה') return Math.round(n);
  return Math.round(n * 60);
}
function addTimers(html) {
  return html.split(/(<[^>]+>)/).map(function (part) {
    if (part.charAt(0) === '<') return part;
    return part.replace(TIME_RE, function (txt) {
      TIME_RE.lastIndex = 0;
      var m = new RegExp(TIME_RE.source).exec(txt); if (!m) return txt;
      var secs = timeSecs(m); if (!secs || secs > 86400) return txt;
      var clock = /Android/i.test(navigator.userAgent) && !(function () { try { return localStorage.getItem('rb-noclock'); } catch (e) { return null; } })() ? ' <button type="button" class="tbtn tclk" data-secs="' + secs + '" data-label="' + txt.replace(/"/g, '') + '" aria-label="פתח טיימר באפליקציית השעון">שעון</button>' : '';
      return txt + ' <button type="button" class="tbtn" data-secs="' + secs + '" data-label="' + txt.replace(/"/g, '') + '" aria-label="התחל טיימר ל' + txt.replace(/"/g, '') + '">\u23F1 התחל</button>' + clock;
    });
  }).join('');
}
function stepHtml(text, ings, f) {
  var h = esc(text).replace(/\{(i|n):([^}]+)\}/g, function (m, kind, val) {
    if (kind === 'i') {
      var ing = ings[val]; if (!ing) return esc(val);
      return '<span class="inl">' + esc(ing.short || ing.name) + ' <bdi>(' + esc(amountText(ing, f)) + ')</bdi></span>';
    }
    var p = val.split('|');
    return '<bdi class="inl-n">' + fmt(parseFloat(p[0]) * f) + ' ' + (p[1] || '') + '</bdi>';
  });
  return addTimers(h);
}

function renderRecipe(id) {
  if (awakeCleanup) { awakeCleanup(); awakeCleanup = null; }
  var r = recipes.filter(function (x) { return x.id === id; })[0];
  curTitle = r ? r.title : '';
  if (!r) { app.innerHTML = '<a class="back" href="#/">← לכל המתכונים</a><p class="empty">המתכון לא נמצא.</p>'; return; }
  document.title = r.title;
  window.scrollTo(0, 0);
  var base = r.baseServings || 1, cur = base;
  var ings = {}; r.sections.forEach(function (s) { s.items.forEach(function (i) { ings[i.id] = i; }); });
  var anyApprox = r.sections.some(function (s) { return s.items.some(function (i) { return i.approx; }); });
  app.innerHTML = '<a class="back" href="#/">← לכל המתכונים</a><h1 class="r-h1">' + esc(r.title) + '</h1>' +
    '<p class="sub">' + esc([r.diet, r.meal, r.prepMin ? 'הכנה ' + r.prepMin + ' דק׳' : null, r.restMin ? 'התפחה ' + r.restMin + ' דק׳' : null, r.cookMin ? 'אפייה ' + r.cookMin + ' דק׳' : null].filter(Boolean).join(' · ')) + '</p>' +
    (r.photo ? '<figure class="photo"><img src="' + esc(r.photo.src) + '" alt="' + esc(r.photo.alt) + '">' +
      (r.photoCredit ? '<figcaption>תמונה: ' + (r.photoCredit.url ? '<a href="' + esc(safeUrl(r.photoCredit.url)) + '" target="_blank" rel="noopener">' + esc(r.photoCredit.text) + '</a>' : esc(r.photoCredit.text)) + '</figcaption>' : '') + '</figure>' : '') +
    '<div class="awake" id="awake" role="status"><video id="nsv" class="nosleep" muted loop playsinline aria-hidden="true" tabindex="-1"></video><span class="dot" id="adot"></span><span class="tx" id="atx">מפעיל נעילת מסך…</span><button type="button" class="chip" id="abtn">כבה</button></div>' +
    (r.intro ? '<p class="intro">' + esc(r.intro) + '</p>' : '') +
    '<section class="scaler" aria-label="כמות מנות"><div class="row"><span class="lb">מנות</span><button type="button" class="sbtn" id="minus" aria-label="הפחת מנה">−</button><output id="sn" aria-live="polite"></output><button type="button" class="sbtn" id="plus" aria-label="הוסף מנה">+</button><button type="button" class="linkbtn" id="reset" hidden></button></div><p class="nt" id="snote"></p></section>' +
    '<h2 class="sec">מצרכים</h2><div id="ings"></div>' + (anyApprox ? '<p class="legend">כ-: ערך מקורב, המרה או הערכה שלנו (לא מופיע כך במקור).</p>' : '') +
    '<h2 class="sec">אופן ההכנה</h2><div id="steps"></div>' +
    (r.notes && r.notes.length ? '<h2 class="sec">הערות</h2><ul class="notes">' + r.notes.map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('') + '</ul>' : '') +
    '<div class="credit">' + (r.creator ? '<p>מתכון של ' + (r.creator.url ? '<a href="' + esc(safeUrl(r.creator.url)) + '" target="_blank" rel="noopener">' + esc(r.creator.name) + '</a>' : esc(r.creator.name)) + '</p>' : '') +
    (r.sources && r.sources.length ? '<p>מקור: ' + r.sources.map(function (s) { return '<a href="' + esc(safeUrl(s.url)) + '" target="_blank" rel="noopener">' + esc(s.label) + '</a>'; }).join(' · ') + '</p>' : '') + '</div>';

  function paint() {
    var f = cur / base;
    document.getElementById('sn').textContent = cur;
    document.getElementById('minus').disabled = cur <= 1;
    var rs = document.getElementById('reset'); rs.hidden = cur === base; rs.textContent = 'איפוס ל-' + base;
    document.getElementById('snote').innerHTML = (r.baseServingsEstimated ? 'כ-' + base + ' מנות לפי הערכה. הכמויות שניתנו בגרם ובמ״ל מתעדכנות לפי מספר המנות שבחרת.' : 'המתכון המקורי ל-' + base + ' מנות. כל הכמויות מתעדכנות לפי מספר המנות שבחרת.') +
      (r.yield ? ' יוצא בערך <bdi>' + fmt(r.yield.n * f) + '</bdi> ' + esc(r.yield.label) + (r.yield.detail ? ' (' + esc(r.yield.detail) + ')' : '') + '.' : '');
    document.getElementById('ings').innerHTML = r.sections.map(function (s) {
      return (s.title ? '<h3 class="sub3">' + esc(s.title) + '</h3>' : '') + '<ul class="ings">' + s.items.map(function (i) {
        return '<li><span>' + esc(i.name) + (i.note && i.qty != null ? ' <span class="gr">(' + esc(i.note) + ')</span>' : '') + '</span><span class="am"><bdi>' + esc(amountText(i, f)) + '</bdi>' +
          (i.alt ? ' <span class="gr">(<bdi>' + fmt(i.alt.n * f) + '</bdi> ' + esc(i.alt.label) + ')</span>' : '') + '</span></li>';
      }).join('') + '</ul>';
    }).join('');
    var n = 0;
    document.getElementById('steps').innerHTML = r.stepGroups.map(function (g) {
      return (g.title ? '<h3 class="sub3">' + esc(g.title) + '</h3>' : '') + '<ol class="steps">' + g.steps.map(function (t) { n++; return '<li value="' + n + '">' + stepHtml(t, ings, f) + '</li>'; }).join('') + '</ol>';
    }).join('');
  }
  document.getElementById('minus').addEventListener('click', function () { cur = Math.max(1, cur - 1); paint(); });
  document.getElementById('plus').addEventListener('click', function () { cur = Math.min(200, cur + 1); paint(); });
  document.getElementById('reset').addEventListener('click', function () { cur = base; paint(); });
  paint();
  awakeCleanup = keepAwake();
}

/* ---------- keep the screen on ---------- */
function keepAwake() {
  var wanted = true, sentinel = null, video = document.getElementById('nsv');
  var dot = document.getElementById('adot'), tx = document.getElementById('atx'), btn = document.getElementById('abtn');
  var usingVideo = false;
  function show(state) {
    var on = state === 'native' || state === 'video';
    dot.className = 'dot' + (on ? ' on' : '');
    tx.textContent = state === 'native' ? 'המסך יישאר דלוק בזמן שהמתכון פתוח'
      : state === 'video' ? 'המסך יישאר דלוק (מצב תאימות)'
      : state === 'tap' ? 'הקש בכל מקום במסך כדי שהמסך יישאר דלוק'
      : state === 'off' ? 'נעילת המסך כבויה'
      : 'המסך עלול להיכבות, הדפדפן לא מאפשר נעילה';
    btn.textContent = wanted ? 'כבה' : 'הפעל';
  }
  function startVideo(gesture) {
    try {
      if (!video.src) {
        var webm = !!video.canPlayType('video/webm; codecs="vp8"');
        var url = webm ? window.NOSLEEP_WEBM : window.NOSLEEP_MP4;
        var bin = atob(url.split(',')[1]), bytes = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        video.src = URL.createObjectURL(new Blob([bytes], { type: webm ? 'video/webm' : 'video/mp4' }));
      }
      var p = video.play();
      if (p && p.then) return p.then(function () { usingVideo = true; show('video'); }, function () { show(gesture ? 'blocked' : 'tap'); });
      usingVideo = true; show('video');
    } catch (e) { show('blocked'); }
  }
  function acquire(gesture) {
    if (!wanted) return;
    if (navigator.wakeLock && navigator.wakeLock.request) {
      navigator.wakeLock.request('screen').then(function (s) {
        sentinel = s; show('native');
        s.addEventListener('release', function () { if (sentinel === s) sentinel = null; });
      }, function () { startVideo(gesture); });
    } else startVideo(gesture);
  }
  function release() {
    try { if (sentinel) sentinel.release(); } catch (e) {} sentinel = null;
    try { video.pause(); } catch (e) {} usingVideo = false;
  }
  function onVis() {
    if (document.visibilityState !== 'visible' || !wanted) return;
    if (sentinel) return;
    if (usingVideo) { if (video.paused) startVideo(false); } else acquire(false);
  }
  function onTap() { if (wanted && !sentinel && !usingVideo) acquire(true); }
  btn.addEventListener('click', function (e) {
    e.stopPropagation();
    wanted = !wanted;
    if (wanted) { show('starting'); acquire(true); } else { release(); show('off'); }
  });
  document.addEventListener('visibilitychange', onVis);
  document.addEventListener('pointerdown', onTap);
  acquire(false);
  return function () { document.removeEventListener('visibilitychange', onVis); document.removeEventListener('pointerdown', onTap); wanted = false; release(); };
}

/* ---------- router ---------- */
function route() {
  var m = location.hash.match(/^#\/r\/([^/?]+)/);
  if (m) renderRecipe(decodeURIComponent(m[1])); else { renderGallery(); }
}
window.addEventListener('hashchange', route);
load().then(route);

if ('serviceWorker' in navigator) {
  window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
}

/* ---------- timers ---------- */
var timers = [];
try { timers = JSON.parse(localStorage.getItem('rb-timers') || '[]').filter(function (t) { return t && t.end; }); } catch (e) { timers = []; }
var audioCtx = null, ringTimer = null, tbar = null;
function saveTimers() { try { localStorage.setItem('rb-timers', JSON.stringify(timers)); } catch (e) {} }
function ensureAudio() {
  try { var AC = window.AudioContext || window.webkitAudioContext; if (AC && !audioCtx) audioCtx = new AC(); if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume(); } catch (e) {}
}
function beep() {
  try {
    if (audioCtx) { var o = audioCtx.createOscillator(), g = audioCtx.createGain(); o.type = 'sine'; o.frequency.value = 880; o.connect(g); g.connect(audioCtx.destination); g.gain.setValueAtTime(0.0001, audioCtx.currentTime); g.gain.exponentialRampToValueAtTime(0.5, audioCtx.currentTime + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.5); o.start(); o.stop(audioCtx.currentTime + 0.55); }
  } catch (e) {}
  try { if (navigator.vibrate) navigator.vibrate([400, 150, 400, 150, 400]); } catch (e) {}
}
function startRing() { if (ringTimer) return; beep(); var n = 0; ringTimer = setInterval(function () { n++; if (n > 40 || !timers.some(function (t) { return t.done; })) { stopRing(); return; } beep(); }, 2500); }
function stopRing() { if (ringTimer) { clearInterval(ringTimer); ringTimer = null; } }
function fmtT(s) { s = Math.max(0, s); var h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return (h ? h + ':' + (m < 10 ? '0' : '') : '') + m + ':' + (x < 10 ? '0' : '') + x; }
function notify(t) {
  try {
    if ('Notification' in window && Notification.permission === 'granted') {
      if (navigator.serviceWorker && navigator.serviceWorker.ready) navigator.serviceWorker.ready.then(function (reg) { reg.showNotification('הטיימר הסתיים', { body: t.label + (t.title ? ' · ' + t.title : ''), vibrate: [300, 100, 300], tag: 'timer-' + t.id }); });
      else new Notification('הטיימר הסתיים', { body: t.label });
    }
  } catch (e) {}
}
function renderTimers() {
  if (!tbar) { tbar = document.createElement('div'); tbar.id = 'tbar'; tbar.setAttribute('role', 'region'); tbar.setAttribute('aria-label', 'טיימרים'); document.body.appendChild(tbar);
    tbar.addEventListener('click', function (e) { var b = e.target.closest('[data-tid]'); if (!b) { var row = e.target.closest('.trow'); if (row) { var tt = timers.filter(function (x) { return x.id === +row.getAttribute('data-rid'); })[0]; if (tt) jumpToTimer(tt); } return; } var id = +b.getAttribute('data-tid'); timers = timers.filter(function (t) { return t.id !== id; }); saveTimers(); renderTimers(); }); }
  tbar.hidden = !timers.length;
  tbar.innerHTML = timers.map(function (t) {
    var left = Math.round((t.end - Date.now()) / 1000);
    return '<div class="trow' + (t.done ? ' done' : '') + '" data-rid="' + t.id + '" role="link" tabindex="0" aria-label="עבור לשלב במתכון"><span class="tl">' + esc(t.label) + (t.title ? ' <small>' + esc(t.title) + '</small>' : '') + '</span><bdi class="tt">' + (t.done ? 'הסתיים' : fmtT(left)) + '</bdi><button type="button" class="tx" data-tid="' + t.id + '" aria-label="' + (t.done ? 'סגור' : 'בטל טיימר') + '">' + (t.done ? 'סגור' : 'בטל') + '</button></div>';
  }).join('');
}
function tick() {
  var now = Date.now(), fired = false;
  timers.forEach(function (t) { if (!t.done && t.end <= now) { t.done = true; fired = true; notify(t); } });
  if (fired) { saveTimers(); startRing(); }
  if (timers.length) renderTimers();
}
document.addEventListener('click', function (e) {
  var b = e.target.closest && e.target.closest('.tbtn'); if (!b) return;
  var secs = +b.getAttribute('data-secs');
  if (b.classList.contains('tclk')) { openClock(secs, b.getAttribute('data-label') || fmtT(secs)); return; }
  ensureAudio();
  try { if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission(); } catch (e) {}
  var li = b.closest('li'); startInApp(secs, b.getAttribute('data-label') || fmtT(secs), li ? +li.getAttribute('value') : 0);
  saveTimers(); renderTimers();
});
document.addEventListener('visibilitychange', function () { if (!document.hidden) tick(); });
setInterval(tick, 500);
renderTimers();

/* ---------- open phone Clock app (best effort) ---------- */
var clockBusy = false;
function toast(msg) {
  var t = document.getElementById('toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
  t.textContent = msg; t.hidden = false; clearTimeout(toast._h); toast._h = setTimeout(function () { t.hidden = true; }, 6000);
}
function curRid() { var m = location.hash.match(/^#\/r\/([^/?]+)/); return m ? decodeURIComponent(m[1]) : ''; }
function startInApp(secs, label, step) {
  ensureAudio();
  var nowT = Date.now();
  if (timers.some(function (t) { return !t.done && t.secs === secs && t.title === curTitle && nowT - t.start < 20000; })) return;
  timers.push({ id: Date.now() + Math.floor(Math.random() * 1000), start: Date.now(), secs: secs, end: Date.now() + secs * 1000, label: label, title: curTitle, rid: curRid(), step: step || 0 });
  saveTimers(); renderTimers();
}
function jumpToTimer(t) {
  var rid = t.rid || ((recipes.filter(function (x) { return x.title === t.title; })[0] || {}).id);
  if (!rid) return;
  var go = function () { var lis = document.querySelectorAll('ol.steps li'); var el = null; for (var i = 0; i < lis.length; i++) if (+lis[i].getAttribute('value') === t.step) el = lis[i]; if (!el) { var bs = document.querySelectorAll('.tbtn:not(.tclk)'); for (var j = 0; j < bs.length; j++) if (+bs[j].getAttribute('data-secs') === t.secs) { el = bs[j].closest('li'); break; } } if (!el) return; el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); setTimeout(function () { el.classList.remove('flash'); }, 2600); };
  if (curRid() !== rid) { location.hash = '#/r/' + encodeURIComponent(rid); setTimeout(go, 350); } else go();
}
function openClock(secs, label) {
  if (clockBusy) return; clockBusy = true;
  var lab = encodeURIComponent((curTitle || 'מתכון').slice(0, 40));
  var base = 'action=android.intent.action.SET_TIMER;i.android.intent.extra.alarm.LENGTH=' + secs + ';S.android.intent.extra.alarm.MESSAGE=' + lab;
  var variants = [
    'intent:#Intent;' + base + ';B.android.intent.extra.alarm.SKIP_UI=true;end',
    'intent:#Intent;' + base + ';end'
  ];
  var left = false, i = 0;
  function gone() { left = true; }
  document.addEventListener('visibilitychange', gone); window.addEventListener('pagehide', gone); window.addEventListener('blur', gone);
  toast('מנסה לפתוח את אפליקציית השעון…');
  function next() {
    if (left || document.hidden) { done(true); return; }
    if (i >= variants.length) { done(false); return; }
    try { location.href = variants[i++]; } catch (e) {}
    setTimeout(next, 1000);
  }
  function done(ok) {
    document.removeEventListener('visibilitychange', gone); window.removeEventListener('pagehide', gone); window.removeEventListener('blur', gone);
    clockBusy = false;
    if (!ok) { try { localStorage.setItem('rb-noclock', '1'); } catch (e) {} var cb = document.querySelectorAll('.tclk'); for (var k = 0; k < cb.length; k++) cb[k].hidden = true; startInApp(secs, label); toast('אפליקציית השעון לא נפתחה. הפעלתי טיימר בתוך האפליקציה, וכפתור השעון הוסתר.'); }
  }
  next();
}
