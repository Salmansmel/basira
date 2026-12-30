/* واجهة المعلم والطالب */
(function () {
  'use strict';
  const B = window.Basira, $ = id => document.getElementById(id), all = q => document.querySelectorAll(q);
  B.display();
  const say = t => B.Voice.say(t, $('cap'));
  let ctl, fig, title = '', plays = 0;

  /* ---------- لوحة العرض، مشتركة بين المعلم والطالب ---------- */
  function render(f, name) {
    fig = f; title = name; if (ctl) ctl.stop();
    ctl = B.mount($('fig'), f, { caption: $('cap'), onplay: p => { $('play').textContent = p ? 'أوقف الصوت' : 'اسمع الرسم'; if (p) plays++; } });
    ctl.rate(+$('rate').value); $('cap').textContent = '';
    $('fig').setAttribute('aria-label', 'رسم تفاعلي: ' + (name || 'بلا عنوان'));
    const fn = f.k === 'f'; $('left').hidden = $('right').hidden = !fn; $('stroke').closest('label').hidden = f.k === 'b';
    const t = B.tactile(f, name); t.svg.removeAttribute('width'); t.svg.removeAttribute('height'); t.svg.setAttribute('role', 'img'); t.svg.setAttribute('aria-label', 'معاينة الورقة اللمسية');
    $('paper').replaceChildren(t.svg);
    $('papernote').textContent = ['مقاس A4. اطبعه بنسبة 100% دون ملاءمة للصفحة، على ورق منتفخ أو طابعة بارزة.'].concat(t.warn).join(' ');
  }
  const refreshVoice = () => { $('novoice').hidden = !(B.Voice.mode === 'tts' && !B.Voice.pick()); };
  if (window.speechSynthesis && speechSynthesis.addEventListener) speechSynthesis.addEventListener('voiceschanged', refreshVoice);
  setTimeout(refreshVoice, 800);
  $('voice').value = B.Voice.mode;
  $('voice').onchange = e => { B.Voice.mode = e.target.value; B.store('basira-voice', e.target.value); B.Voice.hush(); refreshVoice(); };
  $('play').onclick = () => ctl.play(); $('next').onclick = () => ctl.next(); $('prev').onclick = () => ctl.prev(); $('left').onclick = () => ctl.left(); $('right').onclick = () => ctl.right();
  $('rate').onchange = e => { ctl.rate(+e.target.value); B.Voice.rate = Math.max(.7, Math.min(1.4, +e.target.value)); };
  $('zoom').oninput = e => { const z = $('zoomer'), c = (z.scrollLeft + z.clientWidth / 2) / z.scrollWidth, v = (z.scrollTop + z.clientHeight / 2) / z.scrollHeight; z.style.setProperty('--zoom', e.target.value); z.scrollLeft = c * z.scrollWidth - z.clientWidth / 2; z.scrollTop = v * z.scrollHeight - z.clientHeight / 2; };
  $('stroke').oninput = e => $('fig').style.setProperty('--stroke', e.target.value);
  const tab = p => { $('live').hidden = p; $('paperbox').hidden = !p; $('t1').setAttribute('aria-pressed', String(!p)); $('t2').setAttribute('aria-pressed', String(p)); if (p) ctl.stop(); };
  $('t1').onclick = () => tab(false); $('t2').onclick = () => tab(true);
  function download() {
    const svg = B.tactile(fig, title).svg, blob = new Blob(['<?xml version="1.0" encoding="UTF-8"?>\n' + new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' }), a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'basira-' + (title || 'رسم').replace(/[^\p{L}\p{N}]+/gu, '-').slice(0, 40) + '.svg'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  async function copy(input, btn) {
    const old = btn.dataset.t || (btn.dataset.t = btn.textContent); let ok = true;
    try { await navigator.clipboard.writeText(input.value); } catch (e) { input.focus(); input.select(); try { ok = document.execCommand('copy'); } catch (x) { ok = false; } }
    btn.textContent = ok ? 'نُسخ' : 'حدّد النص وانسخه'; setTimeout(() => { btn.textContent = old; }, 2000);
  }
  const clock = ms => { const s = Math.round(ms / 1000), m = Math.floor(s / 60); return (m ? m + ' د ' : '') + (s % 60) + ' ث'; };

  const hash = location.hash;
  window.addEventListener('hashchange', () => { if (/^#(s|example)=/.test(location.hash)) location.reload(); });
  document.querySelector('.skip').onclick = e => { e.preventDefault(); $('main').focus(); };
  if (hash.startsWith('#s=')) { student(hash.slice(3)); return; }

  /* ---------- الطالب ---------- */
  function student(code) {
    let d;
    try { d = B.dec(code); if (!d.g || !/^[fbpc]$/.test(d.g.k)) throw 0; render(d.g, String(d.t)); }
    catch (e) { $('title').textContent = 'الرابط غير مكتمل'; $('sq').hidden = false; $('sq').textContent = 'اطلب من معلمك إرسال رابط الطالب كاملًا، ثم افتحه من جديد.'; $('bench').hidden = true; return; }
    document.title = d.t + ' | بصيرة';
    $('title').textContent = d.t; $('bench').className = 'bench student'; $('input').remove(); $('output').remove(); $('student').hidden = false; $('hst').textContent = 'الرسم';
    if (d.q) { $('sq').hidden = false; $('sq').textContent = d.q; } else $('aform').hidden = true;
    $('sdesc').textContent = d.d; $('readdesc').textContent = d.q ? 'اقرأ السؤال والوصف' : 'اقرأ الوصف';
    $('readdesc').onclick = () => say((d.q ? d.q + '. ' : '') + d.d); $('sdl').onclick = download;
    const t0 = Date.now(); let tries = 0;
    $('aform').onsubmit = e => {
      e.preventDefault(); const a = $('ans').value.trim(); if (!a) { $('ares').textContent = 'اكتب إجابتك أولًا.'; $('ans').focus(); return; }
      tries++; const ok = d.h ? B.hash(B.canon(a) + '|' + d.t) === d.h : null;
      $('ares').textContent = d.m === 'x' || ok === null ? 'سُجّلت إجابتك.' : ok ? 'إجابة صحيحة.' : 'إجابة غير صحيحة. عُد إلى الرسم وحاول مرة أخرى.';
      $('restext').value = ['الرسم: ' + d.t, 'السؤال: ' + d.q, 'الإجابة: ' + a].concat(ok === null || d.m === 'x' ? [] : ['النتيجة: ' + (ok ? 'صحيحة' : 'غير صحيحة')], ['المحاولات: ' + tries, 'الزمن: ' + clock(Date.now() - t0), 'مرات تشغيل الصوت: ' + plays]).join('\n');
      $('resbox').hidden = false;
    };
    $('rescopy').onclick = () => copy($('restext'), $('rescopy'));
  }

  /* ---------- المعلم ---------- */
  let kind = 'f', states = {}, model = null, issues = [], traced = null, t0 = 0;
  const dirty = { desc: false, name: false, answer: false };
  Object.entries(B.SKILLS).forEach(([k, s]) => $('skill').add(new Option(s.l, k)));
  const num = id => { const v = $(id).value.trim(); return v === '' ? NaN : +v; };
  const names = () => { const n = $('names').value.trim().split(/[\s،,]+/).filter(Boolean), def = $('shape').value === 'rect' ? ['أ', 'ب', 'ج', 'د'] : ['أ', 'ب', 'ج']; return $('shape').value === 'circ' ? [n[0] || 'م'] : def.map((d, i) => n[i] || d); };

  function source() {
    if (kind === 'f') {
      const x = [num('x0'), num('x1')]; if (x.some(isNaN)) throw new Error('أدخل بداية مدى X ونهايته');
      const y = [num('y0'), num('y1')], s = { k: 'f', expr: $('expr').value, x }; if (!y.some(isNaN)) s.y = y; return s;
    }
    if (kind === 'b') {
      const items = B.toLatinDigits($('rows').value).split('\n').map(r => r.trim()).filter(Boolean).map((r, i) => {
        const m = r.match(/^(.+?)[\s،,;:\t]+(-?\d+(?:\.\d+)?)$/); if (!m) throw new Error('الصف ' + (i + 1) + ' غير مفهوم. اكتبه هكذا: الاسم، القيمة'); return { n: m[1].replace(/[،,;:\s]+$/, ''), v: +m[2] };
      });
      if (items.length > 12) throw new Error('الحد الأقصى 12 عمودًا ليبقى الرسم مقروءًا باللمس');
      return { k: 'b', items, unit: $('bunit').value.trim() };
    }
    if (kind === 'i') { if (!traced) throw new Error(''); return traced; }
    return { k: 's', shape: $('shape').value, names: names(), unit: $('sunit').value.trim(), ab: num('ab'), bc: num('bc'), angB: num('angB'), w: num('rw'), h: num('rh'), r: num('cr') };
  }
  const autoName = () => kind === 'b' ? 'رسم بالأعمدة' : kind === 's' ? { tri: 'مثلث', rect: 'مستطيل', circ: 'دائرة' }[$('shape').value] : 'رسم دالة';

  function update() {
    if (!t0) t0 = Date.now();
    unpublish();
    try { model = B.build(source(), states); $('err').textContent = ''; }
    catch (e) { model = null; $('err').textContent = e.message; $('facts').replaceChildren(); if (kind !== 'i' || e.message) { /* يبقى آخر رسم سليم معروضًا */ } review(); return; }
    if (!dirty.name) $('name').value = autoName();
    render(model.fig, $('name').value.trim());
    const tb = $('facts'); tb.replaceChildren();
    model.facts.forEach(f => {
      const tr = document.createElement('tr'), th = document.createElement('th'), td = document.createElement('td'), t2 = document.createElement('td'), s = document.createElement('select');
      th.scope = 'row'; th.textContent = f.label; td.textContent = f.value;
      if (f.trend) td.style.whiteSpace = 'normal';
      s.setAttribute('aria-label', f.label); s.id = 'st-' + f.id;
      [['given', 'معطى'], ['asked', 'مطلوب'], ['off', 'لا يُذكر']].forEach(([v, t]) => s.add(new Option(t, v))); s.value = f.st;
      if (f.auto) { s.disabled = true; s.title = 'لا يُذكر لأنه يطابق النقطة المطلوبة'; }
      s.onchange = () => { states[f.id] = s.value; dirty.answer = false; update(); const n = $('st-' + f.id); if (n) n.focus(); };
      t2.append(s); tr.append(th, td, t2); tb.append(tr);
    });
    if (!dirty.desc) $('desc').value = B.describe(model, $('skill').value);
    if (!dirty.answer) { const a = model.facts.filter(f => f.st === 'asked'); $('answer').value = a.length === 1 ? B.plain(a[0].value) : ''; }
    review();
  }

  function review() {
    const box = $('issues'), keep = $('skillok') && $('skillok').checked; box.replaceChildren(); issues = [];
    if (model) {
      issues = B.check(model, $('desc').value, $('skill').value);
      const q = $('question').value.trim(), a = model.facts.filter(f => f.st === 'asked');
      if (a.length && !q) issues.push({ t: 'q', title: 'السؤال فارغ', msg: 'حدّدت «' + a[0].label + '» مطلوبًا. اكتب السؤال الذي يطلبه.' });
      if (q && a.length) B.check(model, q, '').filter(i => i.t === 'leak').forEach(i => issues.push({ t: 'leak', title: 'كشف إجابة في السؤال', msg: 'نص السؤال نفسه يذكر الإجابة.' }));
      issues.forEach(i => {
        const d = document.createElement('div'), b = document.createElement('b'); d.className = 'issue ' + i.t; b.textContent = i.title; d.append(b, i.msg);
        if (i.t === 'skill') { const l = document.createElement('label'), c = document.createElement('input'); c.type = 'checkbox'; c.id = 'skillok'; c.checked = !!keep; c.onchange = gate; l.append(c, 'راجعتها، والمهارة محفوظة'); d.append(l); }
        box.append(d);
      });
      if (!issues.length) { const d = document.createElement('div'), b = document.createElement('b'); d.className = 'issue ok'; b.textContent = 'الوصف مكتمل'; d.append(b, a.length ? 'كل المعطيات مذكورة، والإجابة غير مكشوفة.' : 'كل المعطيات مذكورة. لم تحدّد عنصرًا مطلوبًا، فلا يُفحص كشف الإجابة.'); box.append(d); }
    }
    gate();
  }
  function blockers() {
    if (!model) return kind === 'i' && !traced ? 'أكمل معايرة الصورة أولًا.' : 'صحّح بيانات الرسم أولًا.';
    if (!$('name').value.trim()) return 'اكتب عنوانًا للرسم.';
    const hard = issues.filter(i => i.t !== 'skill').length; if (hard) return 'عدد الملاحظات التي تمنع الاعتماد: ' + hard + '. صحّحها أولًا.';
    if (issues.length && !($('skillok') && $('skillok').checked)) return 'أكّد أن المهارة محفوظة أو عدّل الوصف.';
    return '';
  }
  function gate() { unpublish(); const w = blockers(); $('approve').setAttribute('aria-disabled', String(!!w)); $('why').textContent = w; }
  function unpublish() { $('pub').hidden = true; $('approve').hidden = false; }

  $('approve').onclick = () => {
    const w = blockers(); if (w) { $('why').textContent = ''; setTimeout(() => { $('why').textContent = w; }, 30); return; }
    const t = $('name').value.trim(), a = $('answer').value.trim(), q = $('question').value.trim();
    const p = { v: 1, t, q, d: $('desc').value.trim(), g: model.fig, m: $('mode').value }; if (a && q) p.h = B.hash(B.canon(a) + '|' + t);
    const url = location.href.split('#')[0] + '#s=' + B.enc(p);
    $('link').value = url; $('open').href = url; $('ptime').textContent = 'زمن التكييف: ' + clock(Date.now() - t0) + '. أي تعديل يلغي الاعتماد.';
    $('approve').hidden = true; $('pub').hidden = false; $('pub').focus();
  };
  $('copy').onclick = () => copy($('link'), $('copy')); $('dl').onclick = download;
  $('desc').oninput = () => { dirty.desc = true; review(); };
  $('regen').onclick = () => { dirty.desc = false; update(); };
  $('skill').onchange = () => { if (!dirty.desc && model) $('desc').value = B.describe(model, $('skill').value); review(); };
  $('question').oninput = review; $('mode').onchange = gate;
  $('answer').oninput = () => { dirty.answer = true; gate(); };
  $('name').oninput = () => { dirty.name = true; if (model) render(model.fig, $('name').value.trim()); gate(); };

  const fresh = () => { states = {}; dirty.desc = dirty.answer = false; };
  function shapeUI() {
    const s = $('shape').value; all('[data-shape]').forEach(d => { d.hidden = d.dataset.shape !== s; }); $('nameslab').textContent = s === 'circ' ? 'اسم المركز' : 'أسماء الرؤوس';
    if (s === 'tri') { const [a, b, c] = names(); $('l1').textContent = 'طول ' + a + b; $('l2').textContent = 'طول ' + b + c; $('l3').textContent = 'الزاوية ' + b; }
  }
  function setKind(k) { kind = k; all('[name=kind]').forEach(r => { r.checked = r.value === k; }); all('[data-kind]').forEach(d => { d.hidden = d.dataset.kind !== k; }); $('skill').value = k === 's' ? 'calc' : 'read'; shapeUI(); }
  all('[name=kind]').forEach(r => { r.onchange = () => { fresh(); $('question').value = ''; dirty.name = false; $('preset').value = ''; setKind(r.value); update(); }; });
  let wait; ['expr', 'x0', 'x1', 'y0', 'y1', 'rows', 'bunit', 'sunit', 'names', 'ab', 'bc', 'angB', 'rw', 'rh', 'cr'].forEach(id => { $(id).oninput = () => { clearTimeout(wait); wait = setTimeout(() => { if (kind === 's') shapeUI(); update(); }, 250); }; });
  $('shape').onchange = () => { fresh(); dirty.name = false; $('question').value = ''; $('preset').value = ''; $('names').value = { tri: 'أ ب ج', rect: 'أ ب ج د', circ: 'م' }[$('shape').value]; shapeUI(); update(); };

  const PRE = {
    line: { k: 'f', f: { expr: 'y = x + 4', x0: -8, x1: 8, y0: '', y1: '' }, name: 'دالة خطية', q: 'ما نقطة تقاطع المستقيم مع محور Y؟', st: { yint: 'asked' }, skill: 'read' },
    quad: { k: 'f', f: { expr: 'y = x^2 - 4', x0: -4, x1: 4, y0: -6, y1: 12 }, name: 'دالة تربيعية', q: 'صف سلوك المنحنى من اليسار إلى اليمين.', st: { trend: 'asked' }, skill: 'trend' },
    bars: { k: 'b', f: { rows: 'الأحد، 12\nالاثنين، 8\nالثلاثاء، 15\nالأربعاء، 10\nالخميس، 5', bunit: 'كتابًا' }, name: 'الكتب المقروءة في الأسبوع', q: 'في أي يوم قُرئ أكبر عدد من الكتب؟', a: 'الثلاثاء', st: {}, skill: 'comp' },
    tri: { k: 's', f: { shape: 'tri', names: 'أ ب ج', sunit: 'سم', ab: 5, bc: 8, angB: 60 }, name: 'مثلث أ ب ج', q: 'أوجد طول الضلع أج.', st: { s2: 'asked' }, skill: 'calc' }
  };
  PRE.review = Object.assign({}, PRE.tri, { d: 'مثلث رؤوسه أ، ب، ج.\nطول أب يساوي 5 سم، وطول بج يساوي 8 سم، وطول أج يساوي 7 سم.' });
  function load(id) {
    const p = PRE[id]; if (!p) return; fresh(); setKind(p.k); Object.entries(p.f).forEach(([k, v]) => { $(k).value = v; }); shapeUI();
    states = Object.assign({}, p.st); $('name').value = p.name; dirty.name = true; $('question').value = p.q; $('skill').value = p.skill;
    if (p.a) { $('answer').value = p.a; dirty.answer = true; } if (p.d) { $('desc').value = p.d; dirty.desc = true; } t0 = Date.now(); update();
  }
  $('preset').onchange = e => load(e.target.value);

  /* ---------- منحنى من صورة ---------- */
  const cv = $('cv'), cx = cv.getContext('2d', { willReadFrequently: true }); let img = null, marks = [];
  const STEP = ['انقر نقطة الأصل (0, 0)', 'انقر نقطة معلومة على محور X، واكتب قيمتها', 'انقر نقطة معلومة على محور Y، واكتب قيمتها', 'انقر المنحنى نفسه', 'اكتمل التتبع. قارن الخط الأزرق المتقطع بالمنحنى'];
  function paint(path) {
    cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(img, 0, 0, cv.width, cv.height);
    const s = cv.width / 600;
    marks.slice(0, 3).forEach((m, i) => { cx.lineWidth = 3 * s; cx.strokeStyle = '#c2185b'; cx.beginPath(); cx.arc(m[0], m[1], 9 * s, 0, 7); cx.stroke(); cx.fillStyle = '#c2185b'; cx.font = 'bold ' + 18 * s + 'px sans-serif'; cx.fillText(['0', 'X', 'Y'][i], m[0] + 12 * s, m[1] - 10 * s); });
    if (path) { cx.strokeStyle = '#0a49ff'; cx.lineWidth = 4 * s; cx.setLineDash([9 * s, 7 * s]); cx.beginPath(); path.forEach((p, i) => cx[i ? 'lineTo' : 'moveTo'](p[0], p[1])); cx.stroke(); cx.setLineDash([]); }
    $('calstep').textContent = STEP[Math.min(marks.length, 4)];
  }
  function setImage(im) { const w = Math.min(1000, im.width), s = w / im.width; if (im.height * s < 40 || w < 60) { $('err').textContent = 'الصورة صغيرة جدًا. استخدم صورة أوضح.'; return; } img = im; cv.width = w; cv.height = Math.round(im.height * s); recal(); $('cal').hidden = false; }
  function recal() { marks = []; traced = null; fresh(); paint(); update(); }
  $('recal').onclick = recal;
  $('file').onchange = e => { const f = e.target.files[0]; if (!f) return; const im = new Image(), u = URL.createObjectURL(f); im.onload = () => { setImage(im); URL.revokeObjectURL(u); }; im.onerror = () => { $('err').textContent = 'تعذّر فتح الملف. اختر صورة PNG أو JPG.'; }; im.src = u; };
  $('sample').onclick = () => {
    const c = document.createElement('canvas'), g = c.getContext('2d'), U = 50; c.width = 600; c.height = 450; g.fillStyle = '#fff'; g.fillRect(0, 0, 600, 450); g.strokeStyle = '#ddd'; g.lineWidth = 1; for (let i = 0; i <= 12; i++) { g.beginPath(); g.moveTo(i * U, 0); g.lineTo(i * U, 450); g.moveTo(0, i * U); g.lineTo(600, i * U); g.stroke(); }
    g.strokeStyle = g.fillStyle = '#222'; g.lineWidth = 2; g.beginPath(); g.moveTo(300, 0); g.lineTo(300, 450); g.moveTo(0, 300); g.lineTo(600, 300); g.stroke(); g.font = '15px sans-serif'; for (let i = -5; i <= 5; i++) if (i) g.fillText(i, 294 + i * U, 318); for (let i = -2; i <= 5; i++) if (i) g.fillText(i, 306, 305 - i * U);
    g.strokeStyle = '#d32f2f'; g.lineWidth = 4; g.beginPath(); for (let x = -4.4; x <= 4.4; x += .05) g[x === -4.4 ? 'moveTo' : 'lineTo'](300 + x * U, 300 - (4 - x * x / 4 - .5) * U); g.stroke();
    setImage(c);
  };
  cv.onclick = e => {
    if (!img || marks.length > 3) return; const r = cv.getBoundingClientRect(), p = [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height];
    const s = cv.width / 600, o = marks[0];
    if (marks.length === 1 && Math.abs(p[0] - o[0]) < 20 * s) { $('err').textContent = 'اختر نقطة أبعد عن الأصل على محور X.'; return; }
    if (marks.length === 2 && Math.abs(p[1] - o[1]) < 20 * s) { $('err').textContent = 'اختر نقطة أبعد عن الأصل على محور Y.'; return; }
    $('err').textContent = ''; marks.push(p); paint(); if (marks.length === 4) trace();
  };
  $('cx').oninput = $('cy').oninput = () => { if (marks.length === 4) trace(); };
  function trace() {
    const W = cv.width, H = cv.height, s = W / 600, fail = m => { marks.length = 3; traced = null; paint(); update(); $('err').textContent = m; };
    const vx = num('cx'), vy = num('cy'); if (!vx || !vy) { traced = null; update(); $('err').textContent = 'اكتب قيمة النقطتين على X وY. لا يمكن أن تكون صفرًا.'; return; }
    cx.drawImage(img, 0, 0, W, H); const D = cx.getImageData(0, 0, W, H).data, at = (x, y) => { const i = (y * W + x) * 4; return [D[i], D[i + 1], D[i + 2]]; };
    const [mx, my] = marks[3].map(Math.round), dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    /* لون المنحنى: أبعد نقطة قريبة من النقرة عن لون الخلفية */
    const hist = {}; for (let i = 0; i < D.length; i += 4 * 37) { const k = (D[i] >> 4) + ',' + (D[i + 1] >> 4) + ',' + (D[i + 2] >> 4); hist[k] = (hist[k] || 0) + 1; }
    const bg = Object.entries(hist).sort((a, b) => b[1] - a[1])[0][0].split(',').map(v => v * 16 + 8);
    let col = null, best = 0, sy0 = my, sx0 = mx; const R = Math.round(9 * s);
    for (let y = Math.max(0, my - R); y <= Math.min(H - 1, my + R); y++) for (let x = Math.max(0, mx - R); x <= Math.min(W - 1, mx + R); x++) { const c = at(x, y), sat = Math.max(...c) - Math.min(...c), v = dist(c, bg) + sat - Math.hypot(x - mx, y - my) * 4 / s; if (v > best) { best = v; col = c; sx0 = x; sy0 = y; } }
    if (!col || dist(col, bg) < 60) return fail('لم يُعثر على المنحنى هنا. انقر فوق الخط مباشرة.');
    const tol = Math.min(110, dist(col, bg) * .5), runs = x => { const out = []; let a = -1; for (let y = 0; y <= H; y++) { const on = y < H && dist(at(x, y), col) < tol; if (on && a < 0) a = y; if (!on && a >= 0) { out.push([a, y - 1]); a = -1; } } return out; };
    const pts = [[sx0, sy0]], walk = dir => {
      let y = sy0, sl = 0, gap = 0;
      for (let x = sx0 + dir; x >= 0 && x < W; x += dir) {
        const pr = y + sl * (gap + 1), reach = (10 + Math.abs(sl) * 2 + gap) * s;
        let b = null, bd = 1e9; runs(x).forEach(r => { const len = r[1] - r[0], d = pr < r[0] ? r[0] - pr : pr > r[1] ? pr - r[1] : 0; if (len < H * .45 && d < reach && d < bd) { bd = d; b = r; } });
        if (!b) { if (++gap > 14 * s) break; continue; }
        const ny = (b[0] + b[1]) / 2; sl = sl * .7 + (ny - y) / (gap + 1) * .3; y = ny; gap = 0; dir > 0 ? pts.push([x, y]) : pts.unshift([x, y]);
      }
    };
    walk(1); walk(-1); if (pts.length < 40 * s) return fail('المنحنى المتتبَّع قصير جدًا. انقر موضعًا أوضح من الخط.');
    const sm = pts.map((p, i) => { const w = pts.slice(Math.max(0, i - 3), i + 4); return i < 3 || i > pts.length - 4 ? p : [p[0], w.reduce((a, q) => a + q[1], 0) / w.length]; });
    const o = marks[0], kx = vx / (marks[1][0] - o[0]), ky = vy / (marks[2][1] - o[1]); let data = [];
    const n = Math.min(140, sm.length - 1); for (let i = 0; i <= n; i++) { const p = sm[Math.round(i * (sm.length - 1) / n)]; data.push([B.round((p[0] - o[0]) * kx, 3), B.round((p[1] - o[1]) * ky, 3)]); }
    if (data[0][0] > data[data.length - 1][0]) data.reverse();
    const a = data[0][0], z = data[data.length - 1][0], st = Math.pow(10, Math.floor(Math.log10(Math.max(z, 0) - Math.min(a, 0)))); traced = { k: 'f', data, x: [Math.floor(Math.min(a, 0) / st) * st, Math.ceil(Math.max(z, 0) / st) * st] };
    paint(sm); states = {}; dirty.desc = dirty.answer = false; update();
  }

  const ex = /^#example=(\w+)/.exec(hash); const first = ex && PRE[ex[1]] ? ex[1] : 'line'; $('preset').value = first; load(first);
})();
