(function () {
  'use strict';
  const B = window.Basira, $ = id => document.getElementById(id);
  B.display();
  const P = (x, y, l) => ({ x, y, l, v: '\u2066(' + x + ', ' + y + ')\u2069' });
  const X = 'التقاطع مع محور X', Y = 'التقاطع مع محور Y';
  const curves = [
    { k: 'f', expr: 'x+4', x: [-9, 7], y: [-4, 9], pts: [P(-4, 0, X), P(0, 4, Y)] },
    { k: 'f', expr: '0.5*x^2-2', x: [-8, 8], y: [-5, 8], pts: [P(-2, 0, X), P(0, -2, 'أسفل المنحنى'), P(2, 0, X)] },
    { k: 'f', expr: '4*sin(x*pi/4)+2', x: [-8, 8], y: [-4, 9], pts: [P(-6, 6, 'أعلى المنحنى'), P(-2, -2, 'أسفل المنحنى'), P(0, 2, Y), P(2, 6, 'أعلى المنحنى'), P(6, -2, 'أسفل المنحنى')] }
  ];
  let ctl;
  function show(i) {
    if (ctl) ctl.stop();
    ctl = B.mount($('hero'), curves[i], { w: 720, h: 585, pad: 8, dots: 19, dotR: 5.5, noTicks: true, scrollable: true, caption: $('cap'), dur: 4500, onplay: p => { $('play').textContent = p ? 'أوقف الصوت' : 'اسمع الرسم'; } });
    ctl.rest(i === 0 ? 0 : i === 1 ? 2 : 2);
    document.querySelectorAll('[data-c]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.c === i)));
  }
  show(0);
  $('play').onclick = () => ctl.play();
  document.querySelectorAll('[data-c]').forEach(b => { b.onclick = () => { show(+b.dataset.c); ctl.play(); }; });

  /* الصيغ الثلاث لمنحنى واحد */
  const fig = { k: 'f', expr: 'x^2-4', x: [-3.5, 3.5], y: [-5, 6], pts: [] }, f = x => x * x - 4, NS = 'http://www.w3.org/2000/svg';
  const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 400 300'); s.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 19; i++) {
    const x = -3.05 + 6.1 * i / 18, t = (f(x) + 5) / 10.6, n = Math.max(1, Math.round(t * 13));
    for (let k = 0; k < n; k++) { const c = document.createElementNS(NS, 'circle'); c.setAttribute('cx', 38 + i * 18); c.setAttribute('cy', 266 - k * 18); c.setAttribute('r', k === n - 1 ? 6.5 : 3); c.setAttribute('fill', k === n - 1 ? '#ffc53d' : '#5d7097'); s.appendChild(c); }
  }
  $('f1').appendChild(s);
  const t = B.tactile(Object.assign({}, fig), 'y').svg; t.setAttribute('viewBox', '-27 26 264 198'); t.removeAttribute('width'); t.removeAttribute('height'); t.setAttribute('aria-hidden', 'true'); $('f2').appendChild(t);
  const box = document.createElement('div'); box.style.pointerEvents = 'none'; box.style.width = '100%'; box.style.height = '100%'; $('f3').appendChild(box);
  B.mount(box, Object.assign({}, fig), { w: 400, h: 300, pad: 14, noTicks: true });
})();
