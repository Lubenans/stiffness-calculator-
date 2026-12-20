/* Stiffness method engine: continuous beams (2 DOF/node) and plane frames (3 DOF/node).
   Sign convention (lectures 6 and 7): x to the right, y up, counter-clockwise positive.
   Member load input: w and P act toward -y' (downward for a member drawn left to right). */
(function (root) {
  'use strict';

  function solveLinear(A, b) {
    var n = b.length, M = A.map(function (r, i) { return r.slice().concat([b[i]]); }), i, j, k;
    var scale = 0;
    for (i = 0; i < n; i++) for (j = 0; j < n; j++) scale = Math.max(scale, Math.abs(A[i][j]));
    for (i = 0; i < n; i++) {
      var p = i;
      for (k = i + 1; k < n; k++) if (Math.abs(M[k][i]) > Math.abs(M[p][i])) p = k;
      if (Math.abs(M[p][i]) < 1e-10 * (scale || 1)) throw new Error('unstable');
      var t = M[i]; M[i] = M[p]; M[p] = t;
      for (k = i + 1; k < n; k++) {
        var f = M[k][i] / M[i][i];
        if (f !== 0) for (j = i; j <= n; j++) M[k][j] -= f * M[i][j];
      }
    }
    var x = new Array(n);
    for (i = n - 1; i >= 0; i--) {
      var s = M[i][n];
      for (j = i + 1; j < n; j++) s -= M[i][j] * x[j];
      x[i] = s / M[i][i];
    }
    return x;
  }

  function mat(n, m) { var r = []; for (var i = 0; i < n; i++) r.push(new Array(m).fill(0)); return r; }
  function mul(A, B) {
    var n = A.length, m = B[0].length, q = B.length, C = mat(n, m);
    for (var i = 0; i < n; i++) for (var k = 0; k < q; k++) { var a = A[i][k]; if (a !== 0) for (var j = 0; j < m; j++) C[i][j] += a * B[k][j]; }
    return C;
  }
  function tr(A) { var C = mat(A[0].length, A.length); for (var i = 0; i < A.length; i++) for (var j = 0; j < A[0].length; j++) C[j][i] = A[i][j]; return C; }
  function mulv(A, v) { return A.map(function (r) { var s = 0; for (var j = 0; j < v.length; j++) s += r[j] * v[j]; return s; }); }

  function localK(frame, EI, EA, L) {
    var a = 12 * EI / (L * L * L), b = 6 * EI / (L * L), c = 4 * EI / L, d = 2 * EI / L;
    if (!frame) return [[a, b, -a, b], [b, c, -b, d], [-a, -b, a, -b], [b, d, -b, c]];
    var e = EA / L;
    return [[e, 0, 0, -e, 0, 0], [0, a, b, 0, -a, b], [0, b, c, 0, -b, d],
            [-e, 0, 0, e, 0, 0], [0, -a, -b, 0, a, -b], [0, b, d, 0, -b, c]];
  }
  function transT(cx, cy) {
    return [[cx, cy, 0, 0, 0, 0], [-cy, cx, 0, 0, 0, 0], [0, 0, 1, 0, 0, 0],
            [0, 0, 0, cx, cy, 0], [0, 0, 0, -cy, cx, 0], [0, 0, 0, 0, 0, 1]];
  }

  /* fixed-end actions on the member, local: [V1, M1, V2, M2] */
  function fem(load, L) {
    if (!load || load.type === 'none') return [0, 0, 0, 0];
    if (load.type === 'udl') {
      var w = +load.w || 0;
      return [w * L / 2, w * L * L / 12, w * L / 2, -w * L * L / 12];
    }
    if (load.type === 'tri') {
      var w1 = +load.w1 || 0, q = (+load.w2 || 0) - w1;
      return [w1 * L / 2 + 3 * q * L / 20, w1 * L * L / 12 + q * L * L / 30,
              w1 * L / 2 + 7 * q * L / 20, -w1 * L * L / 12 - q * L * L / 20];
    }
    if (load.type === 'moment') {
      var M0 = +load.M || 0, am = +load.a || 0, bm = L - am, L3 = L * L * L;
      return [6 * M0 * am * bm / L3, M0 * bm * (2 * am - bm) / (L * L),
              -6 * M0 * am * bm / L3, M0 * am * (2 * bm - am) / (L * L)];
    }
    if (load.type === 'point') {
      var P = +load.P || 0, a = +load.a || 0, b = L - a;
      return [P * b * b * (3 * a + b) / Math.pow(L, 3), P * a * b * b / (L * L),
              P * a * a * (a + 3 * b) / Math.pow(L, 3), -P * a * a * b / (L * L)];
    }
    if (load.type === 'fem') { var f = load.fem || [0, 0, 0, 0]; return [+f[0] || 0, +f[1] || 0, +f[2] || 0, +f[3] || 0]; }
    return [0, 0, 0, 0];
  }

  function analyze(model) {
    var frame = model.mode === 'frame', nd = frame ? 3 : 2;
    var nodes = model.nodes, N = nodes.length, i, j, k;
    var out = { frame: frame, nd: nd, warnings: [] };
    if (N < 2 || model.members.length < 1) throw new Error('empty');

    /* 1. code numbers: unknown DOFs first, restrained last */
    var code = nodes.map(function () { return new Array(nd).fill(0); });
    var nu = 0, n = N * nd;
    for (i = 0; i < N; i++) for (j = 0; j < nd; j++) if (!nodes[i].rest[j]) code[i][j] = ++nu;
    var c2 = nu;
    for (i = 0; i < N; i++) for (j = 0; j < nd; j++) if (nodes[i].rest[j]) code[i][j] = ++c2;
    out.code = code; out.nu = nu; out.n = n;
    if (nu === 0) throw new Error('nounknown');
    var label = new Array(n + 1);
    for (i = 0; i < N; i++) for (j = 0; j < nd; j++) label[code[i][j]] = { node: i, dof: j };
    out.label = label;

    /* 2-4. members */
    var K = mat(n, n), Qf = new Array(n).fill(0);
    out.members = model.members.map(function (m, mi) {
      var p1 = nodes[m.n1], p2 = nodes[m.n2];
      var dx = frame ? p2.x - p1.x : p2.x - p1.x, dy = frame ? p2.y - p1.y : 0;
      var L = Math.sqrt(dx * dx + dy * dy);
      if (L < 1e-9) throw new Error('zerolen');
      var cx = dx / L, cy = dy / L;
      if (!frame && dx < 0) out.warnings.push('beam member ' + (mi + 1) + ': near end is to the right of far end');
      var EI = m.EI, EA = m.EA;
      var kl = localK(frame, EI, EA, L);
      var T = frame ? transT(cx, cy) : null;
      var kg = frame ? mul(tr(T), mul(kl, T)) : kl;
      var codes = [];
      for (j = 0; j < nd; j++) codes.push(code[m.n1][j]);
      for (j = 0; j < nd; j++) codes.push(code[m.n2][j]);
      for (i = 0; i < codes.length; i++) for (j = 0; j < codes.length; j++) K[codes[i] - 1][codes[j] - 1] += kg[i][j];
      var f4 = fem(m.load, L);
      var q0 = frame ? [0, f4[0], f4[1], 0, f4[2], f4[3]] : f4.slice();
      var qfg = frame ? mulv(tr(T), q0) : q0.slice();
      for (i = 0; i < codes.length; i++) Qf[codes[i] - 1] += qfg[i];
      return { L: L, cx: cx, cy: cy, EI: EI, EA: EA, kLocal: kl, T: T, kGlobal: kg, codes: codes, fem4: f4, q0: q0, qfGlobal: qfg, load: m.load };
    });
    out.K = K; out.Qf = Qf;

    /* 5. Q and D */
    var P = new Array(n).fill(0), Dk = [];
    for (i = 0; i < N; i++) for (j = 0; j < nd; j++) P[code[i][j] - 1] = +nodes[i].load[j] || 0;
    var Qk = [], Du = [];
    for (i = 0; i < nu; i++) Qk.push(P[i] - Qf[i]);
    for (i = nu; i < n; i++) Dk.push(+nodes[label[i + 1].node].settle[label[i + 1].dof] || 0);
    out.P = P; out.Qk = Qk; out.Dk = Dk;

    /* 6. partition and solve */
    var K11 = [], K12 = [], K21 = [], K22 = [];
    for (i = 0; i < nu; i++) { K11.push(K[i].slice(0, nu)); K12.push(K[i].slice(nu)); }
    for (i = nu; i < n; i++) { K21.push(K[i].slice(0, nu)); K22.push(K[i].slice(nu)); }
    out.K11 = K11; out.K12 = K12; out.K21 = K21; out.K22 = K22;
    var rhs = Qk.map(function (q, r) { var s = q; for (var c = 0; c < Dk.length; c++) s -= K12[r][c] * Dk[c]; return s; });
    out.rhs = rhs;
    Du = solveLinear(K11, rhs);
    out.Du = Du;
    var D = Du.concat(Dk); out.D = D;

    /* 7-8. reactions */
    var Qu = mulv(K21, Du).map(function (v, r) { var s = v; for (var c = 0; c < Dk.length; c++) s += K22[r][c] * Dk[c]; return s; });
    out.Qu = Qu;
    out.Qfu = Qf.slice(nu);
    out.R = Qu.map(function (v, r) { return v + Qf[nu + r] - P[nu + r]; });

    /* by node */
    out.nodeD = nodes.map(function (nd0, ni) { return code[ni].map(function (c) { return D[c - 1]; }); });
    out.nodeR = nodes.map(function (nd0, ni) { return code[ni].map(function (c) { return c > nu ? out.R[c - nu - 1] : null; }); });

    /* member end forces (local) q = k' T d + q0 */
    out.members.forEach(function (m) {
      var dm = m.codes.map(function (c) { return D[c - 1]; });
      m.dGlobal = dm;
      m.dLocal = frame ? mulv(m.T, dm) : dm.slice();
      var q = mulv(m.kLocal, m.dLocal);
      m.q = q.map(function (v, r) { return v + m.q0[r]; });
      var e = frame ? { N1: -m.q[0], V1: m.q[1], M1: m.q[2], N2: m.q[3], V2: m.q[4], M2: m.q[5] }
                    : { N1: 0, V1: m.q[0], M1: m.q[1], N2: 0, V2: m.q[2], M2: m.q[3] };
      m.ends = e;
    });
    return out;
  }

  /* diagram samples of one member in local coordinates */
  function diagram(m, np) {
    np = np || 40;
    var L = m.L, e = m.ends, ld = m.load || { type: 'none' }, pts = [];
    var w = ld.type === 'udl' ? (+ld.w || 0) : (ld.type === 'tri' ? (+ld.w1 || 0) : 0);
    var dq = ld.type === 'tri' ? ((+ld.w2 || 0) - (+ld.w1 || 0)) : 0, P = ld.type === 'point' ? (+ld.P || 0) : 0, a = (ld.type === 'point' || ld.type === 'moment') ? (+ld.a || 0) : 0;
    var Mc = ld.type === 'moment' ? (+ld.M || 0) : 0;
    var d = m.dLocal, frame = m.T !== null && m.T !== undefined;
    var v1 = frame ? d[1] : d[0], t1 = frame ? d[2] : d[1], v2 = frame ? d[4] : d[2], t2 = frame ? d[5] : d[3];
    var u1 = frame ? d[0] : 0, u2 = frame ? d[3] : 0;
    var xs = [];
    for (var i = 0; i <= np; i++) xs.push(L * i / np);
    if ((P || Mc) && a > 0 && a < L) xs.push(a - 1e-9, a + 1e-9);
    xs.sort(function (p, q) { return p - q; });
    xs.forEach(function (x) {
      var V = e.V1 - w * x - dq * x * x / (2 * L) - (x > a ? P : 0);
      var M = -e.M1 + e.V1 * x - w * x * x / 2 - dq * x * x * x / (6 * L) - (x > a ? P * (x - a) : 0) - (x > a ? Mc : 0);
      if (ld.type === 'fem') { V = e.V1 + (-e.V2 - e.V1) * x / L; M = -e.M1 + (e.M2 + e.M1) * x / L; }
      var xi = x / L;
      var v = v1 * (1 - 3 * xi * xi + 2 * xi * xi * xi) + t1 * L * (xi - 2 * xi * xi + xi * xi * xi) +
              v2 * (3 * xi * xi - 2 * xi * xi * xi) + t2 * L * (-xi * xi + xi * xi * xi);
      var u = u1 * (1 - xi) + u2 * xi;
      pts.push({ x: x, V: V, M: M, v: v, u: u });
    });
    return pts;
  }

  /* user model -> solver model. SI: E in GPa, I in 1e-6 m4, A in 1e-6 m2 (E I in kN.m2, E A in kN).
     US (units 'us'): E in ksi, I in in4, A in in2, so E I / 144 is in kip.ft2 and E A is in kip. */
  function prepare(model) {
    var sym = !!model.symbolic && model.mode === 'beam';
    return {
      mode: model.mode, nodes: model.nodes,
      members: model.members.map(function (m) {
        return { n1: m.n1, n2: m.n2, load: m.load,
                 EI: sym ? (+m.I || 1) : (+m.E || 0) * (+m.I || 0) / (model.units === 'us' ? 144 : 1),
                 EA: (+m.E || 0) * (+m.A || 0) };
      })
    };
  }

  var api = { prepare: prepare, analyze: analyze, diagram: diagram, fem: fem, solveLinear: solveLinear };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.StiffEngine = api;
})(typeof window !== 'undefined' ? window : this);
