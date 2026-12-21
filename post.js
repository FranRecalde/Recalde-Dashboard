/* Phone page: post memes, photos, videos, chores, plans, messages. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); }, esc = RD.esc;
  var S = { members: RD.DEFAULT_MEMBERS, me: RD.store.get('me', ''), items: [], file: null, sharedFile: null };

  function toast(t) { var el = $('toast'); el.textContent = t; el.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(function () { el.classList.remove('show'); }, 3000); }
  function today() { return RD.ymd(); }
  ['choreDate', 'actDate', 'dinDate', 'cdDate'].forEach(function (id) { $(id).value = today(); });
  if (RD.isDemo()) $('demo').innerHTML = '<div class="demo">Demo mode: posts are only saved on this device until the back end is connected.</div>';

  // Family code prompt
  function needCode() {
    if (RD.isDemo() || RD.code()) return;
    var c = prompt('Enter the family code to post to the dashboard:');
    if (c) RD.store.set('code', c.trim());
  }

  // ---------- who am I + member pickers ----------
  function seg(boxId, current, withEveryone) {
    var list = S.members.slice(); if (withEveryone) list.push({ name: 'Everyone', emoji: '👨‍👩‍👧‍👦', color: '#ffd166' });
    $(boxId).innerHTML = list.map(function (m) { return '<button data-v="' + esc(m.name) + '" class="' + (m.name === current ? 'on' : '') + '">' + esc(m.emoji + ' ' + m.name) + '</button>'; }).join('');
  }
  function renderWho() {
    $('who').innerHTML = '<span class="hint" style="align-self:center">I am:</span>' + S.members.map(function (m) {
      return '<button style="--c:' + esc(m.color) + '" class="' + (m.name === S.me ? 'on' : '') + '" data-me="' + esc(m.name) + '">' + esc(m.emoji + ' ' + m.name) + '</button>';
    }).join('');
    seg('choreWho', S.me); seg('actWho', S.me, true);
  }
  $('who').addEventListener('click', function (e) { var b = e.target.closest('[data-me]'); if (!b) return; S.me = b.getAttribute('data-me'); RD.store.set('me', S.me); renderWho(); });
  document.addEventListener('click', function (e) {
    var b = e.target.closest('.seg button'); if (!b) return;
    Array.prototype.forEach.call(b.parentNode.children, function (x) { x.classList.toggle('on', x === b); });
    if (b.parentNode.id === 'choreRepeat') { var v = b.getAttribute('data-v'); $('choreDateBox').hidden = v !== 'once'; $('choreDayBox').hidden = v !== 'weekly'; }
    if (b.parentNode.id === 'manType') renderManage();
  });
  function segVal(id) { var b = $(id).querySelector('.on'); return b ? b.getAttribute('data-v') : ''; }
  function requireMe() { if (!S.me) { toast('Tap your name at the top first 🙂'); window.scrollTo(0, 0); return false; } return true; }

  // ---------- tabs ----------
  function showTab(t) {
    Array.prototype.forEach.call(document.querySelectorAll('#tabs button'), function (b) { b.classList.toggle('on', b.getAttribute('data-tab') === t); });
    Array.prototype.forEach.call(document.querySelectorAll('[data-panel]'), function (p) { p.hidden = p.getAttribute('data-panel') !== t; });
    if (S.editing && t !== S.editing.type) cancelEdit(true);
    if (t === 'manage') load().then(renderManage);
    if (t === 'today') load().then(renderToday);
  }
  $('tabs').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) showTab(b.getAttribute('data-tab')); });

  // ---------- data ----------
  function load() {
    return RD.loadAll().then(function (j) { S.members = j.members || S.members; S.items = j.items || []; renderWho(); renderToday(); })
      .catch(function (e) { toast('⚠️ ' + e.message); if (/code/i.test(e.message)) { RD.store.set('code', ''); needCode(); } });
  }
  function busy(btn, on, label) { btn.disabled = on; if (on) { btn.dataset.l = btn.textContent; btn.textContent = label || 'Sending…'; } else btn.textContent = btn.dataset.l || btn.textContent; }
  function add(btn, item, done) {
    var ed = S.editing;
    if (ed && ed.type === item.type) {
      if (item.type === 'message') item.who = ed.who;
      busy(btn, true, 'Saving…');
      return RD.send('update', { id: ed.id, item: item }).then(function () { busy(btn, false); toast('✅ Changes saved'); if (done) done(); cancelEdit(); })
        .catch(function (e) { busy(btn, false); toast('⚠️ Not saved: ' + e.message); });
    }
    busy(btn, true);
    return RD.send('add', { item: item }).then(function () { busy(btn, false); toast('✅ Posted to the dashboard!'); if (done) done(); })
      .catch(function (e) { busy(btn, false); toast('⚠️ Not posted: ' + e.message); });
  }

  // ---------- edit an existing item ----------
  var GO = { chore: 'choreGo', activity: 'actGo', message: 'msgGo', dinner: 'dinGo', countdown: 'cdGo' };
  function setSeg(id, v) {
    Array.prototype.forEach.call($(id).children, function (x) { x.classList.toggle('on', x.getAttribute('data-v') === String(v)); });
    if (id === 'choreRepeat') { $('choreDateBox').hidden = v !== 'once'; $('choreDayBox').hidden = v !== 'weekly'; }
  }
  function startEdit(it) {
    if (it.type === 'meme') {
      var c = prompt('Change the caption:', it.caption || ''); if (c === null) return;
      RD.send('update', { id: it.id, item: { caption: c.trim() } }).then(function () { it.caption = c.trim(); renderManage(); toast('✅ Caption saved'); })
        .catch(function (e) { toast('⚠️ ' + e.message); });
      return;
    }
    S.editing = it;
    if (it.type === 'chore') {
      setSeg('choreWho', it.member); $('choreText').value = it.text || ''; setSeg('choreRepeat', it.repeat || 'once');
      if (it.date) $('choreDate').value = it.date; if (it.repeat === 'weekly') $('choreDay').value = String(it.day);
    } else if (it.type === 'activity') {
      $('actText').value = it.text || ''; $('actDate').value = it.date || today(); $('actTime').value = it.time || ''; setSeg('actWho', it.who);
    } else if (it.type === 'message') {
      $('msgText').value = it.text || ''; $('msgPin').checked = !!it.pinned;
    } else if (it.type === 'dinner') {
      $('dinText').value = it.text || ''; $('dinDate').value = it.date || today();
    } else if (it.type === 'countdown') {
      $('cdText').value = it.text || ''; $('cdDate').value = it.date || today();
    }
    var b = $(GO[it.type]); if (!b.dataset.orig) b.dataset.orig = b.textContent; b.textContent = 'Save changes';
    $('editWhat').textContent = 'Editing: ' + (it.text || ''); $('editBar').hidden = false;
    showTab(it.type); window.scrollTo(0, 0);
  }
  function cancelEdit(keepTab) {
    var it = S.editing; if (!it) return; S.editing = null; $('editBar').hidden = true;
    var b = $(GO[it.type]); if (b.dataset.orig) b.textContent = b.dataset.orig;
    ({ chore: ['choreText'], activity: ['actText', 'actTime'], message: ['msgText'], dinner: ['dinText'], countdown: ['cdText'] }[it.type] || []).forEach(function (id) { $(id).value = ''; });
    ['choreDate', 'actDate', 'dinDate', 'cdDate'].forEach(function (id) { $(id).value = today(); }); $('msgPin').checked = false;
    if (!keepTab) showTab('manage');
  }
  $('editCancel').addEventListener('click', function () { cancelEdit(); });

  // ---------- today: tick chores, see plans and tea ----------
  function renderToday() {
    if (!$('todayBox')) return;
    var t = today(), now = new Date(), html = '<h2>' + esc(RD.ukDate(now)) + '</h2>';
    var chores = S.items.filter(function (i) { return i.type === 'chore' && RD.choreDueOn(i, t); });
    html += '<h2>✅ Chores</h2>';
    if (!chores.length) html += '<p class="hint">No chores today. 🎉</p>';
    var names = S.members.map(function (m) { return m.name; });
    chores.forEach(function (c) { if (names.indexOf(c.member) < 0) names.push(c.member); });
    names.forEach(function (n) {
      var mine = chores.filter(function (c) { return c.member === n; }); if (!mine.length) return;
      var m = RD.memberOf(S.members, n), done = mine.filter(function (c) { return (c.doneDates || []).indexOf(t) >= 0; }).length;
      html += '<div class="who-h" style="--c:' + esc(m.color) + '">' + esc(m.emoji + ' ' + m.name) + ' <span class="hint">' + done + '/' + mine.length + '</span></div>';
      html += mine.map(function (c) {
        var d = (c.doneDates || []).indexOf(t) >= 0;
        return '<button class="tick' + (d ? ' done' : '') + '" style="--c:' + esc(m.color) + '" data-tick="' + esc(c.id) + '"><span class="box">' + (d ? '✓' : '') + '</span><span class="t">' + esc(c.text) + '</span></button>';
      }).join('');
    });
    var plans = S.items.filter(function (i) { return i.type === 'activity' && i.date === t; }).sort(function (a, b) { return (a.time || '99').localeCompare(b.time || '99'); });
    html += '<h2>📌 Plans</h2>' + (plans.length ? plans.map(function (p) { return '<div class="line">' + esc((p.time ? p.time + '  ' : '') + p.text) + ' <span class="s">· ' + esc(p.who || '') + '</span></div>'; }).join('') : '<p class="hint">Nothing planned. Add one in 📌 Plan.</p>');
    var tea = S.items.filter(function (i) { return i.type === 'dinner' && i.date === t; });
    html += '<h2>🍲 Tea</h2>' + (tea.length ? tea.map(function (d) { return '<div class="line">' + esc(d.text) + '</div>'; }).join('') : '<p class="hint">Not decided yet. Add it in 🍲 Tea.</p>');
    html += '<p class="hint" style="margin-top:1rem">Calendar events show on the TV straight from Google Calendar.</p>';
    $('todayBox').innerHTML = html;
  }
  $('todayBox').addEventListener('click', function (e) {
    var b = e.target.closest('[data-tick]'); if (!b) return;
    var id = b.getAttribute('data-tick'), t = today(), c = S.items.filter(function (i) { return i.id === id; })[0]; if (!c) return;
    c.doneDates = c.doneDates || []; var ix = c.doneDates.indexOf(t);
    if (ix >= 0) c.doneDates.splice(ix, 1); else c.doneDates.push(t);
    renderToday(); if (ix < 0 && navigator.vibrate) navigator.vibrate(30);
    RD.send('toggleChore', { id: id, date: t }).catch(function (err) { toast('⚠️ Not saved: ' + err.message); load(); });
  });

  // ---------- memes ----------
  $('memeFile').addEventListener('change', function () {
    S.file = this.files[0] || null; S.sharedFile = null; previewFile(S.file);
  });
  function previewFile(f) {
    var p = $('memePreview');
    if (f && /^image\//.test(f.type)) { p.src = URL.createObjectURL(f); p.hidden = false; } else p.hidden = true;
  }
  $('memeGo').addEventListener('click', function () {
    if (!requireMe()) return;
    var btn = this, cap = $('memeCap').value.trim(), url = RD.findUrl($('memeUrl').value) || $('memeUrl').value.trim(), f = S.file || S.sharedFile;
    function reset() { $('memeUrl').value = ''; $('memeCap').value = ''; $('memeFile').value = ''; S.file = S.sharedFile = null; $('memePreview').hidden = true; }
    if (f) {
      if (f.size > 35 * 1024 * 1024) { toast('That video is too big (over 35 MB). Share a link instead.'); return; }
      busy(btn, true, 'Uploading…');
      RD.fileToPayload(f, 1600).then(function (p) {
        return RD.send('upload', { name: p.name, mime: p.mime, data: p.data, caption: cap, who: S.me });
      }).then(function () { busy(btn, false); toast('✅ Shared to the meme stream!'); reset(); })
        .catch(function (e) { busy(btn, false); toast('⚠️ Upload failed: ' + e.message); });
      return;
    }
    if (!/^https?:\/\//.test(url)) { toast('Paste a link or pick a photo first.'); return; }
    add(btn, { type: 'meme', kind: 'link', url: url, caption: cap, who: S.me }, reset);
  });

  // ---------- other forms ----------
  $('choreGo').addEventListener('click', function () {
    var text = $('choreText').value.trim(), who = segVal('choreWho'), rep = segVal('choreRepeat');
    if (!who) return toast('Who is the chore for?'); if (!text) return toast('Type the chore first.');
    var item = { type: 'chore', member: who, text: text, repeat: rep };
    if (rep === 'once') item.date = $('choreDate').value; if (rep === 'weekly') item.day = +$('choreDay').value;
    add(this, item, function () { $('choreText').value = ''; });
  });
  $('actGo').addEventListener('click', function () {
    var text = $('actText').value.trim(); if (!text) return toast('What is happening?');
    add(this, { type: 'activity', text: text, date: $('actDate').value, time: $('actTime').value, who: segVal('actWho') || S.me || 'Everyone' }, function () { $('actText').value = ''; $('actTime').value = ''; });
  });
  $('msgGo').addEventListener('click', function () {
    if (!requireMe()) return; var text = $('msgText').value.trim(); if (!text) return toast('Write a message first.');
    add(this, { type: 'message', text: text, who: S.me, pinned: $('msgPin').checked }, function () { $('msgText').value = ''; $('msgPin').checked = false; });
  });
  $('dinGo').addEventListener('click', function () {
    var text = $('dinText').value.trim(); if (!text) return toast('What is for tea?');
    add(this, { type: 'dinner', text: text, date: $('dinDate').value }, function () { $('dinText').value = ''; });
  });
  $('cdGo').addEventListener('click', function () {
    var text = $('cdText').value.trim(); if (!text) return toast('What are we counting down to?');
    add(this, { type: 'countdown', text: text, date: $('cdDate').value }, function () { $('cdText').value = ''; });
  });

  // ---------- manage (edit and delete) ----------
  function describe(it) {
    if (it.type === 'chore') return esc(it.member + ': ' + it.text) + '<div class="s">' + esc(it.repeat === 'once' ? it.date : it.repeat) + '</div>';
    if (it.type === 'activity') return esc(it.text) + '<div class="s">' + esc(it.date + ' ' + (it.time || '') + ' · ' + (it.who || '')) + '</div>';
    if (it.type === 'message') return esc(it.text) + '<div class="s">' + esc(it.who) + '</div>';
    if (it.type === 'meme') return esc(it.caption || it.url || (it.kind + ' upload')) + '<div class="s">' + esc(it.who) + ' · ' + RD.ago(it.created) + '</div>';
    return esc(it.text) + '<div class="s">' + esc(it.date || '') + '</div>';
  }
  function renderManage() {
    var t = segVal('manType'), list = S.items.filter(function (i) { return i.type === t; });
    $('manList').innerHTML = list.length ? list.map(function (it) { return '<div class="item"><div class="t">' + describe(it) + '</div><button class="edit" data-edit="' + esc(it.id) + '">Edit</button><button data-del="' + esc(it.id) + '">Delete</button></div>'; }).join('') : '<p class="hint">Nothing here yet.</p>';
  }
  $('manList').addEventListener('click', function (e) {
    var ed = e.target.closest('[data-edit]');
    if (ed) { var it = S.items.filter(function (i) { return i.id === ed.getAttribute('data-edit'); })[0]; if (it) startEdit(it); return; }
    var b = e.target.closest('[data-del]'); if (!b) return;
    if (!confirm('Delete this?')) return;
    var id = b.getAttribute('data-del');
    RD.send('remove', { id: id }).then(function () { S.items = S.items.filter(function (i) { return i.id !== id; }); renderManage(); toast('Deleted'); })
      .catch(function (e) { toast('⚠️ ' + e.message); });
  });

  // ---------- shared from another app (Android share sheet) ----------
  function readShared() {
    var q = new URLSearchParams(location.search), text = [q.get('title'), q.get('text'), q.get('url')].filter(Boolean).join(' ');
    var url = q.get('url') || RD.findUrl(text);
    if (url) { $('memeUrl').value = url; var cap = (q.get('title') || '').trim(); if (cap && cap !== url) $('memeCap').value = cap.slice(0, 200); }
    if (q.get('share') === 'file' && 'caches' in window) {
      caches.open('rd-share').then(function (c) {
        return c.match('shared-file').then(function (r) {
          if (!r) return;
          var name = decodeURIComponent(r.headers.get('X-Name') || 'shared');
          return r.blob().then(function (b) { S.sharedFile = new File([b], name, { type: b.type }); previewFile(S.sharedFile); toast('Ready to share: ' + name); return c.delete('shared-file'); });
        });
      });
    }
    if (url || q.get('share')) showTab('meme');
    if (url || q.get('share')) try { history.replaceState(null, '', location.pathname); } catch (e) { }
  }

  needCode(); renderWho(); readShared(); load();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () { });
})();
