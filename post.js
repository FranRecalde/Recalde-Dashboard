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
    if (t === 'manage') load().then(renderManage);
  }
  $('tabs').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) showTab(b.getAttribute('data-tab')); });

  // ---------- data ----------
  function load() {
    return RD.loadAll().then(function (j) { S.members = j.members || S.members; S.items = j.items || []; renderWho(); })
      .catch(function (e) { toast('⚠️ ' + e.message); if (/code/i.test(e.message)) { RD.store.set('code', ''); needCode(); } });
  }
  function busy(btn, on, label) { btn.disabled = on; if (on) { btn.dataset.l = btn.textContent; btn.textContent = label || 'Sending…'; } else btn.textContent = btn.dataset.l || btn.textContent; }
  function add(btn, item, done) {
    busy(btn, true);
    return RD.send('add', { item: item }).then(function () { busy(btn, false); toast('✅ Posted to the dashboard!'); if (done) done(); })
      .catch(function (e) { busy(btn, false); toast('⚠️ Not posted: ' + e.message); });
  }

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
      }).then(function () { busy(btn, false); toast('📱 Short Meme shared: phones only'); reset(); })
        .catch(function (e) { busy(btn, false); toast('⚠️ Upload failed: ' + e.message); });
      return;
    }
    if (!/^https?:\/\//.test(url)) { toast('Paste a link or pick a photo first.'); return; }
    var tube = RD.linkInfo(url).site === 'YouTube';
    add(btn, { type: 'meme', kind: 'link', url: url, caption: cap, who: S.me }, function () { reset(); setTimeout(function () { toast(tube ? '▶️ Tube Meme: showing on the TV and phones' : '📱 Short Meme: phones only (not YouTube)'); }, 1200); });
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

  // ---------- manage (delete) ----------
  function describe(it) {
    if (it.type === 'chore') return esc(it.member + ': ' + it.text) + '<div class="s">' + esc(it.repeat === 'once' ? it.date : it.repeat) + '</div>';
    if (it.type === 'activity') return esc(it.text) + '<div class="s">' + esc(it.date + ' ' + (it.time || '') + ' · ' + (it.who || '')) + '</div>';
    if (it.type === 'message') return esc(it.text) + '<div class="s">' + esc(it.who) + '</div>';
    if (it.type === 'meme') return esc(it.caption || it.url || (it.kind + ' upload')) + '<div class="s">' + esc(it.who) + ' · ' + RD.ago(it.created) + '</div>';
    return esc(it.text) + '<div class="s">' + esc(it.date || '') + '</div>';
  }
  function renderManage() {
    var t = segVal('manType'), list = S.items.filter(function (i) { return i.type === t; });
    $('manList').innerHTML = list.length ? list.map(function (it) { return '<div class="item"><div class="t">' + describe(it) + '</div><button data-del="' + esc(it.id) + '">Delete</button></div>'; }).join('') : '<p class="hint">Nothing here yet.</p>';
  }
  $('manList').addEventListener('click', function (e) {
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
    if (url || q.get('share')) try { history.replaceState(null, '', location.pathname); } catch (e) { }
  }

  needCode(); renderWho(); readShared(); load();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () { });
})();
