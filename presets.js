/* Lecture examples. Node dof order: beam [v, rot], frame [x, y, rot]. */
(function (root) {
  function bn(x, rest, load, settle) { return { x: x, y: 0, rest: rest, load: load || [0, 0], settle: settle || [0, 0] }; }
  function fn(x, y, rest, load) { return { x: x, y: y, rest: rest, load: load || [0, 0, 0], settle: [0, 0, 0] }; }
  var none = { type: 'none' };
  var P = {
    'ex61': {
      title: 'Example 6.1', lec: 6,
      model: { mode: 'beam', symbolic: true,
        nodes: [bn(0, [true, false]), bn(2, [true, false]), bn(4, [false, false], [-5, 0])],
        members: [{ n1: 0, n2: 1, E: 1, I: 1, A: 0, load: none }, { n1: 1, n2: 2, E: 1, I: 1, A: 0, load: none }] },
      expect: [
        { name: 'Reaction at roller (node 2)', kind: 'R', node: 1, dof: 0, v: 10, unit: 'kN' },
        { name: 'Reaction at pin (node 1)', kind: 'R', node: 0, dof: 0, v: -5, unit: 'kN' },
        { name: 'Rotation at node 1', kind: 'D', node: 0, dof: 1, v: 3.33, unit: '1/EI' },
        { name: 'Rotation at node 2', kind: 'D', node: 1, dof: 1, v: -6.67, unit: '1/EI' },
        { name: 'Deflection at free end', kind: 'D', node: 2, dof: 0, v: -26.67, unit: '1/EI' },
        { name: 'Rotation at free end', kind: 'D', node: 2, dof: 1, v: -16.67, unit: '1/EI' }
      ]
    },
    'ex62': {
      title: 'Example 6.2', lec: 6,
      model: { mode: 'beam', symbolic: true,
        nodes: [bn(0, [true, true]), bn(6, [true, false]), bn(8, [true, false])],
        members: [{ n1: 0, n2: 1, E: 1, I: 1, A: 0, load: { type: 'udl', w: 40 } },
                  { n1: 1, n2: 2, E: 1, I: 1, A: 0, load: { type: 'fem', fem: [41.25, 22.5, 18.75, 0] } }] },
      expect: [
        { name: 'Rotation at node 2 (B)', kind: 'D', node: 1, dof: 1, v: 45, unit: '1/EI' },
        { name: 'Rotation at node 3 (C)', kind: 'D', node: 2, dof: 1, v: -22.5, unit: '1/EI' }
      ]
    },
    'ex63': {
      title: 'Example 6.3', lec: 6,
      model: { mode: 'beam', symbolic: true,
        nodes: [bn(0, [true, true]), bn(6, [true, false]), bn(10, [true, true])],
        members: [{ n1: 0, n2: 1, E: 1, I: 1, A: 0, load: { type: 'udl', w: 25 } },
                  { n1: 1, n2: 2, E: 1, I: 1, A: 0, load: none }] },
      expect: [
        { name: 'Rotation at node 2', kind: 'D', node: 1, dof: 1, v: 45, unit: '1/EI' },
        { name: 'Moment at node 1 (M1)', kind: 'R', node: 0, dof: 1, v: 90, unit: 'kN.m' },
        { name: 'Moment at node 3 (M3)', kind: 'R', node: 2, dof: 1, v: 22.5, unit: 'kN.m' }
      ]
    },
    'ex64': {
      title: 'Example 6.4', lec: 6,
      model: { mode: 'beam', symbolic: false,
        nodes: [bn(0, [true, true]), bn(6, [true, false], [0, 0], [0.005, 0]), bn(10, [true, true])],
        members: [{ n1: 0, n2: 1, E: 60, I: 1000, A: 0, load: { type: 'udl', w: 25 } },
                  { n1: 1, n2: 2, E: 60, I: 1000, A: 0, load: none }] },
      expect: []
    },
    'ex71': {
      title: 'Example 7.1 and 7.2', lec: 7,
      model: { mode: 'frame', symbolic: false,
        nodes: [fn(0, 0, [false, true, false]), fn(6, 0, [false, false, false], [20, 0, 0]), fn(6, -6, [true, true, true])],
        members: [{ n1: 0, n2: 1, E: 200, I: 180, A: 6000, load: none }, { n1: 1, n2: 2, E: 200, I: 180, A: 6000, load: none }] },
      expect: [
        { name: 'Horizontal displacement, node 2', kind: 'D', node: 1, dof: 0, v: 17.5e-3, unit: 'm', tol: 0.02e-3 },
        { name: 'Rotation, node 2', kind: 'D', node: 1, dof: 2, v: -2.5e-3, unit: 'rad', tol: 0.02e-3 },
        { name: 'Vertical reaction, node 1', kind: 'R', node: 0, dof: 1, v: -7.5, unit: 'kN' },
        { name: 'Horizontal reaction, node 3', kind: 'R', node: 2, dof: 0, v: -20, unit: 'kN' },
        { name: 'Vertical reaction, node 3', kind: 'R', node: 2, dof: 1, v: 7.5, unit: 'kN' },
        { name: 'Moment reaction, node 3', kind: 'R', node: 2, dof: 2, v: 75, unit: 'kN.m' }
      ]
    },
    'ex73': {
      title: 'Example 7.3 and 7.4', lec: 7,
      model: { mode: 'frame', symbolic: false,
        nodes: [fn(0, 0, [true, true, true]), fn(6, 4.5, [false, false, false]), fn(12, 4.5, [true, true, true])],
        members: [{ n1: 0, n2: 1, E: 200, I: 225, A: 7500, load: none },
                  { n1: 1, n2: 2, E: 200, I: 225, A: 7500, load: { type: 'udl', w: 50 } }] },
      expect: [
        { name: 'Horizontal displacement, node 2', kind: 'D', node: 1, dof: 0, v: 0.719e-3, unit: 'm', tol: 0.01e-3 },
        { name: 'Vertical displacement, node 2', kind: 'D', node: 1, dof: 1, v: -2.775e-3, unit: 'm', tol: 0.01e-3 },
        { name: 'Rotation, node 2', kind: 'D', node: 1, dof: 2, v: -2.628e-3, unit: 'rad', tol: 0.01e-3 },
        { name: 'Horizontal reaction, node 1', kind: 'R', node: 0, dof: 0, v: 179.4, unit: 'kN', tol: 0.6 },
        { name: 'Vertical reaction, node 1', kind: 'R', node: 0, dof: 1, v: 123.4, unit: 'kN', tol: 0.6 },
        { name: 'Moment reaction, node 1', kind: 'R', node: 0, dof: 2, v: -18.8, unit: 'kN.m', tol: 0.6 },
        { name: 'Vertical reaction, node 3', kind: 'R', node: 2, dof: 1, v: 177, unit: 'kN', tol: 0.6 },
        { name: 'Moment reaction, node 3', kind: 'R', node: 2, dof: 2, v: -210, unit: 'kN.m', tol: 0.6 }
      ]
    }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = P; else root.StiffPresets = P;
})(typeof window !== 'undefined' ? window : this);
