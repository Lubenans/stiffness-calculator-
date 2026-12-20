/* Learn, Assembly, Practice and Quiz tabs. Needs window.StiffApp from app.js. */
(function () {
  'use strict';
  var A = window.StiffApp, EN = window.StiffEngine, PRE = window.StiffPresets;
  if (!A) return;
  var $ = function (s) { return document.querySelector(s); };
  var fmt = A.fmt;
  var rnd = function (a, b) { return a + Math.floor(Math.random() * (b - a + 1)); };
  var pick = function (a) { return a[Math.floor(Math.random() * a.length)]; };
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function panel(title, ar, body) { return '<div class="panel"><h2><span>' + title + '</span></h2><div class="pad">' + body + '</div></div>'; }
  function noModel() { return panel('No solution yet', '', '<p class="note" style="margin:0"><span class="en">Fix the model first. The tab uses the structure from the Model tab.</span></p>'); }

  /* ================= LEARN ================= */
  var LS = { L: 4, k: 1, j: 0 };
  var F = [['12EI/L³', '6EI/L²', '-12EI/L³', '6EI/L²'], ['6EI/L²', '4EI/L', '-6EI/L²', '2EI/L'], ['-12EI/L³', '-6EI/L²', '12EI/L³', '-6EI/L²'], ['6EI/L²', '2EI/L', '-6EI/L²', '4EI/L']];
  var DN = ['v1', 'θ1', 'v2', 'θ2'], FN = ['F1', 'M1', 'F2', 'M2'];
  function kmat(L, EI) { var a = 12 * EI / Math.pow(L, 3), b = 6 * EI / (L * L), c = 4 * EI / L, d = 2 * EI / L; return [[a, b, -a, b], [b, c, -b, d], [-a, -b, a, -b], [b, d, -b, c]]; }
  function shape(j, L, xi) {
    if (j === 0) return 1 - 3 * xi * xi + 2 * xi * xi * xi;
    if (j === 1) return L * (xi - 2 * xi * xi + xi * xi * xi);
    if (j === 2) return 3 * xi * xi - 2 * xi * xi * xi;
    return L * (-xi * xi + xi * xi * xi);
  }
  var LTXT = [
    ['Move the near end up by one unit and hold every other displacement at zero. The four end forces needed to hold this shape are column 1 of k′.', ''],
    ['Rotate the near end by one radian (counter-clockwise) with every other displacement held at zero. The end forces are column 2 of k′.', ''],
    ['Move the far end up by one unit and hold every other displacement at zero. The end forces are column 3 of k′.', ''],
    ['Rotate the far end by one radian (counter-clockwise) with every other displacement held at zero. The end forces are column 4 of k′.', '']
  ];
  function arc(x, y, ccw, r) {
    return '<path d="M' + (x + r) + ' ' + y + ' A' + r + ' ' + r + ' 0 1 ' + (ccw ? 0 : 1) + ' ' + (x - r * 0.2) + ' ' + (y + (ccw ? -1 : 1) * r * 0.98) + '" fill="none" stroke="#8A1C1C" stroke-width="2.2" marker-end="url(#lah)"/>';
  }
  function learnOut() {
    var L = LS.L, EI = LS.k, j = LS.j, k = kmat(L, EI), col = k.map(function (r) { return r[j]; });
    var W = 780, H = 330, x0 = 130, x1 = 650, y0 = 170, i, s = '';
    var pts = [], amp = 0;
    for (i = 0; i <= 40; i++) { var v = shape(j, L, i / 40); pts.push(v); amp = Math.max(amp, Math.abs(v)); }
    var sc = 62 / (amp || 1);
    var py = function (v) { return y0 - v * sc; };
    s += '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Deformed shape for a unit displacement"><defs><marker id="lah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#8A1C1C"/></marker></defs>';
    s += '<line x1="' + x0 + '" y1="' + y0 + '" x2="' + x1 + '" y2="' + y0 + '" stroke="#AFAAB6" stroke-dasharray="4 4"/>';
    var d = ''; pts.forEach(function (v, q) { d += (q ? 'L' : 'M') + (x0 + (x1 - x0) * q / 40) + ' ' + py(v); });
    s += '<path d="' + d + '" fill="none" stroke="#18131F" stroke-width="3.6"/>';
    var ends = [{ x: x0, y: py(pts[0]), side: -1 }, { x: x1, y: py(pts[40]), side: 1 }];
    ends.forEach(function (e, q) {
      s += '<circle cx="' + e.x + '" cy="' + e.y + '" r="10" fill="#fff" stroke="#18131F" stroke-width="1.8"/><text x="' + e.x + '" y="' + (e.y + 4) + '" font-size="11" font-weight="700" text-anchor="middle">' + (q + 1) + '</text>';
      var shear = col[q * 2], mom = col[q * 2 + 1], maxS = Math.max(Math.abs(col[0]), Math.abs(col[2]), 1e-9);
      if (Math.abs(shear) > 1e-9) {
        var len = 26 + 44 * Math.abs(shear) / maxS, sg = shear > 0 ? 1 : -1;
        s += '<line x1="' + e.x + '" y1="' + (e.y - sg * 12) + '" x2="' + e.x + '" y2="' + (e.y - sg * (12 + len)) + '" stroke="#8A1C1C" stroke-width="2.4" marker-end="url(#lah)"/>';
        s += '<text x="' + (e.x + e.side * 14) + '" y="' + (e.y - sg * (12 + len / 2) + 4) + '" font-size="11.5" text-anchor="' + (e.side < 0 ? 'end' : 'start') + '" style="fill:#8A1C1C">' + F[q * 2][j] + ' = ' + fmt(shear, 4) + '</text>';
      } else s += '<text x="' + (e.x + e.side * 14) + '" y="' + (e.y - 24) + '" font-size="11.5" text-anchor="' + (e.side < 0 ? 'end' : 'start') + '" style="fill:#555555">F' + (q + 1) + ' = 0</text>';
      if (Math.abs(mom) > 1e-9) {
        s += arc(e.x, e.y + 54 * 0, mom > 0, 24);
        s += '<text x="' + (e.x + e.side * 34) + '" y="' + (shear > 0 ? e.y + 46 : e.y - 34) + '" font-size="11.5" text-anchor="' + (e.side < 0 ? 'end' : 'start') + '" style="fill:#8A1C1C">' + F[q * 2 + 1][j] + ' = ' + fmt(mom, 4) + '</text>';
      } else s += '<text x="' + (e.x + e.side * 14) + '" y="' + (shear > 0 ? e.y + 46 : e.y - 34) + '" font-size="11.5" text-anchor="' + (e.side < 0 ? 'end' : 'start') + '" style="fill:#555555">M' + (q + 1) + ' = 0</text>';
    });
    var disp = [0, 0, 0, 0]; disp[j] = 1;
    s += '<text x="' + (W / 2) + '" y="' + (H - 14) + '" font-size="12" text-anchor="middle" style="fill:#555555">Imposed: v1 = ' + disp[0] + ', θ1 = ' + disp[1] + ', v2 = ' + disp[2] + ', θ2 = ' + disp[3] + '  (shape drawn exaggerated)</text></svg>';
    var m = '<table class="mx"><tbody><tr><td></td>' + DN.map(function (n, q) { return '<th class="' + (q === j ? 'colh' : '') + '">' + n + '</th>'; }).join('') + '</tr>';
    k.forEach(function (row, r) { m += '<tr><td class="rl">' + FN[r] + '</td>' + row.map(function (v, c) { return '<td class="' + (c === j ? 'colon' : '') + '">' + fmt(v, 5) + '</td>'; }).join('') + '</tr>'; });
    m += '</tbody></table>';
    return '<div>' + s + '</div><div class="scroll">' + m + '</div><p class="note"><span class="en">' + LTXT[j][0] + '</span></p>';
  }
  function renderLearn() {
    var h = '<div class="bar" style="margin-bottom:12px"><div class="fld"><span class="lab">Imposed unit displacement</span><div class="seg" id="lrnSeg">';
    DN.forEach(function (n, q) { h += '<button data-lrnj="' + q + '" aria-pressed="' + (LS.j === q) + '">' + n + ' = 1</button>'; });
    h += '</div></div><label class="range">L (' + A.U().len + ') <input type="range" id="lrnL" min="2" max="10" step="0.5" value="' + LS.L + '"> <span id="lrnLv">' + LS.L + '</span></label><label class="range">EI (units) <input type="range" id="lrnK" min="1" max="5" step="0.5" value="' + LS.k + '"> <span id="lrnKv">' + LS.k + '</span></label></div><div id="lrnOut"></div>';
    $('#v-learn').innerHTML = panel('Where the stiffness coefficients come from', '', h) +
      panel('Why the matrix is symmetric', '', '<p class="note" style="margin:0"><span class="en">Force at end i caused by a unit displacement at end j equals the force at end j caused by a unit displacement at end i (Maxwell-Betti). Change L and watch 12EI/L³ drop quickly while 4EI/L changes slowly.</span></p>');
    $('#lrnOut').innerHTML = learnOut();
  }

  /* ================= ASSEMBLY ================= */
  var AS = { step: 0, timer: null };
  function asmStop() { if (AS.timer) { clearInterval(AS.timer); AS.timer = null; } }
  function renderAsm() {
    var r = A.state.res, el = $('#v-assembly');
    if (!r) { el.innerHTML = noModel(); return; }
    var m = r.members.length, n = r.n, i, j, k;
    AS.step = Math.max(0, Math.min(AS.step, m));
    var Kp = [], cur = {}, prev = {};
    for (i = 0; i < n; i++) Kp.push(new Array(n).fill(0));
    for (k = 0; k < AS.step; k++) {
      var b = r.members[k];
      b.codes.forEach(function (ci, a) { b.codes.forEach(function (cj, c) {
        Kp[ci - 1][cj - 1] += b.kGlobal[a][c];
        var key = (ci - 1) + ',' + (cj - 1);
        if (k === AS.step - 1) cur[key] = 1; else prev[key] = 1;
      }); });
    }
    var codes = []; for (i = 1; i <= n; i++) codes.push(i);
    var h = '<div class="bar" style="margin-bottom:10px"><button class="btn" data-asm="reset">Reset</button><button class="btn" data-asm="back">Back</button><button class="btn" data-asm="next">Next member</button><button class="btn" data-asm="play">' + (AS.timer ? 'Stop' : 'Play') + '</button><span class="lab" style="align-self:center">Member ' + AS.step + ' of ' + m + ' added</span></div>';
    h += '<div class="scroll"><table class="mx"><tbody><tr><td></td>' + codes.map(function (c) { return '<th>' + c + '</th>'; }).join('') + '</tr>';
    for (i = 0; i < n; i++) {
      h += '<tr' + (i === r.nu - 1 ? ' class="cut-b"' : '') + '><td class="rl">' + (i + 1) + '</td>';
      for (j = 0; j < n; j++) {
        var key = i + ',' + j, cls = '';
        if (cur[key] && prev[key]) cls = 'ov'; else if (cur[key]) cls = 'hl';
        if (j === r.nu - 1) cls += ' cut-r';
        h += '<td class="' + cls + '">' + (Math.abs(Kp[i][j]) < 1e-10 ? '<span style="color:#AFAAB6">0</span>' : fmt(Kp[i][j], 5)) + '</td>';
      }
      h += '</tr>';
    }
    h += '</tbody></table></div><div class="legend"><span><i class="sw hl"></i>entry added by the current member</span><span><i class="sw ov"></i>entry that already held a value, so the two are summed</span></div>';
    if (AS.step > 0) {
      var cb = r.members[AS.step - 1], mm = A.state.model.members[AS.step - 1];
      h += '<div class="lab" style="margin-top:12px">Member ' + AS.step + ' &middot; near node ' + (mm.n1 + 1) + ', far node ' + (mm.n2 + 1) + ' &middot; codes ' + cb.codes.join(', ') + '</div>';
      h += '<div class="scroll"><table class="mx"><tbody><tr><td></td>' + cb.codes.map(function (c) { return '<th>' + c + '</th>'; }).join('') + '</tr>' + cb.kGlobal.map(function (row, a) { return '<tr><td class="rl">' + cb.codes[a] + '</td>' + row.map(function (v) { return '<td>' + fmt(v, 5) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
    }
    h += '<p class="note"><span class="en">Each entry of k goes to the row and column given by its code numbers. Where two members share a node, entries land on the same cell and are added.</span></p>';
    el.innerHTML = panel('Build K one member at a time', '', h);
  }

  /* ================= PRACTICE ================= */
  var PS = { sig: '', qs: [], i: 0, log: [], tries: 0, shown: false, hint: false, skipped: null };
  function parseNum(s) {
    s = String(s).trim().replace(/,/g, '.').replace(/−/g, '-');
    var m = s.match(/^(-?[\d.]+(?:e-?\d+)?)\s*\/\s*(-?[\d.]+)$/i);
    if (m) return parseFloat(m[1]) / parseFloat(m[2]);
    var v = parseFloat(s); return isNaN(v) ? NaN : v;
  }
  function dofName(r, c) { var l = r.label[c], nm = r.frame ? ['horizontal displacement', 'vertical displacement', 'rotation'] : ['vertical displacement', 'rotation']; return nm[l.dof] + ' at node ' + (l.node + 1); }
  function buildQs() {
    var r = A.state.res, m = A.state.model, sym = m.symbolic && !r.frame, qs = [], i;
    var b = r.members[0], EIs = sym ? fmt(b.EI) + ' (in units of EI)' : fmt(b.EI) + ' ' + A.U().EI;
    var base = 'Member 1 has L = ' + fmt(b.L) + ' m and EI = ' + EIs + '. ';
    qs.push({ q: base + 'Calculate 12EI/L³.', a: 12 * b.EI / Math.pow(b.L, 3), hint: '12EI/L³ with the values above.' });
    qs.push({ q: 'For the same member, calculate 6EI/L².', a: 6 * b.EI / (b.L * b.L), hint: '6EI/L².' });
    qs.push({ q: 'Calculate 4EI/L.', a: 4 * b.EI / b.L, hint: '4EI/L.' });
    qs.push({ q: 'Calculate 2EI/L.', a: 2 * b.EI / b.L, hint: '2EI/L.' });
    if (r.frame) {
      qs.push({ q: 'Member 1 has A = ' + fmt(A.state.model.members[0].A) + ' ' + A.U().At + ' and E = ' + fmt(A.state.model.members[0].E) + ' ' + A.U().E + '. Calculate AE/L in ' + A.U().dist + '.', a: b.EA / b.L, hint: (A.state.model.units === 'us' ? 'E in ksi times A in in2 gives AE in kip. Divide by L in ft.' : 'Convert E to kN/m2 first: 1 GPa = 1e6 kN/m2.') });
      qs.push({ q: 'Calculate λx = (xF - xN)/L for member 1.', a: b.cx, hint: 'Far node x minus near node x, divided by the member length.' });
      qs.push({ q: 'Calculate λy = (yF - yN)/L for member 1.', a: b.cy, hint: 'Far node y minus near node y, divided by the member length.' });
    }
    var nm = r.frame ? ['horizontal displacement', 'vertical displacement', 'rotation'] : ['vertical displacement', 'rotation'];
    var nodeA = 0, nodeB = A.state.model.nodes.length - 1;
    qs.push({ q: 'What is the code number of the ' + dofName(r, r.code[nodeA][r.frame ? 2 : 1]).replace(/ at node.*/, '') + ' at node ' + (nodeA + 1) + '?', a: r.code[nodeA][r.frame ? 2 : 1], int: true, hint: 'Unknown displacements are numbered first, known ones last.' });
    qs.push({ q: 'What is the code number of the ' + nm[0] + ' at node ' + (nodeB + 1) + '?', a: r.code[nodeB][0], int: true, hint: 'Unknown displacements are numbered first, known ones last.' });
    qs.push({ q: 'What is K(1,1) of the structure stiffness matrix' + (sym ? ' (multiple of EI)' : '') + '?', a: r.K[0][0], hint: 'Add the entries of every member matrix that has code 1 in both its row and column.' });
    if (r.nu > 1 && Math.abs(r.K[0][1]) > 1e-9) qs.push({ q: 'What is K(1,2)' + (sym ? ' (multiple of EI)' : '') + '?', a: r.K[0][1], hint: 'Entries whose row code is 1 and column code is 2.' });
    qs.push({ q: 'What is K(' + r.nu + ',' + r.nu + ')' + (sym ? ' (multiple of EI)' : '') + '?', a: r.K[r.nu - 1][r.nu - 1], hint: 'The last unknown DOF. Add every member entry with that code on the diagonal.' });
    for (i = 0; i < r.nu; i++) if (Math.abs(r.Qk[i]) > 1e-9) { qs.push({ q: 'What is the known force Qk at code ' + (i + 1) + ' (' + dofName(r, i + 1) + '), including any reversed FEM?', a: r.Qk[i], hint: 'Applied load plus the reversed fixed-end force. Check the arrow direction for the sign.' }); break; }
    qs.push({ q: 'Solve Qk = K11 Du. What is D1' + (sym ? ' (multiple of 1/EI)' : ' (' + A.U().len + ' or rad)') + '?', a: r.Du[0], hint: 'Write the first row of Qk = K11 Du and solve all ' + r.nu + ' equations together.' });
    if (r.nu > 1) qs.push({ q: 'What is D' + r.nu + ' (' + dofName(r, r.nu) + ')' + (sym ? ' (multiple of 1/EI)' : '') + '?', a: r.Du[r.nu - 1], hint: 'From the same solved vector Du.' });
    var bi = 0; r.R.forEach(function (v, q) { if (Math.abs(v) > Math.abs(r.R[bi])) bi = q; });
    qs.push({ q: 'What is the final reaction at code ' + (r.nu + bi + 1) + ' (' + dofName(r, r.nu + bi + 1) + ')? Include the original fixed-end force.', a: r.R[bi], hint: 'Qu = K21 Du + K22 Dk, then add the original FEM at supports of loaded members.' });
    return qs;
  }
  function ensurePractice() {
    var sig = JSON.stringify(A.state.model);
    if (sig !== PS.sig && A.state.res) { PS.sig = sig; PS.qs = buildQs(); PS.i = 0; PS.log = []; PS.tries = 0; PS.hint = false; PS.skipped = null; }
  }
  function randomBeam() {
    var t = rnd(1, 3), L1 = rnd(2, 6), L2 = rnd(2, 6), w = rnd(2, 8) * 5, P = rnd(1, 6) * 5;
    function nd(x, rest, load) { return { x: x, y: 0, rest: rest, load: load || [0, 0], settle: [0, 0] }; }
    function mb(a, b, ld) { return { n1: a, n2: b, E: 1, I: 1, A: 0, load: ld || { type: 'none' } }; }
    if (t === 1) return { mode: 'beam', symbolic: true, nodes: [nd(0, [true, true]), nd(L1, [true, false]), nd(L1 + L2, [true, false])], members: [mb(0, 1, { type: 'udl', w: w }), mb(1, 2)] };
    if (t === 2) return { mode: 'beam', symbolic: true, nodes: [nd(0, [true, false]), nd(L1, [true, false]), nd(L1 + L2, [false, false], [-P, 0])], members: [mb(0, 1), mb(1, 2)] };
    return { mode: 'beam', symbolic: true, nodes: [nd(0, [true, true]), nd(L1, [true, false]), nd(L1 + L2, [true, true])], members: [mb(0, 1, { type: 'udl', w: w }), mb(1, 2)] };
  }
  function renderPractice() {
    var el = $('#v-practice'), r = A.state.res;
    if (!r) { el.innerHTML = noModel(); return; }
    ensurePractice();
    var n = PS.qs.length, h = '';
    h += '<div class="bar" style="margin-bottom:12px"><button class="btn" data-prc="random">New random beam problem</button><button class="btn" data-prc="restart">Restart questions</button><span class="lab" style="align-self:center">Working on: ' + 'the model in the Model tab' + '</span></div>';
    h += '<div class="stats" style="grid-template-columns:repeat(3,1fr)"><div class="stat"><div class="k">Question</div><div class="v">' + Math.min(PS.i + 1, n) + '<small>of ' + n + '</small></div></div><div class="stat"><div class="k">Correct</div><div class="v">' + PS.log.filter(function (x) { return x.ok; }).length + '</div></div><div class="stat"><div class="k">Skipped</div><div class="v">' + PS.log.filter(function (x) { return !x.ok; }).length + '</div></div></div>';
    if (PS.i >= n) {
      h += '<p class="note"><span class="en">All questions done. Open the Solution steps tab to compare with the full hand solution, or start a new random problem.</span></p>';
    } else {
      var q = PS.qs[PS.i];
      h += '<div class="qcard"><div class="qn">Question ' + (PS.i + 1) + '</div><div class="qt">' + esc(q.q) + '</div>';
      if (PS.skipped !== null) {
        h += '<div class="qans">Model answer: <b>' + fmt(q.a, 5) + '</b></div><p style="margin:12px 0 0"><button class="btn" data-prc="next">Next question</button></p>';
      } else {
        h += '<div class="bar" style="margin-top:10px;gap:8px"><input type="text" id="prcIn" class="num" style="max-width:200px" placeholder="your answer" autocomplete="off"><button class="btn" data-prc="check">Check</button><button class="btn sm" data-prc="hint">Show formula</button><button class="btn sm" data-prc="skip">Skip</button></div>';
        if (PS.tries) h += '<div class="bad" style="margin-top:8px">Not yet. Check the sign and the units, then try again.</div>';
        if (PS.hint) h += '<div class="note" style="margin-top:8px"><span class="en">' + esc(q.hint) + '</span></div>';
      }
      h += '</div>';
    }
    if (PS.log.length) {
      h += '<div class="lab" style="margin-top:14px">Done</div><table class="dt"><tbody>';
      PS.log.slice().reverse().forEach(function (x) { h += '<tr><td class="l" style="white-space:normal">' + esc(x.q) + '</td><td>' + fmt(x.a, 5) + '</td><td class="' + (x.ok ? 'ok' : 'bad') + '">' + (x.ok ? 'Correct' : 'Skipped') + '</td></tr>'; });
      h += '</tbody></table>';
    }
    el.innerHTML = panel('Guided practice, one question at a time', '', h);
    var inp = $('#prcIn'); if (inp) inp.focus();
  }
  function prcCheck() {
    var q = PS.qs[PS.i], inp = $('#prcIn'); if (!inp) return;
    var v = parseNum(inp.value), tol = Math.max(0.012 * Math.abs(q.a), 1e-9);
    if (!isNaN(v) && Math.abs(v - q.a) <= tol) { PS.log.push({ q: q.q, a: q.a, ok: true }); PS.i++; PS.tries = 0; PS.hint = false; }
    else PS.tries++;
    renderPractice();
  }

  /* ================= events ================= */
  document.addEventListener('click', function (e) {
    var t = e.target.closest('button'); if (!t) return; var d = t.dataset;
    if (d.lrnj !== undefined) { LS.j = +d.lrnj; document.querySelectorAll('#lrnSeg button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.lrnj === d.lrnj ? 'true' : 'false'); }); $('#lrnOut').innerHTML = learnOut(); return; }
    if (d.asm) {
      var r = A.state.res; if (!r) return;
      if (d.asm === 'reset') { asmStop(); AS.step = 0; }
      else if (d.asm === 'back') { asmStop(); AS.step = Math.max(0, AS.step - 1); }
      else if (d.asm === 'next') { asmStop(); AS.step = Math.min(r.members.length, AS.step + 1); }
      else if (d.asm === 'play') {
        if (AS.timer) asmStop(); else { if (AS.step >= r.members.length) AS.step = 0; AS.timer = setInterval(function () { if (AS.step >= r.members.length) { asmStop(); renderAsm(); return; } AS.step++; renderAsm(); }, 1300); AS.step = Math.max(AS.step, 1); }
      }
      renderAsm(); return;
    }
    if (d.prc) {
      if (d.prc === 'check') prcCheck();
      else if (d.prc === 'hint') { PS.hint = true; renderPractice(); }
      else if (d.prc === 'skip') { PS.skipped = true; PS.log.push({ q: PS.qs[PS.i].q, a: PS.qs[PS.i].a, ok: false }); renderPractice(); }
      else if (d.prc === 'next') { PS.skipped = null; PS.i++; PS.tries = 0; PS.hint = false; renderPractice(); }
      else if (d.prc === 'restart') { PS.i = 0; PS.log = []; PS.tries = 0; PS.hint = false; PS.skipped = null; renderPractice(); }
      else if (d.prc === 'random') { A.loadModel(randomBeam(), 'random'); PS.sig = ''; renderPractice(); }
      return;
    }
  });
  document.addEventListener('input', function (e) {
    var t = e.target;
    if (t.id === 'lrnL') { LS.L = +t.value; $('#lrnLv').textContent = t.value; $('#lrnOut').innerHTML = learnOut(); }
    else if (t.id === 'lrnK') { LS.k = +t.value; $('#lrnKv').textContent = t.value; $('#lrnOut').innerHTML = learnOut(); }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.id === 'prcIn') prcCheck(); });

  window.StiffExtra = {
    render: function (tab) {
      if (tab !== 'assembly') asmStop();
      if (tab === 'learn') renderLearn(); else if (tab === 'assembly') renderAsm(); else if (tab === 'practice') renderPractice();
    }
  };
})();
