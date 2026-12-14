/* Decorative network pattern: gentle floating motion.
   The static pattern is a background image set in the style sheets. When motion is allowed,
   this script draws the same pattern on a canvas in the same place and lets each point drift
   a few pixels around its resting position, with the lines following. Nothing here responds
   to the pointer. People who ask their device for reduced motion keep the static image.
   For everyone else the introductory motion ends automatically within five seconds.
   The point and line lists below are generated from assets/hero-network.svg
   (explorer-tools/build_network_data.py). Do not edit them by hand. */
(function () {
  'use strict';

  // [x, y, radius, kind] in the 1600 by 900 coordinate space of the image. kind 0 = grey blue, 1 = blue.
  const NODES = [[-37,-16,3.1,0],[124,-33,3.5,0],[381,-68,2.6,0],[479,-32,3.5,0],[512,-70,3.5,0],[589,-60,3.1,0],[669,-43,3.1,0],[800,-40,3.1,0],[861,-31,3.5,0],[930,-11,3.5,0],[1045,-29,3.5,0],[1091,-54,2.6,0],[1265,-20,3.1,0],[1380,-20,3.1,0],[1542,-43,3.1,0],[1593,-67,3.1,0],[1698,-55,3.1,0],[69,56,4.3,0],[181,15,3.1,0],[268,45,3.5,0],[350,55,3.1,0],[460,18,4.3,0],[516,27,3.9,0],[680,35,3.5,0],[788,17,3.5,0],[844,26,3.9,0],[933,29,3.1,0],[1174,47,3.9,0],[1268,69,3.1,0],[1357,63,3.1,0],[1625,23,4.3,0],[1704,47,3.5,0],[-65,95,3.5,0],[142,129,3.1,0],[186,136,3.5,0],[373,144,3.5,0],[438,148,3.5,0],[504,109,3.5,0],[589,104,3.5,0],[802,152,3.1,0],[872,128,2.6,0],[915,94,3.1,0],[1037,151,2.6,0],[1188,137,2.6,0],[1301,98,3.5,0],[1367,147,3.5,0],[1447,141,3.5,0],[1508,134,3.9,0],[1621,118,3.5,0],[-48,210,3.5,0],[146,219,3.5,0],[219,210,3.5,0],[341,211,3.5,0],[435,217,3.1,0],[540,230,3.5,0],[679,185,3.1,0],[789,202,3.1,0],[851,215,3.9,0],[939,223,2.6,0],[1048,198,3.1,0],[1298,192,3.5,0],[1350,192,3.1,0],[1430,213,4.3,0],[1506,225,3.5,0],[1596,179,3.5,0],[-69,300,3.1,0],[202,258,3.1,0],[271,265,3.5,0],[448,295,2.6,0],[597,286,3.5,0],[668,285,3.1,0],[760,273,3.5,0],[958,281,3.1,0],[1049,262,3.1,0],[1197,312,3.5,0],[1380,285,3.1,0],[1623,316,3.1,0],[1683,304,2.6,0],[-16,390,3.1,0],[16,365,3.1,0],[139,368,2.6,0],[359,386,3.5,0],[430,370,3.1,0],[553,380,3.5,0],[781,356,3.1,0],[869,370,3.5,0],[947,358,3.1,0],[1193,351,3.9,0],[1271,375,3.5,0],[1436,363,3.1,0],[1521,368,3.5,0],[1573,371,2.6,0],[1708,394,2.6,0],[-43,429,3.1,0],[60,475,3.1,0],[112,432,3.1,0],[231,429,3.1,0],[258,433,3.5,0],[380,440,3.1,0],[458,427,3.1,0],[597,453,2.6,0],[690,446,3.1,0],[759,433,2.6,0],[869,453,3.1,0],[1039,470,3.9,0],[1096,440,3.5,0],[1172,481,3.1,0],[1249,435,3.5,0],[1430,468,2.6,0],[1511,462,3.1,0],[1692,476,3.1,0],[-64,533,3.1,0],[41,544,3.9,0],[288,537,3.5,0],[350,515,3.1,0],[695,549,3.5,0],[777,534,3.1,0],[867,504,3.9,0],[964,514,3.9,0],[1039,527,3.5,0],[1289,545,3.1,0],[1361,527,3.5,0],[1435,562,3.1,0],[1502,558,3.5,0],[1616,552,3.5,0],[1705,556,3.1,0],[-25,631,3.5,0],[54,589,3.5,0],[121,586,3.9,0],[213,622,3.5,0],[314,625,3.5,0],[444,645,3.1,0],[586,622,3.5,0],[682,609,3.1,0],[854,591,3.1,0],[967,618,3.9,0],[1053,619,3.5,0],[1115,634,3.5,0],[1287,588,3.1,0],[1333,613,4.3,0],[1435,622,3.5,0],[1594,617,3.5,0],[1673,602,3.5,0],[29,668,3.5,0],[96,676,2.6,0],[198,721,3.5,0],[260,726,3.1,0],[613,726,3.1,0],[703,674,3.1,0],[776,679,2.6,0],[920,694,3.1,0],[1022,683,3.9,0],[1219,724,3.1,0],[1255,674,3.1,0],[1370,704,2.6,0],[1421,708,3.1,0],[1523,705,3.1,0],[1706,720,3.1,0],[261,754,3.5,0],[372,787,2.6,0],[450,762,3.9,0],[548,799,3.5,0],[786,795,3.9,0],[935,788,3.5,0],[1132,775,3.5,0],[1434,790,3.1,0],[1534,754,3.5,0],[1609,754,3.5,0],[-62,852,2.6,0],[33,838,3.1,0],[230,857,2.6,0],[395,885,3.1,0],[443,853,3.9,0],[527,854,3.9,0],[717,865,4.3,0],[795,884,3.9,0],[947,889,2.6,0],[1043,835,3.5,0],[1295,836,2.6,0],[1332,876,3.5,0],[1420,844,3.5,0],[1681,863,2.6,0],[-29,968,2.6,0],[61,953,3.1,0],[141,963,3.1,0],[232,951,3.5,0],[300,961,3.1,0],[364,922,2.6,0],[480,936,3.5,0],[515,938,3.1,0],[643,917,3.1,0],[674,952,3.5,0],[760,917,3.5,0],[866,968,2.6,0],[1195,926,3.5,0],[1258,923,3.5,0],[1434,929,3.5,0],[1542,934,3.5,0],[1626,942,3.1,0],[1654,970,2.6,0],[41,-36,3.5,1],[181,-53,3.5,1],[633,29,3.9,1],[1414,66,3.5,1],[1502,22,3.1,1],[25,135,3.5,1],[701,101,3.1,1],[1703,127,3.5,1],[16,213,3.1,1],[307,180,3.1,1],[586,193,3.5,1],[1096,183,3.5,1],[1209,226,3.5,1],[30,304,3.1,1],[551,315,3.1,1],[873,288,3.5,1],[1120,265,3.5,1],[1275,310,3.1,1],[1417,300,3.5,1],[1525,300,3.5,1],[261,387,3.1,1],[615,396,3.1,1],[1046,393,2.6,1],[1128,397,3.1,1],[510,452,3.1,1],[950,472,3.1,1],[1339,427,2.6,1],[97,509,3.5,1],[480,559,3.1,1],[1087,534,3.1,1],[379,619,3.1,1],[545,631,3.1,1],[-37,684,2.6,1],[343,721,3.5,1],[450,725,2.6,1],[534,723,3.9,1],[1102,714,3.5,1],[1580,682,3.5,1],[119,786,3.1,1],[856,764,3.5,1],[1015,782,3.5,1],[1165,802,3.5,1],[1694,791,2.6,1],[127,886,3.5,1],[275,850,3.5,1],[619,879,3.5,1],[832,862,3.9,1],[1124,836,3.9,1],[1518,877,3.5,1],[1589,889,3.9,1],[1090,927,3.1,1],[1342,946,3.1,1]];
  // [from, to, kind]: indexes into NODES.
  const EDGES = [[0,200,0],[0,17,0],[0,32,0],[200,1,0],[200,17,0],[1,201,0],[1,17,0],[1,18,0],[201,19,0],[2,3,0],[2,21,0],[3,4,0],[3,21,0],[3,22,0],[4,5,0],[4,21,0],[4,22,0],[5,6,0],[5,202,0],[6,202,0],[6,23,0],[7,8,0],[7,24,0],[7,25,0],[8,9,0],[8,24,0],[8,25,0],[9,10,0],[9,25,0],[9,26,0],[10,11,0],[10,26,0],[10,27,0],[11,27,0],[12,13,0],[12,27,0],[12,28,0],[13,29,0],[13,203,0],[14,15,0],[14,204,0],[14,30,0],[15,16,0],[15,30,0],[16,30,0],[16,31,0],[17,32,0],[17,205,0],[17,33,0],[18,19,0],[19,20,0],[19,34,0],[20,21,0],[20,35,0],[21,22,0],[21,37,0],[22,37,0],[22,38,0],[202,38,0],[23,24,0],[23,206,0],[24,25,0],[25,41,0],[26,41,0],[27,28,0],[27,43,0],[28,44,0],[29,203,0],[29,44,0],[30,31,0],[30,48,0],[30,207,0],[31,48,0],[31,207,0],[32,205,0],[32,49,0],[33,34,0],[33,50,0],[34,50,0],[34,51,0],[35,36,0],[35,209,0],[35,52,0],[36,37,0],[36,52,0],[36,53,0],[37,38,0],[38,210,0],[206,55,0],[39,40,0],[39,56,0],[39,57,0],[40,41,0],[42,59,0],[42,211,0],[43,212,0],[44,45,0],[44,60,0],[45,46,0],[45,60,0],[45,61,0],[46,47,0],[46,62,0],[47,62,0],[47,63,0],[47,64,0],[48,207,0],[48,64,0],[49,208,0],[49,65,0],[50,51,0],[50,66,0],[51,66,0],[51,67,0],[52,67,0],[53,54,0],[53,68,0],[54,210,0],[54,214,0],[54,69,0],[210,55,0],[55,70,0],[56,57,0],[56,71,0],[57,58,0],[57,71,0],[57,215,0],[58,72,0],[59,211,0],[59,73,0],[212,60,0],[212,74,0],[60,61,0],[61,62,0],[62,63,0],[62,75,0],[62,218,0],[63,64,0],[63,219,0],[65,213,0],[65,78,0],[213,79,0],[66,67,0],[68,82,0],[69,70,0],[70,71,0],[71,84,0],[215,85,0],[72,86,0],[73,216,0],[74,217,0],[74,87,0],[75,218,0],[75,89,0],[219,90,0],[76,77,0],[76,91,0],[77,92,0],[78,79,0],[78,93,0],[79,93,0],[80,95,0],[80,96,0],[220,81,0],[81,82,0],[81,97,0],[81,98,0],[82,99,0],[83,221,0],[83,224,0],[83,100,0],[221,101,0],[84,85,0],[84,102,0],[85,86,0],[85,103,0],[222,105,0],[223,87,0],[223,105,0],[87,88,0],[87,107,0],[88,107,0],[88,226,0],[89,90,0],[90,91,0],[90,109,0],[92,110,0],[93,111,0],[94,95,0],[94,112,0],[94,227,0],[95,227,0],[96,97,0],[97,113,0],[98,99,0],[98,114,0],[99,224,0],[101,102,0],[101,115,0],[103,225,0],[103,117,0],[104,105,0],[104,118,0],[104,119,0],[104,229,0],[105,106,0],[106,107,0],[107,226,0],[108,109,0],[108,121,0],[109,123,0],[110,124,0],[110,125,0],[111,112,0],[111,126,0],[112,227,0],[112,127,0],[112,128,0],[113,114,0],[113,129,0],[113,130,0],[114,230,0],[228,131,0],[115,116,0],[115,133,0],[115,148,0],[116,117,0],[116,134,0],[117,118,0],[117,134,0],[118,119,0],[118,135,0],[119,229,0],[119,136,0],[120,121,0],[120,138,0],[120,139,0],[121,122,0],[121,139,0],[122,123,0],[122,140,0],[123,140,0],[123,141,0],[124,125,0],[124,141,0],[124,142,0],[125,142,0],[126,127,0],[126,232,0],[126,143,0],[127,128,0],[127,143,0],[128,129,0],[128,144,0],[129,130,0],[129,145,0],[130,230,0],[130,233,0],[230,131,0],[131,234,0],[231,132,0],[132,133,0],[132,235,0],[132,147,0],[133,148,0],[134,135,0],[135,136,0],[135,150,0],[135,151,0],[136,137,0],[136,151,0],[137,151,0],[137,236,0],[138,139,0],[138,153,0],[139,140,0],[139,153,0],[139,154,0],[140,155,0],[141,142,0],[141,237,0],[142,157,0],[143,144,0],[145,146,0],[145,238,0],[145,158,0],[146,233,0],[146,158,0],[235,160,0],[147,161,0],[148,149,0],[149,162,0],[150,239,0],[150,163,0],[151,236,0],[151,240,0],[152,153,0],[152,164,0],[152,241,0],[154,155,0],[155,165,0],[156,237,0],[156,166,0],[156,167,0],[237,167,0],[157,167,0],[157,242,0],[158,244,0],[159,160,0],[160,161,0],[160,172,0],[161,173,0],[162,239,0],[162,174,0],[162,175,0],[162,246,0],[239,163,0],[163,240,0],[163,176,0],[164,241,0],[164,247,0],[241,194,0],[165,166,0],[165,180,0],[166,167,0],[242,181,0],[168,169,0],[168,182,0],[169,243,0],[170,244,0],[170,185,0],[244,186,0],[171,172,0],[171,187,0],[171,188,0],[172,173,0],[172,188,0],[172,189,0],[173,245,0],[173,188,0],[173,189,0],[245,191,0],[174,175,0],[174,190,0],[174,191,0],[174,192,0],[175,246,0],[175,192,0],[175,193,0],[176,177,0],[177,247,0],[177,250,0],[178,179,0],[178,195,0],[179,180,0],[179,195,0],[179,251,0],[180,248,0],[180,196,0],[249,197,0],[249,198,0],[249,199,0],[182,183,0],[183,184,0],[184,185,0],[185,186,0],[186,187,0],[188,189,0],[190,191,0],[191,192,0],[250,194,0],[194,195,0],[195,251,0],[196,197,0],[197,198,0],[198,199,0],[200,201,1],[201,18,1],[202,23,1],[202,206,1],[203,204,1],[203,46,1],[204,47,1],[205,49,1],[205,208,1],[207,64,1],[208,213,1],[209,52,1],[209,67,1],[210,69,1],[211,73,1],[211,216,1],[212,216,1],[214,69,1],[214,83,1],[215,72,1],[215,86,1],[216,74,1],[217,87,1],[217,88,1],[218,219,1],[218,89,1],[219,76,1],[220,96,1],[220,97,1],[221,100,1],[222,104,1],[223,106,1],[224,228,1],[225,117,1],[225,118,1],[227,128,1],[228,231,1],[229,137,1],[231,235,1],[232,143,1],[233,158,1],[233,159,1],[234,160,1],[235,147,1],[235,161,1],[236,240,1],[236,164,1],[237,166,1],[238,169,1],[238,243,1],[239,246,1],[240,177,1],[241,247,1],[243,183,1],[243,184,1],[244,185,1],[245,174,1],[245,190,1],[246,192,1],[246,193,1],[247,250,1],[247,194,1],[248,249,1],[248,196,1],[248,197,1],[249,181,1],[251,196,1]];

  const VIEW_W = 1600;
  const VIEW_H = 900;
  const NARROW_W = 1000; // background-size below the wide breakpoint: 1000px auto
  const THEMES = {
    light: { line: ['rgba(120, 160, 200, 0.34)', 'rgba(0, 95, 163, 0.42)'], dot: ['rgba(120, 160, 200, 0.42)', 'rgba(0, 95, 163, 0.6)'] },
    ink: { line: ['rgba(190, 215, 240, 0.34)', 'rgba(156, 242, 242, 0.42)'], dot: ['rgba(190, 215, 240, 0.42)', 'rgba(156, 242, 242, 0.6)'] },
  };
  // Where each band places the image, matching the background rules in the style sheets.
  const HOSTS = [
    { selector: '.hero', theme: 'ink', narrow: ['right', 'top'], wide: ['right', 'top'] },
    { selector: '.explorer-head', theme: 'light', narrow: ['right', 'top'], wide: ['right', 'top'] },
    { selector: '.page-head', theme: 'ink', narrow: ['right', 'top'], wide: ['right', 'top'] },
    { selector: '.detail-band', theme: 'ink', narrow: ['left', 'bottom'], wide: ['center', 'bottom'] },
  ];
  const FRAME_MS = 1000 / 30; // 30 frames a second is enough for slow drift
  const RAMP_MS = 2400; // motion eases in, so the first frame matches the static image
  const MAX_PIXELS = 2600000; // upper limit on canvas size, to keep drawing cheap

  const reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const wideQuery = window.matchMedia('(min-width: 62rem)');
  if (!window.requestAnimationFrame || !window.ResizeObserver || !window.IntersectionObserver) return;

  // Small repeatable random number source, so the drift looks the same on every visit.
  function mulberry(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Each point drifts on two slow overlapping waves per axis: a few units of travel,
  // with periods between 6 and 16 seconds.
  const rand = mulberry(20260607);
  const TAU = Math.PI * 2;
  const DRIFT = NODES.map(function () {
    const wave = function (amplitude) {
      return { a: amplitude, w: TAU / (6000 + rand() * 10000), p: rand() * TAU };
    };
    return { x1: wave(5 + rand() * 5), x2: wave(2 + rand() * 3), y1: wave(5 + rand() * 5), y2: wave(2 + rand() * 3) };
  });
  const px = new Float32Array(NODES.length);
  const py = new Float32Array(NODES.length);

  let bands = [];
  let running = false;
  const motionEnds = performance.now() + 4500;
  let frame = 0;
  let clock = 0; // milliseconds of motion shown so far; does not advance while the pattern is off screen
  let lastTick = 0;
  let lastDraw = 0;

  function place(band) {
    const w = band.host.clientWidth;
    const h = band.host.clientHeight;
    if (!w || !h) return false;
    let ratio = Math.min(window.devicePixelRatio || 1, 2);
    if (w * h * ratio * ratio > MAX_PIXELS) ratio = Math.sqrt(MAX_PIXELS / (w * h));
    const cw = Math.max(1, Math.round(w * ratio));
    const ch = Math.max(1, Math.round(h * ratio));
    if (band.canvas.width !== cw) band.canvas.width = cw;
    if (band.canvas.height !== ch) band.canvas.height = ch;
    const wide = wideQuery.matches;
    const scale = wide ? Math.max(w / VIEW_W, h / VIEW_H) : NARROW_W / VIEW_W;
    const align = wide ? band.wide : band.narrow;
    const iw = VIEW_W * scale;
    const ih = VIEW_H * scale;
    band.scale = scale * ratio;
    band.ox = (align[0] === 'right' ? w - iw : align[0] === 'center' ? (w - iw) / 2 : 0) * ratio;
    band.oy = (align[1] === 'bottom' ? h - ih : 0) * ratio;
    return true;
  }

  function positions(time) {
    const ramp = Math.min(1, time / RAMP_MS);
    const ease = ramp * ramp * (3 - 2 * ramp);
    for (let i = 0; i < NODES.length; i += 1) {
      const d = DRIFT[i];
      px[i] = NODES[i][0] + ease * (d.x1.a * Math.sin(d.x1.w * time + d.x1.p) + d.x2.a * Math.sin(d.x2.w * time + d.x2.p));
      py[i] = NODES[i][1] + ease * (d.y1.a * Math.cos(d.y1.w * time + d.y1.p) + d.y2.a * Math.sin(d.y2.w * time + d.y2.p));
    }
  }

  function draw(band) {
    const ctx = band.ctx;
    const colors = THEMES[band.theme];
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, band.canvas.width, band.canvas.height);
    ctx.setTransform(band.scale, 0, 0, band.scale, band.ox, band.oy);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, VIEW_W, VIEW_H); // the image is cropped to its own frame
    ctx.clip();
    ctx.lineWidth = 1;
    ctx.lineCap = 'round';
    for (let kind = 0; kind < 2; kind += 1) {
      ctx.beginPath();
      for (let i = 0; i < EDGES.length; i += 1) {
        const e = EDGES[i];
        if (e[2] !== kind) continue;
        ctx.moveTo(px[e[0]], py[e[0]]);
        ctx.lineTo(px[e[1]], py[e[1]]);
      }
      ctx.strokeStyle = colors.line[kind];
      ctx.stroke();
    }
    for (let kind = 0; kind < 2; kind += 1) {
      ctx.beginPath();
      for (let i = 0; i < NODES.length; i += 1) {
        const n = NODES[i];
        if (n[3] !== kind) continue;
        ctx.moveTo(px[i] + n[2], py[i]);
        ctx.arc(px[i], py[i], n[2], 0, TAU);
      }
      ctx.fillStyle = colors.dot[kind];
      ctx.fill();
    }
    ctx.restore();
  }

  function drawAll(onlyVisible) {
    positions(clock);
    bands.forEach(function (band) {
      if (onlyVisible && !band.visible) return;
      draw(band);
    });
  }

  function tick(now) {
    frame = 0;
    if (!running || now >= motionEnds) return;
    if (lastTick) clock += Math.min(now - lastTick, 100); // long gaps (hidden tab) do not jump
    lastTick = now;
    if (now - lastDraw >= FRAME_MS - 2) {
      lastDraw = now;
      drawAll(true);
    }
    frame = window.requestAnimationFrame(tick);
  }

  function play() {
    if (!running || performance.now() >= motionEnds || frame) return;
    if (!bands.some(function (band) { return band.visible; })) return;
    lastTick = 0;
    frame = window.requestAnimationFrame(tick);
  }

  function halt() {
    if (frame) window.cancelAnimationFrame(frame);
    frame = 0;
  }

  function start() {
    if (running) return;
    bands = [];
    HOSTS.forEach(function (config) {
      document.querySelectorAll(config.selector).forEach(function (host) {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext && canvas.getContext('2d');
        if (!ctx) return;
        canvas.className = 'network-canvas';
        canvas.setAttribute('aria-hidden', 'true');
        const band = { host: host, canvas: canvas, ctx: ctx, theme: config.theme, narrow: config.narrow, wide: config.wide, visible: false, scale: 1, ox: 0, oy: 0 };
        host.insertBefore(canvas, host.firstChild);
        bands.push(band);
      });
    });
    if (!bands.length) return;
    running = true;
    positions(clock);
    bands.forEach(function (band) {
      if (place(band)) draw(band);
      band.host.classList.add('has-network-canvas'); // hides the static image behind the canvas
      band.resize = new ResizeObserver(function () {
        if (place(band)) {
          positions(clock);
          draw(band);
        }
      });
      band.resize.observe(band.host);
      band.watch = new IntersectionObserver(function (entries) {
        band.visible = entries[entries.length - 1].isIntersecting;
        if (band.visible) play();
        else if (!bands.some(function (b) { return b.visible; })) halt();
      }, { rootMargin: '80px 0px' });
      band.watch.observe(band.host);
    });
  }

  function stop() {
    if (!running) return;
    halt();
    running = false;
    bands.forEach(function (band) {
      band.resize.disconnect();
      band.watch.disconnect();
      band.host.classList.remove('has-network-canvas');
      if (band.canvas.parentNode) band.canvas.parentNode.removeChild(band.canvas);
    });
    bands = [];
  }

  function apply() {
    if (reduceQuery.matches || performance.now() >= motionEnds) stop();
    else start();
  }

  function onChange(query, handler) {
    if (query.addEventListener) query.addEventListener('change', handler);
    else if (query.addListener) query.addListener(handler);
  }
  onChange(reduceQuery, apply);
  onChange(wideQuery, function () {
    if (!running) return;
    positions(clock);
    bands.forEach(function (band) {
      if (place(band)) draw(band);
    });
  });

  apply();
})();
