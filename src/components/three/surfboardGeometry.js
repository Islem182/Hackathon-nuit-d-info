import * as THREE from 'three';
import { PALETTE } from '../../config/palette';

/**
 * Procedural shortboard modelled from real design curves:
 * outline (wide point just ahead of centre, pulled nose, squash tail),
 * rocker (nose kick + tail lift), foil (thickness flow), domed deck,
 * flatter bottom and soft rails. Nose points to +X. Units: metres.
 */
export function createSurfboardGeometry({ length = 1.93, width = 0.5, thickness = 0.063, nu = 96, nv = 36 } = {}) {
  const W = width / 2;
  const outline = (u) =>
    W * Math.pow(Math.max(Math.sin(Math.PI * Math.pow(u, 0.86)), 0), 0.55) * (1 - 0.5 * Math.pow(u, 7)) + W * 0.3 * Math.pow(1 - u, 9);
  const rocker = (u) => 0.125 * Math.pow(u, 3.1) + 0.045 * Math.pow(1 - u, 2.6);
  const foil = (u) => Math.max(thickness * Math.pow(Math.max(Math.sin(Math.PI * Math.pow(u, 0.92)), 0), 0.5), 0.01);

  const deck = new THREE.Color(PALETTE.mist);
  const rail = new THREE.Color(PALETTE.sky);
  const stringer = new THREE.Color(PALETTE.teal);
  const pad = new THREE.Color(PALETTE.abyss);
  const bottom = new THREE.Color(PALETTE.sky).lerp(new THREE.Color(PALETTE.mist), 0.35);

  const positions = [];
  const colors = [];
  const tmp = new THREE.Color();

  for (let i = 0; i <= nu; i++) {
    const u = i / nu; // 0 = tail, 1 = nose
    const x = (u - 0.5) * length;
    const w = outline(u);
    const t = foil(u);
    const r = rocker(u);
    for (let j = 0; j < nv; j++) {
      const v = (j / nv) * Math.PI * 2;
      const cv = Math.cos(v), sv = Math.sin(v);
      const z = w * Math.sign(cv) * Math.pow(Math.abs(cv), 0.45);
      const top = sv >= 0;
      const y = r + (top ? t * 0.62 * Math.pow(sv, 0.75) : -t * 0.38 * Math.pow(-sv, 1.6));
      positions.push(x, y, z);

      const railBand = Math.pow(Math.abs(cv), 6);
      if (top) {
        tmp.copy(deck);
        if (Math.abs(z) < 0.006) tmp.copy(stringer);
        if (u < 0.2 && Math.abs(z) < w * 0.85) tmp.copy(pad); // traction pad
        tmp.lerp(rail, railBand);
      } else {
        tmp.copy(bottom).lerp(rail, railBand * 0.6);
      }
      colors.push(tmp.r, tmp.g, tmp.b);
    }
  }

  const index = [];
  for (let i = 0; i < nu; i++) {
    for (let j = 0; j < nv; j++) {
      const a = i * nv + j, b = i * nv + ((j + 1) % nv), c = (i + 1) * nv + j, d = (i + 1) * nv + ((j + 1) % nv);
      index.push(a, b, c, b, d, c);
    }
  }
  // tail cap
  const center = positions.length / 3;
  positions.push(-length / 2, rocker(0), 0);
  colors.push(rail.r, rail.g, rail.b);
  for (let j = 0; j < nv; j++) index.push(center, (j + 1) % nv, j);

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return { geometry: g, rocker, foil, length };
}

/** Thruster fin template (thin swept foil). */
export function createFinGeometry(scale = 1) {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(0.02, -0.04, 0.05, -0.09, 0.085, -0.115);
  s.bezierCurveTo(0.07, -0.08, 0.06, -0.03, 0.105, 0);
  s.lineTo(0, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 2, curveSegments: 12 });
  g.translate(-0.05, 0, -0.003);
  g.scale(scale, scale, scale);
  return g;
}
