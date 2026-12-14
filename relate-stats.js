/* Statistics for the relationship mode of the data explorer.
   No page dependencies: attaches to window.RelateStats in a browser and to module.exports in Node.

   Contents
     ranks, pearson, spearman      rank correlation with average ranks for ties
     crossTab, cramersV            strength of association for a cross-tabulation
     mean, share                   averages and percentages with 95 percent intervals
     strengthLabel                 words for the size of a statistic */
(function (root) {
  'use strict';

  var Z = 1.96;

  /* ---------------- Ranks and correlation ---------------- */

  /* Ranks from 1 to n. Tied values share the average of the ranks they cover. */
  function ranks(values) {
    var n = values.length;
    var order = new Array(n);
    var out = new Array(n);
    var i;
    for (i = 0; i < n; i += 1) order[i] = i;
    order.sort(function (a, b) {
      return values[a] - values[b];
    });
    i = 0;
    while (i < n) {
      var j = i;
      while (j + 1 < n && values[order[j + 1]] === values[order[i]]) j += 1;
      var rank = (i + j) / 2 + 1;
      for (var k = i; k <= j; k += 1) out[order[k]] = rank;
      i = j + 1;
    }
    return out;
  }

  /* Product-moment correlation. Returns null when either list has no variation. */
  function pearson(a, b) {
    var n = a.length;
    if (n < 2 || b.length !== n) return null;
    var ma = 0;
    var mb = 0;
    var i;
    for (i = 0; i < n; i += 1) {
      ma += a[i];
      mb += b[i];
    }
    ma /= n;
    mb /= n;
    var saa = 0;
    var sbb = 0;
    var sab = 0;
    for (i = 0; i < n; i += 1) {
      var da = a[i] - ma;
      var db = b[i] - mb;
      saa += da * da;
      sbb += db * db;
      sab += da * db;
    }
    if (!(saa > 0) || !(sbb > 0)) return null;
    return sab / Math.sqrt(saa * sbb);
  }

  /* Spearman rank correlation with a 95 percent interval from the Fisher transformation,
     using the standard error sqrt(1.06 / (n - 3)). */
  function spearman(x, y) {
    var n = x.length;
    var rho = n >= 2 && y.length === n ? pearson(ranks(x), ranks(y)) : null;
    var out = { rho: rho, n: n, low: null, high: null, se: null };
    if (rho === null || n <= 3) return out;
    /* Keep the transformation finite when the correlation is exactly 1 or -1. */
    var bounded = Math.max(-0.999999999999, Math.min(0.999999999999, rho));
    var z = 0.5 * Math.log((1 + bounded) / (1 - bounded));
    var se = Math.sqrt(1.06 / (n - 3));
    out.se = se;
    out.low = Math.tanh(z - Z * se);
    out.high = Math.tanh(z + Z * se);
    return out;
  }

  /* ---------------- Cross-tabulation ---------------- */

  /* Counts of respondents by row code and column code. Codes below zero are skipped. */
  function crossTab(rowCodes, columnCodes, rows, columns) {
    var table = [];
    var r;
    for (r = 0; r < rows; r += 1) {
      table.push(new Array(columns).fill(0));
    }
    for (var i = 0; i < rowCodes.length; i += 1) {
      var a = rowCodes[i];
      var b = columnCodes[i];
      if (a >= 0 && b >= 0 && a < rows && b < columns) table[a][b] += 1;
    }
    return table;
  }

  /* Cramer's V = sqrt(chi-square / (n * min(rows - 1, columns - 1))).
     Rows and columns with no respondents are left out before the calculation. */
  function cramersV(table) {
    var rowTotals = table.map(function (row) {
      return row.reduce(function (a, b) {
        return a + b;
      }, 0);
    });
    var width = table.length ? table[0].length : 0;
    var columnTotals = [];
    var c;
    for (c = 0; c < width; c += 1) {
      var total = 0;
      for (var r0 = 0; r0 < table.length; r0 += 1) total += table[r0][c];
      columnTotals.push(total);
    }
    var keepRows = [];
    var keepColumns = [];
    rowTotals.forEach(function (t, i) {
      if (t > 0) keepRows.push(i);
    });
    columnTotals.forEach(function (t, i) {
      if (t > 0) keepColumns.push(i);
    });
    var n = rowTotals.reduce(function (a, b) {
      return a + b;
    }, 0);
    var out = { v: null, chiSquare: null, n: n, rows: keepRows.length, columns: keepColumns.length };
    var smaller = Math.min(keepRows.length - 1, keepColumns.length - 1);
    if (n === 0 || smaller < 1) return out;
    var chi = 0;
    keepRows.forEach(function (r) {
      keepColumns.forEach(function (k) {
        var expected = (rowTotals[r] * columnTotals[k]) / n;
        var gap = table[r][k] - expected;
        chi += (gap * gap) / expected;
      });
    });
    out.chiSquare = chi;
    out.v = Math.sqrt(chi / (n * smaller));
    return out;
  }

  /* ---------------- Averages and percentages ---------------- */

  /* Mean with the interval mean plus or minus 1.96 * sd / sqrt(n), where sd divides by n - 1. */
  function mean(values) {
    var n = values.length;
    if (!n) return { n: 0, mean: null, sd: null, se: null, low: null, high: null };
    var total = 0;
    var i;
    for (i = 0; i < n; i += 1) total += values[i];
    var m = total / n;
    if (n < 2) return { n: n, mean: m, sd: null, se: null, low: null, high: null };
    var ss = 0;
    for (i = 0; i < n; i += 1) ss += (values[i] - m) * (values[i] - m);
    var sd = Math.sqrt(ss / (n - 1));
    var se = sd / Math.sqrt(n);
    return { n: n, mean: m, sd: sd, se: se, low: m - Z * se, high: m + Z * se };
  }

  /* Percentage with its 95 percent Wilson score interval, in percent, kept between 0 and 100. */
  function share(yes, n) {
    if (!n) return { n: 0, yes: 0, pct: null, low: null, high: null };
    var p = yes / n;
    var z = 1.96;
    var z2 = z * z;
    var centre = p + z2 / (2 * n);
    var half = z * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n));
    var scale = 1 + z2 / n;
    return {
      n: n,
      yes: yes,
      pct: 100 * p,
      low: Math.max(0, (100 * (centre - half)) / scale),
      high: Math.min(100, (100 * (centre + half)) / scale),
    };
  }

  /* ---------------- Words for the size of a statistic ---------------- */

  /* Labels use the absolute value rounded to two decimals, so the label always agrees with the
     number on the page: under 0.10 little or no relationship, 0.10 to 0.29 weak, 0.30 to 0.49
     moderate, 0.50 or more strong. */
  function strengthLabel(value) {
    var size = Math.round(Math.abs(value) * 100) / 100;
    if (size < 0.1) return 'little or no relationship';
    if (size < 0.3) return 'weak';
    if (size < 0.5) return 'moderate';
    return 'strong';
  }

  var api = {
    Z: Z,
    ranks: ranks,
    pearson: pearson,
    spearman: spearman,
    crossTab: crossTab,
    cramersV: cramersV,
    mean: mean,
    share: share,
    strengthLabel: strengthLabel,
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.RelateStats = api;
})(typeof window !== 'undefined' ? window : null);
