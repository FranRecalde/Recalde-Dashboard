/* Recalde's Dashboard: TV screen logic. Plain JavaScript, no build step. */
(function () {
  'use strict';
  var CFG = window.RD_CONFIG || {}, B = window.RD_BIBLE, esc = RD.esc, $ = function (id) { return document.getElementById(id); };

  var THEMES = [
    { id: 'snow', name: 'Snowy Wood', logo: '🏮', line: 'A lamp-lit welcome on a winter\'s day' },
    { id: 'castle', name: 'Castle by Candlelight', logo: '🏰', line: 'Candles lit, quills ready, adventures await' },
    { id: 'scroll', name: 'Ancient Scroll', logo: '📜', line: 'Every family has a history. Today we write ours.' },
    { id: 'roast', name: 'Sunday Roast', logo: '🍽️', line: 'Something good is cooking' },
    { id: 'games', name: 'Game Night', logo: '🎲', line: 'Roll the dice, it\'s a brand new day' },
    { id: 'sunrise', name: 'Psalm Sunrise', logo: '🌅', line: 'This is the day the Lord has made' },
    { id: 'auto', name: 'New theme every day', logo: '✨', line: '' }
  ];

  var S = {
    data: RD.store.get('lastData', null),
    theme: RD.store.get('theme', 'snow'),
    cals: RD.store.get('cals', null),          // which calendars to show
    trans: RD.store.get('trans', 'web'),
    night: RD.store.get('night', true),
    safe: RD.store.get('safe', 2.5),
    isTV: RD.store.get('isTV', /AFT|Fire ?TV|Fully|Android TV|SMART-TV|Tizen|Web0S/i.test(navigator.userAgent)),
    memeIdx: 0, otd: [], otdIdx: 0, verse: null, weather: null
  };

  // ---------- theme ----------
  function activeTheme() {
    if (S.theme !== 'auto') return THEMES.filter(function (t) { return t.id === S.theme; })[0] || THEMES[0];
    var n = Math.floor(Date.now() / 86400000) % 6; return THEMES[n];
  }
  function applySafe() { var r = document.documentElement.style; r.setProperty('--safe-x', S.safe + 'vw'); r.setProperty('--safe-y', S.safe + 'vh'); }
  function applyTheme() {
    var t = activeTheme();
    document.body.className = document.body.className.replace(/theme-\w+/g, '').trim() + ' theme-' + t.id;
    $('logo').textContent = t.logo;
    greet();
  }
  function greet() {
    var h = new Date().getHours(), t = activeTheme();
    var g = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
    $('greeting').textContent = g + ', Recaldes! ' + (t.line ? '· ' + t.line : '');
  }
  function makeSnow() {
    var box = $('snow'), html = '';
    for (var i = 0; i < 18; i++) {
      html += '<i style="left:' + (Math.random() * 100).toFixed(1) + '%;font-size:' + (0.6 + Math.random() * 1.2).toFixed(2) + 'rem;animation-duration:' +
        (14 + Math.random() * 18).toFixed(1) + 's;animation-delay:-' + (Math.random() * 30).toFixed(1) + 's">❄</i>';
    }
    box.innerHTML = html;
  }

  // ---------- clock ----------
  var lastMinute = -1, lastDay = RD.ymd();
  function tick() {
    var d = new Date();
    $('time').textContent = RD.hm(d);
    $('date').textContent = RD.ukDate(d);
    if (d.getMinutes() !== lastMinute) {
      lastMinute = d.getMinutes();
      var hm = d.getHours() * 60 + d.getMinutes();
      document.body.classList.toggle('night', S.night && (hm >= 22 * 60 + 30 || hm < 6 * 60 + 30) && $('overlay').hidden);
      if (RD.ymd(d) !== lastDay) { lastDay = RD.ymd(d); applyTheme(); loadVerse(); loadOnThisDay(); }
      greet(); renderAll();
    }
  }

  // ---------- data ----------
  function status(t) { $('status').textContent = t; }
  function loadData() {
    return RD.loadAll().then(function (j) {
      S.data = j; RD.store.set('lastData', RD.isDemo() ? null : j);
      status('Updated ' + RD.hm(new Date()));
      renderAll();
    }).catch(function (e) {
      status('⚠️ Could not reach the server (' + e.message + '). Showing the last saved info.');
      if (/code/i.test(e.message)) showSetup();
      renderAll();
    });
  }
  function items(type) { return ((S.data && S.data.items) || []).filter(function (i) { return i.type === type; }); }
  function members() { return (S.data && S.data.members) || RD.DEFAULT_MEMBERS; }
  function calendars() { return (S.data && S.data.calendars) || []; }
  function calOn(id) { return !S.cals || S.cals.indexOf(id) >= 0; }

  // ---------- focus memory across re-renders ----------
  function withFocusKept(fn) {
    var a = document.activeElement, key = a && a.getAttribute && a.getAttribute('data-key');
    fn();
    if (key) { var el = document.querySelector('[data-key="' + key.replace(/"/g, '') + '"]'); if (el) el.focus(); }
  }

  function renderAll() {
    if (!S.data) return;
    withFocusKept(function () { renderCalendars(); renderChores(); renderMemeTile(); renderMessages(); renderCorner(); });
    $('demoBadge').innerHTML = RD.isDemo() ? '<span class="demo-badge">DEMO MODE · sample data</span>' : '';
  }

  // ---------- calendars ----------
  function eventsFor(dateStr) {
    var out = [];
    calendars().forEach(function (c) {
      if (!calOn(c.id)) return;
      (c.events || []).forEach(function (e) {
        var hit;
        if (e.allDay) hit = e.start <= dateStr && dateStr < e.end;
        else hit = RD.ymd(new Date(e.start)) === dateStr;
        if (hit) out.push({ title: e.title, allDay: e.allDay, start: e.allDay ? null : new Date(e.start), end: e.allDay ? null : new Date(e.end), color: c.color, who: c.label, loc: e.location });
      });
    });
    items('activity').forEach(function (a) {
      if (a.date !== dateStr) return;
      var s = null;
      if (a.time) { s = RD.parseYmd(a.date); var p = a.time.split(':'); s.setHours(+p[0], +p[1]); }
      out.push({ title: a.text, allDay: !s, start: s, end: s ? new Date(s.getTime() + 3600000) : null, color: RD.memberOf(members(), a.who).color, who: '📌 ' + (a.who || 'Family') });
    });
    out.sort(function (a, b) { if (a.allDay !== b.allDay) return a.allDay ? -1 : 1; return a.allDay ? 0 : a.start - b.start; });
    return out;
  }
  function evRow(e, now) {
    var cls = 'ev';
    if (now && !e.allDay) { if (e.end < now) cls += ' past'; else if (e.start <= now) cls += ' nowish'; }
    var when = e.allDay ? 'All day' : RD.hm(e.start);
    return '<div class="' + cls + '" style="--c:' + esc(e.color) + '"><div class="when">' + when + '</div><div class="bar"></div><div class="what">' + esc(e.title) +
      '<div class="who">' + esc(e.who) + (e.loc ? ' · ' + esc(e.loc) : '') + '</div></div></div>';
  }
  function renderCalendars() {
    var chips = calendars().map(function (c) {
      return '<button class="chip focusable ' + (calOn(c.id) ? 'on' : '') + '" style="--c:' + esc(c.color) + '" data-key="cal-' + esc(c.id) + '" data-cal="' + esc(c.id) + '">' +
        esc(c.label) + (c.error ? ' ⚠️' : '') + '</button>';
    }).join('');
    $('calChips').innerHTML = chips;
    var today = RD.ymd(), now = new Date(), ev = eventsFor(today);
    $('todaySub').textContent = ev.length ? ev.length + ' things on' : '';
    $('todayList').innerHTML = ev.length ? ev.map(function (e) { return evRow(e, now); }).join('') : '<div class="empty">Nothing on the calendar today. A free day! ☕</div>';
    var html = '';
    for (var i = 1; i <= 7; i++) {
      var d = RD.addDays(now, i), list = eventsFor(RD.ymd(d));
      if (!list.length) continue;
      html += '<div class="day-head">' + (i === 1 ? 'Tomorrow' : RD.shortDay(d)) + '</div>' + list.map(function (e) { return evRow(e); }).join('');
    }
    $('comingList').innerHTML = html || '<div class="empty">Nothing planned for the next week yet.</div>';
  }

  // ---------- chores ----------
  function renderChores() {
    var today = RD.ymd(), all = items('chore'), stars = RD.starsThisWeek(all, members()), total = 0, done = 0, html = '';
    members().forEach(function (m) {
      var mine = all.filter(function (c) { return c.member === m.name && RD.choreDueOn(c, today); });
      if (!mine.length) return;
      html += '<div class="chore-group" style="--c:' + esc(m.color) + '"><div class="gname">' + esc(m.emoji) + ' ' + esc(m.name) +
        '<span class="stars">⭐ ' + (stars[m.name] || 0) + ' this week</span></div>';
      mine.forEach(function (c) {
        var isDone = (c.doneDates || []).indexOf(today) >= 0; total++; if (isDone) done++;
        html += '<button class="chore focusable ' + (isDone ? 'done' : '') + '" data-key="chore-' + esc(c.id) + '" data-chore="' + esc(c.id) + '">' +
          '<span class="box">' + (isDone ? '✓' : '') + '</span><span class="txt">' + esc(c.text) + '</span></button>';
      });
      html += '</div>';
    });
    $('choreList').innerHTML = html || '<div class="empty">No chores set for today. Add some from your phone.</div>';
    $('choreSub').textContent = total ? done + ' of ' + total + ' done' + (done === total ? ' 🎉' : '') : '';
  }
  function toggleChore(id) {
    var c = items('chore').filter(function (x) { return x.id === id; })[0]; if (!c) return;
    var today = RD.ymd(); c.doneDates = c.doneDates || [];
    var ix = c.doneDates.indexOf(today), nowDone = ix < 0;
    if (nowDone) c.doneDates.push(today); else c.doneDates.splice(ix, 1);
    renderAll();
    if (nowDone) toast('⭐ Well done, ' + c.member + '!');
    RD.send('toggleChore', { id: id, date: today }).catch(function (e) { toast('⚠️ Not saved: ' + e.message); });
  }

  // ---------- memes ----------
  // The TV shows only YouTube ("Tube Memes"). Phones show Tube Memes and Short Memes (photos, videos, other links).
  function isTube(m) { return m.kind === 'link' && RD.linkInfo(m.url).site === 'YouTube'; }
  function memes() { return items('meme').filter(function (m) { return !S.isTV || isTube(m); }).sort(function (a, b) { return a.created < b.created ? 1 : -1; }); }
  function memeTitle() { return S.isTV ? 'Tube Memes' : 'Tube & Short Memes'; }
  var YT = '<svg class="yt" viewBox="0 0 28 20" aria-hidden="true"><rect width="28" height="20" rx="5" fill="#e62117"/><path d="M11 5.5v9l8-4.5z" fill="#fff"/></svg>';
  function memeImage(m, w) {
    if (m.kind === 'image') return m.fileId ? RD.driveImg(m.fileId, w) : m.url;
    if (m.kind === 'link') { var li = RD.linkInfo(m.url); return li.image || li.thumb || null; }
    return null;
  }
  function renderMemeTile() {
    var list = memes();
    $('memeTitle').textContent = memeTitle();
    $('memeSub').textContent = list.length ? list.length + ' to watch' : '';
    if (!list.length) { $('memeStage').innerHTML = '<div class="linkcard"><div class="big">📱</div>Share a YouTube link from your phone to start the Tube Memes!</div>'; $('memeCap').innerHTML = ''; return; }
    var m = list[S.memeIdx % Math.min(list.length, 12)], img = memeImage(m, 800), li = RD.linkInfo(m.url);
    $('memeStage').innerHTML = img ? '<img src="' + esc(img) + '" alt="">' :
      '<div class="linkcard"><div class="big">' + (m.kind === 'video' ? '🎬' : li.icon) + '</div>' + (m.kind === 'video' ? 'Video' : esc(li.site)) + ' · press OK to watch</div>';
    $('memeCap').innerHTML = esc(m.caption || '') + ' <span class="who">· ' + esc(m.who || '') + ' · ' + RD.ago(m.created) + '</span>';
  }

  // ---------- messages ----------
  function renderMessages() {
    var list = items('message').sort(function (a, b) { return (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (a.created < b.created ? 1 : -1); }).slice(0, 3);
    $('msgList').innerHTML = list.length ? list.map(function (m) {
      var mem = RD.memberOf(members(), m.who);
      return '<div class="note" style="--c:' + esc(mem.color) + '"><div class="t">' + (m.pinned ? '📌 ' : '') + esc(m.text) + '</div><div class="by">' + esc(mem.emoji) + ' ' + esc(m.who) + ' · ' + RD.ago(m.created) + '</div></div>';
    }).join('') : '<div class="empty">No messages yet. Leave one from your phone!</div>';
  }

  // ---------- family corner: dinner, countdowns, on this day ----------
  function easter(y) {
    var a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3),
      h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451),
      mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(y, mo - 1, da);
  }
  function countdowns() {
    var now = new Date(), y = now.getFullYear(), t0 = new Date(y, now.getMonth(), now.getDate()), list = [];
    function add(d, text, icon) { var days = Math.round((d - t0) / 86400000); if (days >= 0 && days <= 366) list.push({ days: days, text: text, icon: icon }); }
    [y, y + 1].forEach(function (yy) { add(new Date(yy, 11, 25), 'Christmas Day', '🎄'); add(easter(yy), 'Easter Sunday', '✝️'); });
    ((S.data && S.data.countdowns) || []).forEach(function (c) {
      var p = c.date.split('-');
      if (p[0] === '*') { add(new Date(y, +p[1] - 1, +p[2]), c.text, c.icon || '🎉'); add(new Date(y + 1, +p[1] - 1, +p[2]), c.text, c.icon || '🎉'); }
      else add(RD.parseYmd(c.date), c.text, c.icon || '🎉');
    });
    items('countdown').forEach(function (c) { add(RD.parseYmd(c.date), c.text, '⏳'); });
    list.sort(function (a, b) { return a.days - b.days; });
    var seen = {}; return list.filter(function (c) { var k = c.text; if (seen[k]) return false; seen[k] = 1; return true; }).slice(0, 2);
  }
  function renderCorner() {
    var dinner = items('dinner').filter(function (d) { return d.date === RD.ymd(); }).pop();
    var html = '<div class="corner-row"><div class="ic">🍲</div><div><div class="lab">Tea tonight</div><div class="val">' +
      (dinner ? esc(dinner.text) : '<span class="hint">Not decided yet. Add it from your phone.</span>') + '</div></div></div>';
    countdowns().forEach(function (c) {
      html += '<div class="corner-row"><div class="ic">' + c.icon + '</div><div><div class="lab">Countdown</div><div class="val">' +
        (c.days === 0 ? '<b>' + esc(c.text) + ' is today!</b>' : '<b>' + c.days + (c.days === 1 ? ' day' : ' days') + '</b> to ' + esc(c.text)) + '</div></div></div>';
    });
    if (S.otd.length) {
      var o = S.otd[S.otdIdx % S.otd.length];
      html += '<div class="corner-row"><div class="ic">🏛️</div><div><div class="lab">On this day in ' + esc(o.year) + '</div><div class="val otd">' + esc(o.text) + '</div></div></div>';
    }
    $('corner').innerHTML = html;
  }
  function loadOnThisDay() {
    var d = new Date();
    fetch('https://en.wikipedia.org/api/rest_v1/feed/onthisday/selected/' + RD.pad(d.getMonth() + 1) + '/' + RD.pad(d.getDate()))
      .then(function (r) { return r.json(); })
      .then(function (j) { S.otd = (j.selected || []).map(function (s) { return { year: s.year, text: s.text }; }); renderCorner(); })
      .catch(function () { S.otd = []; });
  }

  // ---------- weather (Open-Meteo, free, no key) ----------
  var WMO = {
    0: ['☀️', 'Clear sky'], 1: ['🌤️', 'Mainly clear'], 2: ['⛅', 'Partly cloudy'], 3: ['☁️', 'Overcast'], 45: ['🌫️', 'Fog'], 48: ['🌫️', 'Icy fog'],
    51: ['🌦️', 'Light drizzle'], 53: ['🌦️', 'Drizzle'], 55: ['🌧️', 'Heavy drizzle'], 56: ['🌧️', 'Freezing drizzle'], 57: ['🌧️', 'Freezing drizzle'],
    61: ['🌦️', 'Light rain'], 63: ['🌧️', 'Rain'], 65: ['🌧️', 'Heavy rain'], 66: ['🌧️', 'Freezing rain'], 67: ['🌧️', 'Freezing rain'],
    71: ['🌨️', 'Light snow'], 73: ['🌨️', 'Snow'], 75: ['❄️', 'Heavy snow'], 77: ['🌨️', 'Snow grains'], 80: ['🌦️', 'Showers'], 81: ['🌧️', 'Heavy showers'],
    82: ['⛈️', 'Violent showers'], 85: ['🌨️', 'Snow showers'], 86: ['❄️', 'Heavy snow showers'], 95: ['⛈️', 'Thunderstorm'], 96: ['⛈️', 'Thunder and hail'], 99: ['⛈️', 'Thunder and hail']
  };
  function wmo(c) { return WMO[c] || ['🌡️', '']; }
  function loadWeather() {
    var url = 'https://api.open-meteo.com/v1/forecast?latitude=' + CFG.lat + '&longitude=' + CFG.lon +
      '&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,is_day' +
      '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset' +
      '&timezone=' + encodeURIComponent(CFG.timezone || 'Europe/London') + '&wind_speed_unit=mph&forecast_days=7';
    fetch(url).then(function (r) { return r.json(); }).then(function (j) { S.weather = j; RD.store.set('weather', j); renderWeather(); })
      .catch(function () { S.weather = RD.store.get('weather', null) || demoWeather(); renderWeather(true); });
  }
  function demoWeather() {
    var t = [], codes = [3, 61, 2, 80, 1, 71, 3];
    for (var i = 0; i < 7; i++) t.push(RD.ymd(RD.addDays(new Date(), i)));
    return { sample: true, current: { temperature_2m: 6, apparent_temperature: 3, weather_code: 3, wind_speed_10m: 12 },
      daily: { time: t, weather_code: codes, temperature_2m_max: [7, 8, 6, 9, 5, 3, 6], temperature_2m_min: [2, 4, 1, 3, 0, -1, 2], precipitation_probability_max: [20, 80, 10, 60, 5, 40, 15], sunrise: [t[0] + 'T08:18'], sunset: [t[0] + 'T15:52'] } };
  }
  function renderWeather(offline) {
    var w = S.weather; if (!w) return;
    var c = w.current, ic = wmo(c.weather_code), dl = w.daily;
    $('placeName').textContent = CFG.place || 'Bradford';
    $('nowWeather').innerHTML = '<span class="big">' + ic[0] + '</span><span class="temp">' + Math.round(c.temperature_2m) + '°</span><div class="desc">' + ic[1] +
      '<br>Feels ' + Math.round(c.apparent_temperature) + '° · wind ' + Math.round(c.wind_speed_10m) + ' mph' +
      (dl.sunrise ? '<br>🌅 ' + dl.sunrise[0].slice(11) + ' · 🌇 ' + dl.sunset[0].slice(11) : '') + (w.sample || offline ? '<br><i>sample weather</i>' : '') + '</div>';
    $('weekWeather').innerHTML = dl.time.map(function (t, i) {
      var d = RD.parseYmd(t), wi = wmo(dl.weather_code[i]);
      return '<div class="wday ' + (i === 0 ? 'today' : '') + '"><div class="n">' + (i === 0 ? 'Today' : RD.DAYS[d.getDay()].slice(0, 3)) + '</div><div class="i" title="' + wi[1] + '">' + wi[0] +
        '</div><div class="hi">' + Math.round(dl.temperature_2m_max[i]) + '°</div><div class="lo">' + Math.round(dl.temperature_2m_min[i]) + '°</div><div class="rain">💧' + (dl.precipitation_probability_max[i] || 0) + '%</div></div>';
    }).join('');
  }

  // ---------- Bible ----------
  function todaysRef() {
    var d = new Date(), key = RD.pad(d.getMonth() + 1) + '-' + RD.pad(d.getDate());
    if (B.special[key]) return B.special[key];
    var doy = Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 86400000);
    return B.daily[doy % B.daily.length];
  }
  function bibleUrl(ref) { return 'https://bible-api.com/' + encodeURIComponent(ref) + '?translation=' + S.trans; }
  function loadVerse() {
    var ref = todaysRef(), cacheKey = 'verse_' + RD.ymd() + '_' + S.trans, cached = RD.store.get(cacheKey, null);
    function show(v) { S.verse = v; $('verseText').textContent = '“' + v.text.replace(/\s+/g, ' ').trim() + '”'; $('verseRef').textContent = v.reference + ' (' + S.trans.toUpperCase() + ')'; }
    if (cached) return show(cached);
    $('verseRef').textContent = ref;
    fetch(bibleUrl(ref)).then(function (r) { return r.json(); }).then(function (j) {
      if (!j.text) throw new Error('no text');
      var v = { reference: j.reference, text: j.text }; RD.store.set(cacheKey, v); show(v);
    }).catch(function () { S.verse = { reference: ref, text: '' }; $('verseText').textContent = 'Press OK to read ' + ref + '.'; });
  }

  // ---------- overlay system (with remote Back button support) ----------
  var views = [];
  function ov() { return $('overlay'); }
  function pushView(render) {
    views.push(render);
    try { history.pushState({ rd: views.length }, ''); } catch (e) { }
    ov().hidden = false; document.body.classList.remove('night'); document.body.classList.add('ov-open'); render();
  }
  function replaceView(render) { views[views.length - 1] = render; render(); }
  function closeAll() { var n = views.length; if (n) history.go(-n); }
  function back() { if (views.length) history.back(); }
  window.addEventListener('popstate', function (e) {
    var n = (e.state && e.state.rd) || 0;
    while (views.length > n) views.pop();
    if (views.length) views[views.length - 1]();
    else { ov().hidden = true; ov().innerHTML = ''; document.body.classList.remove('ov-open'); focusFirst(); }
  });
  function head(title, extra) {
    return '<div class="ov-head"><h2>' + title + '</h2>' + (extra || '') + '<button class="btn focusable" data-action="back">◀ Back</button><button class="btn focusable" data-action="close">✕ Close</button></div>';
  }

  // Meme stream viewer
  function openStream(startIdx) {
    var list = memes(); if (!list.length) { toast('No Tube Memes yet. Share a YouTube link from your phone!'); return; }
    var idx = startIdx || 0;
    function render(focusSel) {
      var m = list[idx], li = RD.linkInfo(m.url), body;
      if (m.kind === 'image') body = '<img src="' + esc(memeImage(m, 1920)) + '" alt="">';
      else if (m.kind === 'video') body = m.fileId ? '<iframe src="' + esc(RD.drivePreview(m.fileId)) + '" allow="autoplay; fullscreen"></iframe>' : '<video src="' + esc(m.url) + '" controls autoplay playsinline></video>';
      else if (li.image) body = '<img src="' + esc(li.image) + '" alt="">';
      else if (li.video) body = '<video src="' + esc(li.video) + '" controls autoplay playsinline></video>';
      else if (li.embed || li.embedFn) body = '<iframe data-embed="1" allow="autoplay; encrypted-media; fullscreen" allowfullscreen></iframe>';
      else body = '<div class="linkfallback"><div class="big">' + li.icon + '</div><div>This link can\'t play on the TV.<br>Open it on your phone:</div><div class="url">' + esc(m.url) + '</div></div>';
      var r = m.reactions || {};
      ov().innerHTML = head(YT + ' ' + memeTitle() + (isTube(m) ? '' : ' · Short meme')) + '<div class="stream"><div class="viewer">' + body + '</div><div class="side">' +
        '<div class="counter">' + (idx + 1) + ' of ' + list.length + '</div>' +
        '<div class="cap">' + esc(m.caption || '') + '</div><div class="meta">' + esc(RD.memberOf(members(), m.who).emoji) + ' Shared by ' + esc(m.who || 'someone') + ' · ' + RD.ago(m.created) + (m.kind === 'link' ? ' · ' + esc(li.site) : '') + '</div>' +
        '<div class="nav"><button class="btn focusable" data-action="prev">⏮ Previous</button><button class="btn primary focusable" data-action="next">Next ⏭</button></div>' +
        '<div class="reacts">' + ['😂', '❤️', '🙏', '👍', '🤯'].map(function (e) { return '<button class="btn focusable" data-react="' + e + '">' + e + ' ' + (r[e] || '') + '</button>'; }).join('') + '</div>' +
        '<button class="btn focusable del" data-action="delmeme">🗑️ Delete this meme</button>' +
        '<div class="hint">Tip: ⏪ ⏩ or ▶ on the remote also change memes. RETURN goes back.</div></div></div>';
      var fr = ov().querySelector('iframe[data-embed]');
      if (fr) {
        // Size the player to the video's shape so reels are not cut off.
        var vw = ov().querySelector('.viewer'), H = vw.clientHeight, W = vw.clientWidth, w, h;
        if (li.portrait) { h = H; w = Math.round(H * 9 / 16); if (w > W) { w = W; h = Math.round(W * 16 / 9); } }
        else { w = W; h = Math.round(W * 9 / 16); if (h > H) { h = H; w = Math.round(H * 16 / 9); } }
        fr.style.width = w + 'px'; fr.style.height = h + 'px';
        fr.src = li.embedFn ? li.embedFn(w, h) : li.embed;
      }
      var f = ov().querySelector(focusSel || '[data-action="next"]'); if (f) f.focus();
      S.streamCtl = {
        next: function () { idx = (idx + 1) % list.length; render(); },
        prev: function () { idx = (idx - 1 + list.length) % list.length; render('[data-action="prev"]'); },
        del: function (btn) {
          if (!btn.classList.contains('sure')) { btn.classList.add('sure'); btn.textContent = '⚠️ Press again to delete'; clearTimeout(S.delT); S.delT = setTimeout(function () { if (btn.isConnected) { btn.classList.remove('sure'); btn.textContent = '🗑️ Delete this meme'; } }, 5000); return; }
          var id = m.id;
          S.data.items = S.data.items.filter(function (i) { return i.id !== id; });
          list.splice(idx, 1);
          RD.send('remove', { id: id }).then(function () { toast('🗑️ Meme deleted'); }).catch(function (e) { toast('⚠️ Not deleted: ' + e.message); loadData(); });
          renderMemeTile();
          if (!list.length) return closeAll();
          if (idx >= list.length) idx = 0;
          render('[data-action="delmeme"]');
        },
        react: function (e) { r[e] = (r[e] || 0) + 1; m.reactions = r; render('[data-react="' + e + '"]'); RD.send('react', { id: m.id, emoji: e }).catch(function () { }); }
      };
    }
    pushView(function () { render(); });
  }

  // Bible reader
  function openBible(ref) {
    var t = B.translations;
    function transBtns() { return t.map(function (x) { return '<button class="btn focusable ' + (x[0] === S.trans ? 'on' : '') + '" data-trans="' + x[0] + '">' + x[0].toUpperCase() + '</button>'; }).join(''); }
    function books() {
      var html = head('📖 The Bible', transBtns()) + '<div class="bible"><div class="bookgrid">';
      B.books.forEach(function (b, i) {
        if (i === 0) html += '<div class="sep">Old Testament</div>';
        if (i === 39) html += '<div class="sep">New Testament</div>';
        html += '<button class="btn focusable" data-book="' + i + '">' + esc(b[0]) + '</button>';
      });
      ov().innerHTML = html + '</div></div>';
      var f = ov().querySelector('[data-book="42"]'); if (f) f.focus();
    }
    function chapters(bi) {
      var b = B.books[bi]; if (b[1] === 1) return replaceOrPush(function () { read(bi, 1); });
      var html = head('📖 ' + esc(b[0]) + ' · choose a chapter') + '<div class="bible"><div class="chapgrid">';
      for (var c = 1; c <= b[1]; c++) html += '<button class="btn focusable" data-chap="' + bi + ':' + c + '">' + c + '</button>';
      ov().innerHTML = html + '</div></div>'; ov().querySelector('[data-chap]').focus();
    }
    function replaceOrPush(fn) { pushView(fn); }
    function read(bi, ch, verseFrom) {
      var b = B.books[bi];
      ov().innerHTML = head('📖 ' + esc(b[0]) + ' ' + ch, transBtns()) + '<div class="bible"><div class="readtext focusable" tabindex="0" data-scroll="1" id="readtext">Loading…</div>' +
        '<div class="nav" style="display:flex;gap:.6rem;justify-content:center;margin-top:.6rem">' +
        (ch > 1 ? '<button class="btn focusable" data-go="' + bi + ':' + (ch - 1) + '">◀ Chapter ' + (ch - 1) + '</button>' : '') +
        '<button class="btn focusable" data-action="books">📚 All books</button>' +
        (ch < b[1] ? '<button class="btn primary focusable" data-go="' + bi + ':' + (ch + 1) + '">Chapter ' + (ch + 1) + ' ▶</button>' : '') + '</div></div>';
      $('readtext').focus();
      fetch(bibleUrl(b[0] + ' ' + ch)).then(function (r) { return r.json(); }).then(function (j) {
        var box = $('readtext'); if (!box) return;
        box.innerHTML = (j.verses || []).map(function (v) {
          var hl = verseFrom && v.verse >= verseFrom[0] && v.verse <= verseFrom[1];
          return '<span id="v' + v.verse + '"' + (hl ? ' style="background:rgba(255,209,102,.25);border-radius:.3rem"' : '') + '><sup>' + v.verse + '</sup>' + esc(v.text.replace(/\s+/g, ' ')) + ' </span>';
        }).join('') + '<p class="hint">' + esc(j.translation_name || '') + '</p>';
        if (verseFrom) { var el = $('v' + verseFrom[0]); if (el) box.scrollTop = Math.max(0, el.offsetTop - box.offsetTop - 60); }
      }).catch(function () { var box = $('readtext'); if (box) box.textContent = 'Could not load this chapter. Check the internet connection and try again.'; });
      S.bibleCur = [bi, ch, verseFrom];
    }
    S.bibleCtl = {
      book: function (i) { pushView(function () { chapters(i); }); },
      chap: function (bi, c) { pushView(function () { read(bi, c); }); },
      go: function (bi, c) { replaceView(function () { read(bi, c); }); },
      books: function () { pushView(books); },
      trans: function (id) { S.trans = id; RD.store.set('trans', id); loadVerse(); views[views.length - 1](); }
    };
    if (ref) {
      var m = ref.match(/^(.+?)\s+(\d+)(?::(\d+)(?:-(\d+))?)?$/), bi = -1;
      if (m) B.books.forEach(function (b, i) { if (b[0].toLowerCase() === m[1].toLowerCase()) bi = i; });
      if (bi >= 0) { var vf = m[3] ? [+m[3], +(m[4] || m[3])] : null; return pushView(function () { read(bi, +m[2], vf); }); }
    }
    pushView(books);
  }

  // All messages
  function openMessages() {
    pushView(function () {
      var list = items('message').sort(function (a, b) { return a.created < b.created ? 1 : -1; });
      ov().innerHTML = head('💬 Message board') + '<div class="readtext focusable" tabindex="0" data-scroll="1" style="font-family:inherit;font-size:1.3rem;max-width:none;width:100%">' +
        list.map(function (m) { var mem = RD.memberOf(members(), m.who); return '<p><b style="color:' + esc(mem.color) + '">' + esc(mem.emoji + ' ' + m.who) + '</b> <span class="hint">' + RD.ago(m.created) + '</span><br>' + esc(m.text) + '</p>'; }).join('') + '</div>';
      ov().querySelector('.readtext').focus();
    });
  }

  // Settings
  function openSettings(focusTheme) {
    pushView(function () {
      var postUrl = location.href.replace(/[^\/]*([?#].*)?$/, '') + 'post.html';
      var html = head('⚙️ Settings') + '<div class="settings">' +
        '<div class="row"><span class="lab">🎨 Theme</span>' + THEMES.map(function (t) { return '<button class="btn focusable ' + (S.theme === t.id ? 'on' : '') + '" data-theme="' + t.id + '">' + t.logo + ' ' + t.name + '</button>'; }).join('') + '</div>' +
        '<div class="row"><span class="lab">📅 Calendars</span>' + calendars().map(function (c) { return '<button class="btn focusable ' + (calOn(c.id) ? 'on' : '') + '" data-cal="' + esc(c.id) + '">' + esc(c.label) + (c.error ? ' ⚠️ ' + esc(c.error) : '') + '</button>'; }).join('') + '</div>' +
        '<div class="row"><span class="lab">📖 Bible version</span>' + B.translations.map(function (x) { return '<button class="btn focusable ' + (S.trans === x[0] ? 'on' : '') + '" data-trans="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>' +
        '<div class="row"><span class="lab">🌙 Dim at night</span><button class="btn focusable ' + (S.night ? 'on' : '') + '" data-night="1">22:30 to 06:30 ' + (S.night ? 'ON' : 'OFF') + '</button></div>' +
        '<div class="row"><span class="lab">📺 This screen is</span><button class="btn focusable ' + (S.isTV ? 'on' : '') + '" data-istv="1">The TV (Tube Memes only)</button><button class="btn focusable ' + (!S.isTV ? 'on' : '') + '" data-istv="0">A phone or computer (all memes)</button></div>' +
        '<div class="row"><span class="lab">📐 Screen edges</span>' + [[0, 'None'], [1.5, 'Small'], [2.5, 'Medium'], [4, 'Large'], [5.5, 'Extra large']].map(function (o) { return '<button class="btn focusable ' + (S.safe === o[0] ? 'on' : '') + '" data-safe="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div>' +
        '<div class="row"><span class="lab">📱 Post from phones</span><span>' + esc(postUrl) + '</span></div>' +
        '<div class="row"><span class="lab">🔑 Family code</span><button class="btn focusable" data-action="setup">Change family code</button>' +
        (RD.isDemo() ? '<button class="btn focusable" data-action="resetdemo">Reset demo data</button>' : '') + '</div>' +
        '</div>';
      ov().innerHTML = html;
      var f = ov().querySelector(focusTheme ? '[data-theme].on, [data-theme]' : '[data-theme]'); if (f) f.focus();
    });
  }

  // Family code entry
  function showSetup() {
    if (RD.isDemo() || views.length) return;
    pushView(function () {
      ov().innerHTML = head('🔑 Family code') + '<div class="setup-box"><p style="font-size:1.4rem">Type the family code to connect this screen.</p>' +
        '<input id="codeIn" class="focusable" type="password" autocomplete="off" value="' + esc(RD.code()) + '">' +
        '<button class="btn primary focusable" data-action="savecode">Save and connect</button></div>';
      $('codeIn').focus();
    });
  }

  // ---------- clicks ----------
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-action],[data-cal],[data-chore],[data-react],[data-book],[data-chap],[data-go],[data-trans],[data-theme],[data-night],[data-safe],[data-istv]');
    if (!el) return;
    var a = el.getAttribute('data-action');
    if (a === 'stream') return openStream(S.memeIdx % Math.max(1, Math.min(memes().length, 12)));
    if (a === 'bible') return openBible();
    if (a === 'bible-today') return openBible(todaysRef());
    if (a === 'settings') return openSettings();
    if (a === 'theme') return openSettings(true);
    if (a === 'refresh') { toast('Refreshing…'); fetch('index.html', { cache: 'reload' }).catch(function () { }).then(function () { location.reload(); }); return; }
    if (a === 'back') return back();
    if (a === 'close') return closeAll();
    if (a === 'next' && S.streamCtl) return S.streamCtl.next();
    if (a === 'prev' && S.streamCtl) return S.streamCtl.prev();
    if (a === 'delmeme' && S.streamCtl) return S.streamCtl.del(el);
    if (a === 'books') return S.bibleCtl.books();
    if (a === 'messages') return openMessages();
    if (a === 'setup') { views = []; ov().hidden = true; return showSetup(); }
    if (a === 'resetdemo') { RD.resetDemo(); closeAll(); return loadData(); }
    if (a === 'savecode') { RD.store.set('code', $('codeIn').value.trim()); closeAll(); toast('Connecting…'); return loadData(); }
    if (el.hasAttribute('data-react')) return S.streamCtl.react(el.getAttribute('data-react'));
    if (el.hasAttribute('data-book')) return S.bibleCtl.book(+el.getAttribute('data-book'));
    if (el.hasAttribute('data-chap')) { var p = el.getAttribute('data-chap').split(':'); return S.bibleCtl.chap(+p[0], +p[1]); }
    if (el.hasAttribute('data-go')) { var q = el.getAttribute('data-go').split(':'); return S.bibleCtl.go(+q[0], +q[1]); }
    if (el.hasAttribute('data-trans')) { S.trans = el.getAttribute('data-trans'); RD.store.set('trans', S.trans); loadVerse(); return views.length && views[views.length - 1](); }
    if (el.hasAttribute('data-theme')) { S.theme = el.getAttribute('data-theme'); RD.store.set('theme', S.theme); applyTheme(); return views[views.length - 1](); }
    if (el.hasAttribute('data-istv')) { S.isTV = el.getAttribute('data-istv') === '1'; RD.store.set('isTV', S.isTV); S.memeIdx = 0; renderAll(); return views[views.length - 1](); }
    if (el.hasAttribute('data-safe')) { S.safe = +el.getAttribute('data-safe'); RD.store.set('safe', S.safe); applySafe(); return views[views.length - 1](); }
    if (el.hasAttribute('data-night')) { S.night = !S.night; RD.store.set('night', S.night); return views[views.length - 1](); }
    if (el.hasAttribute('data-cal')) {
      var id = el.getAttribute('data-cal'), all = calendars().map(function (c) { return c.id; }), on = S.cals || all.slice();
      var ix = on.indexOf(id); if (ix >= 0) on.splice(ix, 1); else on.push(id);
      S.cals = on; RD.store.set('cals', on); renderAll(); if (views.length) views[views.length - 1]();
      return;
    }
    if (el.hasAttribute('data-chore')) return toggleChore(el.getAttribute('data-chore'));
  });

  // ---------- D-pad / keyboard spatial navigation ----------
  function visibleFocusables() {
    var root = ov().hidden ? $('app') : ov();
    return Array.prototype.filter.call(root.querySelectorAll('.focusable'), function (el) { var r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; });
  }
  function focusFirst() {
    var pref = ov().hidden ? document.querySelector('#tileMemes') : null;
    var list = visibleFocusables(); (pref || list[0] || document.body).focus();
  }
  function move(dir) {
    var list = visibleFocusables(), cur = document.activeElement;
    if (list.indexOf(cur) < 0) return focusFirst();
    var a = cur.getBoundingClientRect(), best = null, bestScore = 1e9;
    list.forEach(function (el) {
      if (el === cur) return;
      var b = el.getBoundingClientRect(), primary, secondary, overlap;
      if (dir === 'right') { primary = b.left - a.right; overlap = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top); secondary = Math.abs((b.top + b.bottom) - (a.top + a.bottom)) / 2; }
      if (dir === 'left') { primary = a.left - b.right; overlap = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top); secondary = Math.abs((b.top + b.bottom) - (a.top + a.bottom)) / 2; }
      if (dir === 'down') { primary = b.top - a.bottom; overlap = Math.min(a.right, b.right) - Math.max(a.left, b.left); secondary = Math.abs((b.left + b.right) - (a.left + a.right)) / 2; }
      if (dir === 'up') { primary = a.top - b.bottom; overlap = Math.min(a.right, b.right) - Math.max(a.left, b.left); secondary = Math.abs((b.left + b.right) - (a.left + a.right)) / 2; }
      if (primary < -8) return;
      var score = Math.max(0, primary) + (overlap > 0 ? 0 : secondary * 3) + secondary * 0.1;
      if (score < bestScore) { bestScore = score; best = el; }
    });
    if (best) { best.focus(); if (best.scrollIntoView) best.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
  }
  var KEYMAP = { 37: 'left', 38: 'up', 39: 'right', 40: 'down', ArrowLeft: 'left', ArrowUp: 'up', ArrowRight: 'right', ArrowDown: 'down' };
  document.addEventListener('keydown', function (e) {
    var k = e.key, a = document.activeElement, dir = KEYMAP[k] || KEYMAP[e.keyCode];
    document.body.classList.remove('night');
    if (a && a.tagName === 'INPUT' && (dir === 'left' || dir === 'right' || k === 'Backspace')) return;
    if (dir) {
      if (a && a.getAttribute('data-scroll') && (dir === 'up' || dir === 'down')) {
        var before = a.scrollTop; a.scrollTop += (dir === 'down' ? 1 : -1) * a.clientHeight * 0.6;
        if (a.scrollTop !== before) { e.preventDefault(); return; }
      }
      e.preventDefault(); move(dir); return;
    }
    if (k === 'Enter' || e.keyCode === 13 || e.keyCode === 23) {
      if (a && a.tagName !== 'BUTTON' && a.tagName !== 'INPUT' && a.getAttribute('data-action')) { e.preventDefault(); a.click(); }
      if (a && a.id === 'codeIn') { e.preventDefault(); ov().querySelector('[data-action="savecode"]').click(); }
      return;
    }
    if (k === 'Escape' || k === 'GoBack' || k === 'BrowserBack' || (k === 'Backspace' && (!a || a.tagName !== 'INPUT'))) {
      if (views.length) { e.preventDefault(); back(); }
      return;
    }
    var isPlay = k === 'MediaPlayPause' || k === 'MediaPlay' || k === 'MediaPause' || e.keyCode === 85 || e.keyCode === 179 || e.keyCode === 126 || e.keyCode === 127;
    if (isPlay && !views.length) { e.preventDefault(); openStream(0); return; }
    if (isPlay && S.streamCtl && views.length) { e.preventDefault(); S.streamCtl.next(); return; }
    if (S.streamCtl && views.length) {
      if (k === 'MediaFastForward' || k === 'MediaTrackNext' || e.keyCode === 228 || e.keyCode === 90) { e.preventDefault(); S.streamCtl.next(); }
      if (k === 'MediaRewind' || k === 'MediaTrackPrevious' || e.keyCode === 227 || e.keyCode === 89) { e.preventDefault(); S.streamCtl.prev(); }
    }
  });
  // Messages tile opens the full board
  $('msgList').parentNode.classList.add('focusable'); $('msgList').parentNode.setAttribute('tabindex', '0'); $('msgList').parentNode.setAttribute('data-action', 'messages');

  // ---------- toast ----------
  var toastT;
  function toast(t) { var el = $('toast'); el.textContent = t; el.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(function () { el.classList.remove('show'); }, 2600); }

  // ---------- start ----------
  applySafe(); applyTheme(); makeSnow(); tick(); renderAll(); renderWeather();
  setInterval(tick, 1000);
  loadData(); loadWeather(); loadVerse(); loadOnThisDay();
  setInterval(loadData, 2 * 60 * 1000);
  setInterval(loadWeather, 30 * 60 * 1000);
  setInterval(function () { S.memeIdx++; S.otdIdx++; if (!views.length) { renderMemeTile(); renderCorner(); } }, 15000);
  // Reload the page every 6 hours to keep the old TV stick fresh (only when nothing is open).
  setInterval(function () { if (!views.length) location.reload(); }, 6 * 3600 * 1000);
  // Check every 10 minutes for a new version of the dashboard and reload when idle.
  var myVer = (document.querySelector('script[src^="app.js"]').getAttribute('src').split('v=')[1] || '');
  setInterval(function () {
    if (views.length) return;
    fetch('index.html', { cache: 'no-store' }).then(function (r) { return r.text(); }).then(function (t) {
      var m = t.match(/app\.js\?v=([\w.]+)/); if (m && m[1] !== myVer) location.reload();
    }).catch(function () { });
  }, 10 * 60 * 1000);
  if (!RD.isDemo() && !RD.code()) setTimeout(showSetup, 300);
  setTimeout(focusFirst, 200);
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () { });
})();
