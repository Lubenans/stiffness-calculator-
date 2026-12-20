(function () {
  'use strict';
  var EN = window.StiffEngine, PR = window.StiffPresets;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var clone = function (o) { return JSON.parse(JSON.stringify(o)); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var NS = 'http://www.w3.org/2000/svg';

  var state = { model: clone(PR.ex61.model), preset: 'custom', dirty: true, mag: 1, def: true, bmd: true, codes: true, res: null, err: null, tab: 'model' };

  /* unit systems: SI (kN, m, E in GPa, I in 1e-6 m4, A in 1e-6 m2) or US customary (kip, ft, E in ksi, I in in4, A in in2) */
  var UNITS = {
    si: { force: 'kN', len: 'm', mom: 'kN.m', dist: 'kN/m', E: 'GPa', I: '10<sup>-6</sup> m<sup>4</sup>', A: '10<sup>-6</sup> m<sup>2</sup>', It: '10^-6 m4', At: '10^-6 m2', EI: 'kN.m2', EIh: 'kN.m&sup2;', stress: 'kN/m2',
          mats: [['Steel', 200], ['Aluminium', 70], ['Concrete', 25], ['Timber', 10]] },
    us: { force: 'kip', len: 'ft', mom: 'kip.ft', dist: 'kip/ft', E: 'ksi', I: 'in<sup>4</sup>', A: 'in<sup>2</sup>', It: 'in4', At: 'in2', EI: 'kip.ft2', EIh: 'kip.ft&sup2;', stress: 'kip/ft2',
          mats: [['Steel', 29000], ['Aluminium', 10000], ['Concrete', 3600], ['Timber', 1400]] }
  };
  function U() { return UNITS[state.model.units === 'us' ? 'us' : 'si']; }

  function fmt(v, sig) {
    sig = sig || 5;
    if (v === null || v === undefined || isNaN(v)) return '-';
    if (Math.abs(v) < 1e-10) return '0';
    var a = Math.abs(v);
    if (a >= 1e6 || a < 1e-3) {
      var p = v.toExponential(sig - 1).split('e');
      p[0] = p[0].indexOf('.') >= 0 ? p[0].replace(/0+$/, '').replace(/\.$/, '') : p[0];
      return p[0] + 'e' + (+p[1]);
    }
    return String(+v.toPrecision(sig));
  }
  function bi(en, ar) { return '<span class="en">' + en + '</span>'; }
  function dofNames() { return state.model.mode === 'frame' ? ['x', 'y', 'θ'] : ['v', 'θ']; }

  /* ---------- editor ---------- */
  var SUP_BEAM = [['Free', [false, false]], ['Fixed', [true, true]], ['Pin or roller', [true, false]]];
  var SUP_FRAME = [['Free (joint)', [false, false, false]], ['Fixed', [true, true, true]], ['Pin', [true, true, false]], ['Roller (restrains y)', [false, true, false]], ['Roller (restrains x)', [true, false, false]]];
  function supList() { return state.model.mode === 'frame' ? SUP_FRAME : SUP_BEAM; }
  function supIndex(rest) {
    var l = supList();
    for (var i = 0; i < l.length; i++) if (l[i][1].join() === rest.join()) return i;
    return -1;
  }

  function buildEditor() {
    var m = state.model, frame = m.mode === 'frame', nd = frame ? 3 : 2, h = '';
    var names = dofNames();
    h += '<div id="glance"></div>';
    h += '<div class="panel"><h2><span>Structure type</span></h2><div class="pad"><div class="bar">';
    h += '<div class="fld"><span class="lab">Analysis</span><div class="seg"><button data-mode="beam" aria-pressed="' + (!frame) + '">Continuous beam</button><button data-mode="frame" aria-pressed="' + frame + '">Plane frame</button></div></div>';
    h += '<div class="fld"><span class="lab">Units</span><div class="seg"><button data-units="si" aria-pressed="' + (m.units !== 'us') + '">SI (kN, m)</button><button data-units="us" aria-pressed="' + (m.units === 'us') + '">US (kip, ft)</button></div></div>';
    if (!frame) h += '<label class="chk"><input type="checkbox" id="sym"' + (m.symbolic ? ' checked' : '') + '> EI as a symbol (EI = 1 unit)</label>';
    h += '</div>';
    h += '<p class="note"><span class="en">Sign convention: x to the right, y up, counter-clockwise rotation positive. Loads are positive along the positive axes. A downward load is negative.</span></p>';
    h += '<p class="note"><span class="en">' + (m.units === 'us' ? 'US units: lengths in ft, forces in kip, E in ksi, I in in<sup>4</sup>, A in in<sup>2</sup>. The solver uses EI = E I / 144 (kip.ft<sup>2</sup>) and EA = E A (kip).' : 'SI units: lengths in m, forces in kN, E in GPa, I in 10<sup>-6</sup> m<sup>4</sup>, A in 10<sup>-6</sup> m<sup>2</sup>.') + ' Switching units only changes the labels. Numbers you already typed are not converted.</span></p></div></div>';

    /* nodes */
    h += '<div class="panel"><h2><span>1 &middot; Nodes and supports</span></h2><div class="pad scroll"><table class="ed"><thead><tr><th>Node</th><th>x (' + U().len + ')</th>' + (frame ? '<th>y (' + U().len + ')</th>' : '') + '<th>Support</th>';
    names.forEach(function (n) { h += '<th>Δ' + n + ' (' + (n === 'θ' ? 'rad' : U().len) + ')</th>'; });
    names.forEach(function (n, i) { var u = U(); h += '<th>' + (frame ? ['Px (' + u.force + ')', 'Py (' + u.force + ')', 'M (' + u.mom + ')'][i] : ['Py (' + u.force + ')', 'M (' + u.mom + ')'][i]) + '</th>'; });
    h += '<th></th></tr></thead><tbody>';
    m.nodes.forEach(function (nd0, i) {
      h += '<tr><td class="i">' + (i + 1) + '</td><td><input class="num" type="number" step="any" data-p="nodes.' + i + '.x" value="' + nd0.x + '"></td>';
      if (frame) h += '<td><input class="num" type="number" step="any" data-p="nodes.' + i + '.y" value="' + nd0.y + '"></td>';
      var si = supIndex(nd0.rest);
      h += '<td><select data-sup="' + i + '">';
      supList().forEach(function (s, k) { h += '<option value="' + k + '"' + (k === si ? ' selected' : '') + '>' + s[0] + '</option>'; });
      if (si < 0) h += '<option value="-1" selected>Custom</option>';
      h += '</select></td>';
      for (var d = 0; d < nd; d++) h += '<td><input class="num" type="number" step="any" data-p="nodes.' + i + '.settle.' + d + '" value="' + nd0.settle[d] + '"' + (nd0.rest[d] ? '' : ' disabled') + '></td>';
      for (d = 0; d < nd; d++) h += '<td><input class="num" type="number" step="any" data-p="nodes.' + i + '.load.' + d + '" value="' + nd0.load[d] + '"></td>';
      h += '<td><button class="btn sm" data-delnode="' + i + '">Remove</button></td></tr>';
    });
    h += '</tbody></table><p style="margin:8px 0 0"><button class="btn" data-addnode="1">Add node</button></p>';
    h += '<p class="note"><span class="en">Δ is a prescribed support displacement (settlement), only for restrained directions. Loads on a node are applied directly at the joint.</span></p></div></div>';

    /* members */
    h += '<div class="panel"><h2><span>2 &middot; Members and member loads</span></h2><div class="pad scroll"><table class="ed"><thead><tr><th>Member</th><th>Near</th><th>Far</th>' + (m.symbolic && !frame ? '' : '<th>Material</th>') + '<th>' + (m.symbolic && !frame ? '' : 'E (' + U().E + ')') + '</th><th>' + (m.symbolic && !frame ? 'EI factor' : 'I (' + U().I + ')') + '</th>' + (frame ? '<th>A (' + U().A + ')</th>' : '') + '<th>Member load</th><th>Values</th><th></th></tr></thead><tbody>';
    m.members.forEach(function (mb, i) {
      h += '<tr><td class="i">' + (i + 1) + '</td>';
      ['n1', 'n2'].forEach(function (k) {
        h += '<td><select data-p="members.' + i + '.' + k + '" data-int="1">';
        m.nodes.forEach(function (x, j) { h += '<option value="' + j + '"' + (mb[k] === j ? ' selected' : '') + '>' + (j + 1) + '</option>'; });
        h += '</select></td>';
      });
      var symb = m.symbolic && !frame;
      if (!symb) {
        var MATS = U().mats, cur = -1;
        MATS.forEach(function (q, k) { if (+mb.E === q[1]) cur = k; });
        h += '<td><select data-mat="' + i + '"><option value="-1"' + (cur < 0 ? ' selected' : '') + '>Custom</option>';
        MATS.forEach(function (q, k) { h += '<option value="' + k + '"' + (cur === k ? ' selected' : '') + '>' + q[0] + ' (' + q[1] + ')</option>'; });
        h += '</select></td>';
      }
      h += '<td>' + (symb ? '' : '<input class="num" type="number" step="any" data-p="members.' + i + '.E" value="' + mb.E + '">') + '</td>';
      h += '<td><input class="num" type="number" step="any" data-p="members.' + i + '.I" value="' + mb.I + '"></td>';
      if (frame) h += '<td><input class="num" type="number" step="any" data-p="members.' + i + '.A" value="' + mb.A + '"></td>';
      var lt = mb.load.type;
      h += '<td><select data-ltype="' + i + '"><option value="none"' + (lt === 'none' ? ' selected' : '') + '>None</option><option value="udl"' + (lt === 'udl' ? ' selected' : '') + '>Uniform (w)</option><option value="tri"' + (lt === 'tri' ? ' selected' : '') + '>Triangular or trapezoidal (w1 to w2)</option><option value="moment"' + (lt === 'moment' ? ' selected' : '') + '>Point moment (M at a)</option><option value="point"' + (lt === 'point' ? ' selected' : '') + '>Point load (P at a)</option><option value="fem"' + (lt === 'fem' ? ' selected' : '') + '>Fixed-end values</option></select></td><td>';
      if (lt === 'udl') h += '<div class="bar" style="gap:6px"><span class="lab">w ' + U().dist + '</span><input class="num" type="number" step="any" data-p="members.' + i + '.load.w" value="' + (mb.load.w || 0) + '"></div>';
      else if (lt === 'tri') h += '<div class="bar" style="gap:6px"><span class="lab">w1 ' + U().dist + ' (near)</span><input class="num" type="number" step="any" data-p="members.' + i + '.load.w1" value="' + (mb.load.w1 || 0) + '"><span class="lab">w2 ' + U().dist + ' (far)</span><input class="num" type="number" step="any" data-p="members.' + i + '.load.w2" value="' + (mb.load.w2 || 0) + '"></div>';
      else if (lt === 'moment') h += '<div class="bar" style="gap:6px"><span class="lab">M ' + U().mom + ' (ccw +)</span><input class="num" type="number" step="any" data-p="members.' + i + '.load.M" value="' + (mb.load.M || 0) + '"><span class="lab">a ' + U().len + '</span><input class="num" type="number" step="any" data-p="members.' + i + '.load.a" value="' + (mb.load.a || 0) + '"></div>';
      else if (lt === 'point') h += '<div class="bar" style="gap:6px"><span class="lab">P ' + U().force + '</span><input class="num" type="number" step="any" data-p="members.' + i + '.load.P" value="' + (mb.load.P || 0) + '"><span class="lab">a ' + U().len + '</span><input class="num" type="number" step="any" data-p="members.' + i + '.load.a" value="' + (mb.load.a || 0) + '"></div>';
      else if (lt === 'fem') {
        h += '<div class="bar" style="gap:6px">';
        ['V1 ' + U().force, 'M1 ' + U().mom, 'V2 ' + U().force, 'M2 ' + U().mom].forEach(function (l, k) { h += '<span class="lab">' + l + '</span><input class="num" type="number" step="any" data-p="members.' + i + '.load.fem.' + k + '" value="' + ((mb.load.fem || [0, 0, 0, 0])[k]) + '">'; });
        h += '</div>';
      } else h += '<span class="sub">-</span>';
      h += '</td><td><button class="btn sm" data-delmem="' + i + '">Remove</button></td></tr>';
    });
    h += '</tbody></table><p style="margin:8px 0 0"><button class="btn" data-addmem="1">Add member</button></p>';
    h += '<p class="note"><span class="en">w and P act toward -y′, which is downward for a member drawn from left to right. a is measured from the near end. Material only fills in a typical E; concrete varies with its strength, so check the value your course uses and choose Custom to type your own. Fixed-end values let you enter V1, M1 at the near end and V2, M2 at the far end directly (V up, M counter-clockwise).</span></p></div></div>';
    h += '<div class="panel"><h2><span>Structure sketch</span></h2><div class="pad"><div id="sketch"></div></div></div>';
    $('#v-model').innerHTML = h;
    drawInto($('#sketch'), { def: false, bmd: false, codes: true });
    updateGlance();
  }

  /* ---------- solving ---------- */
  function compute() {
    state.err = null; state.res = null;
    try {
      state.model.nodes.forEach(function (n) { if (state.model.mode === 'beam') n.y = 0; });
      state.res = EN.analyze(EN.prepare(clone(state.model)));
    } catch (e) {
      var msg = { unstable: ['The structure is unstable or a support is missing.', ''], empty: ['Add at least two nodes and one member.', ''], zerolen: ['A member has zero length. Check its near and far nodes.', ''], nounknown: ['Every degree of freedom is restrained, so there is nothing to solve.', ''] }[e.message] || [String(e.message), ''];
      state.err = msg;
    }
    $('#err').innerHTML = state.err ? '<div class="err"><span>' + state.err[0] + '</span></div>' : '';
  }
  var timer = null;
  function refresh(full) {
    compute();
    var uel = $('#units'); if (uel) uel.textContent = U().force + ', ' + U().len + ', rad';
    if (full) buildEditor(); else { drawInto($('#sketch'), { def: false, bmd: false, codes: true }); updateGlance(); }
    clearTimeout(timer);
    timer = setTimeout(renderOthers, 60);
  }
  function renderOthers() {
    if (state.tab === 'solution') renderSolution();
    else if (state.tab === 'diagrams') renderDiagrams();
    else if (window.StiffExtra) window.StiffExtra.render(state.tab);
  }

  /* ---------- drawing ---------- */
  function drawInto(el, o) { if (!el) return; el.innerHTML = drawModel(o); }

  function drawModel(o) {
    var m = state.model, frame = m.mode === 'frame', r = state.res;
    var W = 780, H = frame ? 470 : 230, pad = frame ? (o.react ? 108 : 84) : 80, i;
    var xs = m.nodes.map(function (n) { return +n.x || 0; }), ys = m.nodes.map(function (n) { return frame ? (+n.y || 0) : 0; });
    var xmin = Math.min.apply(null, xs), xmax = Math.max.apply(null, xs), ymin = Math.min.apply(null, ys), ymax = Math.max.apply(null, ys);
    var dx = xmax - xmin, dy = ymax - ymin, span = Math.max(dx, dy, 1e-6);
    var sc = Math.min((W - 2 * pad) / Math.max(dx, 1e-6), dy > 0 ? (H - 2 * pad) / dy : 1e9);
    if (!isFinite(sc) || sc > 1e8) sc = (W - 2 * pad) / span;
    var ox = (W - dx * sc) / 2, oy = (H + dy * sc) / 2 - (frame ? 0 : 10);
    var X = function (x) { return ox + (x - xmin) * sc; }, Y = function (y) { return oy - (y - ymin) * sc; };
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Structure diagram">';
    s += '<defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#8A1C1C"/></marker><marker id="ahR" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#1F4E79"/></marker></defs>';
    /* members */
    var mem = m.members.filter(function (b) { return m.nodes[b.n1] && m.nodes[b.n2] && b.n1 !== b.n2; });
    mem.forEach(function (b) {
      var p = m.nodes[b.n1], q = m.nodes[b.n2];
      s += '<line x1="' + X(p.x) + '" y1="' + Y(frame ? p.y : 0) + '" x2="' + X(q.x) + '" y2="' + Y(frame ? q.y : 0) + '" stroke="#18131F" stroke-width="3.4" stroke-linecap="round"/>';
    });
    /* arrows for near to far */
    m.members.forEach(function (b, k) {
      var p = m.nodes[b.n1], q = m.nodes[b.n2]; if (!p || !q || b.n1 === b.n2) return;
      var x1 = X(p.x), y1 = Y(frame ? p.y : 0), x2 = X(q.x), y2 = Y(frame ? q.y : 0), mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
      var L = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / L, uy = (y2 - y1) / L;
      s += '<path d="M' + (mx - ux * 7) + ' ' + (my - uy * 7) + ' L' + (mx + ux * 7) + ' ' + (my + uy * 7) + '" stroke="#555555" stroke-width="1.5" marker-end="url(#ah2)"/>';
      s += '<rect x="' + (mx - uy * 18 - 10) + '" y="' + (my + ux * 18 - 8) + '" width="20" height="16" fill="#fff" stroke="#AFAAB6"/><text x="' + (mx - uy * 18) + '" y="' + (my + ux * 18 + 4) + '" font-size="11" text-anchor="middle">' + (k + 1) + '</text>';
    });
    s = s.replace('</defs>', '<marker id="ah2" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10z" fill="#555555"/></marker></defs>');
    /* bending moment */
    if (o.bmd && r) {
      var mmax = 0;
      r.members.forEach(function (b) { EN.diagram(b, 30).forEach(function (pt) { mmax = Math.max(mmax, Math.abs(pt.M)); }); });
      var kpx = mmax > 0 ? (frame ? 60 : 56) / mmax : 0;
      r.members.forEach(function (b, k) {
        var mb = m.members[k], p = m.nodes[mb.n1], x1 = X(p.x), y1 = Y(frame ? p.y : 0), cx = b.cx, cy = b.cy;
        var pts = EN.diagram(b, 30), d = '';
        pts.forEach(function (pt, j) {
          var bx = x1 + cx * pt.x * sc, by = y1 - cy * pt.x * sc;
          d += (j ? 'L' : 'M') + (bx + pt.M * kpx * cy) + ' ' + (by + pt.M * kpx * cx);
        });
        var last = pts[pts.length - 1];
        d += 'L' + (x1 + cx * last.x * sc) + ' ' + (y1 - cy * last.x * sc) + 'L' + x1 + ' ' + y1 + 'Z';
        s += '<path d="' + d + '" fill="rgba(25,25,25,.10)" stroke="#191919" stroke-width="1.4"/>';
        [pts[0], pts[pts.length - 1]].forEach(function (pt) {
          if (Math.abs(pt.M) < 1e-6) return;
          var bx = x1 + cx * pt.x * sc, by = y1 - cy * pt.x * sc;
          s += '<text x="' + (bx + pt.M * kpx * cy) + '" y="' + (by + pt.M * kpx * cx + (pt.M * kpx * cx >= 0 ? 12 : -5)) + '" font-size="10.5" fill="#191919" text-anchor="middle" style="fill:#191919">' + fmt(pt.M, 4) + '</text>';
        });
        var ex = pts.reduce(function (a, c) { return Math.abs(c.M) > Math.abs(a.M) ? c : a; }, pts[0]);
        if (Math.abs(ex.M) > 1e-6 && ex !== pts[0] && ex !== pts[pts.length - 1]) {
          var bx2 = x1 + cx * ex.x * sc, by2 = y1 - cy * ex.x * sc;
          s += '<text x="' + (bx2 + ex.M * kpx * cy) + '" y="' + (by2 + ex.M * kpx * cx + (ex.M >= 0 ? 12 : -5)) + '" font-size="10.5" text-anchor="middle" style="fill:#191919">' + fmt(ex.M, 4) + '</text>';
        }
      });
    }
    /* deformed */
    if (o.def && r) {
      var dmax = 0;
      r.members.forEach(function (b) { EN.diagram(b, 12).forEach(function (pt) { dmax = Math.max(dmax, Math.hypot(pt.u, pt.v)); }); });
      var mag = dmax > 0 ? 0.07 * span / dmax * state.mag * (o.animF !== undefined ? o.animF : 1) : 0;
      r.members.forEach(function (b, k) {
        var mb = m.members[k], p = m.nodes[mb.n1], d = '';
        EN.diagram(b, 30).forEach(function (pt, j) {
          var wx = (+p.x) + b.cx * pt.x + mag * (b.cx * pt.u - b.cy * pt.v);
          var wy = (frame ? +p.y : 0) + b.cy * pt.x + mag * (b.cy * pt.u + b.cx * pt.v);
          d += (j ? 'L' : 'M') + X(wx) + ' ' + Y(wy);
        });
        s += '<path d="' + d + '" fill="none" stroke="#191919" stroke-width="2.2" stroke-dasharray="6 4"/>';
      });
    }
    /* supports */
    m.nodes.forEach(function (n, j) {
      var px = X(n.x), py = Y(frame ? n.y : 0), rest = n.rest;
      if (!rest.some(function (v) { return v; })) return;
      var ax = 0, ay = 0;
      m.members.forEach(function (b) {
        var other = b.n1 === j ? m.nodes[b.n2] : (b.n2 === j ? m.nodes[b.n1] : null); if (!other) return;
        var vx = X(other.x) - px, vy = Y(frame ? other.y : 0) - py, L = Math.hypot(vx, vy) || 1; ax += vx / L; ay += vy / L;
      });
      var al = Math.hypot(ax, ay), nx, ny;
      if (al < 0.25) { nx = 0; ny = 1; } else { nx = -ax / al; ny = -ay / al; }
      var all = rest.every(function (v) { return v; });
      if (all) {
        var tx = -ny, ty = nx, wx = px + nx * 3, wy = py + ny * 3;
        s += '<line x1="' + (wx + tx * 16) + '" y1="' + (wy + ty * 16) + '" x2="' + (wx - tx * 16) + '" y2="' + (wy - ty * 16) + '" stroke="#18131F" stroke-width="3.4"/>';
        for (var h = -3; h <= 3; h++) s += '<line x1="' + (wx + tx * h * 5.3) + '" y1="' + (wy + ty * h * 5.3) + '" x2="' + (wx + tx * h * 5.3 + nx * 9 + tx * 4) + '" y2="' + (wy + ty * h * 5.3 + ny * 9 + ty * 4) + '" stroke="#18131F" stroke-width="1.2"/>';
      } else {
        var rollerOnly = frame ? !(rest[0] && rest[1]) : true;
        var dirx = 0, diry = 1;
        if (frame && rest[0] && !rest[1]) { dirx = Math.abs(nx) > 0.2 ? (nx > 0 ? 1 : -1) : -1; diry = 0; }
        var ttx = -diry, tty = dirx, bx = px + dirx * 15, by = py + diry * 15;
        s += '<path d="M' + px + ' ' + py + ' L' + (bx + ttx * 11) + ' ' + (by + tty * 11) + ' L' + (bx - ttx * 11) + ' ' + (by - tty * 11) + 'Z" fill="#fff" stroke="#18131F" stroke-width="1.8"/>';
        if (rollerOnly) {
          s += '<circle cx="' + (bx + dirx * 4 + ttx * 6) + '" cy="' + (by + diry * 4 + tty * 6) + '" r="3.4" fill="#fff" stroke="#18131F"/><circle cx="' + (bx + dirx * 4 - ttx * 6) + '" cy="' + (by + diry * 4 - tty * 6) + '" r="3.4" fill="#fff" stroke="#18131F"/>';
          s += '<line x1="' + (bx + dirx * 8 + ttx * 14) + '" y1="' + (by + diry * 8 + tty * 14) + '" x2="' + (bx + dirx * 8 - ttx * 14) + '" y2="' + (by + diry * 8 - tty * 14) + '" stroke="#18131F" stroke-width="1.8"/>';
        } else {
          s += '<line x1="' + (bx + ttx * 14) + '" y1="' + (by + tty * 14) + '" x2="' + (bx - ttx * 14) + '" y2="' + (by - tty * 14) + '" stroke="#18131F" stroke-width="1.8"/>';
        }
      }
    });
    /* member loads: n is the screen vector of local +y'; w and P act toward -y' */
    m.members.forEach(function (b) {
      var p = m.nodes[b.n1], q = m.nodes[b.n2]; if (!p || !q || b.n1 === b.n2) return;
      var x1 = X(p.x), y1 = Y(frame ? p.y : 0), x2 = X(q.x), y2 = Y(frame ? q.y : 0), L = Math.hypot(x2 - x1, y2 - y1) || 1;
      var ux = (x2 - x1) / L, uy = (y2 - y1) / L, nx = uy, ny = -ux;
      var ld = b.load || {}, Lw = Math.hypot(q.x - p.x, frame ? q.y - p.y : 0) || 1;
      if (ld.type === 'udl' && +ld.w) {
        var sg = ld.w > 0 ? 1 : -1, hgt = 28, cnt = Math.max(3, Math.round(L / 34));
        s += '<line x1="' + (x1 + nx * sg * hgt) + '" y1="' + (y1 + ny * sg * hgt) + '" x2="' + (x2 + nx * sg * hgt) + '" y2="' + (y2 + ny * sg * hgt) + '" stroke="#8A1C1C" stroke-width="1.5"/>';
        for (var a = 0; a <= cnt; a++) {
          var f = a / cnt, bx = x1 + (x2 - x1) * f, by = y1 + (y2 - y1) * f;
          s += '<line x1="' + (bx + nx * sg * hgt) + '" y1="' + (by + ny * sg * hgt) + '" x2="' + (bx + nx * sg * 5) + '" y2="' + (by + ny * sg * 5) + '" stroke="#8A1C1C" stroke-width="1.4" marker-end="url(#ah)"/>';
        }
        s += '<text x="' + ((x1 + x2) / 2 + nx * sg * (hgt + 12)) + '" y="' + ((y1 + y2) / 2 + ny * sg * (hgt + 12) + 4) + '" font-size="11" text-anchor="middle" style="fill:#8A1C1C">w = ' + fmt(Math.abs(ld.w), 4) + ' ' + U().dist + '</text>';
      } else if (ld.type === 'tri' && (+ld.w1 || +ld.w2)) {
        var t1 = +ld.w1 || 0, t2 = +ld.w2 || 0, mx = Math.max(Math.abs(t1), Math.abs(t2)), sgt = (Math.abs(t1) >= Math.abs(t2) ? t1 : t2) > 0 ? 1 : -1, cn = Math.max(3, Math.round(L / 34)), hh = 34;
        var h1 = 5 + (hh - 5) * Math.abs(t1) / mx, h2 = 5 + (hh - 5) * Math.abs(t2) / mx;
        if (!t1) h1 = 0; if (!t2) h2 = 0;
        s += '<line x1="' + (x1 + nx * sgt * h1) + '" y1="' + (y1 + ny * sgt * h1) + '" x2="' + (x2 + nx * sgt * h2) + '" y2="' + (y2 + ny * sgt * h2) + '" stroke="#8A1C1C" stroke-width="1.5"/>';
        for (var a2 = 0; a2 <= cn; a2++) {
          var f3 = a2 / cn, hx = h1 + (h2 - h1) * f3, bx3 = x1 + (x2 - x1) * f3, by3 = y1 + (y2 - y1) * f3;
          if (hx > 6) s += '<line x1="' + (bx3 + nx * sgt * hx) + '" y1="' + (by3 + ny * sgt * hx) + '" x2="' + (bx3 + nx * sgt * 5) + '" y2="' + (by3 + ny * sgt * 5) + '" stroke="#8A1C1C" stroke-width="1.4" marker-end="url(#ah)"/>';
        }
        s += '<text x="' + ((x1 + x2) / 2 + nx * sgt * (hh + 12)) + '" y="' + ((y1 + y2) / 2 + ny * sgt * (hh + 12) + 4) + '" font-size="11" text-anchor="middle" style="fill:#8A1C1C">' + fmt(Math.abs(t1), 4) + ' to ' + fmt(Math.abs(t2), 4) + ' ' + U().dist + '</text>';
      } else if (ld.type === 'moment' && +ld.M) {
        var f4 = Math.min(1, Math.max(0, (+ld.a || 0) / Lw)), bx4 = x1 + (x2 - x1) * f4, by4 = y1 + (y2 - y1) * f4, ccw = ld.M > 0, rr2 = 17;
        s += '<path d="M' + (bx4 + rr2) + ' ' + by4 + ' A' + rr2 + ' ' + rr2 + ' 0 1 ' + (ccw ? 0 : 1) + ' ' + (bx4 - rr2 * 0.2) + ' ' + (by4 + (ccw ? -1 : 1) * rr2 * 0.98) + '" fill="none" stroke="#8A1C1C" stroke-width="2" marker-end="url(#ah)"/><text x="' + (bx4 + rr2 + 8) + '" y="' + (by4 - rr2 - 8) + '" font-size="11" style="fill:#8A1C1C">' + fmt(Math.abs(ld.M), 4) + ' ' + U().mom + '</text>';
      } else if (ld.type === 'point' && +ld.P) {
        var f2 = Math.min(1, Math.max(0, (+ld.a || 0) / Lw)), bx2 = x1 + (x2 - x1) * f2, by2 = y1 + (y2 - y1) * f2, sg2 = ld.P > 0 ? 1 : -1;
        s += '<line x1="' + (bx2 + nx * sg2 * 44) + '" y1="' + (by2 + ny * sg2 * 44) + '" x2="' + (bx2 + nx * sg2 * 5) + '" y2="' + (by2 + ny * sg2 * 5) + '" stroke="#8A1C1C" stroke-width="2" marker-end="url(#ah)"/>';
        s += '<text x="' + (bx2 + nx * sg2 * 56) + '" y="' + (by2 + ny * sg2 * 56 + 4) + '" font-size="11" text-anchor="middle" style="fill:#8A1C1C">P = ' + fmt(Math.abs(ld.P), 4) + ' ' + U().force + '</text>';
      } else if (ld.type === 'fem') {
        s += '<text x="' + ((x1 + x2) / 2 + nx * 24) + '" y="' + ((y1 + y2) / 2 + ny * 24) + '" font-size="10.5" text-anchor="middle" style="fill:#8A1C1C">fixed-end values</text>';
      }
    });
    /* nodal loads */
    m.nodes.forEach(function (n) {
      var px = X(n.x), py = Y(frame ? n.y : 0), ld = n.load, L = 46;
      var fx = frame ? ld[0] : 0, fy = frame ? ld[1] : ld[0], mm = frame ? ld[2] : ld[1];
      if (+fx) { var sg = fx > 0 ? 1 : -1; s += '<line x1="' + (px - sg * L) + '" y1="' + py + '" x2="' + (px - sg * 4) + '" y2="' + py + '" stroke="#8A1C1C" stroke-width="2" marker-end="url(#ah)"/><text x="' + (px - sg * (L + 4)) + '" y="' + (py - 7) + '" font-size="11" text-anchor="' + (sg > 0 ? 'end' : 'start') + '" style="fill:#8A1C1C">' + fmt(Math.abs(fx), 4) + ' ' + U().force + '</text>'; }
      if (+fy) { var sy = fy > 0 ? 1 : -1; s += '<line x1="' + px + '" y1="' + (py + sy * L) + '" x2="' + px + '" y2="' + (py + sy * 4) + '" stroke="#8A1C1C" stroke-width="2" marker-end="url(#ah)"/><text x="' + (px + 8) + '" y="' + (py + sy * (L - 6)) + '" font-size="11" style="fill:#8A1C1C">' + fmt(Math.abs(fy), 4) + ' ' + U().force + '</text>'; }
      if (+mm) {
        var ccw = mm > 0, rr = 17;
        s += '<path d="M' + (px + rr) + ' ' + py + ' A' + rr + ' ' + rr + ' 0 1 ' + (ccw ? 0 : 1) + ' ' + (px - rr * 0.2) + ' ' + (py + (ccw ? -1 : 1) * rr * 0.98) + '" fill="none" stroke="#8A1C1C" stroke-width="2" marker-end="url(#ah)"/><text x="' + (px + rr + 4) + '" y="' + (py - rr - 2) + '" font-size="11" style="fill:#8A1C1C">' + fmt(Math.abs(mm), 4) + ' ' + U().mom + '</text>';
      }
    });
    /* support reactions */
    if (o.react && r && r.nodeR) {
      var RC = '#1F4E79';
      m.nodes.forEach(function (n, j) {
        var px = X(n.x), py = Y(frame ? n.y : 0), nr = r.nodeR[j], fxv = null, fyv = null, mv = null;
        if (frame) { fxv = nr[0]; fyv = nr[1]; mv = nr[2]; } else { fyv = nr[0]; mv = nr[1]; }
        var hasM = mv !== null && mv !== undefined && Math.abs(mv) > 1e-9, RT = hasM ? 44 : 32, RL = hasM ? (frame ? 40 : 38) : (frame ? 46 : 54), flip = px > W - 110;
        if (fyv !== null && fyv !== undefined && Math.abs(fyv) > 1e-9) {
          var up = fyv > 0, y0 = up ? py + RT + RL : py - RT - RL, y1 = up ? py + RT : py - RT;
          s += '<line x1="' + px + '" y1="' + y0 + '" x2="' + px + '" y2="' + y1 + '" stroke="' + RC + '" stroke-width="2.4" marker-end="url(#ahR)"/><text x="' + (flip ? px - 9 : px + 9) + '" y="' + (up ? y0 + 4 : y0 - 2) + '" font-size="12" font-weight="700" text-anchor="' + (flip ? 'end' : 'start') + '" style="fill:' + RC + '">' + fmt(Math.abs(fyv), 4) + ' ' + U().force + '</text>';
        }
        if (fxv !== null && fxv !== undefined && Math.abs(fxv) > 1e-9) {
          var rt = fxv > 0, x0 = rt ? px - RT - RL : px + RT + RL, x1 = rt ? px - RT : px + RT;
          s += '<line x1="' + x0 + '" y1="' + py + '" x2="' + x1 + '" y2="' + py + '" stroke="' + RC + '" stroke-width="2.4" marker-end="url(#ahR)"/><text x="' + (rt ? x0 : x0) + '" y="' + (py - 8) + '" font-size="12" font-weight="700" text-anchor="' + (rt ? 'start' : 'end') + '" style="fill:' + RC + '">' + fmt(Math.abs(fxv), 4) + ' ' + U().force + '</text>';
        }
        if (mv !== null && mv !== undefined && Math.abs(mv) > 1e-9) {
          var cw = mv > 0, q = 26;
          s += '<path d="M' + (px + q) + ' ' + py + ' A' + q + ' ' + q + ' 0 1 ' + (cw ? 0 : 1) + ' ' + (px - q * 0.2) + ' ' + (py + (cw ? -1 : 1) * q * 0.98) + '" fill="none" stroke="' + RC + '" stroke-width="2.4" marker-end="url(#ahR)"/><text x="' + (flip ? px - q - 6 : px + q + 6) + '" y="' + (py + q + 12) + '" font-size="12" font-weight="700" text-anchor="' + (flip ? 'end' : 'start') + '" style="fill:' + RC + '">' + fmt(Math.abs(mv), 4) + ' ' + U().mom + '</text>';
        }
      });
    }
    /* nodes and code numbers */
    m.nodes.forEach(function (n, j) {
      var px = X(n.x), py = Y(frame ? n.y : 0);
      s += '<circle cx="' + px + '" cy="' + py + '" r="11" fill="#fff" stroke="#18131F" stroke-width="1.8"/><text x="' + px + '" y="' + (py + 4.2) + '" font-size="12" font-weight="700" text-anchor="middle">' + (j + 1) + '</text>';
      if (o.codes && r) {
        var c = r.code[j], t = frame ? ('x' + c[0] + '  y' + c[1] + '  θ' + c[2]) : ('v' + c[0] + '  θ' + c[1]);
        t = frame ? ['(' + c[0] + ', ' + c[1] + ', ' + c[2] + ')'][0] : '(' + c[0] + ', ' + c[1] + ')';
        var dn = (frame ? n.load[1] : n.load[0]) < 0;
        s += '<text x="' + px + '" y="' + (dn ? py + 30 : py - 20) + '" font-size="10.5" text-anchor="middle" style="fill:#555555">' + t + '</text>';
      }
    });
    s += '</svg>';
    /* unique marker ids, because several drawings can sit in one page */
    var uid = (drawModel.n = (drawModel.n || 0) + 1);
    return s.replace(/(id="|url\(#)(ah2|ahR|ah)(?=["\)])/g, '$1$2_' + uid);
  }

  /* beam shear / moment charts */
  function beamChart(kind) {
    var r = state.res, m = state.model; if (!r || r.frame) return '';
    var W = 780, H = 200, padL = 56, padR = 30, padT = 40, padB = 28;
    var xs = m.nodes.map(function (n) { return +n.x; }), x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs);
    var segs = r.members.map(function (b, k) {
      var p = m.nodes[m.members[k].n1], pts = EN.diagram(b, 40).map(function (pt) { return { x: (+p.x) + pt.x, y: kind === 'V' ? pt.V : -pt.M * 0 + pt.M }; });
      return pts;
    });
    var vmax = 0; segs.forEach(function (g) { g.forEach(function (pt) { vmax = Math.max(vmax, Math.abs(pt.y)); }); });
    if (vmax < 1e-9) vmax = 1;
    var X = function (x) { return padL + (x - x0) / ((x1 - x0) || 1) * (W - padL - padR); };
    var mid = padT + (H - padT - padB) / 2, kk = (H - padT - padB) / 2 / vmax;
    var Y = function (v) { return kind === 'V' ? mid - v * kk : mid + v * kk; };
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + (kind === 'V' ? 'Shear force diagram' : 'Bending moment diagram') + '">';
    s += '<line x1="' + padL + '" y1="' + mid + '" x2="' + (W - padR) + '" y2="' + mid + '" stroke="#18131F" stroke-width="1.4"/>';
    m.nodes.forEach(function (n) { s += '<line x1="' + X(n.x) + '" y1="' + padT + '" x2="' + X(n.x) + '" y2="' + (H - padB) + '" stroke="#AFAAB6" stroke-dasharray="3 4"/>'; });
    segs.forEach(function (g) {
      var d = 'M' + X(g[0].x) + ' ' + mid;
      g.forEach(function (pt) { d += 'L' + X(pt.x) + ' ' + Y(pt.y); });
      d += 'L' + X(g[g.length - 1].x) + ' ' + mid + 'Z';
      s += '<path d="' + d + '" fill="rgba(25,25,25,.10)" stroke="#191919" stroke-width="1.6"/>';
      var show = [g[0], g[g.length - 1]];
      var ex = g.reduce(function (a, c) { return Math.abs(c.y) > Math.abs(a.y) ? c : a; }, g[0]);
      if (ex !== g[0] && ex !== g[g.length - 1] && Math.abs(ex.y) > 1e-6) show.push(ex);
      show.forEach(function (pt, j) {
        if (Math.abs(pt.y) < 1e-6) return;
        var above = (kind === 'V') ? pt.y > 0 : pt.y < 0, dxl = j === 0 ? 4 : (j === 1 ? -4 : 0);
        s += '<text x="' + (X(pt.x) + dxl) + '" y="' + (Y(pt.y) + (above ? -5 : 13)) + '" font-size="10.5" text-anchor="' + (j === 0 ? 'start' : (j === 1 ? 'end' : 'middle')) + '" style="fill:#191919">' + fmt(pt.y, 4) + '</text>';
      });
    });
    s += '<text x="8" y="14" font-size="10.5" style="fill:#555555">' + (kind === 'V' ? 'V (' + U().force + ')' : 'M (' + U().mom + '), drawn on the tension side') + '</text></svg>';
    return s;
  }


  /* ---------- glance, K heat map, animation, plain text ---------- */
  function updateGlance() {
    var el = $('#glance'); if (!el) return;
    var r = state.res; if (!r) { el.innerHTML = ''; return; }
    var rn = r.frame ? ['Rx', 'Ry', 'M'] : ['Ry', 'M'], sym = state.model.symbolic && !r.frame, t = '';
    r.R.forEach(function (v, k) {
      var l = r.label[r.nu + k + 1], mom = l.dof === (r.frame ? 2 : 1);
      t += '<tr><td>' + rn[l.dof] + ' at node ' + (l.node + 1) + '</td><td>' + fmt(v, 5) + ' ' + (mom ? U().mom : U().force) + '</td></tr>';
    });
    var mM = 0, mV = 0, dm = 0;
    r.members.forEach(function (b) { EN.diagram(b, 30).forEach(function (p) { mM = Math.max(mM, Math.abs(p.M)); mV = Math.max(mV, Math.abs(p.V)); dm = Math.max(dm, Math.hypot(p.u, p.v)); }); });
    t += '<tr><td>Max |M| in members</td><td>' + fmt(mM, 5) + ' ' + U().mom + '</td></tr><tr><td>Max |V| in members</td><td>' + fmt(mV, 5) + ' ' + U().force + '</td></tr><tr><td>Max displacement</td><td>' + fmt(dm, 4) + (sym ? ' (x 1/EI)' : ' ' + U().len) + '</td></tr>';
    el.innerHTML = '<div class="panel"><h2>Results</h2><div class="pad"><table class="rtab"><tbody>' + t + '</tbody></table></div></div>';
  }
  function kHTML(r, codes) {
    var n = r.n, mx = 0, i, j;
    r.K.forEach(function (row) { row.forEach(function (v) { mx = Math.max(mx, Math.abs(v)); }); });
    var contrib = {};
    r.members.forEach(function (b, k) { b.codes.forEach(function (ci, a) { b.codes.forEach(function (cj, c) { var key = (ci - 1) + ',' + (cj - 1); (contrib[key] = contrib[key] || []).push('member ' + (k + 1) + ': ' + fmt(b.kGlobal[a][c])); }); }); });
    var h = '<table class="mx"><tbody><tr><td></td>' + codes.map(function (c) { return '<th>' + c + '</th>'; }).join('') + '</tr>';
    for (i = 0; i < n; i++) {
      h += '<tr' + (i === r.nu - 1 ? ' class="cut-b"' : '') + '><td class="rl">' + codes[i] + '</td>';
      for (j = 0; j < n; j++) {
        var v = r.K[i][j], a = mx > 0 ? 0.04 + 0.34 * Math.abs(v) / mx : 0, key = i + ',' + j;
        var style = Math.abs(v) < 1e-10 ? '' : ' style="background:rgba(25,25,25,' + a.toFixed(3) + ')"';
        h += '<td class="' + (Math.abs(v) < 1e-10 ? 'z' : '') + (j === r.nu - 1 ? ' cut-r' : '') + '"' + style + ' title="K(' + (i + 1) + ',' + (j + 1) + ') = ' + (contrib[key] ? contrib[key].join(' + ') + ' = ' : '') + fmt(v) + '">' + fmt(v, 5) + '</td>';
      }
      h += '</tr>';
    }
    return h + '</tbody></table>';
  }
  var animTimer = null;
  function stopAnim() { if (animTimer) { clearInterval(animTimer); animTimer = null; } }
  function startAnim() {
    stopAnim();
    var t0 = performance.now();
    animTimer = setInterval(function () {
      var b = $('#big');
      if (!b || state.tab !== 'diagrams') { stopAnim(); return; }
      var f = 0.5 - 0.5 * Math.cos((performance.now() - t0) / 1000 * 2 * Math.PI / 2.6);
      b.innerHTML = drawModel({ def: true, bmd: state.bmd, codes: state.codes, animF: f });
    }, 60);
  }
  function toPlain() {
    var r = state.res, m = state.model, nm = dofNames(), L = [], sym = m.symbolic && !r.frame;
    L.push('STIFFNESS METHOD SOLUTION (' + (r.frame ? 'plane frame' : 'continuous beam') + ')');
    L.push('Sign convention: x right, y up, counter-clockwise positive. Units: ' + U().force + ', ' + U().len + ', rad.' + (sym ? ' EI is kept as a symbol (EI = 1 unit).' : ''));
    L.push(''); L.push('STEP 1: CODE NUMBERS (lowest numbers are the unknown displacements)');
    m.nodes.forEach(function (n, k) { L.push('Node ' + (k + 1) + ': ' + r.code[k].map(function (c, d) { return nm[d] + ' = ' + c + (n.rest[d] ? ' (known)' : ' (unknown)'); }).join(', ')); });
    L.push(''); L.push('STEP 2: MEMBER CONSTANTS');
    r.members.forEach(function (b, k) { L.push('Member ' + (k + 1) + ': L = ' + fmt(b.L) + ' m, EI = ' + fmt(b.EI) + ', 12EI/L3 = ' + fmt(12 * b.EI / Math.pow(b.L, 3)) + ', 6EI/L2 = ' + fmt(6 * b.EI / (b.L * b.L)) + ', 4EI/L = ' + fmt(4 * b.EI / b.L) + ', 2EI/L = ' + fmt(2 * b.EI / b.L) + (r.frame ? ', AE/L = ' + fmt(b.EA / b.L) : '')); });
    L.push(''); L.push('STEP 3 and 4: MEMBER MATRICES WITH CODE NUMBERS');
    r.members.forEach(function (b, k) { L.push('Member ' + (k + 1) + ' codes: ' + b.codes.join(', ')); b.kGlobal.forEach(function (row, a) { L.push('  row ' + b.codes[a] + ': ' + row.map(function (v) { return fmt(v, 5); }).join('   ')); }); });
    L.push(''); L.push('STEP 5: STRUCTURE STIFFNESS MATRIX K');
    r.K.forEach(function (row, i) { L.push('  row ' + (i + 1) + ': ' + row.map(function (v) { return fmt(v, 5); }).join('   ')); });
    L.push(''); L.push('STEP 6: Qk AND Dk');
    r.Qk.forEach(function (v, i) { L.push('Q' + (i + 1) + ' = ' + fmt(v) + '   (' + dofLabel(r, i + 1) + ')'); });
    r.Dk.forEach(function (v, i) { L.push('D' + (r.nu + i + 1) + ' = ' + fmt(v) + '   (' + dofLabel(r, r.nu + i + 1) + ')'); });
    L.push(''); L.push('STEP 7: UNKNOWN DISPLACEMENTS Du' + (sym ? ' (multiples of 1/EI)' : ''));
    r.Du.forEach(function (v, i) { L.push('D' + (i + 1) + ' = ' + fmt(v) + '   (' + dofLabel(r, i + 1) + ')'); });
    L.push(''); L.push('Step 8 and 9: REACTIONS (matrix value + original FEM = final)');
    r.Qu.forEach(function (v, k) { var c = r.nu + k + 1; L.push('Q' + c + ' (' + dofLabel(r, c) + '): ' + fmt(v) + ' + ' + fmt(r.Qfu[k]) + ' = ' + fmt(r.R[k])); });
    L.push(''); L.push('MEMBER END FORCES (local axes)');
    r.members.forEach(function (b, k) { var e = b.ends; L.push('Member ' + (k + 1) + ': near end V = ' + fmt(e.V1) + ', M = ' + fmt(e.M1) + (r.frame ? ', N = ' + fmt(e.N1) : '') + ' | far end V = ' + fmt(e.V2) + ', M = ' + fmt(e.M2) + (r.frame ? ', N = ' + fmt(e.N2) : '')); });
    return L.join('\n');
  }

  /* ---------- solution view ---------- */
  function mxHTML(M, rowCodes, colCodes, o) {
    o = o || {};
    var h = '<table class="mx"><tbody>';
    if (colCodes) { h += '<tr><td></td>'; colCodes.forEach(function (c) { h += '<th>' + c + '</th>'; }); h += '</tr>'; }
    M.forEach(function (row, i) {
      h += '<tr' + (o.cutRow === i ? ' class="cut-b"' : '') + '>';
      if (rowCodes) h += '<td class="rl">' + rowCodes[i] + '</td>';
      row.forEach(function (v, j) {
        var cls = (Math.abs(v) < 1e-10 ? 'z' : '') + (o.cutCol === j ? ' cut-r' : '') + (o.shadeRow !== undefined && i >= o.shadeRow ? ' ur' : '');
        h += '<td class="' + cls + '">' + fmt(v, o.sig || 5) + '</td>';
      });
      h += '</tr>';
    });
    return h + '</tbody></table>';
  }
  function dofLabel(r, c) { var l = r.label[c], nm = dofNames(); return 'node ' + (l.node + 1) + ' ' + nm[l.dof]; }

  function renderSolution() {
    var el = $('#v-solution');
    if (!state.res) { el.innerHTML = '<div class="panel"><div class="pad"><span class="en">Fix the model to see the steps.</span></div></div>'; return; }
    var r = state.res, m = state.model, frame = r.frame, sym = m.symbolic && !frame, nm = dofNames(), h = '', i, j;
    var unit = sym ? ' (in units of 1/EI)' : '';
    h += '<div class="stats"><div class="stat"><div class="k">Total DOF</div><div class="v">' + r.n + '</div></div><div class="stat"><div class="k">Unknown displacements</div><div class="v">' + r.nu + '</div></div><div class="stat"><div class="k">Known displacements</div><div class="v">' + (r.n - r.nu) + '</div></div><div class="stat"><div class="k">Members</div><div class="v">' + r.members.length + '</div></div></div>';
    h += '<div class="bar" style="margin-bottom:12px"><button class="btn" data-copy="1">Show the solution as plain text for my notes</button></div><div id="plain" style="margin-bottom:12px"></div>';
    if (r.warnings.length) h += '<div class="err">' + r.warnings.join('. ') + '</div>';
    /* step 1 */
    h += '<div class="panel"><h2><span><span class="n">Step 1</span> Number the nodes, members and degrees of freedom</span></h2><div class="pad scroll"><table class="dt"><thead><tr><th>Node</th>' + nm.map(function (n) { return '<th>code ' + n + '</th>'; }).join('') + '<th class="l">Type</th></tr></thead><tbody>';
    m.nodes.forEach(function (n, k) {
      h += '<tr><td>' + (k + 1) + '</td>' + r.code[k].map(function (c) { return '<td>' + c + '</td>'; }).join('') + '<td class="l">' + n.rest.map(function (v, d) { return nm[d] + (v ? ' known' : ' unknown'); }).join(', ') + '</td></tr>';
    });
    h += '</tbody></table><p class="note"><span class="en">The lowest code numbers (1 to ' + r.nu + ') go to the unknown displacements. The highest numbers (' + (r.nu + 1) + ' to ' + r.n + ') go to the restrained, known displacements.</span></p></div></div>';
    /* step 2 */
    h += '<div class="panel"><h2><span><span class="n">Step 2</span> Member constants</span></h2><div class="pad scroll"><table class="dt"><thead><tr><th>Member</th><th>L (' + U().len + ')</th><th>EI' + (sym ? ' (unit)' : ' (' + U().EIh + ')') + '</th>' + (frame ? '<th>AE/L (' + U().dist + ')</th>' : '') + '<th>12EI/L3</th><th>6EI/L2</th><th>4EI/L</th><th>2EI/L</th></tr></thead><tbody>';
    r.members.forEach(function (b, k) {
      h += '<tr><td>' + (k + 1) + '</td><td>' + fmt(b.L) + '</td><td>' + fmt(b.EI) + '</td>' + (frame ? '<td>' + fmt(b.EA / b.L) + '</td>' : '') + '<td>' + fmt(12 * b.EI / Math.pow(b.L, 3)) + '</td><td>' + fmt(6 * b.EI / (b.L * b.L)) + '</td><td>' + fmt(4 * b.EI / b.L) + '</td><td>' + fmt(2 * b.EI / b.L) + '</td></tr>';
    });
    h += '</tbody></table></div></div>';
    /* step 3 */
    h += '<div class="panel"><h2><span><span class="n">Step 3</span> Member stiffness matrix k′' + (frame ? ' (local axes)' : '') + '</span></h2><div class="pad scroll">';
    var lab = frame ? ['x′', 'y′', 'θ′', 'x′', 'y′', 'θ′'] : ['v', 'θ', 'v', 'θ'];
    r.members.forEach(function (b, k) {
      h += '<div class="lab">Member ' + (k + 1) + ' &middot; near node ' + (m.members[k].n1 + 1) + ', far node ' + (m.members[k].n2 + 1) + '</div>' + mxHTML(b.kLocal, lab.map(function (l, q) { return l; }), lab, {});
    });
    h += '<p class="note"><span class="en">The matrix is always symmetric about the diagonal. Rows and columns are ordered near end first, then far end.</span></p></div></div>';
    /* step 4 */
    h += '<div class="panel"><h2><span><span class="n">Step 4</span> ' + (frame ? 'Global member matrix k = T<sup>T</sup> k′ T, with code numbers' : 'Member matrix with code numbers (k = k′, axes are parallel)') + '</span></h2><div class="pad scroll">';
    r.members.forEach(function (b, k) {
      h += '<div class="lab">Member ' + (k + 1) + (frame ? ' &middot; λx = ' + fmt(b.cx, 4) + ', λy = ' + fmt(b.cy, 4) + (Math.abs(b.cy) < 1e-12 && b.cx > 0 ? ' (horizontal, k = k′)' : '') : '') + '</div>';
      h += mxHTML(b.kGlobal, b.codes, b.codes, {});
    });
    h += '</div></div>';
    /* step 5 */
    var codes = []; for (i = 1; i <= r.n; i++) codes.push(i);
    h += '<div class="panel"><h2><span><span class="n">Step 5</span> Structure stiffness matrix K = &Sigma; k</span></h2><div class="pad scroll">' + kHTML(r, codes) + '<p class="note"><span class="en">Hover a cell to see which members add to it. Entries that land on the same row and column are added. The lines separate the unknown DOFs (K11) from the known ones.' + (sym ? ' All values are multiplied by EI.' : '') + '</span></p></div></div>';
    /* step 6 */
    h += '<div class="panel"><h2><span><span class="n">Step 6</span> Load vector Q and displacement vector D</span></h2><div class="pad scroll"><table class="dt"><thead><tr><th>Code</th><th class="l">DOF</th><th>Applied load</th><th>Reversed FEM</th><th>Q</th><th>D</th></tr></thead><tbody>';
    for (i = 0; i < r.n; i++) {
      var u = i < r.nu;
      h += '<tr><td>' + (i + 1) + '</td><td class="l">' + dofLabel(r, i + 1) + '</td>';
      if (u) h += '<td>' + fmt(r.P[i]) + '</td><td>' + fmt(-r.Qf[i]) + '</td><td><b>' + fmt(r.Qk[i]) + '</b></td><td>D' + (i + 1) + ' unknown</td>';
      else h += '<td>-</td><td>-</td><td>Q' + (i + 1) + ' unknown (reaction)</td><td>' + fmt(r.Dk[i - r.nu]) + '</td>';
      h += '</tr>';
    }
    h += '</tbody></table><p class="note"><span class="en">Reversed FEM is the fixed-end force of the member load with its sign changed. It is added to the known forces Qk only. The original FEM is added back in step 9.</span></p></div></div>';
    /* step 7 */
    h += '<div class="panel"><h2><span><span class="n">Step 7</span> Partition and solve for the unknown displacements</span></h2><div class="pad scroll"><div class="eq">Qk = K<sub>11</sub> Du + K<sub>12</sub> Dk &nbsp;&rarr;&nbsp; Du = K<sub>11</sub><sup>-1</sup> (Qk - K<sub>12</sub> Dk)</div>';
    h += '<div class="lab">K11 (' + r.nu + ' x ' + r.nu + ')</div>' + mxHTML(r.K11, codes.slice(0, r.nu), codes.slice(0, r.nu), {}) + '<table class="dt" style="max-width:520px"><thead><tr><th>Unknown</th><th class="l">DOF</th><th>Value' + (sym ? ' (x 1/EI)' : '') + '</th></tr></thead><tbody>';
    r.Du.forEach(function (v, k) { h += '<tr><td>D' + (k + 1) + '</td><td class="l">' + dofLabel(r, k + 1) + '</td><td><b>' + fmt(v) + '</b> ' + (r.label[k + 1].dof === (frame ? 2 : 1) ? (sym ? '' : 'rad') : (sym ? '' : U().len)) + '</td></tr>'; });
    h += '</tbody></table></div></div>';
    /* step 8 + 9 */
    h += '<div class="panel"><h2><span><span class="n">Step 8 and 9</span> Support reactions Qu = K21 Du + K22 Dk, then add the original FEM</span></h2><div class="pad scroll"><table class="dt"><thead><tr><th>Code</th><th class="l">Reaction at</th><th>K21 Du + K22 Dk</th><th>+ original FEM</th><th>Final reaction</th></tr></thead><tbody>';
    r.Qu.forEach(function (v, k) {
      var c = r.nu + k + 1, unitR = (r.label[c].dof === (frame ? 2 : 1)) ? U().mom : U().force;
      h += '<tr><td>' + c + '</td><td class="l">' + dofLabel(r, c) + '</td><td>' + fmt(v) + '</td><td>' + fmt(r.Qfu[k]) + '</td><td><b>' + fmt(r.R[k]) + '</b> ' + unitR + '</td></tr>';
    });
    h += '</tbody></table>';
    /* equilibrium */
    var sx = 0, sy = 0;
    m.nodes.forEach(function (n, k) { sx += frame ? (+n.load[0] || 0) : 0; sy += frame ? (+n.load[1] || 0) : (+n.load[0] || 0); });
    r.R.forEach(function (v, k) { var l = r.label[r.nu + k + 1]; if (frame) { if (l.dof === 0) sx += v; else if (l.dof === 1) sy += v; } else if (l.dof === 0) sy += v; });
    r.members.forEach(function (b) { var tot = b.fem4[0] + b.fem4[2]; sx += b.cy * tot; sy += -b.cx * tot; });
    var okx = Math.abs(sx) < 1e-6 * Math.max(1, Math.abs(r.R.reduce(function (a, c) { return a + Math.abs(c); }, 0))), oky = Math.abs(sy) < 1e-6 * Math.max(1, r.R.reduce(function (a, c) { return a + Math.abs(c); }, 0));
    h += '<p class="note"><b>Force equilibrium check:</b> ' + (frame ? '&Sigma;Fx = ' + fmt(sx, 3) + ' &nbsp;' : '') + '&Sigma;Fy = ' + fmt(sy, 3) + ' &nbsp;<span class="' + (okx && oky ? 'ok' : 'bad') + '">' + (okx && oky ? 'balanced' : 'not balanced') + '</span></p></div></div>';
    h += '<div class="panel"><h2><span>Final result: support reactions</span></h2><div class="pad"><div id="rxn-s"></div><p class="note"><span class="en">Blue arrows are the support reactions, red is the applied load. Each arrow points in the direction the reaction acts on the structure. A moment arc is drawn counter-clockwise or clockwise as it acts.</span></p></div></div>';
    /* member end forces */
    h += '<div class="panel"><h2><span>Member end forces (local axes)</span></h2><div class="pad scroll"><table class="dt"><thead><tr><th>Member</th>' + (frame ? '<th>N near</th>' : '') + '<th>V near (' + U().force + ')</th><th>M near (' + U().mom + ')</th>' + (frame ? '<th>N far</th>' : '') + '<th>V far (' + U().force + ')</th><th>M far (' + U().mom + ')</th></tr></thead><tbody>';
    r.members.forEach(function (b, k) {
      var e = b.ends;
      h += '<tr><td>' + (k + 1) + '</td>' + (frame ? '<td>' + fmt(e.N1) + '</td>' : '') + '<td>' + fmt(e.V1) + '</td><td>' + fmt(e.M1) + '</td>' + (frame ? '<td>' + fmt(e.N2) + '</td>' : '') + '<td>' + fmt(e.V2) + '</td><td>' + fmt(e.M2) + '</td></tr>';
    });
    h += '</tbody></table><p class="note"><span class="en">q = k′ T D + FEM. Forces act on the member ends in local axes (V positive along +y′, M counter-clockwise positive' + (frame ? ', N positive in tension' : '') + ').</span></p></div></div>';
    el.innerHTML = h;
    drawInto($('#rxn-s'), { react: true });
  }

  /* ---------- diagrams ---------- */
  function renderDiagrams() {
    var el = $('#v-diagrams'), r = state.res;
    if (!r) { el.innerHTML = '<div class="panel"><div class="pad"><span class="en">Fix the model to see the diagrams.</span></div></div>'; return; }
    var frame = r.frame, h = '';
    h += '<div class="panel"><h2><span>Support reactions</span></h2><div class="pad"><div id="rxn-d"></div><p class="note"><span class="en">Blue is the support reactions, red is the applied load. Arrows show the direction each reaction acts on the structure.</span></p></div></div>';
    h += '<div class="panel"><h2><span>Structure, deformed shape and bending moment</span></h2><div class="pad"><div class="bar" style="margin-bottom:10px"><div class="chips"><button class="chip" data-tog="def" aria-pressed="' + state.def + '">Deformed shape</button><button class="chip" data-tog="bmd" aria-pressed="' + state.bmd + '">Bending moment</button><button class="chip" data-tog="codes" aria-pressed="' + state.codes + '">Code numbers</button><button class="chip" data-tog="anim" aria-pressed="' + !!state.anim + '">Animate</button></div><label class="range">Magnification <input type="range" id="mag" min="0.25" max="4" step="0.05" value="' + state.mag + '"></label></div><div id="big"></div>';
    h += '<p class="note"><span class="en">The deformed shape is magnified for visibility. Moment is plotted on the tension side. Red is load, black is result. Numbers in brackets are code numbers.</span></p></div></div>';
    if (!frame) {
      h += '<div class="panel"><h2><span>Shear force diagram</span></h2><div class="pad">' + beamChart('V') + '</div></div>';
      h += '<div class="panel"><h2><span>Bending moment diagram</span></h2><div class="pad">' + beamChart('M') + '</div></div>';
    }
    h += '<div class="panel"><h2><span>Displacements at the nodes</span></h2><div class="pad scroll"><table class="dt"><thead><tr><th>Node</th>' + dofNames().map(function (n) { return '<th>' + n + (n === 'θ' ? ' (rad)' : ' (' + U().len + ')') + '</th>'; }).join('') + '</tr></thead><tbody>';
    state.model.nodes.forEach(function (n, k) { h += '<tr><td>' + (k + 1) + '</td>' + r.nodeD[k].map(function (v) { return '<td>' + fmt(v) + '</td>'; }).join('') + '</tr>'; });
    h += '</tbody></table>' + (state.model.symbolic && !frame ? '<p class="note"><span class="en">Values are multiples of 1/EI.</span></p>' : '') + '</div></div>';
    el.innerHTML = h;
    $('#big').innerHTML = drawModel({ def: state.def, bmd: state.bmd, codes: state.codes });
    drawInto($('#rxn-d'), { react: true });
  }

  /* ---------- events ---------- */
  function setPath(obj, path, val) { var k = path.split('.'); for (var i = 0; i < k.length - 1; i++) obj = obj[k[i]]; obj[k[k.length - 1]] = val; }
  function loadPreset(k) { state.model = clone(PR[k].model); state.preset = k; state.dirty = false; refresh(true); }
  /* round US starting values for the default frame (20 ft members, 20 kip load) */
  function usFrameDefaults(mod) {
    mod.nodes[1].x = 20; mod.nodes[2].x = 20; mod.nodes[2].y = -20;
    mod.nodes[1].load = [20, 0, 0];
    mod.members.forEach(function (b) { b.E = 29000; b.I = 1000; b.A = 20; });
  }
  function setUnits(u) {
    var m = state.model; if ((m.units === 'us' ? 'us' : 'si') === u) return;
    var from = UNITS[m.units === 'us' ? 'us' : 'si'].mats, to = UNITS[u].mats;
    m.members.forEach(function (b) { from.forEach(function (q, k) { if (+b.E === q[1]) b.E = to[k][1]; }); });
    m.units = u; state.dirty = true; refresh(true);
  }
  function touch(full) { state.dirty = true; refresh(full); }

  document.addEventListener('input', function (e) {
    var t = e.target;
    if (t.id === 'mag') { state.mag = +t.value; var b = $('#big'); if (b) b.innerHTML = drawModel({ def: state.def, bmd: state.bmd, codes: state.codes }); return; }
    if (t.dataset && t.dataset.p && t.tagName === 'INPUT') {
      var v = parseFloat(t.value); setPath(state.model, t.dataset.p, isNaN(v) ? 0 : v);
      var em = /^members\.(\d+)\.E$/.exec(t.dataset.p);
      if (em) { var ms = document.querySelector('select[data-mat="' + em[1] + '"]'); if (ms) { var ix = U().mats.map(function (q) { return q[1]; }).indexOf(+v); ms.value = String(ix); } }
      touch(false);
    }
  });
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t.id === 'sym') { state.model.symbolic = t.checked; state.model.members.forEach(function (b) { if (t.checked) { b.E = 1; b.I = 1; } else if (state.model.units === 'us') { b.E = 29000; b.I = 1000; } else { b.E = 200; b.I = 100; } }); touch(true); return; }
    if (t.dataset.mat !== undefined) { var mv = +t.value, ME = U().mats.map(function (q) { return q[1]; }); if (mv >= 0) { state.model.members[+t.dataset.mat].E = ME[mv]; touch(true); } return; }
    if (t.dataset.sup !== undefined) { var i = +t.dataset.sup, v = +t.value; if (v >= 0) { var n = state.model.nodes[i]; n.rest = supList()[v][1].slice(); n.settle = n.settle.map(function (s, d) { return n.rest[d] ? s : 0; }); touch(true); } return; }
    if (t.dataset.ltype !== undefined) { var mb = state.model.members[+t.dataset.ltype]; var ty = t.value; mb.load = ty === 'udl' ? { type: 'udl', w: 0 } : ty === 'tri' ? { type: 'tri', w1: 0, w2: 0 } : ty === 'point' ? { type: 'point', P: 0, a: 0 } : ty === 'moment' ? { type: 'moment', M: 0, a: 0 } : ty === 'fem' ? { type: 'fem', fem: [0, 0, 0, 0] } : { type: 'none' }; touch(true); return; }
    if (t.dataset.p && t.tagName === 'SELECT') { setPath(state.model, t.dataset.p, +t.value); touch(false); }
  });
  document.addEventListener('click', function (e) {
    var t = e.target.closest('button'); if (!t) return;
    var m = state.model, frame = m.mode === 'frame', d = t.dataset;
    if (d.tab) { setTab(d.tab); return; }
    if (d.mode) {
      if (d.mode === m.mode) return;
      var nm = frame ? { mode: 'beam' } : { mode: 'frame' };
      var base = nm.mode === 'beam' ? PR.ex61.model : PR.ex71.model, un = m.units;
      state.model = clone(base); state.preset = 'custom'; state.dirty = true;
      if (un === 'us') { state.model.units = 'us'; if (nm.mode === 'frame') usFrameDefaults(state.model); }
      refresh(true); return;
    }
    if (d.units) { setUnits(d.units); return; }
    if (d.preset) { loadPreset(d.preset); if (d.go) setTab(d.go); return; }
    if (d.addnode) {
      var last = m.nodes[m.nodes.length - 1] || { x: 0, y: 0 };
      m.nodes.push(frame ? { x: last.x + 3, y: last.y, rest: [false, false, false], settle: [0, 0, 0], load: [0, 0, 0] } : { x: last.x + 3, y: 0, rest: [false, false], settle: [0, 0], load: [0, 0] }); touch(true); return;
    }
    if (d.delnode !== undefined) {
      var k = +d.delnode;
      if (m.members.some(function (b) { return b.n1 === k || b.n2 === k; })) { $('#err').innerHTML = '<div class="err"><span>Remove the members attached to node ' + (k + 1) + ' first.</span></div>'; return; }
      m.nodes.splice(k, 1); m.members.forEach(function (b) { if (b.n1 > k) b.n1--; if (b.n2 > k) b.n2--; }); touch(true); return;
    }
    if (d.addmem) {
      var a = m.nodes.length >= 2 ? m.nodes.length - 2 : 0, ref = m.members[m.members.length - 1] || { E: frame ? 200 : 1, I: frame ? 100 : 1, A: 5000 };
      m.members.push({ n1: a, n2: Math.min(a + 1, m.nodes.length - 1), E: ref.E, I: ref.I, A: ref.A || 0, load: { type: 'none' } }); touch(true); return;
    }
    if (d.delmem !== undefined) { m.members.splice(+d.delmem, 1); touch(true); return; }
    if (d.tog) { state[d.tog] = !state[d.tog]; renderDiagrams(); if (state.anim) startAnim(); else stopAnim(); return; }
    if (d.copy) { var pl = $('#plain'); if (pl) { var txt = toPlain(); pl.innerHTML = '<textarea readonly rows="18" style="width:100%;font-family:var(--text);font-size:13px;border:1px solid var(--rule);padding:8px">' + esc(txt) + '</textarea>'; var ta = pl.firstChild; ta.focus(); ta.select(); try { navigator.clipboard.writeText(txt).catch(function () {}); } catch (x) {} } return; }
  });
  function setTab(t) {
    state.tab = t; document.body.dataset.tab = t;
    document.querySelectorAll('nav button').forEach(function (b) { b.setAttribute('aria-selected', b.dataset.tab === t ? 'true' : 'false'); });
    document.querySelectorAll('.view').forEach(function (v) { v.hidden = v.id !== 'v-' + t; });
    stopAnim(); state.anim = false;
    if (t === 'solution') renderSolution(); else if (t === 'diagrams') renderDiagrams(); else if (window.StiffExtra) window.StiffExtra.render(t);
    window.scrollTo(0, 0);
  }
  document.querySelectorAll('nav button').forEach(function (b) { b.dataset.tab = b.dataset.tab; });

  window.StiffApp = { U: U, state: state, fmt: fmt, clone: clone, loadModel: function (model, key) { state.model = clone(model); state.preset = key || 'custom'; state.dirty = true; refresh(true); } };
  refresh(true);
})();
