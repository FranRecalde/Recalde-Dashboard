/* Recalde's Dashboard: shared helpers, data layer and demo mode.
   Used by both the TV dashboard (index.html) and the phone page (post.html). */
(function () {
  'use strict';
  var CFG = window.RD_CONFIG || {};
  var RD = window.RD = {};

  // ---------- small utilities ----------
  RD.esc = function (s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  };
  RD.pad = function (n) { return (n < 10 ? '0' : '') + n; };
  RD.ymd = function (d) { d = d || new Date(); return d.getFullYear() + '-' + RD.pad(d.getMonth() + 1) + '-' + RD.pad(d.getDate()); };
  RD.addDays = function (d, n) { var x = new Date(d.getTime()); x.setDate(x.getDate() + n); return x; };
  RD.parseYmd = function (s) { var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); };
  RD.DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  RD.MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  RD.ukDate = function (d) { return RD.DAYS[d.getDay()] + ' ' + d.getDate() + ' ' + RD.MONTHS[d.getMonth()] + ' ' + d.getFullYear(); };
  RD.shortDay = function (d) { return RD.DAYS[d.getDay()].slice(0, 3) + ' ' + d.getDate() + ' ' + RD.MONTHS[d.getMonth()].slice(0, 3); };
  RD.hm = function (d) { return RD.pad(d.getHours()) + ':' + RD.pad(d.getMinutes()); };
  RD.ago = function (iso) {
    var s = (Date.now() - new Date(iso).getTime()) / 1000;
    if (s < 60) return 'just now';
    if (s < 3600) return Math.floor(s / 60) + ' min ago';
    if (s < 86400) return Math.floor(s / 3600) + ' h ago';
    var d = Math.floor(s / 86400); return d === 1 ? 'yesterday' : d + ' days ago';
  };
  RD.store = {
    get: function (k, def) { try { var v = localStorage.getItem('rd_' + k); return v == null ? def : JSON.parse(v); } catch (e) { return def; } },
    set: function (k, v) { try { localStorage.setItem('rd_' + k, JSON.stringify(v)); } catch (e) { } }
  };
  RD.isDemo = function () { return !CFG.apiUrl; };

  // Family code: from ?code= once, then remembered on this device.
  (function grabCode() {
    var m = location.search.match(/[?&]code=([^&]+)/);
    if (m) {
      RD.store.set('code', decodeURIComponent(m[1]));
      var clean = location.href.replace(/([?&])code=[^&]+&?/, '$1').replace(/[?&]$/, '');
      try { history.replaceState(null, '', clean); } catch (e) { }
    }
  })();
  RD.code = function () { return RD.store.get('code', ''); };

  // ---------- members (demo only: real names come from the back end) ----------
  RD.DEFAULT_MEMBERS = [
    { name: 'Dad', emoji: '🦁', color: '#4f9dff' },
    { name: 'Mum', emoji: '🌷', color: '#ff7eb6' },
    { name: 'Leo', emoji: '📚', color: '#7bd389' },
    { name: 'Mia', emoji: '🎨', color: '#b98cff' }
  ];
  RD.memberOf = function (members, name) {
    for (var i = 0; i < members.length; i++) if (members[i].name === name) return members[i];
    return { name: name || 'Someone', emoji: '🙂', color: '#aaa' };
  };

  // ---------- chores logic ----------
  RD.choreDueOn = function (c, dateStr) {
    var d = RD.parseYmd(dateStr), dow = d.getDay();
    if (c.repeat === 'daily') return true;
    if (c.repeat === 'weekdays') return dow >= 1 && dow <= 5;
    if (c.repeat === 'weekends') return dow === 0 || dow === 6;
    if (c.repeat === 'weekly') return +c.day === dow;
    return c.date === dateStr;
  };
  RD.weekStart = function (d) { var x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); var dow = (x.getDay() + 6) % 7; return RD.addDays(x, -dow); };
  RD.starsThisWeek = function (items, members) {
    var start = RD.ymd(RD.weekStart(new Date())), out = {};
    members.forEach(function (m) { out[m.name] = 0; });
    items.forEach(function (it) {
      if (it.type !== 'chore') return;
      (it.doneDates || []).forEach(function (dd) { if (dd >= start) out[it.member] = (out[it.member] || 0) + 1; });
    });
    return out;
  };

  // ---------- media helpers ----------
  RD.driveImg = function (id, w) { return 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(id) + '&sz=w' + (w || 1600); };
  RD.drivePreview = function (id) { return 'https://drive.google.com/file/d/' + encodeURIComponent(id) + '/preview'; };
  RD.linkInfo = function (url) {
    url = url || ''; var m;
    if ((m = url.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{6,})/)))
      return { site: 'YouTube', icon: '▶️', embed: 'https://www.youtube.com/embed/' + m[1] + '?autoplay=1&rel=0', thumb: 'https://i.ytimg.com/vi/' + m[1] + '/hqdefault.jpg' };
    if (/facebook\.com|fb\.watch/.test(url))
      return { site: 'Facebook', icon: '📘', embed: 'https://www.facebook.com/plugins/video.php?href=' + encodeURIComponent(url) + '&show_text=false&autoplay=true&width=560' };
    if ((m = url.match(/instagram\.com\/(?:p|reel|reels)\/([\w-]+)/)))
      return { site: 'Instagram', icon: '📸', embed: 'https://www.instagram.com/p/' + m[1] + '/embed' };
    if ((m = url.match(/tiktok\.com\/.*\/video\/(\d+)/)))
      return { site: 'TikTok', icon: '🎵', embed: 'https://www.tiktok.com/embed/v2/' + m[1] };
    if (/\.(jpe?g|png|gif|webp)(\?|$)/i.test(url)) return { site: 'Picture', icon: '🖼️', image: url };
    if (/\.(mp4|webm|mov)(\?|$)/i.test(url)) return { site: 'Video', icon: '🎬', video: url };
    return { site: 'Link', icon: '🔗' };
  };
  RD.findUrl = function (text) { var m = String(text || '').match(/https?:\/\/[^\s]+/); return m ? m[0] : ''; };

  // ---------- API ----------
  function apiGet(params) {
    var q = Object.keys(params).map(function (k) { return k + '=' + encodeURIComponent(params[k]); }).join('&');
    return fetch(CFG.apiUrl + '?' + q + '&code=' + encodeURIComponent(RD.code()), { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (j) { if (!j.ok) throw new Error(j.error || 'Server error'); return j; });
  }
  function apiPost(body) {
    body.code = RD.code();
    return fetch(CFG.apiUrl, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json(); })
      .then(function (j) { if (!j.ok) throw new Error(j.error || 'Server error'); return j; });
  }

  RD.loadAll = function () {
    if (RD.isDemo()) return Promise.resolve(Demo.all());
    return apiGet({ action: 'all', days: 8 });
  };
  RD.send = function (action, payload) {
    payload = payload || {}; payload.action = action;
    if (RD.isDemo()) return Promise.resolve(Demo.post(payload));
    return apiPost(payload);
  };

  // Resize a photo on the phone before upload (keeps it fast on the TV).
  RD.fileToPayload = function (file, maxW) {
    return new Promise(function (resolve, reject) {
      var isImg = /^image\//.test(file.type) && !/gif$/.test(file.type);
      var reader = new FileReader();
      reader.onerror = function () { reject(new Error('Could not read the file')); };
      if (!isImg) {
        reader.onload = function () { resolve({ name: file.name, mime: file.type || 'application/octet-stream', data: String(reader.result).split(',')[1] }); };
        reader.readAsDataURL(file); return;
      }
      reader.onload = function () {
        var img = new Image();
        img.onload = function () {
          var w = img.width, h = img.height, s = Math.min(1, (maxW || 1600) / Math.max(w, h));
          var c = document.createElement('canvas'); c.width = Math.round(w * s); c.height = Math.round(h * s);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          resolve({ name: file.name.replace(/\.\w+$/, '') + '.jpg', mime: 'image/jpeg', data: c.toDataURL('image/jpeg', 0.85).split(',')[1], preview: c.toDataURL('image/jpeg', 0.6) });
        };
        img.onerror = function () { reject(new Error('Could not open that picture')); };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  };

  // ---------- DEMO mode: everything stored in this browser ----------
  var Demo = {
    load: function () {
      var d = RD.store.get('demo', null);
      if (!d || d.v !== 2) { d = Demo.seed(); RD.store.set('demo', d); }
      return d;
    },
    save: function (d) { RD.store.set('demo', d); },
    seed: function () {
      var t = RD.ymd(), now = new Date().toISOString();
      function svg(bg, emoji, line1, line2) {
        var s = '<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720"><rect width="100%" height="100%" fill="' + bg + '"/>' +
          '<text x="640" y="300" font-size="200" text-anchor="middle">' + emoji + '</text>' +
          '<text x="640" y="470" font-size="64" fill="#fff" font-family="Georgia" text-anchor="middle">' + line1 + '</text>' +
          '<text x="640" y="560" font-size="44" fill="#fffd" font-family="Georgia" text-anchor="middle">' + line2 + '</text></svg>';
        return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
      }
      var items = [
        { id: 'm1', type: 'meme', kind: 'image', url: svg('#2b4c7e', '🐈', 'When the cat hears the tin opener', 'from 3 rooms away'), caption: 'Every single time 😂', who: 'Dad', created: now, reactions: { '😂': 3 } },
        { id: 'm2', type: 'meme', kind: 'image', url: svg('#7a3b2e', '🎲', 'Monopoly: 4 hours in', 'nobody is speaking to anyone'), caption: 'Board game night be like', who: 'Mum', created: now, reactions: { '😂': 2, '❤️': 1 } },
        { id: 'm3', type: 'meme', kind: 'link', url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', caption: 'Sample video link (replace with your own!)', who: 'Leo', created: new Date(Date.now() - 3600000).toISOString(), reactions: {} },
        { id: 'c1', type: 'chore', member: 'Dad', text: 'Take the bins out', repeat: 'weekly', day: new Date().getDay(), doneDates: [], created: now },
        { id: 'c2', type: 'chore', member: 'Mum', text: 'Plan the food shop', repeat: 'once', date: t, doneDates: [t], created: now },
        { id: 'c3', type: 'chore', member: 'Leo', text: 'Feed the pets', repeat: 'daily', doneDates: [], created: now },
        { id: 'c4', type: 'chore', member: 'Mia', text: 'Tidy bedroom', repeat: 'daily', doneDates: [], created: now },
        { id: 'c5', type: 'chore', member: 'Leo', text: 'Wash up after tea', repeat: 'daily', doneDates: [], created: now },
        { id: 'c6', type: 'chore', member: 'Mia', text: 'Maths lesson 3', repeat: 'weekdays', doneDates: [], created: now },
        { id: 'c7', type: 'chore', member: 'Mia', text: 'Reading: 20 minutes', repeat: 'daily', doneDates: [t], created: now },
        { id: 'a1', type: 'activity', date: t, time: '10:00', text: 'Home ed: Roman Britain project', who: 'Mia' },
        { id: 'a2', type: 'activity', date: t, time: '16:30', text: 'Piano practice', who: 'Leo' },
        { id: 'a3', type: 'activity', date: t, time: '19:30', text: 'Family board game night 🎲', who: 'Everyone' },
        { id: 'g1', type: 'message', who: 'Mum', text: 'Proud of you all this week ❤️ Pizza on Friday!', created: now },
        { id: 'g2', type: 'message', who: 'Dad', text: 'Who left the lamp-post light on in the wardrobe? 😄', created: now },
        { id: 'g3', type: 'message', who: 'Mia', text: 'Can we play Ticket to Ride tonight?', created: now },
        { id: 'd1', type: 'dinner', date: t, text: 'Shepherd\'s pie and peas' }
      ];
      return { v: 2, items: items };
    },
    events: function () {
      var base = new Date(); base.setHours(0, 0, 0, 0);
      function ev(dayOff, h, m, dur, title, extra) {
        var s = new Date(base.getTime()); s.setDate(s.getDate() + dayOff); s.setHours(h, m);
        var e = new Date(s.getTime() + dur * 60000);
        var o = { title: title, start: s.toISOString(), end: e.toISOString(), allDay: false };
        if (extra) for (var k in extra) o[k] = extra[k];
        return o;
      }
      function allDay(dayOff, title) { var s = RD.addDays(base, dayOff); return { title: title, start: RD.ymd(s), end: RD.ymd(RD.addDays(s, 1)), allDay: true }; }
      return [
        { id: 'dad', label: 'Dad', color: '#4f9dff', events: [ev(0, 8, 15, 60, 'Department meeting'), ev(1, 18, 0, 90, 'Church house group'), ev(3, 9, 0, 45, 'Dentist')] },
        { id: 'mum', label: 'Mum', color: '#ff7eb6', events: [ev(0, 11, 0, 60, 'Coffee with friends'), ev(2, 14, 0, 120, 'Home ed trip: museum')] },
        { id: 'family', label: 'Family', color: '#ffd166', events: [allDay(0, 'Family day'), ev(0, 17, 30, 30, 'Pick up Leo'), ev(1, 10, 30, 90, 'Sunday service'), allDay(4, 'Grandparents visiting')] }
      ];
    },
    all: function () {
      var d = Demo.load();
      return { ok: true, demo: true, members: RD.DEFAULT_MEMBERS, calendars: Demo.events(), items: d.items.slice() };
    },
    post: function (p) {
      var d = Demo.load(), i, it;
      function find(id) { for (var k = 0; k < d.items.length; k++) if (d.items[k].id === id) return d.items[k]; return null; }
      if (p.action === 'add') {
        it = p.item; it.id = 'x' + Date.now().toString(36); it.created = new Date().toISOString();
        if (it.type === 'chore') it.doneDates = [];
        if (it.type === 'meme') it.reactions = {};
        d.items.push(it);
      } else if (p.action === 'upload') {
        it = { id: 'u' + Date.now().toString(36), type: 'meme', kind: /^video/.test(p.mime) ? 'video' : 'image', url: 'data:' + p.mime + ';base64,' + p.data, caption: p.caption, who: p.who, created: new Date().toISOString(), reactions: {} };
        d.items.push(it);
      } else if (p.action === 'update') {
        it = find(p.id);
        if (it) { if (it.type === 'meme') it.caption = p.item.caption; else { var keep = { id: it.id, type: it.type, created: it.created, doneDates: it.doneDates }; for (var k in it) delete it[k]; for (k in p.item) it[k] = p.item[k]; for (k in keep) if (keep[k] !== undefined) it[k] = keep[k]; } }
      } else if (p.action === 'remove') {
        for (i = 0; i < d.items.length; i++) if (d.items[i].id === p.id) { d.items.splice(i, 1); break; }
      } else if (p.action === 'toggleChore') {
        it = find(p.id); if (it) { var ix = it.doneDates.indexOf(p.date); if (ix >= 0) it.doneDates.splice(ix, 1); else it.doneDates.push(p.date); }
      } else if (p.action === 'react') {
        it = find(p.id); if (it) { it.reactions = it.reactions || {}; it.reactions[p.emoji] = (it.reactions[p.emoji] || 0) + 1; }
      }
      try { Demo.save(d); } catch (e) { }
      return { ok: true, item: it };
    }
  };
  RD.resetDemo = function () { RD.store.set('demo', null); };
})();
