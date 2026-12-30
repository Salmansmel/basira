/* بصيرة: المحرك المشترك (تحليل، صوت، نطق، رسم، تصدير لمسي، فحص) */
(function () {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const LRI = '\u2066', PDI = '\u2069';

  /* ---------- أدوات عامة ---------- */
  function el(tag, attrs, parent, text) {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs || {}) n.setAttribute(k, attrs[k]);
    if (text != null) n.textContent = text;
    if (parent) parent.appendChild(n);
    return n;
  }
  function round(n, d) { const p = Math.pow(10, d == null ? 2 : d); const r = Math.round(n * p) / p; return Object.is(r, -0) ? 0 : r; }
  function fmt(n, d) { return String(round(n, d)); }
  const ltr = s => LRI + s + PDI;
  const point = (x, y, d) => ltr('(' + fmt(x, d) + ', ' + fmt(y, d) + ')');
  function toLatinDigits(s) {
    return String(s).replace(/[٠-٩]/g, c => '٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/٫/g, '.');
  }
  function store(key, val) {
    try { if (val === undefined) return localStorage.getItem(key); localStorage.setItem(key, val); } catch (e) { return null; }
  }

  /* ---------- قارئ المعادلات: لا يستخدم eval ---------- */
  function parseExpr(input) {
    let s = toLatinDigits(input).toLowerCase().replace(/[\u2066-\u2069]/g, '')
      .replace(/س/g, 'x').replace(/ص/g, 'y').replace(/[−–]/g, '-').replace(/[×·]/g, '*').replace(/÷/g, '/')
      .replace(/²/g, '^2').replace(/³/g, '^3').replace(/π/g, 'pi').replace(/√/g, 'sqrt').replace(/\s+/g, '');
    s = s.replace(/^(y|f\(x\))=/, '');
    if (!s) throw new Error('اكتب معادلة، مثل y = x + 4');
    const tok = [];
    const re = /(\d+\.?\d*|\.\d+)|(sin|cos|tan|sqrt|abs|ln|log|pi|x|e)|([-+*/^()])/y;
    let i = 0;
    while (i < s.length) {
      re.lastIndex = i;
      const m = re.exec(s);
      if (!m) throw new Error('لم يُفهم الرمز «' + s[i] + '». استخدم x والأرقام و + - * / ^ والأقواس');
      tok.push(m[1] ? { n: parseFloat(m[1]) } : m[2] ? { id: m[2] } : { op: m[3] });
      i = re.lastIndex;
    }
    let p = 0;
    const peek = () => tok[p] || {};
    const FN = { sin: Math.sin, cos: Math.cos, tan: Math.tan, sqrt: Math.sqrt, abs: Math.abs, ln: Math.log, log: Math.log10 };
    function add() {
      let a = mul();
      while (peek().op === '+' || peek().op === '-') { const o = tok[p++].op, l = a, r = mul(); a = o === '+' ? x => l(x) + r(x) : x => l(x) - r(x); }
      return a;
    }
    function mul() {
      let a = unary();
      for (;;) {
        const t = peek();
        if (t.op === '*' || t.op === '/') { p++; const l = a, r = unary(); a = t.op === '*' ? x => l(x) * r(x) : x => l(x) / r(x); }
        else if (t.n != null || t.id || t.op === '(') { const l = a, r = pow(); a = x => l(x) * r(x); }
        else return a;
      }
    }
    function unary() {
      if (peek().op === '-') { p++; const r = unary(); return x => -r(x); }
      if (peek().op === '+') { p++; return unary(); }
      return pow();
    }
    function pow() {
      const b = atom();
      if (peek().op === '^') { p++; const e = unary(); return x => Math.pow(b(x), e(x)); }
      return b;
    }
    function atom() {
      const t = tok[p++];
      if (!t) throw new Error('المعادلة غير مكتملة');
      if (t.n != null) return () => t.n;
      if (t.id === 'x') return x => x;
      if (t.id === 'pi') return () => Math.PI;
      if (t.id === 'e') return () => Math.E;
      if (t.id) {
        if (peek().op !== '(') throw new Error('ضع قوسين بعد ' + t.id + '، مثل ' + t.id + '(x)');
        const a = atom(); return x => FN[t.id](a(x));
      }
      if (t.op === '(') { const a = add(); if (peek().op !== ')') throw new Error('قوس غير مغلق'); p++; return a; }
      throw new Error('المعادلة غير مكتملة عند «' + t.op + '»');
    }
    const f = add();
    if (p < tok.length) throw new Error('رمز زائد في المعادلة: «' + (tok[p].op || tok[p].id || tok[p].n) + '»');
    return f;
  }
  function prettyExpr(input) {
    let s = toLatinDigits(input).replace(/[\u2066-\u2069]/g, '').replace(/س/g, 'x').replace(/ص/g, 'y').replace(/[−–]/g, '-').replace(/²/g, '^2').replace(/³/g, '^3').replace(/\s+/g, '');
    s = s.replace(/^(y|f\(x\))=/i, '').replace(/\^2(?![\d.])/g, '²').replace(/\^3(?![\d.])/g, '³').replace(/([^(*/^+\-])([+\-])/g, '$1 $2 ');
    return 'y = ' + s;
  }

  function interp(data) {
    return x => {
      const n = data.length;
      if (x < data[0][0] - 1e-9 || x > data[n - 1][0] + 1e-9) return NaN;
      let a = 0, b = n - 1;
      while (b - a > 1) { const m = (a + b) >> 1; if (data[m][0] <= x) a = m; else b = m; }
      const [x0, y0] = data[a], [x1, y1] = data[b];
      return x1 === x0 ? y0 : y0 + (y1 - y0) * (x - x0) / (x1 - x0);
    };
  }
  const figFn = fig => fig._f || (Object.defineProperty(fig, '_f', { value: fig.expr ? parseExpr(fig.expr) : interp(fig.data), enumerable: false }), fig._f);

  function niceStep(span, target) {
    const raw = span / target, p = Math.pow(10, Math.floor(Math.log10(raw))), m = raw / p;
    return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p;
  }

  /* ---------- تحليل الدالة: التقاطعات والقمم والاتجاه ---------- */
  function analyse(f, x0, x1, exact) {
    const N = 800, xs = [], ys = [];
    for (let i = 0; i <= N; i++) { const x = x0 + (x1 - x0) * i / N; xs.push(x); ys.push(f(x)); }
    const ok = ys.filter(Number.isFinite).sort((a, b) => a - b);
    if (ok.length < 2) throw new Error('لا قيم للدالة في هذا المدى. غيّر مدى X');
    const lo = ok[Math.floor(ok.length * .01)], hi = ok[Math.ceil(ok.length * .99) - 1], span = Math.max(hi - lo, 1e-9);
    const roots = [], ext = [];
    const addTo = (arr, o) => { if (!arr.some(r => Math.abs(r.x - o.x) < (x1 - x0) / 150)) arr.push(o); };
    for (let i = 0; i < N; i++) {
      const a = ys[i], b = ys[i + 1];
      if (!Number.isFinite(a) || !Number.isFinite(b)) continue;
      if (Math.abs(a) < span * 1e-9) { addTo(roots, { x: xs[i], y: 0 }); continue; }
      if (a * b < 0 && Math.abs(a - b) < span * .5) {
        let l = xs[i], r = xs[i + 1], fl = a;
        for (let k = 0; k < 50; k++) { const m = (l + r) / 2, fm = f(m); if (fl * fm <= 0) r = m; else { l = m; fl = fm; } }
        addTo(roots, { x: (l + r) / 2, y: 0 });
      }
    }
    if (Number.isFinite(ys[N]) && Math.abs(ys[N]) < span * 1e-9) addTo(roots, { x: x1, y: 0 });
    /* القمم والقيعان بعتبة بروز، حتى لا تُحسب الاهتزازات الصغيرة */
    const prom = span * (exact ? .004 : .06);
    let dir = 0, best = 0, start = ys.findIndex(Number.isFinite), min = start, max = start;
    const segs = [];
    for (let i = start; i <= N; i++) {
      const y = ys[i];
      if (!Number.isFinite(y)) { dir = 0; min = max = Math.min(i + 1, N); continue; }
      if (!Number.isFinite(ys[min]) || y < ys[min]) min = i;
      if (!Number.isFinite(ys[max]) || y > ys[max]) max = i;
      if (dir >= 0 && ys[max] - y > prom) { if (dir > 0) ext.push({ x: xs[max], y: ys[max], t: 'max' }); dir = -1; segs.push(-1); min = i; }
      else if (dir <= 0 && y - ys[min] > prom) { if (dir < 0) ext.push({ x: xs[min], y: ys[min], t: 'min' }); dir = 1; segs.push(1); max = i; }
    }
    if (exact) ext.forEach(e => {
      let l = e.x - (x1 - x0) / N, r = e.x + (x1 - x0) / N; const g = e.t === 'max' ? 1 : -1;
      for (let k = 0; k < 60; k++) { const a = l + (r - l) / 3, b = r - (r - l) / 3; if (g * f(a) < g * f(b)) l = a; else r = b; }
      e.x = round((l + r) / 2, 4); e.y = round(f(e.x), 6);
    });
    else ext.forEach(e => { /* في المنحنى المتتبَّع: مركز القمة المسطحة أدق من أعلى عينة */
      let i = xs.findIndex(x => x >= e.x), l = i, r = i; const near = k => k >= 0 && k <= N && Math.abs(ys[k] - e.y) < span * .03;
      while (near(l - 1)) l--; while (near(r + 1)) r++; e.x = (xs[l] + xs[r]) / 2;
    });
    const yi = x0 <= 0 && x1 >= 0 ? f(0) : NaN;
    return { roots, ext, yint: Number.isFinite(yi) ? { x: 0, y: yi } : null, lo, hi, segs };
  }

  /* ---------- من المدخل إلى معطيات ورسم ----------
     حالة كل معطى: given (يُذكر)، asked (مطلوب من الطالب)، off (لا يُذكر).
     قيمة أي معطى ليس given لا تدخل كائن الرسم، فلا تصل إلى رابط الطالب. */
  function build(src, states) {
    states = states || {};
    const facts = [];
    const F = (id, label, value, o) => {
      const f = Object.assign({ id, label, value, nums: [], keys: [], st: states[id] || (o && o.def) || 'given' }, o);
      facts.push(f); return f;
    };
    if (src.k === 'f') {
      const f = src.expr ? parseExpr(src.expr) : interp(src.data);
      let [x0, x1] = src.x;
      if (!(x1 > x0)) throw new Error('نهاية مدى X يجب أن تكون أكبر من بدايته');
      const d = src.expr ? 2 : 1, A = analyse(f, x0, x1, !!src.expr);
      let y0, y1;
      if (src.y) [y0, y1] = src.y; else {
        const sp = Math.max(A.hi - A.lo, 1), st = niceStep(sp, 10);
        y0 = Math.floor(Math.min(0, A.lo) / st - .2) * st; y1 = Math.ceil(Math.max(0, A.hi) / st + .2) * st;
      }
      if (!(y1 > y0)) throw new Error('نهاية مدى Y يجب أن تكون أكبر من بدايته');
      x0 = round(x0); x1 = round(x1); y0 = round(y0); y1 = round(y1);
      const pts = [];
      if (src.expr) F('eq', 'المعادلة', ltr(prettyExpr(src.expr)), { eq: true, say: 'معادلتها ' });
      F('ax', 'مدى محور X', 'من ' + ltr(fmt(x0)) + ' إلى ' + ltr(fmt(x1)), { nums: [x0, x1], keys: ['محور x'] });
      F('ay', 'مدى محور Y', 'من ' + ltr(fmt(y0)) + ' إلى ' + ltr(fmt(y1)), { nums: [y0, y1], keys: ['محور y'] });
      const P = (id, label, q) => F(id, label, point(q.x, q.y, d), { pt: [round(q.x, d), round(q.y, d)], q });
      /* نقطة معطاة تطابق نقطة مطلوبة تكشفها، فتُسكت معها */
      const settle = () => facts.filter(f => f.pt).forEach(o => {
        const q = o.q, label = o.label;
        if (o.st === 'given' && facts.some(z => z !== o && z.st === 'asked' && z.pt && z.pt.join() === o.pt.join())) { o.st = 'off'; o.auto = true; }
        if (o.st === 'given') pts.push({ x: round(q.x, 4), y: round(q.y, 4), l: label, v: o.value });
      });
      A.roots.slice(0, 8).forEach((r, i) => P('root' + i, 'التقاطع مع محور X' + (A.roots.length > 1 ? ' (' + (i + 1) + ')' : ''), r));
      if (A.yint) P('yint', 'التقاطع مع محور Y', A.yint);
      const mx = A.ext.filter(e => e.t === 'max'), mn = A.ext.filter(e => e.t === 'min');
      A.ext.slice(0, 8).forEach((e, i) => {
        const g = e.t === 'max' ? mx : mn;
        P('ext' + i, (e.t === 'max' ? 'أعلى المنحنى' : 'أسفل المنحنى') + (g.length > 1 ? ' (' + (g.indexOf(e) + 1) + ')' : ''), e);
      });
      settle();
      const tr = A.segs.length ? A.segs.map(s => s > 0 ? 'يرتفع' : 'ينخفض').join(' ثم ') : 'يبقى ثابتًا';
      F('trend', 'اتجاه المنحنى من اليسار إلى اليمين', tr, { trend: true });
      const fig = { k: 'f', x: [x0, x1], y: [y0, y1], pts, approx: !src.expr };
      const eq = facts.find(q => q.id === 'eq');
      if (eq && eq.st === 'given') { fig.expr = src.expr; fig.eq = prettyExpr(src.expr); }
      else if (src.expr) {
        fig.data = [];
        for (let i = 0; i <= 160; i++) { const x = x0 + (x1 - x0) * i / 160, y = f(x); if (Number.isFinite(y)) fig.data.push([round(x, 3), round(Math.max(-1e6, Math.min(1e6, y)), 3)]); }
      } else fig.data = src.data;
      return { fig, facts };
    }
    if (src.k === 'b') {
      if (src.items.length < 2) throw new Error('أدخل صفين على الأقل، كل صف: الاسم، القيمة');
      const u = src.unit ? ' ' + src.unit : '';
      const items = src.items.map((it, i) => {
        const f = F('b' + i, it.n, ltr(fmt(it.v)) + u, { nums: [round(it.v)], keys: [it.n] });
        return { n: it.n, v: it.v, st: f.st };
      });
      return { fig: { k: 'b', items, unit: src.unit || '' }, facts };
    }
    /* الأشكال */
    const u = src.unit ? ' ' + src.unit : '', S = src.shape;
    const len = (id, label, v, key, def, inFig, sq) => F(id, label, ltr(fmt(v)) + u + (sq && u ? ' مربع' : ''), { nums: [round(v)], keys: [key], def, inFig });
    const ang = (id, name, v, def) => F(id, 'قياس الزاوية ' + name, ltr(fmt(v, 1) + '°'), { nums: [round(v, 1)], keys: ['زاوية ' + name], def, inFig: true });
    const pack = f => ({ l: f.label, st: f.st, v: f.st === 'given' ? f.value : null });
    const pos = (v, n) => { if (!(v > 0)) throw new Error(n + ' يجب أن يكون أكبر من صفر'); };
    if (S === 'tri') {
      const [A, B, C] = src.names, c = src.ab, a = src.bc, th = src.angB * Math.PI / 180;
      pos(c, 'طول ' + A + B); pos(a, 'طول ' + B + C);
      if (!(src.angB > 0 && src.angB < 180)) throw new Error('الزاوية يجب أن تكون بين 0 و180');
      const b = Math.sqrt(a * a + c * c - 2 * a * c * Math.cos(th));
      const aA = Math.acos(Math.max(-1, Math.min(1, (b * b + c * c - a * a) / (2 * b * c)))) * 180 / Math.PI, aC = 180 - aA - src.angB;
      const s = [len('s0', 'طول ' + A + B, c, A + B, 'given', 1), len('s1', 'طول ' + B + C, a, B + C, 'given', 1), len('s2', 'طول ' + A + C, b, A + C, 'off', 1)];
      s[2].alt = C + A;
      const g = [ang('a0', A, aA, 'off'), ang('a1', B, src.angB, 'given'), ang('a2', C, aC, 'off')];
      len('area', 'المساحة', a * c * Math.sin(th) / 2, 'مساحة', 'off', 0, 1);
      return { fig: { k: 'p', kind: 'مثلث', names: [A, B, C], v: [[c * Math.cos(th), c * Math.sin(th)], [0, 0], [a, 0]].map(q => q.map(z => round(z, 3))), sides: s.map(pack), angles: g.map(pack) }, facts };
    }
    if (S === 'rect') {
      const [A, B, C, D] = src.names, w = src.w, h = src.h;
      pos(w, 'الطول'); pos(h, 'العرض');
      const s1 = len('s1', 'طول ' + B + C, w, B + C, 'given', 1), s0 = len('s0', 'طول ' + A + B, h, A + B, 'given', 1);
      len('area', 'المساحة', w * h, 'مساحة', 'off', 0, 1); len('per', 'المحيط', 2 * (w + h), 'محيط', 'off');
      len('diag', 'القطر', Math.hypot(w, h), 'قطر', 'off');
      const plain = n => ({ l: 'طول ' + n, st: 'off', v: null }), r = n => ({ l: 'قياس الزاوية ' + n, st: 'given', v: ltr('90°') });
      return { fig: { k: 'p', kind: w === h ? 'مربع' : 'مستطيل', names: [A, B, C, D], v: [[0, h], [0, 0], [w, 0], [w, h]], sides: [pack(s0), pack(s1), plain(C + D), plain(D + A)], angles: [r(A), r(B), r(C), r(D)] }, facts };
    }
    pos(src.r, 'نصف القطر');
    const r = len('r', 'نصف القطر', src.r, 'نصف القطر', 'given', 1), dd = len('d', 'القطر', 2 * src.r, 'القطر', 'off', 1);
    dd.not = 'نصف القطر';
    len('circ', 'المحيط', 2 * Math.PI * src.r, 'محيط', 'off'); len('area', 'المساحة', Math.PI * src.r * src.r, 'مساحة', 'off', 0, 1);
    return { fig: { k: 'c', kind: 'دائرة', name: src.names[0] || 'م', parts: [pack(r), pack(dd)] }, facts };
  }

  /* ---------- الوصف التلقائي ---------- */
  function describe(b, skill) {
    const g = b.facts.filter(f => f.st === 'given'), asked = b.facts.filter(f => f.st === 'asked'), out = [];
    if (b.fig.k === 'f') {
      out.push('رسم بياني لدالة على محورين X وY.');
      g.forEach(f => {
        if (f.eq) out.push('معادلتها ' + f.value + '.');
        else if (f.trend) { if (skill !== 'trend') out.push('من اليسار إلى اليمين: المنحنى ' + f.value + '.'); }
        else if (f.pt) out.push(f.label + ' عند ' + (b.fig.approx ? 'نحو ' : '') + f.value + '.');
        else out.push(f.label.replace('مدى ', 'يمتد ') + ' ' + f.value + '.');
      });
    } else if (b.fig.k === 'b') {
      out.push('رسم بالأعمدة، عدد أعمدته ' + b.fig.items.length + '، مرتبة من اليسار إلى اليمين.');
      b.facts.forEach(f => out.push(f.st === 'given' ? f.label + ': ' + f.value + '.' : f.label + ': القيمة غير مذكورة.'));
    } else {
      out.push(b.fig.k === 'c' ? 'دائرة مركزها ' + b.fig.name + '.' : b.fig.kind + ' رؤوسه ' + b.fig.names.join('، ') + '.');
      g.forEach(f => out.push(f.label + ' يساوي ' + f.value + '.'));
    }
    if (asked.length && b.fig.k !== 'b') out.push('المطلوب: ' + asked.map(f => f.label).join('، ') + '.');
    return out.join('\n');
  }

  /* ---------- محرك الفحص: قواعد ثابتة بلا ذكاء اصطناعي ---------- */
  function norm(s) {
    return toLatinDigits(s).toLowerCase().replace(/[\u200e\u200f\u2066-\u2069\u0640\u064b-\u0652]/g, '')
      .replace(/[−–]/g, '-').replace(/²/g, '^2').replace(/³/g, '^3').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/[ \t]+/g, ' ');
  }
  const numRe = n => new RegExp('(^|[^\\d.\\-])' + (n < 0 ? '-\\s*' : '') + String(Math.abs(n)).replace('.', '\\.') + '(?![\\d]|\\.\\d)');
  const hasNum = (t, n) => numRe(n).test(t) || (n < 0 && new RegExp('سالب\\s*' + String(-n).replace('.', '\\.') + '(?![\\d]|\\.\\d)').test(t));
  const TREND = /(رتفع|تصاعد|زايد|زداد|صعد|نخفض|تناقص|هبط|تنازل|ثابت)/;
  const SKILLS = {
    read: { l: 'قراءة قيمة من الرسم', re: null },
    trend: { l: 'وصف سلوك الدالة أو اتجاهها', re: /\S*(رتفع|تصاعد|زايد|زداد|صعد|نخفض|تناقص|هبط|تنازل|ميله|الميل)\S*/ },
    calc: { l: 'حساب قيمة مجهولة', re: /\S*(فيثاغورس|بالتعويض|نستنتج|نحسب|الناتج|اذن|قانون|بتطبيق)\S*/ },
    comp: { l: 'المقارنة بين القيم', re: /\S*(الاكبر|الاصغر|الاعلي|الاقل|الاكثر|اكبر من|اصغر من|اقل من|اكثر من|اطول|اقصر|ضعف)\S*/ }
  };
  function mentions(f, sentences, whole) {
    if (f.eq) return whole.replace(/\s/g, '').includes(norm(f.value).replace(/\s/g, ''));
    if (f.trend) return sentences.find(s => TREND.test(s)) || false;
    if (f.pt) {
      const n = v => (v < 0 ? '(?:-|سالب)\\s*' : '') + String(Math.abs(v)).replace('.', '\\.');
      const re = new RegExp('(^|[^\\d.\\-])' + n(f.pt[0]) + '\\s*(?:,|،|و)\\s*' + n(f.pt[1]) + '(?![\\d]|\\.\\d)');
      return sentences.find(s => re.test(s)) || false;
    }
    const keys = f.keys.concat(f.alt ? [f.alt] : []).map(norm);
    return sentences.find(s => { const t = f.not ? s.split(norm(f.not)).join(' ') : s; return keys.some(k => t.includes(k)) && f.nums.every(n => hasNum(t, n)); }) || false;
  }
  function check(b, desc, skill) {
    const whole = norm(desc), out = [];
    const sent = whole.split(/\.(?!\d)|[\n؛!؟]/).map(s => s.trim()).filter(Boolean);
    const clause = whole.split(/\.(?!\d)|[\n؛!؟]|،(?![^()]*\))/).map(s => s.trim()).filter(Boolean);
    b.facts.forEach(f => {
      if (f.st === 'given') {
        if (f.trend && skill === 'trend') return;
        if (!mentions(f, sent, whole)) out.push({ t: 'miss', id: f.id, title: 'معطى ناقص', msg: '«' + f.label + '» موجود في الرسم وغير مذكور في الوصف. القيمة: ' + f.value });
      } else if (f.st === 'asked') {
        let hit = mentions(f, clause, whole);
        if (!hit && f.pt && f.pt.includes(0)) {
          const v = f.pt[0] === 0 ? f.pt[1] : f.pt[0], ax = f.pt[0] === 0 ? 'y' : 'x';
          hit = clause.find(s => s.includes('محور ' + ax) && /تقاطع|يقطع/.test(s) && hasNum(s, v));
        }
        if (!hit && f.nums.length === 1 && !b.facts.some(g => g !== f && g.st === 'given' && (g.nums.includes(f.nums[0]) || (g.pt || []).includes(f.nums[0]))))
          hit = clause.find(s => hasNum(s, f.nums[0]));
        if (hit) out.push({ t: 'leak', id: f.id, title: 'كشف إجابة', msg: 'الوصف يذكر «' + f.label + '» وهو المطلوب في السؤال' + (typeof hit === 'string' ? '. الموضع: «' + hit + '»' : '') });
      }
    });
    const re = SKILLS[skill] && SKILLS[skill].re, m = re && whole.match(re);
    if (m) out.push({ t: 'skill', title: 'تغيير محتمل في المهارة', msg: 'السؤال يقيس «' + SKILLS[skill].l + '»، والوصف يستخدم «' + m[0] + '» فقد يؤديها عن الطالب' });
    return out;
  }

  /* ---------- الصوت ---------- */
  const Snd = {
    ctx: null, out: null, v: null,
    init() {
      if (!this.ctx) {
        const C = window.AudioContext || window.webkitAudioContext;
        if (!C) return false;
        this.ctx = new C();
        this.out = this.ctx.createDynamicsCompressor(); this.out.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return true;
    },
    freq: t => 196 * Math.pow(2, Math.max(0, Math.min(1, t)) * 2.3),
    pan(p) { const c = this.ctx; if (!c.createStereoPanner) return c.createGain(); const n = c.createStereoPanner(); n.pan.value = Math.max(-1, Math.min(1, p)); return n; },
    ping(freq, p, dur, type, gain) {
      if (!this.init()) return;
      const c = this.ctx, o = c.createOscillator(), g = c.createGain(), pn = this.pan(p || 0), t = c.currentTime;
      o.type = type || 'sine'; o.frequency.value = freq;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain || .25, t + .012); g.gain.exponentialRampToValueAtTime(.0008, t + (dur || .25));
      o.connect(g); g.connect(pn); pn.connect(this.out); o.start(t); o.stop(t + (dur || .25) + .03);
    },
    start() {
      if (!this.init()) return; if (this.v) return;
      const c = this.ctx, o = c.createOscillator(), n = c.createOscillator(), g = c.createGain(), ng = c.createGain(), pn = this.pan(0);
      o.type = 'triangle'; n.type = 'square'; g.gain.value = 0; ng.gain.value = 0;
      o.connect(g); n.connect(ng); ng.connect(g); g.connect(pn); pn.connect(this.out); o.start(); n.start();
      this.v = { o, n, g, ng, pn };
    },
    set(freq, p, gain, below) {
      const v = this.v; if (!v) return; const t = this.ctx.currentTime;
      v.o.frequency.setTargetAtTime(freq, t, .012); v.n.frequency.setTargetAtTime(freq / 2, t, .012);
      v.g.gain.setTargetAtTime(gain, t, .02); v.ng.gain.setTargetAtTime(below ? .28 : 0, t, .02);
      if (v.pn.pan) v.pn.pan.setTargetAtTime(Math.max(-1, Math.min(1, p)), t, .02);
    },
    stop() {
      const v = this.v; if (!v) return; this.v = null; const t = this.ctx.currentTime;
      v.g.gain.setTargetAtTime(0, t, .025); v.o.stop(t + .2); v.n.stop(t + .2);
    }
  };

  /* ---------- النطق ---------- */
  function speakable(s) {
    return norm2(s).replace(/\((-?[\d.]+)\s*,\s*(-?[\d.]+)\)/g, 'إكس $1، واي $2')
      .replace(/\^2|²/g, ' تربيع ').replace(/\^3|³/g, ' تكعيب ').replace(/°/g, ' درجة').replace(/=/g, ' يساوي ')
      .replace(/(\S) - (?=\S)/g, '$1 ناقص ').replace(/(^|[\s(])-\s*(?=\d)/g, '$1سالب ').replace(/\+/g, ' زائد ').replace(/\*/g, ' ضرب ').replace(/\//g, ' على ')
      .replace(/x/gi, ' إكس ').replace(/y/gi, ' واي ').replace(/\s+/g, ' ').trim();
  }
  const norm2 = s => String(s).replace(/[\u2066-\u2069]/g, '').replace(/[−–]/g, '-');
  const Voice = {
    mode: store('basira-voice') || 'tts', live: null, onsay: null, rate: 1,
    pick() { const vs = window.speechSynthesis ? speechSynthesis.getVoices() : []; return vs.find(v => /^ar[-_]SA/i.test(v.lang)) || vs.find(v => /^ar/i.test(v.lang)) || null; },
    region() {
      if (!this.live) { const d = document.createElement('div'); d.className = 'sr-only'; d.setAttribute('aria-live', 'assertive'); d.setAttribute('role', 'status'); document.body.appendChild(d); this.live = d; }
      return this.live;
    },
    say(text, cap) {
      if (cap) cap.textContent = text;
      if (this.mode === 'off') return;
      const v = this.pick();
      if (this.mode === 'sr' || !v) { const r = this.region(); r.textContent = ''; setTimeout(() => { r.textContent = speakable(text); }, 30); return; }
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(speakable(text)); u.voice = v; u.lang = v.lang; u.rate = this.rate; speechSynthesis.speak(u);
    },
    hush() { if (window.speechSynthesis) speechSynthesis.cancel(); }
  };
  if (window.speechSynthesis) speechSynthesis.getVoices();

  /* ---------- الرسم على الشاشة مع الاستكشاف ---------- */
  function mount(host, fig, opt) {
    opt = opt || {};
    const W = opt.w || 640, H = opt.h || 460, P = opt.pad == null ? 40 : opt.pad;
    host.textContent = '';
    const svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'fig', focusable: 'false', 'aria-hidden': 'true' }, host);
    const cap = opt.caption || null;
    let stops = [], cur = -1, raf = 0, timer = 0, cursor, rate = 1, onMove = () => {}, api;
    const label = (x, y, t, c, a) => el('text', { x, y, class: 'lb ' + (c || ''), 'text-anchor': a || 'middle', direction: /[\u0600-\u06ff]/.test(t) ? 'rtl' : 'ltr' }, svg, t);

    /* دالة */
    let f, sx, sy, xr, dots = [], xNow = 0;
    if (fig.k === 'f') {
      f = figFn(fig); const [x0, x1] = fig.x, [y0, y1] = fig.y;
      sx = x => P + (x - x0) / (x1 - x0) * (W - 2 * P); sy = y => H - P - (y - y0) / (y1 - y0) * (H - 2 * P);
      const stx = niceStep(x1 - x0, 9), sty = niceStep(y1 - y0, 8), ax = Math.max(x0, Math.min(x1, 0)), ay = Math.max(y0, Math.min(y1, 0));
      const grid = el('g', { class: 'grid' }, svg);
      for (let x = Math.ceil(x0 / stx) * stx; x <= x1 + 1e-9; x += stx) {
        el('line', { x1: sx(x), x2: sx(x), y1: sy(y0), y2: sy(y1) }, grid);
        if (Math.abs(x) > 1e-9 && !opt.noTicks) label(sx(x), sy(ay) + 20, fmt(x), 'tick');
      }
      for (let y = Math.ceil(y0 / sty) * sty; y <= y1 + 1e-9; y += sty) {
        el('line', { x1: sx(x0), x2: sx(x1), y1: sy(y), y2: sy(y) }, grid);
        if (Math.abs(y) > 1e-9 && !opt.noTicks) label(sx(ax) - 8, sy(y) + 5, fmt(y), 'tick', 'end');
      }
      el('line', { class: 'axis', x1: sx(x0), x2: sx(x1), y1: sy(ay), y2: sy(ay) }, svg);
      el('line', { class: 'axis', x1: sx(ax), x2: sx(ax), y1: sy(y0), y2: sy(y1) }, svg);
      if (!opt.noTicks) { label(sx(x1) + 16, sy(ay) + 5, 'X', 'ax'); label(sx(ax), sy(y1) - 14, 'Y', 'ax'); }
      const inR = y => Number.isFinite(y) && y >= y0 - 1e-6 && y <= y1 + 1e-6;
      const N = 500; let d = '', pen = false, first = null, last = null, acc = 0, px, py;
      for (let i = 0; i <= N; i++) {
        const x = x0 + (x1 - x0) * i / N, y = f(x);
        if (!inR(y)) { pen = false; continue; }
        const X = sx(x), Y = sy(y);
        if (first == null) first = x; last = x;
        d += (pen ? 'L' : 'M') + X.toFixed(1) + ' ' + Y.toFixed(1);
        if (opt.dots) { if (pen) acc += Math.hypot(X - px, Y - py); if (!pen || acc >= opt.dots) { dots.push({ x: X, n: el('circle', { class: 'dot', cx: X, cy: Y, r: opt.dotR || 5 }, svg) }); acc = 0; } }
        pen = true; px = X; py = Y;
      }
      if (!opt.dots) el('path', { class: 'curve', d }, svg);
      if (first == null) { first = x0; last = x1; }
      xr = [first, last]; xNow = first;
      const pts = (fig.pts || []).filter(p => inR(p.y)).sort((a, b) => a.x - b.x);
      const seen = [];
      pts.forEach(p => {
        el('circle', { class: 'pt', cx: sx(p.x), cy: sy(p.y), r: opt.dots ? 10 : 7 }, svg);
        const near = seen.some(q => Math.hypot(q.x - sx(p.x), q.y - sy(p.y)) < 34);
        if (!near && !opt.noTicks) {
          const h = (x1 - x0) / 200, up = f(p.x + h) - f(p.x - h) > 0, right = sx(p.x) < 110 || (!up && sx(p.x) < W - 110); label(sx(p.x) + (right ? 13 : -13), sy(p.y) - 12, norm2(p.v), 'ptl', right ? 'start' : 'end');
          seen.push({ x: sx(p.x), y: sy(p.y) });
        }
      });
      stops = pts.map(p => ({ x: p.x, text: p.l + '، ' + p.v }));
      cursor = el('circle', { class: 'cur', r: 11, cx: -50, cy: -50 }, svg);
    }
    const tOf = y => (y - fig.y[0]) / (fig.y[1] - fig.y[0]);
    const panX = X => (X / W) * 1.7 - .85;
    function toX(x, gain) {
      xNow = x; const y = f(x), ok = Number.isFinite(y) && y >= fig.y[0] - 1e-6 && y <= fig.y[1] + 1e-6;
      cursor.setAttribute('cx', ok ? sx(x) : -50); cursor.setAttribute('cy', ok ? sy(y) : -50);
      if (Snd.v) Snd.set(Snd.freq(tOf(y || 0)), panX(sx(x)), ok ? (gain == null ? .3 : gain) : 0, y < -1e-9);
      if (dots.length) { const X = sx(x); dots.forEach(q => { const k = Math.max(0, 1 - Math.abs(q.x - X) / 46); q.n.setAttribute('r', (opt.dotR || 5) * (1 + (ok ? k * .95 : 0))); }); }
      onMove(x, y); return ok;
    }
    const coord = () => { const y = f(xNow); return Number.isFinite(y) ? point(xNow, y, fig.approx ? 1 : 2) : 'لا قيمة هنا'; };

    /* أعمدة */
    let barX, bars = [], bmax;
    if (fig.k === 'b') {
      const n = fig.items.length, lo = Math.min(0, ...fig.items.map(i => i.v)), hi = Math.max(0, ...fig.items.map(i => i.v)), st = niceStep(hi - lo || 1, 6);
      const y0 = Math.floor(lo / st) * st, y1 = Math.ceil(hi / st) * st || 1, L = P + 14; bmax = [y0, y1];
      sy = y => H - P - (y - y0) / (y1 - y0) * (H - 2 * P);
      const slot = (W - L - P / 2) / n; barX = i => L + slot * (i + .5);
      const grid = el('g', { class: 'grid' }, svg);
      for (let y = y0; y <= y1 + 1e-9; y += st) { el('line', { x1: L, x2: W - P / 2, y1: sy(y), y2: sy(y) }, grid); label(L - 8, sy(y) + 5, fmt(y), 'tick', 'end'); }
      fig.items.forEach((it, i) => {
        const y = Math.min(sy(it.v), sy(0));
        bars.push(el('rect', { class: 'bar', x: barX(i) - slot * .31, width: slot * .62, y, height: Math.max(2, Math.abs(sy(it.v) - sy(0))) }, svg));
        const nm = it.n.length > slot / 8.5 ? it.n.slice(0, Math.max(2, Math.floor(slot / 8.5) - 1)) + '…' : it.n;
        label(barX(i), H - P + 22, nm, 'cat'); label(barX(i), y - 9, it.st === 'given' ? fmt(it.v) : it.st === 'asked' ? '؟' : '', 'ptl');
        stops.push({ bar: i, text: it.n + '، ' + (it.st === 'given' ? fmt(it.v) + (fig.unit ? ' ' + fig.unit : '') : it.st === 'asked' ? 'القيمة مطلوبة' : 'القيمة غير مذكورة') });
      });
      el('line', { class: 'axis', x1: L, x2: W - P / 2, y1: sy(0), y2: sy(0) }, svg);
    }
    const barTone = i => { const v = fig.items[i].v; Snd.ping(Snd.freq((v - bmax[0]) / (bmax[1] - bmax[0])), panX(barX(i)), .42, 'triangle', .35); bars.forEach((b, k) => b.classList.toggle('on', k === i)); };

    /* مضلع أو دائرة */
    let V, trace;
    const sayPart = p => p.st === 'given' ? p.l + ' يساوي ' + p.v : p.st === 'asked' ? p.l + ' مطلوب' : p.l + ' غير مذكور';
    const mark = p => p.st === 'given' ? norm2(p.v) : p.st === 'asked' ? '؟' : '';
    if (fig.k === 'p') {
      const M = 62, xs = fig.v.map(q => q[0]), ys = fig.v.map(q => q[1]), w = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys), s = Math.min((W - 2 * M) / w, (H - 2 * M) / h);
      const ox = (W - w * s) / 2 - Math.min(...xs) * s, oy = (H + h * s) / 2 + Math.min(...ys) * s;
      V = fig.v.map(q => [ox + q[0] * s, oy - q[1] * s]); const n = V.length, cx = V.reduce((a, q) => a + q[0], 0) / n, cy = V.reduce((a, q) => a + q[1], 0) / n;
      el('polygon', { class: 'shape', points: V.map(q => q.join(',')).join(' ') }, svg);
      V.forEach((q, i) => {
        const l = Math.hypot(q[0] - cx, q[1] - cy) || 1, ux = (q[0] - cx) / l, uy = (q[1] - cy) / l;
        label(q[0] + ux * 26, q[1] + uy * 26 + 7, fig.names[i], 'vx');
        const A = fig.angles[i], r = V[(i + 1) % n], z = V[(i + n - 1) % n];
        if (A.v && norm2(A.v) === '90°') { const u = [r, z].map(e => { const L = Math.hypot(e[0] - q[0], e[1] - q[1]); return [(e[0] - q[0]) / L * 20, (e[1] - q[1]) / L * 20]; }); el('path', { class: 'arc', d: 'M' + (q[0] + u[0][0]) + ' ' + (q[1] + u[0][1]) + 'l' + u[1][0] + ' ' + u[1][1] + 'L' + (q[0] + u[1][0]) + ' ' + (q[1] + u[1][1]) }, svg); }
        else if (mark(A)) label(q[0] - ux * 50, q[1] - uy * 50 + 6, mark(A), 'ptl');
        const mx = (q[0] + r[0]) / 2, my = (q[1] + r[1]) / 2, L = Math.hypot(r[0] - q[0], r[1] - q[1]) || 1; let nx = (r[1] - q[1]) / L, ny = -(r[0] - q[0]) / L; if (nx * (mx - cx) + ny * (my - cy) < 0) { nx = -nx; ny = -ny; }
        if (mark(fig.sides[i])) label(mx + nx * 30, my + ny * 24 + 6, mark(fig.sides[i]), 'ptl');
        stops.push({ at: q, e: i, text: 'الرأس ' + fig.names[i] + '. ' + sayPart(A) }, { at: [mx, my], e: i, side: true, text: 'الضلع ' + fig.names[i] + fig.names[(i + 1) % n] + '. ' + sayPart(fig.sides[i]) });
      });
      trace = t => { const u = (t * n) % n, i = Math.floor(u), k = u - i, a = V[i], b = V[(i + 1) % n]; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, i]; };
    }
    if (fig.k === 'c') {
      const R = Math.min(W, H) / 2 - 50, c = [W / 2, H / 2], [r, d] = fig.parts;
      el('circle', { class: 'shape', cx: c[0], cy: c[1], r: R }, svg); el('circle', { class: 'pt', cx: c[0], cy: c[1], r: 6 }, svg);
      label(c[0], c[1] + 28, fig.name, 'vx');
      if (d.st !== 'off') { el('line', { class: 'shape', x1: c[0] - R, x2: c[0] + R, y1: c[1], y2: c[1] }, svg); label(c[0] - R / 2, c[1] - 12, mark(d), 'ptl'); }
      if (r.st !== 'off') { if (d.st === 'off') el('line', { class: 'shape', x1: c[0], x2: c[0] + R, y1: c[1], y2: c[1] }, svg); label(c[0] + R / 2, c[1] - 12, mark(r), 'ptl'); }
      stops.push({ at: c, text: 'المركز ' + fig.name }, { at: [c[0] + R / 2, c[1]], text: sayPart(r) }, { at: [c[0], c[1] - R], text: 'محيط الدائرة. ' + sayPart(d) });
      trace = t => { const a = Math.PI / 2 - t * 2 * Math.PI; return [c[0] + Math.cos(a) * R, c[1] - Math.sin(a) * R, 0]; };
    }
    if (trace) cursor = el('circle', { class: 'cur', r: 11, cx: -50, cy: -50 }, svg);
    const toP = (q, gain) => { cursor.setAttribute('cx', q[0]); cursor.setAttribute('cy', q[1]); if (Snd.v) Snd.set(Snd.freq(1 - q[1] / H), panX(q[0]), gain == null ? .3 : gain, false); };

    /* تشغيل */
    let playing = false;
    function setPlaying(v) { if (playing === v) return; playing = v; if (opt.onplay) opt.onplay(v); }
    function stop() { cancelAnimationFrame(raf); clearTimeout(timer); Snd.stop(); Voice.hush(); setPlaying(false); }
    function play() {
      if (playing) { stop(); return; }
      stop(); if (!Snd.init()) return; setPlaying(true);
      if (fig.k === 'b') {
        let i = 0; const go = () => { if (i >= bars.length) { setPlaying(false); return; } barTone(i++); timer = setTimeout(go, 480 / rate); }; go(); return;
      }
      const dur = (opt.dur || 4200) / rate; let t0 = 0, prev = null; Snd.start();
      const step = now => {
        if (!t0) t0 = now; const t = Math.min(1, (now - t0) / dur);
        if (fig.k === 'f') {
          const x = xr[0] + (xr[1] - xr[0]) * t; toX(x);
          if (prev != null) {
            if (prev < 0 && x >= 0) Snd.ping(1400, panX(sx(0)), .07, 'square', .12);
            stops.forEach(s => { if (prev < s.x && x >= s.x) { Snd.ping(1760, panX(sx(s.x)), .35, 'sine', .3); if (cap) cap.textContent = s.text; } });
          }
          prev = x;
        } else { const q = trace(t === 1 ? .99999 : t); toP(q); if (prev != null && q[2] !== prev) Snd.ping(1760, panX(q[0]), .3, 'sine', .3); prev = q[2]; }
        if (t < 1) raf = requestAnimationFrame(step); else { Snd.stop(); setPlaying(false); }
      };
      raf = requestAnimationFrame(step);
    }
    function go(i) {
      if (!stops.length) { Voice.say('لا نقاط بارزة مذكورة في هذا الرسم', cap); return; }
      stop(); cur = (i + stops.length) % stops.length; const s = stops[cur]; Snd.init();
      if (s.bar != null) barTone(s.bar);
      else if (fig.k === 'f') { toX(s.x); Snd.ping(Snd.freq(tOf(f(s.x))), panX(sx(s.x)), .4, 'triangle', .35); }
      else { toP(s.at); Snd.ping(Snd.freq(1 - s.at[1] / H), panX(s.at[0]), .4, 'triangle', .35); }
      Voice.say(s.text, cap);
    }
    function nudge(dirn) {
      if (fig.k !== 'f') return go(cur + (cur < 0 && dirn < 0 ? 0 : dirn));
      stop(); const st = niceStep(fig.x[1] - fig.x[0], 24);
      let x = round((dirn > 0 ? Math.floor(xNow / st + 1e-6) + 1 : Math.ceil(xNow / st - 1e-6) - 1) * st, 6); x = Math.max(xr[0], Math.min(xr[1], x));
      const crossed = stops.find(s => (s.x - xNow) * (s.x - x) < -1e-12); if (crossed) x = crossed.x;
      const ok = toX(x), hit = stops.find(s => Math.abs(s.x - x) < 1e-3);
      if (ok) Snd.ping(Snd.freq(tOf(f(x))), panX(sx(x)), .28, f(x) < 0 ? 'square' : 'triangle', f(x) < 0 ? .12 : .35);
      Voice.say(hit ? hit.text : coord(), cap);
    }

    /* اللمس والفأرة */
    let down = false, lastSay = null, lastBuzz = 0;
    const loc = e => { const r = svg.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; };
    const buzz = () => { const n = Date.now(); if (navigator.vibrate && n - lastBuzz > 70) { lastBuzz = n; try { navigator.vibrate(18); } catch (e) {} } };
    function touch(e) {
      const q = loc(e);
      if (fig.k === 'f') {
        const x = Math.max(xr[0], Math.min(xr[1], fig.x[0] + (q[0] - P) / (W - 2 * P) * (fig.x[1] - fig.x[0]))), y = f(x), on = Number.isFinite(y) && Math.abs(sy(y) - q[1]) < 30;
        toX(x, on ? .36 : .1); if (on) buzz();
        const s = stops.find(s => Math.abs(sx(s.x) - q[0]) < 13);
        if (s && on) { if (lastSay !== s) { lastSay = s; Snd.ping(1760, 0, .3, 'sine', .3); Voice.say(s.text, cap); } } else if (!s) { lastSay = null; if (cap && !opt.quietCap) cap.textContent = coord(); }
      } else if (fig.k === 'b') {
        let i = 0; bars.forEach((b, k) => { if (Math.abs(barX(k) - q[0]) < Math.abs(barX(i) - q[0])) i = k; });
        if (lastSay !== i) { lastSay = i; cur = i; barTone(i); buzz(); Voice.say(stops[i].text, cap); }
      } else {
        let best = null, bd = 1e9; for (let i = 0; i < 360; i++) { const p = trace(i / 360), dd = Math.hypot(p[0] - q[0], p[1] - q[1]); if (dd < bd) { bd = dd; best = p; } }
        const on = bd < 26; if (on) { toP(best, .34); buzz(); } else { cursor.setAttribute('cx', q[0]); cursor.setAttribute('cy', q[1]); Snd.set(120, 0, .03, false); }
        let s = null, sd = 34; stops.forEach(z => { const dd = Math.hypot(z.at[0] - q[0], z.at[1] - q[1]); if (dd < sd) { sd = dd; s = z; } });
        if (s && lastSay !== s) { lastSay = s; cur = stops.indexOf(s); Voice.say(s.text, cap); } else if (!s) lastSay = null;
      }
    }
    host.style.touchAction = opt.scrollable ? 'pan-y' : 'none';
    host.onpointerdown = e => { if (e.button) return; stop(); down = true; lastSay = null; Snd.init(); if (fig.k !== 'b') Snd.start(); try { host.setPointerCapture(e.pointerId); } catch (x) {} touch(e); };
    host.onpointermove = e => { if (down) touch(e); };
    host.onpointerup = () => { if (!down) return; down = false; Snd.stop(); if (fig.k === 'f' && !lastSay) Voice.say(coord(), cap); };
    host.onpointercancel = () => { down = false; Snd.stop(); };
    host.onkeydown = e => {
      const k = e.key; if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (k === 'ArrowRight') nudge(1); else if (k === 'ArrowLeft') nudge(-1);
      else if (k === 'ArrowUp' || k === 'PageDown') go(cur + 1); else if (k === 'ArrowDown' || k === 'PageUp') go(cur < 0 ? -1 : cur - 1);
      else if (k === 'Home') go(0); else if (k === 'End') go(-1);
      else if (k === ' ' || k === 'Enter') play(); else if (k === 'Escape') stop(); else return;
      e.preventDefault();
    };
    api = { play, stop, next: () => go(cur + 1), prev: () => go(cur < 0 ? -1 : cur - 1), right: () => nudge(1), left: () => nudge(-1), rate: r => { rate = r; }, rest: x => toX(x, 0), stops, svg };
    return api;
  }

  /* ---------- برايل عربي (الدرجة الأولى) ----------
     أرقام النقاط مطابقة لجدول ar-ar-g1 في مكتبة liblouis. */
  const BR = { 'ء': '3', 'آ': '345', 'أ': '34', 'ؤ': '1256', 'إ': '46', 'ئ': '13456', 'ا': '1', 'ب': '12', 'ة': '16', 'ت': '2345', 'ث': '1456', 'ج': '245', 'ح': '156', 'خ': '1346', 'د': '145', 'ذ': '2346', 'ر': '1235', 'ز': '1356', 'س': '234', 'ش': '146', 'ص': '12346', 'ض': '1246', 'ط': '23456', 'ظ': '123456', 'ع': '12356', 'غ': '126', 'ف': '124', 'ق': '12345', 'ك': '13', 'ل': '123', 'م': '134', 'ن': '1345', 'ه': '125', 'و': '2456', 'ى': '135', 'ي': '24',
    'a': '1', 'b': '12', 'c': '14', 'd': '145', 'e': '15', 'f': '124', 'g': '1245', 'h': '125', 'i': '24', 'j': '245', 'k': '13', 'l': '123', 'm': '134', 'n': '1345', 'o': '135', 'p': '1234', 'q': '12345', 'r': '1235', 's': '234', 't': '2345', 'u': '136', 'v': '1236', 'w': '2456', 'x': '1346', 'y': '13456', 'z': '1356',
    '،': '5', '؛': '56', '؟': '236', '.': '256', ':': '25', '-': '36', '(': '236', ')': '356', '/': '34', '+': '56-235', '=': '56-2356', '*': '56-35', '^': '346', '°': '356', ',': '5' };
  const DIG = { 1: '1', 2: '12', 3: '14', 4: '145', 5: '15', 6: '124', 7: '1245', 8: '125', 9: '24', 0: '245' };
  function braille(text) {
    const s = toLatinDigits(norm2(text)).toLowerCase().replace(/²/g, '^2').replace(/³/g, '^3').replace(/[\u0640\u064b-\u0652]/g, '').replace(/\s+/g, ' ').trim(), out = [];
    let num = false;
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (/\d/.test(c)) { if (!num) out.push('3456'); num = true; out.push(DIG[c]); continue; }
      if (num && c === '.' && /\d/.test(s[i + 1] || '')) { out.push('256'); continue; }
      num = false;
      if (c === ' ') { out.push(''); continue; }
      if (c === 'ل' && s[i + 1] === 'ا') { out.push('1236'); i++; continue; }
      if (BR[c]) BR[c].split('-').forEach(d => out.push(d));
    }
    return out;
  }
  const CELL = 6, LINE = 10, GAP = 2.5, DOT = .8; /* بالمليمتر */
  const brW = cells => cells.length * CELL - (CELL - GAP);
  function putBraille(g, cells, x, y, anchor) {
    const w = brW(cells); x -= anchor === 'middle' ? w / 2 : anchor === 'end' ? w : 0;
    el('rect', { x: x - 2, y: y - 2, width: w + 4, height: 2 * GAP + 4, fill: '#fff' }, g);
    cells.forEach((c, i) => { for (const d of c) { const n = +d - 1; el('circle', { cx: round(x + i * CELL + (n > 2 ? GAP : 0), 2), cy: round(y + (n % 3) * GAP, 2), r: DOT }, g); } });
  }
  function wrapBraille(text, max) {
    const lines = []; let line = [];
    text.split(' ').forEach(w => { const c = braille(w); if (!c.length) return; if (line.length && line.length + 1 + c.length > max) { lines.push(line); line = []; } if (line.length) line.push(''); line = line.concat(c); });
    if (line.length) lines.push(line); return lines;
  }

  /* ---------- التصدير اللمسي SVG بمقاس A4 ---------- */
  function tactile(fig, title) {
    const W = 210, H = 297, M = 15, max = Math.floor((W - 2 * M) / CELL);
    const svg = el('svg', { xmlns: NS, width: W + 'mm', height: H + 'mm', viewBox: '0 0 ' + W + ' ' + H });
    el('title', {}, svg, 'رسم لمسي: ' + title);
    el('rect', { width: W, height: H, fill: '#fff' }, svg);
    const G = el('g', { fill: '#000', stroke: 'none' }, svg);
    const line = (x1, y1, x2, y2, w, dash) => el('line', Object.assign({ x1: round(x1), y1: round(y1), x2: round(x2), y2: round(y2), stroke: '#000', 'stroke-width': w, 'stroke-linecap': 'round' }, dash ? { 'stroke-dasharray': dash } : {}), G);
    let y = M; const warn = [];
    const tl = wrapBraille(title || 'رسم', max); tl.slice(0, 3).forEach(l => { putBraille(G, l, M, y); y += LINE; }); if (tl.length > 3) warn.push('العنوان أطول من ثلاثة أسطر برايل فاختُصر في الورقة اللمسية.');
    /* مفتاح الرسم */
    const key = [];
    if (fig.k === 'f') { if (fig.eq) key.push(fig.eq); (fig.pts || []).forEach(p => key.push(p.l + ' ' + norm2(p.v).replace(', ', ','))); }
    let numbered = false;
    if (fig.k === 'b') { const slot = (W - 2 * M - 22) / fig.items.length; numbered = fig.items.some(i => brW(braille(i.n)) > slot - 4); fig.items.forEach((it, i) => key.push((numbered ? (i + 1) + ' : ' : '') + it.n + ' ' + (it.st === 'given' ? fmt(it.v) + ' ' + fig.unit : '؟'))); }
    let kl = [].concat(...key.map(k => wrapBraille(k, max)));
    if (H - y - M - kl.length * LINE - 12 < 120) { warn.push('مفتاح الرسم لا يتسع في الورقة. اطبع الوصف بورقة برايل مستقلة.'); kl = []; }
    const top = y + 6, bot = H - M - (kl.length ? kl.length * LINE + 6 : 0);
    kl.forEach((l, i) => putBraille(G, l, M, bot + 6 + i * LINE));
    if (fig.k === 'f') {
      const f = figFn(fig), [x0, x1] = fig.x, [y0, y1] = fig.y, L = M + 6, R = W - M - 6, T = top + 6, B = Math.min(bot - 12, T + 190);
      const sx = x => L + (x - x0) / (x1 - x0) * (R - L), sy = v => B - (v - y0) / (y1 - y0) * (B - T), ax = Math.max(x0, Math.min(x1, 0)), ay = Math.max(y0, Math.min(y1, 0));
      line(L, sy(ay), R, sy(ay), .8); line(sx(ax), T, sx(ax), B, .8);
      const lx = niceStep(x1 - x0, (R - L) / 26), ly = niceStep(y1 - y0, (B - T) / 20), labels = [];
      for (let x = Math.ceil(x0 / lx) * lx; x <= x1 + 1e-9; x += lx) if (Math.abs(x) > 1e-9) { line(sx(x), sy(ay) - 2.5, sx(x), sy(ay) + 2.5, .8); labels.push([fmt(x), sx(x), sy(ay) + 5.5, 'middle']); }
      for (let v = Math.ceil(y0 / ly) * ly; v <= y1 + 1e-9; v += ly) if (Math.abs(v) > 1e-9) { line(sx(ax) - 2.5, sy(v), sx(ax) + 2.5, sy(v), .8); labels.push([fmt(v), sx(ax) - 6, sy(v) - GAP, 'end']); }
      /* التسمية التي تلامس المنحنى تُنقل إلى الجهة الأخرى من المحور، أو تُحذف */
      const smp = []; for (let i = 0; i <= 400; i++) { const x = x0 + (x1 - x0) * i / 400, v = f(x); if (Number.isFinite(v) && v >= y0 && v <= y1) smp.push([sx(x), sy(v)]); }
      const clear = (cells, X, Y, a) => { const w = brW(cells), l = X - (a === 'middle' ? w / 2 : a === 'end' ? w : 0); return l > 4 && l + w < W - 4 && !smp.some(q => q[0] > l - 4 && q[0] < l + w + 4 && q[1] > Y - 4 && q[1] < Y + 9); };
      let dropped = 0;
      labels.forEach(([t, X, Y, a]) => { const c = braille(t), alt = a === 'middle' ? [X, sy(ay) - 5.5 - 2 * GAP, a] : [sx(ax) + 6, Y, 'start']; if (clear(c, X, Y, a)) putBraille(G, c, X, Y, a); else if (clear(c, ...alt)) putBraille(G, c, ...alt); else dropped++; });
      if (dropped) warn.push('حُذف ' + dropped + ' من أرقام المحاور لأنها تلامس المنحنى. علامات التدريج باقية.');
      let d = '', pen = false; for (let i = 0; i <= 400; i++) { const x = x0 + (x1 - x0) * i / 400, v = f(x); if (!(Number.isFinite(v) && v >= y0 - 1e-6 && v <= y1 + 1e-6)) { pen = false; continue; } d += (pen ? 'L' : 'M') + round(sx(x)) + ' ' + round(sy(v)); pen = true; }
      el('path', { d, fill: 'none', stroke: '#000', 'stroke-width': 1.8, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, G);
      (fig.pts || []).forEach(p => { if (p.y < y0 || p.y > y1) return; el('circle', { cx: round(sx(p.x)), cy: round(sy(p.y)), r: 4.2, fill: '#fff' }, G); el('circle', { cx: round(sx(p.x)), cy: round(sy(p.y)), r: 2.6 }, G); });
    } else if (fig.k === 'b') {
      const vs = fig.items.map(i => i.v), lo = Math.min(0, ...vs), hi = Math.max(0, ...vs), L = M + 22, R = W - M, T = top + 4, B = Math.min(bot - 14, T + 180), st = niceStep(hi - lo || 1, (B - T) / 24);
      const y0 = Math.floor(lo / st) * st, y1 = Math.ceil(hi / st) * st || 1, sy = v => B - (v - y0) / (y1 - y0) * (B - T), slot = (R - L) / fig.items.length;
      line(L, T, L, B, .8); line(L, sy(0), R, sy(0), .8);
      const defs = el('defs', {}, svg), pat = el('pattern', { id: 'h', width: 4, height: 4, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, defs); el('rect', { width: 1, height: 4, fill: '#000' }, pat);
      for (let v = y0; v <= y1 + 1e-9; v += st) { line(L - 2.5, sy(v), L, sy(v), .8); putBraille(G, braille(fmt(v)), L - 5, sy(v) - GAP, 'end'); }
      fig.items.forEach((it, i) => {
        const X = L + slot * i + slot * .22, w = slot * .56, a = sy(it.v), b = sy(0);
        el('rect', { x: round(X), y: round(Math.min(a, b)), width: round(w), height: round(Math.max(.5, Math.abs(a - b))), fill: 'url(#h)', stroke: '#000', 'stroke-width': 1.5 }, G);
        putBraille(G, braille(numbered ? String(i + 1) : it.n), X + w / 2, B + 5, 'middle');
      });
    } else {
      const cx = W / 2, cy = (top + bot) / 2, out = { fill: 'none', stroke: '#000', 'stroke-width': 1.8, 'stroke-linejoin': 'round' }, t = p => p.st === 'given' ? p.v : p.st === 'asked' ? '؟' : '';
      if (fig.k === 'c') {
        const R = 66, [r, d] = fig.parts; el('circle', Object.assign({ cx, cy, r: R }, out), G);
        if (d.st !== 'off') { line(cx - R, cy, cx + R, cy, 1, '4 3'); putBraille(G, braille(t(d)), cx - R / 2, cy - 11, 'middle'); }
        if (r.st !== 'off') { if (d.st === 'off') line(cx, cy, cx + R, cy, 1, '4 3'); putBraille(G, braille(t(r)), cx + R / 2, cy - 11, 'middle'); }
        el('circle', { cx, cy, r: 2.4 }, G); putBraille(G, braille(fig.name), cx, cy + 7, 'middle');
      } else {
        const xs = fig.v.map(q => q[0]), ys = fig.v.map(q => q[1]), w = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys), s = Math.min(128 / w, (bot - top - 56) / h, 150 / h);
        const V = fig.v.map(q => [cx + (q[0] - Math.min(...xs) - w / 2) * s, cy - (q[1] - Math.min(...ys) - h / 2) * s]), n = V.length, mx = V.reduce((a, q) => a + q[0], 0) / n, my = V.reduce((a, q) => a + q[1], 0) / n;
        el('polygon', Object.assign({ points: V.map(q => q.map(z => round(z)).join(',')).join(' ') }, out), G);
        V.forEach((q, i) => {
          const l = Math.hypot(q[0] - mx, q[1] - my), ux = (q[0] - mx) / l, uy = (q[1] - my) / l; putBraille(G, braille(fig.names[i]), q[0] + ux * 11, q[1] + uy * 11 - GAP, 'middle');
          const A = fig.angles[i], r = V[(i + 1) % n], z = V[(i + n - 1) % n];
          if (A.v && norm2(A.v) === '90°') { const u = [r, z].map(e => { const L = Math.hypot(e[0] - q[0], e[1] - q[1]); return [(e[0] - q[0]) / L * 9, (e[1] - q[1]) / L * 9]; }); line(q[0] + u[0][0], q[1] + u[0][1], q[0] + u[0][0] + u[1][0], q[1] + u[0][1] + u[1][1], .8); line(q[0] + u[1][0], q[1] + u[1][1], q[0] + u[0][0] + u[1][0], q[1] + u[0][1] + u[1][1], .8); }
          else if (t(A)) putBraille(G, braille(t(A)), q[0] - ux * 26, q[1] - uy * 26 - GAP, 'middle');
          const px = (q[0] + r[0]) / 2, py = (q[1] + r[1]) / 2, L = Math.hypot(r[0] - q[0], r[1] - q[1]); let nx = (r[1] - q[1]) / L, ny = -(r[0] - q[0]) / L; if (nx * (px - mx) + ny * (py - my) < 0) { nx = -nx; ny = -ny; }
          const c = t(fig.sides[i]) ? braille(t(fig.sides[i])) : null; if (c) { const hw = brW(c) / 2, off = 5 + Math.abs(nx) * hw + Math.abs(ny) * GAP; putBraille(G, c, px + nx * off, py + ny * off - GAP, 'middle'); }
        });
      }
    }
    return { svg, warn };
  }

  /* ---------- رابط الطالب ---------- */
  const enc = o => btoa(Array.from(new TextEncoder().encode(JSON.stringify(o)), b => String.fromCharCode(b)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const dec = s => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))));
  function canon(a) { const s = norm(a).replace(/سالب\s*/g, '-').replace(/-\s+(?=\d)/g, '-'), n = s.match(/-?\d+(\.\d+)?/g); return n ? n.map(Number).join('|') : s.replace(/[^\u0600-\u06ffa-z]/g, ''); }
  function hash(str) { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < str.length; i++) { const c = str.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909); return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36); }

  /* ---------- إعدادات العرض المشتركة ---------- */
  function display() {
    const root = document.documentElement, T = { brand: 'ألوان بصيرة', dark: 'أصفر على أسود', light: 'أسود على أبيض' };
    const apply = () => { root.dataset.theme = store('basira-theme') || 'brand'; root.style.fontSize = (store('basira-size') || 100) + '%'; };
    apply();
    document.querySelectorAll('[data-display]').forEach(h => {
      const mk = (lab, opts, key, def) => {
        const l = document.createElement('label'), s = document.createElement('select'); l.append(lab, s);
        Object.entries(opts).forEach(([v, t]) => s.add(new Option(t, v))); s.value = store(key) || def;
        s.onchange = () => { store(key, s.value); if (key === 'basira-theme') root.dataset.theme = s.value; else root.style.fontSize = s.value + '%'; }; h.append(l);
      };
      mk('التباين', T, 'basira-theme', 'brand'); mk('حجم النص', { 100: 'عادي', 125: 'كبير', 150: 'أكبر', 200: 'الأكبر' }, 'basira-size', '100');
    });
  }

  window.Basira = { build, describe, check, mount, tactile, parseExpr, prettyExpr, interp, braille, Snd, Voice, SKILLS, enc, dec, canon, hash, display, fmt, round, toLatinDigits, norm, store, speakable, plain: norm2 };
})();
