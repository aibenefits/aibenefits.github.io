/* Evidence summary: the graphic beside the introduction on the evidence page. It is drawn from
   window.EVIDENCE_ARTICLES, so it updates whenever the evidence data file is rebuilt. It is hidden
   on narrow screens by style.css. */
(function () {
  'use strict';
  var A = window.EVIDENCE_ARTICLES || [];
  var TYPES = ['Impact', 'Adoption', 'Capability'];
  var COL = { Impact: '#0b3e6e', Adoption: '#8a4a91', Capability: '#9cf2f2' };
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function count(fn) { var m = {}; A.forEach(function (a) { [].concat(fn(a)).forEach(function (k) { m[k] = (m[k] || 0) + 1; }); }); return m; }
  function head(title, sub) { var h = el('div', 'es-head'); h.appendChild(el('h2', 'es-title', title)); h.appendChild(el('p', 'es-sub', sub)); return h; }

  function C_tiles(box) {
    var dev = count(function (a) { return a.developer; }), ag = count(function (a) { return a.aggregation; });
    var yr = count(function (a) { return a.year == null ? 'Undated' : String(a.year); });
    box.appendChild(head('The evidence at a glance', A.length + ' sources collected by the AI Benefits Index team.'));
    var grid = el('div', 'es-tiles');
    function tile(title) { var t = el('div', 'es-tile'); t.appendChild(el('h3', 'es-tile-title', title)); grid.appendChild(t); return t; }
    var t0 = tile('Sources'); t0.appendChild(el('p', 'es-big', String(A.length))); t0.appendChild(el('p', 'es-note', (ag['Synthesis'] || 0) + ' combine several studies; ' + (ag['Single Study'] || 0) + ' are single studies.'));
    var SVGNS = 'http://www.w3.org/2000/svg';
    function pie(t, parts, label) {
      var total = parts.reduce(function (s, p) { return s + p.n; }, 0); if (!total) return;
      var wrap = el('div', 'es-pie');
      var svg = document.createElementNS(SVGNS, 'svg'); svg.setAttribute('viewBox', '-1.05 -1.05 2.1 2.1'); svg.setAttribute('class', 'es-pie-svg');
      svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', label + ': ' + parts.map(function (p) { return p.label + ' ' + p.n; }).join(', ') + ', of ' + total + ' sources.');
      var a0 = -Math.PI / 2;
      parts.forEach(function (p) {
        if (!p.n) return;
        var a1 = a0 + p.n / total * 2 * Math.PI, path = document.createElementNS(SVGNS, 'path');
        if (p.n === total) { path = document.createElementNS(SVGNS, 'circle'); path.setAttribute('r', '1'); }
        else path.setAttribute('d', 'M0 0L' + Math.cos(a0).toFixed(4) + ' ' + Math.sin(a0).toFixed(4) + 'A1 1 0 ' + (a1 - a0 > Math.PI ? 1 : 0) + ' 1 ' + Math.cos(a1).toFixed(4) + ' ' + Math.sin(a1).toFixed(4) + 'Z');
        path.setAttribute('fill', p.color); path.setAttribute('stroke', '#ffffff'); path.setAttribute('stroke-width', '0.035'); path.setAttribute('stroke-linejoin', 'round');
        svg.appendChild(path); a0 = a1;
      });
      var ring = document.createElementNS(SVGNS, 'circle'); ring.setAttribute('r', '1'); ring.setAttribute('fill', 'none'); ring.setAttribute('stroke', '#0b3e6e'); ring.setAttribute('stroke-width', '0.03'); svg.appendChild(ring);
      wrap.appendChild(svg);
      var lg = el('ul', 'es-pie-legend'); lg.setAttribute('role', 'list'); lg.setAttribute('aria-hidden', 'true');
      parts.forEach(function (p) { var li = el('li'); var sw = el('span', 'es-swatch'); sw.style.background = p.color; li.appendChild(sw); li.appendChild(el('span', 'es-pie-label', p.label)); li.appendChild(el('span', 'es-hnum', String(p.n))); lg.appendChild(li); });
      wrap.appendChild(lg); t.appendChild(wrap);
    }
    var only = count(function (a) { return a.evidenceTypes.length === 1 ? a.evidenceTypes[0] : 'More than one type'; });
    var t1 = tile('Type of evidence');
    pie(t1, TYPES.map(function (x) { return { label: x, n: only[x] || 0, color: COL[x] }; }).concat([{ label: 'More than one type', n: only['More than one type'] || 0, color: '#c9d3dc' }]), 'Type of evidence');
    var t2 = tile('Who was involved');
    pie(t2, [{ label: 'Independent', n: dev['Independent'] || 0, color: '#0b3e6e' }, { label: 'Developer Involved', n: dev['Developer Involved'] || 0, color: '#8a4a91' }], 'Who was involved');
    var t3 = tile('Year of the source'); var yrs = Object.keys(yr).filter(function (y) { return y !== 'Undated'; }).sort(); var mx = Math.max.apply(null, yrs.map(function (k) { return yr[k]; }));
    var cols = el('div', 'es-cols'); cols.setAttribute('role', 'img'); cols.setAttribute('aria-label', 'Sources by year: ' + yrs.map(function (y) { return y + ': ' + yr[y]; }).join(', '));
    yrs.forEach(function (y) { var c = el('div', 'es-col'); c.appendChild(el('span', 'es-colnum', String(yr[y]))); var b = el('span', 'es-colbar'); b.style.height = (yr[y] / mx * 100) + 'px'; c.appendChild(b); c.appendChild(el('span', 'es-collabel', y)); cols.appendChild(c); });
    t3.appendChild(cols);
    if (yr['Undated']) t3.appendChild(el('p', 'es-note es-note-year', yr['Undated'] + ' sources have no date.'));
    box.appendChild(grid);
  }

  var box = el('div', 'es-box');
  C_tiles(box);
  var h = box.querySelector('.es-title'); if (h) h.id = 'es-title-h';
  box.setAttribute('role', 'group'); box.setAttribute('aria-labelledby', 'es-title-h');
  var cont = document.querySelector('.page-head > .container');
  var grid = el('div', 'es-grid'), text = el('div', 'es-text');
  while (cont.firstChild) text.appendChild(cont.firstChild);
  grid.appendChild(text); var side = el('div', 'es-side'); side.appendChild(box); grid.appendChild(side); cont.appendChild(grid);
})();
