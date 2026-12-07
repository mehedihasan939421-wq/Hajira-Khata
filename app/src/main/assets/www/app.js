(function () {
'use strict';

/* ---------- সাধারণ সহায়ক ---------- */
var BN = '০১২৩৪৫৬৭৮৯';
function bn(v) { return String(v).replace(/\d/g, function (d) { return BN[+d]; }); }
function en(s) { return String(s).replace(/[০-৯]/g, function (d) { return BN.indexOf(d); }); }
var MONTHS = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'];
var CLASSES = ['প্রাক-প্রাথমিক', 'প্রথম', 'দ্বিতীয়', 'তৃতীয়', 'চতুর্থ', 'পঞ্চম'];
var WD = ['র', 'সো', 'ম', 'বু', 'বৃ', 'শু', 'শ'];
var WDFULL = ['রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'শনিবার'];
var KEY = 'hajira_khata_v1';
function $(s, r) { return (r || document).querySelector(s); }
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
var now = new Date();

/* ---------- তথ্য ---------- */
function def() {
  return {
    info: { school: '', union: '', upazila: '', district: '', month: now.getMonth(), year: now.getFullYear(), cls: '1', head: '', headSig: '' },
    students: {}, teachers: {}, sheets: {}, rooms: []
  };
}
function load() {
  try {
    var r = localStorage.getItem(KEY);
    if (r) {
      var d = JSON.parse(r), b = def();
      var inf = Object.assign(b.info, d.info || {}); inf.cls = String(inf.cls);
      return { info: inf, students: d.students || {}, teachers: d.teachers || {}, sheets: d.sheets || {}, rooms: d.rooms || [] };
    }
  } catch (e) { }
  return def();
}
var data = load();
function save(quiet) {
  try { localStorage.setItem(KEY, JSON.stringify(data)); return true; }
  catch (e) { toast('সেভ করা যায়নি! ফোনের স্টোরেজ পূর্ণ হতে পারে।', 'err'); return false; }
}
function info() { return data.info; }
// খাতা/কক্ষ: ০–৫ হলো সাধারণ শ্রেণি; নিজের খোলা কক্ষের আইডি 'r…'
function allRooms() {
  var r = CLASSES.map(function (c, i) { return { id: String(i), cls: i, name: '' }; });
  (data.rooms || []).forEach(function (x) { r.push(x); });
  return r;
}
function getRoom(id) {
  id = String(id);
  var a = allRooms();
  for (var k = 0; k < a.length; k++) if (a[k].id === id) return a[k];
  return { id: id, cls: 1, name: '' };
}
function roomName(id) { var r = getRoom(id); return CLASSES[r.cls] + (r.name ? ' (' + r.name + ')' : ''); }
function daysIn(y, m) { return new Date(y, m + 1, 0).getDate(); }
function skey() { return info().year + '-' + info().month + '-' + info().cls; }
function sheet(create) {
  var k = skey();
  if (!data.sheets[k]) {
    if (!create) return { hol: {}, att: {} };
    data.sheets[k] = { hol: {}, att: {} };
  }
  return data.sheets[k];
}
function studs() {
  var c = info().cls;
  if (!data.students[c]) data.students[c] = [];
  return data.students[c];
}
function teacher() {
  var c = info().cls;
  if (!data.teachers[c]) data.teachers[c] = { name: '', sig: '' };
  return data.teachers[c];
}
function sorted() {
  return studs().slice().sort(function (a, b) {
    var x = parseInt(a.roll, 10), y = parseInt(b.roll, 10);
    if (!isNaN(x) && !isNaN(y) && x !== y) return x - y;
    return String(a.roll).localeCompare(String(b.roll), 'bn', { numeric: true });
  });
}
function nextRoll() {
  var mx = 0;
  studs().forEach(function (s) { var n = parseInt(s.roll, 10); if (!isNaN(n) && n > mx) mx = n; });
  return mx + 1;
}
function uid() { return 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

/* ---------- ছুটি ও হাজিরা ---------- */
// 'w' সাপ্তাহিক, 'g' সরকারি, '' কার্যদিবস
function holType(sh, d) {
  var o = sh.hol[d];
  if (o) return o === 'n' ? '' : o;
  var wd = new Date(info().year, info().month, d).getDay();
  return (wd === 5 || wd === 6) ? 'w' : '';
}
function getMark(sh, sid, d) { var a = sh.att[sid]; return a ? (a[d] || '') : ''; }
function setMark(sid, d, m) {
  var sh = sheet(true);
  if (!sh.att[sid]) sh.att[sid] = {};
  if (m) sh.att[sid][d] = m; else delete sh.att[sid][d];
}
function calc(sh, sid, n) {
  var p = 0, a = 0, l = 0;
  for (var d = 1; d <= n; d++) {
    if (holType(sh, d)) continue;
    var m = getMark(sh, sid, d);
    if (m === 'উ') p++; else if (m === 'অ') a++; else if (m === 'ছ') l++;
  }
  return { p: p, a: a, l: l };
}
function workDays(sh, n) { var w = 0; for (var d = 1; d <= n; d++) if (!holType(sh, d)) w++; return w; }
function pct(p, w) { return w ? Math.round(p / w * 1000) / 10 : 0; }
function markAll(day, overwrite) {
  var sh = sheet(true), c = 0;
  studs().forEach(function (s) {
    if (overwrite || !getMark(sh, s.id, day)) { setMark(s.id, day, 'উ'); c++; }
  });
  save();
  return c;
}

/* ---------- হাজিরা টেবিল (স্ক্রিন ও PDF উভয়ের জন্য এক ছাঁচ) ---------- */
function regTable(screen, part) {
  var y = info().year, m = info().month, n = daysIn(y, m), sh = sheet(false), list = sorted(), W = workDays(sh, n), d;
  var h = '<table class="pt' + (screen ? ' scr' : '') + '">';
  var rowsOut = [], headHtml = '';
  if (!screen) {
    h += '<colgroup><col style="width:4.6%"><col style="width:16.5%">';
    for (d = 1; d <= 31; d++) h += '<col style="width:1.85%">';
    h += '<col style="width:5.3%"><col style="width:5.6%"><col style="width:5.6%"><col style="width:5.4%"></colgroup>';
  }
  h += '<thead><tr><th class="r1" rowspan="2">রোল নং</th><th class="r2" rowspan="2">শিক্ষার্থীর নাম</th><th colspan="31">মাসের তারিখ</th><th colspan="4">মাসিক হিসাব</th></tr><tr>';
  for (d = 1; d <= 31; d++) {
    if (d > n) { h += '<th class="dh x">' + bn(d) + '<span class="wl">&nbsp;</span></th>'; continue; }
    var t = holType(sh, d);
    h += '<th class="dh' + (t ? ' hol-' + t : '') + (t && sh.red && sh.red[d] ? ' rd' : '') + '" data-d="' + d + '">' + bn(d) + '<span class="wl">' + WD[new Date(y, m, d).getDay()] + '</span></th>';
  }
  h += '<th class="sm">উপস্থিত</th><th class="sm">অনুপস্থিত</th><th class="sm">মোট কার্যদিবস</th><th class="sm">উপস্থিতির হার</th></tr></thead><tbody>';
  headHtml = h;
  function dayCells(sid) {
    var c = '';
    for (var k = 1; k <= 31; k++) {
      if (k > n) { c += '<td class="c x"></td>'; continue; }
      var t = holType(sh, k);
      if (t) { c += '<td class="c h-' + t + (sh.red && sh.red[k] ? ' rd' : '') + '"' + (screen ? ' data-hd="' + k + '"' : '') + '></td>'; continue; }
      var mk = sid ? getMark(sh, sid, k) : '';
      c += '<td class="c' + (mk ? ' m-' + mk : '') + '"' + (screen && sid ? ' data-s="' + sid + '" data-d="' + k + '"' : '') + '>' + mk + '</td>';
    }
    return c;
  }
  list.forEach(function (s) {
    var r = calc(sh, s.id, n);
    rowsOut.push('<tr><td class="r1">' + esc(bn(s.roll)) + '</td><td class="r2 nm"' + (screen ? ' data-sid="' + s.id + '"' : '') + '>' + esc(s.name) + '</td>' + dayCells(s.id) +
      '<td class="s">' + bn(r.p) + '</td><td class="s">' + bn(r.a) + '</td><td class="s">' + bn(W) + '</td><td class="s">' + bn(pct(r.p, W)) + '%</td></tr>');
  });
  for (var i = list.length; i < 25; i++) {
    rowsOut.push('<tr><td class="r1 blank"' + (screen ? ' data-add="1"' : '') + '></td><td class="r2 blank"' + (screen ? ' data-add="1"' : '') + '></td>' + dayCells(null) + '<td class="s"></td><td class="s"></td><td class="s"></td><td class="s"></td></tr>');
  }
  if (part === 'parts') return { cols: headHtml.replace(/<table[^>]*>/, ''), rows: rowsOut };
  return h + rowsOut.join('') + '</tbody></table>';
}

/* ---------- রেন্ডার ---------- */
function fillSelect(el, items, sel) {
  el.innerHTML = items.map(function (it) { return '<option value="' + it[0] + '"' + (String(it[0]) === String(sel) ? ' selected' : '') + '>' + esc(it[1]) + '</option>'; }).join('');
}
function render() {
  var i = info();
  ['school', 'union', 'upazila', 'district'].forEach(function (k) { if ($('#f-' + k).value !== i[k]) $('#f-' + k).value = i[k]; });
  fillSelect($('#f-month'), MONTHS.map(function (m, x) { return [x, m]; }), i.month);
  fillSelect($('#f-cls'), allRooms().map(function (r) { return [r.id, roomName(r.id)]; }), i.cls);
  var ys = [];
  for (var y = now.getFullYear() - 6; y <= now.getFullYear() + 6; y++) ys.push(y);
  if (ys.indexOf(i.year) < 0) ys.push(i.year);
  fillSelect($('#f-year'), ys.sort().map(function (y) { return [y, bn(y)]; }), i.year);
  $('#f-teacher').value = teacher().name;
  $('#f-head').value = i.head;
  sigView('#sig-t', teacher().sig); sigView('#sig-h', i.headSig);

  var tw = $('#tw'), sl = tw.scrollLeft, st = tw.scrollTop;
  tw.innerHTML = regTable(true);
  tw.scrollLeft = sl; tw.scrollTop = st;
}
function sigView(sel, src) {
  $(sel).innerHTML = src ? '<img alt="স্বাক্ষর" src="' + src + '">' : '<small>স্বাক্ষর দিতে চাপুন</small>';
}

/* ---------- টোস্ট, মডাল, পপ-ওভার ---------- */
var tt;
function toast(msg, type) {
  var t = $('#toast'); t.textContent = msg; t.className = 'show' + (type === 'err' ? ' err' : '');
  clearTimeout(tt); tt = setTimeout(function () { t.className = ''; }, 2600);
}
function modal(title, body, btns, opts) {
  opts = opts || {};
  var bd = document.createElement('div'); bd.className = 'backdrop';
  var box = document.createElement('div'); box.className = 'modal';
  box.innerHTML = '<div class="mh"><h3>' + esc(title) + '</h3><button class="x" aria-label="বন্ধ">✕</button></div><div class="mb"></div><div class="mf"></div>';
  var mb = $('.mb', box);
  if (typeof body === 'string') mb.innerHTML = body; else mb.appendChild(body);
  var m = { el: box, body: mb, close: function () { if (bd.parentNode) bd.parentNode.removeChild(bd); if (opts.onClose) opts.onClose(); } };
  (btns || []).forEach(function (b) {
    var e = document.createElement('button'); e.className = 'btn ' + (b.c || ''); e.textContent = b.t;
    e.onclick = function () { if (b.fn && b.fn(m) === false) return; m.close(); };
    $('.mf', box).appendChild(e);
  });
  $('.x', box).onclick = m.close;
  bd.onclick = function (ev) { if (ev.target === bd) m.close(); };
  bd.appendChild(box); $('#modalRoot').appendChild(bd);
  return m;
}
function confirmBox(msg, yes, yesText) {
  modal('নিশ্চিত করুন', '<p style="font-size:16px;margin:6px 0">' + esc(msg) + '</p>', [
    { t: 'না', c: '' }, { t: yesText || 'হ্যাঁ', c: 'red', fn: function () { yes(); } }
  ]);
}
function closePop() { var p = $('.pop'); if (p) p.parentNode.removeChild(p); }
function pop(anchor, items) {
  closePop();
  var p = document.createElement('div'); p.className = 'pop';
  items.forEach(function (it) {
    var b = document.createElement('button'); b.textContent = it.t; if (it.cur) b.className = 'cur';
    if (it.cls) { b.className += ' ' + it.cls; }
    b.onclick = function (ev) { ev.stopPropagation(); closePop(); it.fn(); };
    p.appendChild(b);
  });
  document.body.appendChild(p);
  var r = anchor.getBoundingClientRect(), w = p.offsetWidth, h = p.offsetHeight;
  var left = Math.max(6, Math.min(r.left, window.innerWidth - w - 6));
  var top = r.bottom + 4; if (top + h > window.innerHeight - 6) top = Math.max(6, r.top - h - 4);
  p.style.left = left + 'px'; p.style.top = top + 'px';
}
document.addEventListener('click', function (ev) { if (!ev.target.closest('.pop')) closePop(); }, true);

/* ---------- হাজিরার ঘর ও তারিখ ---------- */
var penMode = false;
function toggleRed(d) {
  var sh = sheet(true); sh.red = sh.red || {};
  if (sh.red[d]) delete sh.red[d]; else sh.red[d] = 1;
  save(); render();
}
$('#b-pen').onclick = function () {
  penMode = !penMode;
  this.classList.toggle('on', penMode);
  $('.paper').classList.toggle('penon', penMode);
  toast(penMode ? 'পেন্সিল চালু: বন্ধের তারিখে চাপ দিলে লাল দাগ পড়বে' : 'পেন্সিল বন্ধ');
};
$('#tw').addEventListener('click', function (ev) {
  if (penMode) {
    var tdp = ev.target.closest('td[data-hd]'), thp = ev.target.closest('th.dh[data-d]');
    var dd = tdp ? +tdp.getAttribute('data-hd') : (thp ? +thp.getAttribute('data-d') : 0);
    if (!dd) { toast('পেন্সিল চালু আছে। বন্ধের তারিখে চাপ দিন'); return; }
    if (!holType(sheet(false), dd)) { toast('এটি বন্ধের দিন নয়', 'err'); return; }
    toggleRed(dd); return;
  }
  var td = ev.target.closest('td.c[data-s]');
  if (td) {
    var sid = td.getAttribute('data-s'), d = +td.getAttribute('data-d'), cur = getMark(sheet(false), sid, d);
    ev.stopPropagation();
    pop(td, [
      { t: 'উ — উপস্থিত', cur: cur === 'উ', fn: function () { cell(sid, d, 'উ'); } },
      { t: 'অ — অনুপস্থিত', cur: cur === 'অ', fn: function () { cell(sid, d, 'অ'); } },
      { t: 'ছ — ছুটি', cur: cur === 'ছ', fn: function () { cell(sid, d, 'ছ'); } },
      { t: 'মুছে ফেলুন', fn: function () { cell(sid, d, ''); } }
    ]);
    return;
  }
  var th = ev.target.closest('th.dh[data-d]');
  if (th) {
    var day = +th.getAttribute('data-d'), t = holType(sheet(false), day);
    ev.stopPropagation();
    pop(th, [
      { t: 'কার্যদিবস (ছুটি নয়)', cur: !t, fn: function () { setHol(day, 'n'); } },
      { t: 'সাপ্তাহিক ছুটি', cur: t === 'w', fn: function () { setHol(day, 'w'); } },
      { t: 'সরকারি ছুটি', cur: t === 'g', fn: function () { setHol(day, 'g'); } },
      { t: 'এ দিন সবাইকে উপস্থিত', fn: function () {
        if (holType(sheet(false), day)) { toast('এটি ছুটির দিন। আগে কার্যদিবস করুন।', 'err'); return; }
        var c = markAll(day, false); render(); toast(bn(c) + ' জনকে উপস্থিত দেওয়া হয়েছে');
      } }
    ]);
    return;
  }
  if (ev.target.closest('td[data-add]')) { addStudentModal(); return; }
  var nm = ev.target.closest('td.nm');
  if (nm) editStudent(nm.getAttribute('data-sid'));
});
function cell(sid, d, m) { setMark(sid, d, m); save(); render(); }
function setHol(day, v) {
  var sh = sheet(true), wd = new Date(info().year, info().month, day).getDay(), isW = (wd === 5 || wd === 6);
  if (v === 'w' && isW) delete sh.hol[day]; else sh.hol[day] = v;
  if (v === 'n' && !isW) delete sh.hol[day];
  if (!holType(sh, day) && sh.red) delete sh.red[day];
  save(); render();
}

/* ---------- বিদ্যালয়ের তথ্য ---------- */
['school', 'union', 'upazila', 'district'].forEach(function (k) {
  $('#f-' + k).addEventListener('input', function () { info()[k] = this.value; save(); });
});
$('#f-month').onchange = function () { info().month = +this.value; save(); render(); };
$('#f-cls').onchange = function () { info().cls = this.value; save(); render(); };
$('#f-year').onchange = function () { info().year = +this.value; save(); render(); };
$('#f-teacher').addEventListener('input', function () { teacher().name = this.value; save(); });
$('#f-head').addEventListener('input', function () { info().head = this.value; save(); });

/* ---------- শিক্ষার্থী ---------- */
function rollExists(roll, exceptId) {
  return studs().some(function (s) { return s.id !== exceptId && String(s.roll) === String(roll); });
}
function addStudentModal() {
  var body = '<label>রোল নম্বর</label><input id="a-roll" type="text" inputmode="numeric" value="' + bn(nextRoll()) + '">' +
    '<label>শিক্ষার্থীর নাম</label><input id="a-name" type="text" placeholder="নাম লিখুন" autocomplete="off">' +
    '<label>অথবা একসাথে অনেক শিক্ষার্থী (প্রতি লাইনে একজন: রোল নাম)</label>' +
    '<textarea id="a-bulk" placeholder="১ রহিম উদ্দিন&#10;২ ফাতেমা খাতুন"></textarea>' +
    '<div class="note">শ্রেণি: ' + esc(roomName(info().cls)) + '। রোল না লিখলে নিজে থেকে পরের রোল বসবে।</div>';
  modal('শিক্ষার্থী যোগ করুন', body, [
    { t: 'সম্পন্ন', c: '', fn: function () { render(); } },
    { t: 'যোগ করুন', c: 'pri', fn: function (m) {
      var bulk = $('#a-bulk', m.el).value.trim(), added = 0;
      if (bulk) {
        var bad = [];
        bulk.split(/\r?\n/).forEach(function (line) {
          line = line.trim(); if (!line) return;
          var mt = line.match(/^([0-9০-৯]+)[\s.,:)\-]+(.+)$/), roll, name;
          if (mt) { roll = String(parseInt(en(mt[1]), 10)); name = mt[2].trim(); } else { roll = String(nextRoll()); name = line; }
          if (rollExists(roll)) { bad.push(bn(roll)); return; }
          studs().push({ id: uid(), roll: roll, name: name }); added++;
        });
        save(); $('#a-bulk', m.el).value = '';
        toast(bn(added) + ' জন যোগ হয়েছে' + (bad.length ? ' (রোল ' + bad.join(', ') + ' আগে থেকেই আছে)' : ''), bad.length ? 'err' : '');
      } else {
        var roll = en($('#a-roll', m.el).value.trim()), name = $('#a-name', m.el).value.trim();
        if (!name) { toast('শিক্ষার্থীর নাম লিখুন', 'err'); return false; }
        if (!roll) roll = String(nextRoll());
        if (rollExists(roll)) { toast('রোল ' + bn(roll) + ' আগে থেকেই আছে', 'err'); return false; }
        studs().push({ id: uid(), roll: roll, name: name }); save();
        toast(name + ' যোগ হয়েছে');
      }
      $('#a-roll', m.el).value = bn(nextRoll()); $('#a-name', m.el).value = ''; $('#a-name', m.el).focus();
      render(); return false;
    } }
  ]);
}
function editStudent(id) {
  var s = studs().filter(function (x) { return x.id === id; })[0]; if (!s) return;
  var body = '<label>রোল নম্বর</label><input id="e-roll" type="text" inputmode="numeric" value="' + esc(bn(s.roll)) + '">' +
    '<label>শিক্ষার্থীর নাম</label><input id="e-name" type="text" value="' + esc(s.name) + '">';
  modal('শিক্ষার্থীর তথ্য সংশোধন', body, [
    { t: 'অপসারণ', c: 'red', fn: function () {
      confirmBox(s.name + '-কে তালিকা থেকে সরাবেন? তার সব হাজিরা মুছে যাবে।', function () { removeStudent(id); render(); toast('অপসারণ করা হয়েছে'); }, 'অপসারণ করুন');
    } },
    { t: 'সেভ করুন', c: 'pri', fn: function (m) {
      var roll = en($('#e-roll', m.el).value.trim()), name = $('#e-name', m.el).value.trim();
      if (!roll || !name) { toast('রোল ও নাম দুটোই লিখুন', 'err'); return false; }
      if (rollExists(roll, id)) { toast('রোল ' + bn(roll) + ' আগে থেকেই আছে', 'err'); return false; }
      s.roll = roll; s.name = name; save(); render(); toast('সংশোধন সেভ হয়েছে');
    } }
  ]);
}
function removeStudent(id) {
  var c = info().cls;
  data.students[c] = studs().filter(function (x) { return x.id !== id; });
  Object.keys(data.sheets).forEach(function (k) {
    if (k.split('-')[2] === String(c) && data.sheets[k].att) delete data.sheets[k].att[id];
  });
  save();
}
function manageStudents() {
  var m = modal('শিক্ষার্থীর তথ্য সম্পাদনা (' + roomName(info().cls) + ')', '', [
    { t: 'শিক্ষার্থী যোগ করুন', c: '', fn: function () { addStudentModal(); } },
    { t: 'বন্ধ করুন', c: 'pri' }
  ], { onClose: render });
  function draw() {
    var l = sorted();
    m.body.innerHTML = l.length ? l.map(function (s) {
      return '<div class="srow"><span class="rl">' + esc(bn(s.roll)) + '</span><span class="nmx">' + esc(s.name) + '</span><button class="btn sm" data-e="' + s.id + '">সংশোধন</button></div>';
    }).join('') : '<div class="empty">কোনো শিক্ষার্থী নেই</div>';
    Array.prototype.forEach.call(m.body.querySelectorAll('[data-e]'), function (b) {
      b.onclick = function () { editStudent(b.getAttribute('data-e')); };
    });
  }
  draw();
  // তালিকা হালনাগাদ রাখতে নিয়মিত যাচাই
  var cnt = -1, sig = '', iv = setInterval(function () {
    if (!m.el.isConnected) { clearInterval(iv); return; }
    var s2 = JSON.stringify(studs());
    if (s2 !== sig) { sig = s2; draw(); }
  }, 400);
}

/* ---------- হাজিরা দিন (দিন ধরে) ---------- */
function dayEntry() {
  if (!studs().length) { toast('আগে শিক্ষার্থী যোগ করুন', 'err'); return; }
  var y = info().year, mo = info().month, n = daysIn(y, mo);
  var day = (now.getFullYear() === y && now.getMonth() === mo) ? now.getDate() : 1;
  var m = modal('হাজিরা দিন', '', [
    { t: 'সকলকে উপস্থিত', c: 'grn2', fn: function () {
      if (holType(sheet(false), day)) { toast('এটি ছুটির দিন', 'err'); return false; }
      markAll(day, true); draw(); return false;
    } },
    { t: 'সম্পন্ন', c: 'pri' }
  ], { onClose: render });
  function draw() {
    var sh = sheet(false), t = holType(sh, day), opts = '';
    for (var d = 1; d <= n; d++) {
      var ht = holType(sh, d);
      opts += '<option value="' + d + '"' + (d === day ? ' selected' : '') + '>' + bn(d) + ' ' + MONTHS[mo] + ' (' + WDFULL[new Date(y, mo, d).getDay()] + ')' + (ht ? ' — ছুটি' : '') + '</option>';
    }
    var h = '<div class="row"><button class="btn sm" id="d-prev">‹</button><select id="d-sel">' + opts + '</select><button class="btn sm" id="d-next">›</button></div>';
    if (t) {
      h += '<p class="note" style="font-size:14px">এই তারিখটি ' + (t === 'w' ? 'সাপ্তাহিক' : 'সরকারি') + ' ছুটি হিসেবে চিহ্নিত।</p><button class="btn pri" id="d-work" style="width:100%">কার্যদিবস করুন</button>';
    } else {
      h += sorted().map(function (s) {
        var mk = getMark(sh, s.id, day);
        return '<div class="srow"><span class="rl">' + esc(bn(s.roll)) + '</span><span class="nmx">' + esc(s.name) + '</span>' +
          ['উ', 'অ', 'ছ'].map(function (k) { return '<button class="mk m-' + k + (mk === k ? ' on' : '') + '" data-s="' + s.id + '" data-k="' + k + '">' + k + '</button>'; }).join('') + '</div>';
      }).join('');
    }
    var st = m.body.scrollTop;
    m.body.innerHTML = h; m.body.scrollTop = st;
    $('#d-sel', m.body).onchange = function () { day = +this.value; draw(); };
    $('#d-prev', m.body).onclick = function () { if (day > 1) { day--; draw(); } };
    $('#d-next', m.body).onclick = function () { if (day < n) { day++; draw(); } };
    var w = $('#d-work', m.body); if (w) w.onclick = function () { setHol(day, 'n'); draw(); };
    Array.prototype.forEach.call(m.body.querySelectorAll('.mk'), function (b) {
      b.onclick = function () {
        var sid = b.getAttribute('data-s'), k = b.getAttribute('data-k');
        setMark(sid, day, getMark(sheet(false), sid, day) === k ? '' : k); save(); draw();
      };
    });
  }
  draw();
}

/* ---------- সকলকে উপস্থিত করুন ---------- */
function allPresent() {
  if (!studs().length) { toast('আগে শিক্ষার্থী যোগ করুন', 'err'); return; }
  var y = info().year, mo = info().month, n = daysIn(y, mo), sh = sheet(false);
  var day = (now.getFullYear() === y && now.getMonth() === mo) ? now.getDate() : 1;
  var opts = '';
  for (var d = 1; d <= n; d++) {
    var ht = holType(sh, d);
    opts += '<option value="' + d + '"' + (d === day ? ' selected' : '') + (ht ? ' disabled' : '') + '>' + bn(d) + ' ' + MONTHS[mo] + ' (' + WDFULL[new Date(y, mo, d).getDay()] + ')' + (ht ? ' — ছুটি' : '') + '</option>';
  }
  if (holType(sh, day)) { for (var k = 1; k <= n; k++) if (!holType(sh, k)) { day = k; break; } }
  modal('সকলকে উপস্থিত করুন', '<label>কোন তারিখে?</label><select id="p-day">' + opts + '</select>' +
    '<label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="p-ow" style="width:20px;height:20px"> আগে দেওয়া হাজিরাও বদলে উপস্থিত করুন</label>' +
    '<div class="note">টিক না দিলে শুধু খালি ঘরগুলো “উ” হবে।</div>', [
      { t: 'বাতিল', c: '' },
      { t: 'সবাইকে উপস্থিত করুন', c: 'grn', fn: function (m) {
        var dd = +$('#p-day', m.el).value;
        if (holType(sheet(false), dd)) { toast('এটি ছুটির দিন', 'err'); return false; }
        var c = markAll(dd, $('#p-ow', m.el).checked); render();
        toast(bn(dd) + ' তারিখে ' + bn(c) + ' জনকে উপস্থিত দেওয়া হয়েছে');
      } }
    ]);
  $('#p-day').value = day;
}

/* ---------- পূর্বের হাজিরা ---------- */
function history() {
  var fc = 'all', fy = 'all';
  var m = modal('পূর্বের হাজিরা খাতা', '', [{ t: 'বন্ধ করুন', c: 'pri' }]);
  function draw() {
    var items = Object.keys(data.sheets).map(function (k) {
      var p = k.split('-'), sh = data.sheets[k], marked = {};
      Object.keys(sh.att || {}).forEach(function (sid) { Object.keys(sh.att[sid]).forEach(function (d) { marked[d] = 1; }); });
      return { k: k, y: +p[0], mo: +p[1], c: p[2], days: Object.keys(marked).length, st: (data.students[p[2]] || []).length, hol: Object.keys(sh.hol || {}).length };
    }).filter(function (x) { return (x.days || x.hol) && (fc === 'all' || x.c === fc) && (fy === 'all' || x.y === +fy); })
      .sort(function (a, b) { return b.y - a.y || b.mo - a.mo || a.c - b.c; });
    var ys = {}; Object.keys(data.sheets).forEach(function (k) { ys[k.split('-')[0]] = 1; });
    var h = '<div class="row"><select id="h-c"><option value="all">সব শ্রেণি</option>' + allRooms().map(function (r) { return '<option value="' + r.id + '"' + (r.id === fc ? ' selected' : '') + '>' + esc(roomName(r.id)) + '</option>'; }).join('') + '</select>' +
      '<select id="h-y"><option value="all">সব সন</option>' + Object.keys(ys).sort().reverse().map(function (y) { return '<option value="' + y + '"' + (y === fy ? ' selected' : '') + '>' + bn(y) + '</option>'; }).join('') + '</select></div>';
    h += items.length ? items.map(function (x) {
      return '<div class="hrow"><div class="hi" data-o="' + x.k + '"><b>' + MONTHS[x.mo] + ' ' + bn(x.y) + ' — ' + esc(roomName(x.c)) + ' শ্রেণি</b><span>হাজিরা দেওয়া হয়েছে ' + bn(x.days) + ' দিন • শিক্ষার্থী ' + bn(x.st) + ' জন</span></div>' +
        '<button class="btn sm blue" data-o="' + x.k + '">খুলে সম্পাদনা</button><button class="btn sm red" data-x="' + x.k + '">মুছুন</button></div>';
    }).join('') : '<div class="empty">কোনো সংরক্ষিত হাজিরা পাওয়া যায়নি।</div>';
    m.body.innerHTML = h;
    $('#h-c', m.body).onchange = function () { fc = this.value; draw(); };
    $('#h-y', m.body).onchange = function () { fy = this.value; draw(); };
    Array.prototype.forEach.call(m.body.querySelectorAll('[data-o]'), function (b) {
      b.onclick = function () {
        var p = b.getAttribute('data-o').split('-');
        info().year = +p[0]; info().month = +p[1]; info().cls = p[2]; save(); render(); m.close();
      };
    });
    Array.prototype.forEach.call(m.body.querySelectorAll('[data-x]'), function (b) {
      b.onclick = function () {
        var k = b.getAttribute('data-x');
        confirmBox('এই মাসের হাজিরা খাতা মুছে ফেলবেন? এটি আর ফেরানো যাবে না।', function () { delete data.sheets[k]; save(); render(); draw(); toast('মুছে ফেলা হয়েছে'); }, 'মুছে ফেলুন');
      };
    });
  }
  draw();
}

/* ---------- নতুন হাজিরা খুলুন (একাধিক শ্রেণিকক্ষ / নতুন মাস) ---------- */
function newSheet() {
  var i = info(), cur = getRoom(i.cls), ys = [], y;
  for (y = now.getFullYear() - 6; y <= now.getFullYear() + 6; y++) ys.push(y);
  if (ys.indexOf(i.year) < 0) ys.push(i.year);
  var opt = function (v, t, sel) { return '<option value="' + v + '"' + (sel ? ' selected' : '') + '>' + esc(t) + '</option>'; };
  var srcOpts = opt('', 'কপি করব না', false);
  allRooms().forEach(function (r) {
    var n = (data.students[r.id] || []).length;
    if (n) srcOpts += opt(r.id, roomName(r.id) + ' (' + bn(n) + ' জন)', r.id === String(i.cls));
  });
  var body = '<label>শ্রেণি</label><select id="n-cls">' + CLASSES.map(function (c, x) { return opt(x, c, x === cur.cls); }).join('') + '</select>' +
    '<label>শাখা / কক্ষের নাম (না থাকলে খালি রাখুন)</label><input id="n-name" type="text" placeholder="যেমন: ক শাখা, সকাল শিফট" autocomplete="off">' +
    '<label>মাস</label><select id="n-m">' + MONTHS.map(function (m, x) { return opt(x, m, x === i.month); }).join('') + '</select>' +
    '<label>সন</label><select id="n-y">' + ys.map(function (v) { return opt(v, bn(v), v === i.year); }).join('') + '</select>' +
    '<label>শিক্ষার্থীর তালিকা কপি করুন</label><select id="n-src">' + srcOpts + '</select>' +
    '<div class="note">একই শ্রেণি ও শাখার খাতা আগে থাকলে সেটিই খুলবে। শিক্ষকের নাম ও স্বাক্ষর বর্তমান খাতা থেকে নেওয়া হবে, পরে বদলানো যাবে।</div>';
  modal('নতুন হাজিরা খুলুন', body, [
    { t: 'বাতিল', c: '' },
    { t: 'খুলুন', c: 'pri', fn: function (m) {
      var cls = +$('#n-cls', m.el).value, name = $('#n-name', m.el).value.trim(), mo = +$('#n-m', m.el).value, yr = +$('#n-y', m.el).value, src = $('#n-src', m.el).value;
      var room = null, made = false;
      allRooms().forEach(function (r) { if (r.cls === cls && (r.name || '') === name) room = r; });
      if (!room) {
        room = { id: 'r' + Date.now().toString(36), cls: cls, name: name };
        if (!data.rooms) data.rooms = [];
        data.rooms.push(room); made = true;
      }
      var copied = 0;
      if (src && src !== room.id && !(data.students[room.id] || []).length) {
        data.students[room.id] = (data.students[src] || []).map(function (s) { return { id: uid(), roll: s.roll, name: s.name }; });
        copied = data.students[room.id].length;
      }
      var ct = data.teachers[i.cls];
      if (ct && !(data.teachers[room.id] && data.teachers[room.id].name)) data.teachers[room.id] = { name: ct.name, sig: ct.sig };
      info().cls = room.id; info().month = mo; info().year = yr;
      save(); render();
      toast((made ? 'নতুন খাতা খোলা হয়েছে: ' : 'খাতা খোলা হয়েছে: ') + roomName(room.id) + (copied ? ' • ' + bn(copied) + ' জন শিক্ষার্থী কপি হয়েছে' : ''));
    } }
  ]);
}

/* ---------- ডিজিটাল স্বাক্ষর ---------- */
function sigModal(who) {
  var cur = who === 't' ? teacher().sig : info().headSig;
  var m = modal(who === 't' ? 'শ্রেণি শিক্ষকের স্বাক্ষর' : 'প্রধান শিক্ষকের স্বাক্ষর',
    '<canvas id="sg" width="800" height="320"></canvas><div class="note">আঙুল দিয়ে উপরের বক্সে স্বাক্ষর করুন।</div>', [
      { t: 'স্বাক্ষর মুছুন', c: 'red', fn: function () { setSig(who, ''); } },
      { t: 'পরিষ্কার', c: '', fn: function (mm) { var c = $('#sg', mm.el); c.getContext('2d').clearRect(0, 0, c.width, c.height); drawn = false; return false; } },
      { t: 'সেভ করুন', c: 'pri', fn: function (mm) {
        if (!drawn) { toast('আগে স্বাক্ষর করুন', 'err'); return false; }
        setSig(who, $('#sg', mm.el).toDataURL('image/png'));
      } }
    ]);
  var cv = $('#sg', m.el), ctx = cv.getContext('2d'), down = false, drawn = false;
  ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#0a1f6b';
  function pos(e) { var r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; }
  cv.addEventListener('pointerdown', function (e) { down = true; cv.setPointerCapture(e.pointerId); var p = pos(e); ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(p[0] + .1, p[1] + .1); ctx.stroke(); drawn = true; e.preventDefault(); });
  cv.addEventListener('pointermove', function (e) { if (!down) return; var p = pos(e); ctx.lineTo(p[0], p[1]); ctx.stroke(); e.preventDefault(); });
  function up() { down = false; }
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  if (cur) { var im = new Image(); im.onload = function () { ctx.drawImage(im, 0, 0, cv.width, cv.height); drawn = true; }; im.src = cur; }
}
function setSig(who, v) {
  if (who === 't') teacher().sig = v; else info().headSig = v;
  save(); render(); toast(v ? 'স্বাক্ষর সেভ হয়েছে' : 'স্বাক্ষর মুছে ফেলা হয়েছে');
}

/* ---------- PDF / প্রিন্ট / শেয়ার ---------- */
var FONT_URL = new URL('fonts/Kalpurush.ttf', location.href).href;
var PRINT_CSS = '@page{size:A4 landscape;margin:0}*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}' +
  'body{margin:0;font-family:"KalpurushPDF","Noto Sans Bengali",sans-serif;color:#000;font-size:10px}' +
  '.pg{width:297mm;height:208mm;padding:9mm 11mm 15mm;overflow:hidden;page-break-after:always;break-after:page}.pg:last-child{page-break-after:auto;break-after:auto}' +
  'h1{text-align:center;font-size:19px;margin:0 0 6px;font-weight:800}' +
  '.meta{display:flex;flex-wrap:wrap;gap:5px 18px;align-items:baseline;font-size:11px;margin:5px 0;font-weight:600}.meta div{white-space:nowrap}.meta div.g{flex:1 1 auto;display:flex;align-items:baseline;gap:4px}' +
  '.meta b{display:inline-block;border-bottom:1px dotted #444;min-height:14px;font-weight:400;padding:0 6px;max-width:100%}.meta b:empty{min-width:90px}.meta div.g b{flex:none;white-space:normal;min-width:0;overflow-wrap:anywhere}.meta.g3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px 20px}.meta.g3 div.g{flex:none;min-width:0}' +
  'table.pt{width:100%;border-collapse:collapse;table-layout:fixed;margin-top:6px}' +
  'table.pt th,table.pt td{line-height:1.25;border:.8px solid #000;text-align:center;padding:0;overflow:hidden}' +
  'table.pt thead{display:table-header-group}table.pt tr{page-break-inside:avoid}' +
  'table.pt th{background:#f1f1f1;font-size:8.5px;line-height:1.15;padding:2px 0}.wl{display:block;font-size:7px;font-weight:600}td.rd,th.rd{background-image:linear-gradient(90deg,transparent calc(50% - .75px),#ee7f7f calc(50% - .75px),#ee7f7f calc(50% + .75px),transparent calc(50% + .75px))!important}' +
  'table.pt td{height:16px;font-size:10px;font-weight:400}table.pt td.r2{text-align:left;padding-left:4px}table.pt td.nm{text-align:left;padding-left:4px;white-space:nowrap;font-weight:400;font-size:10px}' +
  '.m-উ{color:#3a9d62}.m-অ{color:#e25b5b}.m-ছ{color:#5b86d6}' +
  'td.h-w,td.h-g{background:#d6d6d6}td.x{background:repeating-linear-gradient(135deg,#fff 0,#fff 2px,#999 2px,#999 3px)}' +
  '.note{font-size:9.5px;margin:6px 0 0}.sg{display:flex;justify-content:space-between;margin-top:12px;font-size:12px;page-break-inside:avoid}' +
  '.sb{display:grid;grid-template-columns:auto 200px;column-gap:4px;align-items:end}.dl{display:inline-block;min-width:200px;border-bottom:1px dotted #000;text-align:center;height:34px;vertical-align:bottom;margin-left:0}.dl img{max-height:32px;max-width:190px}.sn{grid-column:2;margin-top:3px;font-size:11px;text-align:center}';
// ছাপার ঘরে চলে: প্রকৃত মাপ মেপে সারি পাতায় পাতায় ভাগ করে (কোনো শিক্ষার্থী বাদ যায় না)
function PAGINATE() {
  var flow = document.getElementById('flow');
  var head = flow.querySelector('.hd'), tbl = flow.querySelector('table.pt'), foot = flow.querySelector('.ft');
  var colsC = tbl.querySelector('colgroup').cloneNode(true), theadC = tbl.querySelector('thead').cloneNode(true);
  var allRows = [].slice.call(tbl.querySelectorAll('tbody tr'));
  var rows = allRows.filter(function (r) { return !r.querySelector('td.blank'); });
  var blanks = allRows.filter(function (r) { return r.querySelector('td.blank'); });
  var started = false;
  function go() {
    if (started) return; started = true;
    var out = document.createElement('div'); document.body.appendChild(out);
    flow.style.display = 'none';
    function page() { var pg = document.createElement('div'); pg.className = 'pg'; out.appendChild(pg); return pg; }
    function mk(first) {
      var pg = page(); if (first) pg.appendChild(head);
      var t = document.createElement('table'); t.className = 'pt';
      t.appendChild(colsC.cloneNode(true)); t.appendChild(theadC.cloneNode(true));
      var tb = document.createElement('tbody'); t.appendChild(tb); pg.appendChild(t);
      var o = { pg: pg, tb: tb }; pagesArr.push(o);
      return o;
    }
    function fits(pg) {
      var lim = pg.getBoundingClientRect().bottom - parseFloat(getComputedStyle(pg).paddingBottom) - 1;
      return pg.lastElementChild.getBoundingClientRect().bottom <= lim;
    }
    var pagesArr = [];
    var cur = mk(true);
    rows.forEach(function (r) {
      cur.tb.appendChild(r);
      if (!fits(cur.pg) && cur.tb.children.length > 1) { cur.tb.removeChild(r); cur = mk(false); cur.tb.appendChild(r); }
    });
    // শেষ পাতায় ন্যূনতম ২ জন শিক্ষার্থী রাখা (একাধিক পাতা হলে)
    if (pagesArr.length > 1 && cur.tb.children.length < 2) {
      var prev = pagesArr[pagesArr.length - 2];
      if (prev.tb.children.length > 1) { var mv = prev.tb.lastElementChild; prev.tb.removeChild(mv); cur.tb.insertBefore(mv, cur.tb.firstChild); }
    }
    cur.pg.appendChild(foot);
    if (!fits(cur.pg)) {
      cur.pg.removeChild(foot);
      // স্বাক্ষরের জায়গা না হলে ২ জন শিক্ষার্থীকে নিয়ে স্বাক্ষরসহ পরের পাতায়
      var n = Math.min(2, cur.tb.children.length - 1), moved = [];
      for (var k = 0; k < n; k++) { var l = cur.tb.lastElementChild; cur.tb.removeChild(l); moved.unshift(l); }
      if (n > 0) { cur = mk(false); moved.forEach(function (r) { cur.tb.appendChild(r); }); cur.pg.appendChild(foot); }
      else { page().appendChild(foot); }
    }
    // ফাঁকা সারি: শুধু এক পাতার খাতায়, বাকি জায়গায় যতটা ধরে ততটাই; একাধিক পাতা হলে কোনো ফাঁকা সারি নয়
    if (pagesArr.length === 1 && cur.tb) {
      for (var q = 0; q < blanks.length; q++) {
        cur.tb.appendChild(blanks[q]);
        if (!fits(cur.pg)) { cur.tb.removeChild(blanks[q]); break; }
      }
    }
    document.body.setAttribute('data-ready', '1');
  }
  try {
    if (document.fonts && document.fonts.load) { document.fonts.load('10px KalpurushPDF', 'প্রাথমিক').then(go, go); setTimeout(go, 1500); } else go();
  } catch (e) { go(); }
}
function printDoc() {
  var i = info(), v = function (x) { return x ? esc(x) : ''; };
  var sigT = teacher().sig ? '<img src="' + teacher().sig + '">' : '';
  var sigH = i.headSig ? '<img src="' + i.headSig + '">' : '';
  var head = '<div class="hd"><h1>প্রাথমিক বিদ্যালয়ের শিক্ষার্থীদের দৈনিক হাজিরা</h1>' +
    '<div class="meta"><div class="g">বিদ্যালয়ের নাম <b>' + v(i.school) + '</b></div></div>' +
    '<div class="meta g3"><div class="g">ইউনিয়ন <b>' + v(i.union) + '</b></div><div class="g">উপজেলা <b>' + v(i.upazila) + '</b></div><div class="g">জেলা <b>' + v(i.district) + '</b></div></div>' +
    '<div class="meta"><div>মাস <b>' + MONTHS[i.month] + '</b></div><div>শ্রেণি <b>' + esc(roomName(i.cls)) + '</b></div><div>সন <b>' + bn(i.year) + ' ইং</b></div></div></div>';
  var foot = '<div class="ft"><div class="note">চিহ্ন: উ = উপস্থিত &nbsp; অ = অনুপস্থিত &nbsp; ছ = ছুটি। &nbsp; মাসে যে তারিখ নেই, সে ঘরে দাগ দিন। ছুটির দিন ধূসর রঙে চিহ্নিত।</div>' +
    '<div class="sg"><div class="sb">শ্রেণির শিক্ষকের স্বাক্ষর<span class="dl">' + sigT + '</span><div class="sn">' + esc(teacher().name) + '</div></div>' +
    '<div class="sb">প্রধান শিক্ষকের স্বাক্ষর<span class="dl">' + sigH + '</span><div class="sn">' + esc(i.head) + '</div></div></div></div>';
  return '<!DOCTYPE html><html lang="bn"><head><meta charset="utf-8"><title>হাজিরা খাতা</title><style>@font-face{font-family:KalpurushPDF;src:url("' + FONT_URL + '")}' + PRINT_CSS + '</style></head><body>' +
    '<div id="flow" class="pg">' + head + regTable(false) + foot + '</div><script>(' + PAGINATE.toString() + ')();<\/script></body></html>';
}
function fileName() {
  var i = info(), mm = String(i.month + 1); if (mm.length < 2) mm = '0' + mm;
  return 'Hajira_Class' + (/^\d+$/.test(i.cls) ? i.cls : getRoom(i.cls).cls + '_' + i.cls) + '_' + i.year + '-' + mm;
}
function exportPdf(mode) {
  if (!studs().length) { toast('আগে শিক্ষার্থী যোগ করুন', 'err'); return; }
  save();
  var html = printDoc();
  window.__lastPrint = { html: html, name: fileName(), mode: mode };
  if (window.Android && window.Android.exportPdf) { window.Android.exportPdf(html, fileName(), mode); return; }
  if (mode === 'share' && navigator.share) {
    navigator.share({ title: 'হাজিরা খাতা', text: MONTHS[info().month] + ' ' + bn(info().year) + ' — ' + roomName(info().cls) + ' শ্রেণির হাজিরা' }).catch(function () { });
    return;
  }
  var w = window.open('', '_blank');
  if (!w) { toast('প্রিন্ট উইন্ডো খোলা যায়নি', 'err'); return; }
  w.document.write(html); w.document.close(); setTimeout(function () { w.focus(); w.print(); }, 400);
}

/* ---------- বাটন ---------- */
$('#b-new').onclick = newSheet;
$('#b-add').onclick = addStudentModal;
$('#b-edit').onclick = manageStudents;
$('#b-day').onclick = dayEntry;
$('#b-all').onclick = allPresent;
$('#b-hist').onclick = history;
$('#b-save').onclick = function () {
  if (save()) {
    var t = new Date(), p = function (x) { return bn(('0' + x).slice(-2)); };
    toast('সব তথ্য সেভ হয়েছে (' + p(t.getHours()) + ':' + p(t.getMinutes()) + ')');
  }
};
$('#b-pdf').onclick = function () { exportPdf('download'); };
$('#b-print').onclick = function () { exportPdf('print'); };
$('#b-share').onclick = function () { exportPdf('share'); };
/* ---------- এই পাতা মুছুন ---------- */
function deletePage() {
  var i = info(), id = String(i.cls), custom = id.charAt(0) === 'r';
  var nm = roomName(id) + ' — ' + MONTHS[i.month] + ' ' + bn(i.year);
  var body = '<p style="font-size:16px;margin:6px 0"><b>' + esc(nm) + '</b></p>' +
    '<p style="font-size:14px;margin:6px 0;color:#555">কোনটি মুছবেন বেছে নিন। মুছলে আর ফেরানো যাবে না।</p>';
  var m = modal('এই পাতা মুছুন', body, [{ t: 'বাতিল', c: '' }]);
  var add = function (t, fn) {
    var b = document.createElement('button'); b.className = 'btn red'; b.style.cssText = 'display:block;width:100%;margin:8px 0'; b.textContent = t;
    b.onclick = function () { m.close(); fn(); };
    m.body.appendChild(b);
  };
  add('শুধু এই মাসের হাজিরা মুছুন', function () {
    confirmBox('এই মাসের সব হাজিরা, ছুটির দাগ মুছে যাবে। শিক্ষার্থীর তালিকা থাকবে। মুছবেন?', function () {
      delete data.sheets[skey()]; save(); render(); toast('এই মাসের হাজিরা মুছে ফেলা হয়েছে');
    }, 'মুছে ফেলুন');
  });
  add(custom ? 'এই কক্ষ/খাতা পুরো মুছুন' : 'এই শ্রেণির সব তথ্য মুছুন', function () {
    confirmBox((custom ? 'এই কক্ষের শিক্ষার্থী, শিক্ষক, সব মাসের হাজিরা পুরো মুছে যাবে। ' : 'এই শ্রেণির শিক্ষার্থী, শিক্ষক, সব মাসের হাজিরা মুছে যাবে। ') + 'নিশ্চিত?', function () {
      Object.keys(data.sheets).forEach(function (k) { var p = k.split('-'); if (p.slice(2).join('-') === id) delete data.sheets[k]; });
      delete data.students[id]; delete data.teachers[id];
      if (custom) { data.rooms = (data.rooms || []).filter(function (r) { return r.id !== id; }); info().cls = '1'; }
      save(); render(); toast('মুছে ফেলা হয়েছে');
    }, 'পুরো মুছুন');
  });
}
$('#b-del').onclick = deletePage;
$('#b-sig-t').onclick = function () { sigModal('t'); };
$('#b-sig-h').onclick = function () { sigModal('h'); };
window.addEventListener('pagehide', function () { save(); });
document.addEventListener('visibilitychange', function () { if (document.hidden) save(); });

/* ---------- মেনু (ডেভেলপার পরিচিতি) ---------- */
function drawer(open) {
  $('#drawer').classList.toggle('open', open);
  $('#drawerBd').classList.toggle('open', open);
  $('#drawer').setAttribute('aria-hidden', open ? 'false' : 'true');
  if (open) { var db = $('#drawer .db'); if (db) db.scrollTop = 0; }
}
$('#b-menu').onclick = function () { drawer(true); };
$('#b-menu-x').onclick = function () { drawer(false); };
$('#drawerBd').onclick = function () { drawer(false); };

// অ্যান্ড্রয়েডের ব্যাক বাটনের জন্য
window.handleBack = function () {
  if ($('#drawer').classList.contains('open')) { drawer(false); return true; }
  if ($('.pop')) { closePop(); return true; }
  var bd = document.querySelectorAll('.backdrop');
  if (bd.length) { var last = bd[bd.length - 1]; var x = last.querySelector('.x'); if (x) x.click(); else last.remove(); return true; }
  return false;
};

window.__hajira = { printDoc: printDoc, data: function () { return data; } };
render();
})();
