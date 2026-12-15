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
    var ev = count(function (a) { return a.evidenceTypes; }), dev = count(function (a) { return a.developer; }), ag = count(function (a) { return a.aggregation; });
    var yr = count(function (a) { return a.year == null ? 'Undated' : String(a.year); });
    box.appendChild(head('The evidence at a glance', A.length + ' sources collected by the AI Benefits Index team.'));
    var grid = el('div', 'es-tiles');
    function tile(title) { var t = el('div', 'es-tile'); t.appendChild(el('h3', 'es-tile-title', title)); grid.appendChild(t); return t; }
    var t0 = tile('Sources'); t0.appendChild(el('p', 'es-big', String(A.length))); t0.appendChild(el('p', 'es-note', (ag['Synthesis'] || 0) + ' combine several studies; ' + (ag['Single Study'] || 0) + ' are single studies.'));
    function hbars(t, obj, keys, colors) { var mx = Math.max.apply(null, keys.map(function (k) { return obj[k] || 0; })); keys.forEach(function (k, i) { var r = el('div', 'es-hrow'); r.appendChild(el('span', 'es-hlabel', k)); var b = el('span', 'es-hbar'); var f = el('span', 'es-hfill'); f.style.width = ((obj[k] || 0) / mx * 100) + '%'; f.style.background = colors[i]; b.appendChild(f); r.appendChild(b); r.appendChild(el('span', 'es-hnum', String(obj[k] || 0))); t.appendChild(r); }); }
    var t1 = tile('Type of evidence'); hbars(t1, ev, TYPES, TYPES.map(function (x) { return COL[x]; }));
    var t2 = tile('Who was involved'); hbars(t2, dev, ['Independent', 'Developer Involved'], ['#0b3e6e', '#8a4a91']);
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
