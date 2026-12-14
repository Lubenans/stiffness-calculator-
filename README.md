# Stiffness method calculator

A general calculator for the matrix stiffness method (continuous beams and plane frames). It shows each step of the hand solution: code numbers, member and structure stiffness matrices, the load and displacement vectors Q and D, reactions and member end forces, with diagrams.

Supported member loads: uniform, triangular or trapezoidal, point load, and direct fixed-end values. Units: kN, m, rad. E in GPa, I in 10^-6 m^4, A in 10^-6 m^2.

## Run

No build step. Open `index.html` in a browser, or enable GitHub Pages for this repository (branch `main`, folder `/`).

## Files

- `index.html`, `app.js`, `learn.js`: the page
- `engine.js`: the solver, with no dependencies, usable from Node
- `presets.js`: default models used when switching between beam and frame
- `fonts/`: Thmanyah fonts
