/**
 * Ocean wave model shared by the GPU shader and the CPU (surfers, spray),
 * so objects ride exactly on the rendered surface.
 *
 * - Gerstner (trochoidal) waves: sharp crests, wide troughs, horizontal chop.
 * - Deep-water dispersion ω = √(g·k): long swells travel faster than chop.
 * - Slow amplitude envelopes create wave *sets* so the sea never repeats visibly.
 * - Pointer ripple + up to 4 click splash rings are added on top.
 */
const G = 9.81;
const TIME_SCALE = 0.85;

// Main swell travels toward the camera (+z); wind sea and chop spread around it.
const RAW = [
  { deg: 8, L: 52, amp: 0.95, chop: 0.95, phase: 0.0, group: 1 },
  { deg: -14, L: 34, amp: 0.55, chop: 0.95, phase: 1.3, group: 1 },
  { deg: 27, L: 22, amp: 0.36, chop: 1.0, phase: 2.9, group: 0.6 },
  { deg: -38, L: 14.5, amp: 0.21, chop: 1.0, phase: 4.1, group: 0.5 },
  { deg: 52, L: 9.2, amp: 0.12, chop: 1.0, phase: 0.7, group: 0.3 },
  { deg: -61, L: 6.1, amp: 0.075, chop: 0.9, phase: 5.3, group: 0.2 },
  { deg: 81, L: 3.9, amp: 0.045, chop: 0.9, phase: 2.2, group: 0 },
  { deg: -97, L: 2.6, amp: 0.028, chop: 0.8, phase: 3.7, group: 0 },
  { deg: 125, L: 1.7, amp: 0.016, chop: 0.7, phase: 1.9, group: 0 },
];

export const WAVES = RAW.map((w) => {
  const r = (w.deg * Math.PI) / 180;
  const k = (2 * Math.PI) / w.L;
  return {
    ...w,
    dir: [Math.sin(r), Math.cos(r)],
    k,
    omega: Math.sqrt(G * k) * TIME_SCALE,
  };
});

export const MAX_SPLASHES = 4;
const f = (n) => (Number.isInteger(n) ? n.toFixed(1) : n.toFixed(6));

/** Amplitude envelope: long-crested "sets" moving slower than the waves. */
const envelopeGLSL = (w, i) =>
  w.group > 0
    ? `(1.0 - ${f(w.group * 0.45)} + ${f(w.group * 0.45)} * sin(dot(vec2(${f(w.dir[0])}, ${f(w.dir[1])}), p) * ${f(w.k * 0.11)} - t * ${f(w.omega * 0.055)} + ${f(i * 1.7)}) * sin(dot(vec2(${f(w.dir[1])}, ${f(-w.dir[0])}), p) * 0.013 + ${f(i * 2.3)} + t * 0.01))`
    : '1.0';

/** GLSL generated from WAVES so both sides stay identical. */
export const WAVE_GLSL = `
uniform float uTime;
uniform float uAmp;
uniform vec4 uMouse;            // xz, strength, unused
uniform vec4 uSplash[${MAX_SPLASHES}]; // x, z, startTime, strength

struct WaveOut { vec3 disp; vec3 normal; float jacobian; };

WaveOut gerstner(vec2 p, float t) {
  vec3 disp = vec3(0.0);
  float nx = 0.0, nz = 0.0, ny = 1.0;
  float jxx = 1.0, jzz = 1.0, jxz = 0.0;
  float th, A, c, s, kA;
  vec2 d;
  ${WAVES.map(
    (w, i) => `
  d = vec2(${f(w.dir[0])}, ${f(w.dir[1])});
  A = ${f(w.amp)} * uAmp * ${envelopeGLSL(w, i)};
  th = dot(d, p) * ${f(w.k)} - t * ${f(w.omega)} + ${f(w.phase)};
  c = cos(th); s = sin(th); kA = ${f(w.k)} * A;
  disp += vec3(${f(w.chop)} * A * d.x * c, A * s, ${f(w.chop)} * A * d.y * c);
  nx -= d.x * kA * c; nz -= d.y * kA * c; ny -= ${f(w.chop)} * kA * s;
  jxx -= ${f(w.chop)} * kA * d.x * d.x * s; jzz -= ${f(w.chop)} * kA * d.y * d.y * s; jxz -= ${f(w.chop)} * kA * d.x * d.y * s;`
  ).join('')}
  WaveOut o;
  o.disp = disp;
  o.normal = normalize(vec3(nx, ny, nz));
  o.jacobian = jxx * jzz - jxz * jxz;
  return o;
}

// Pointer ripple + click splash rings: height and analytic gradient in one pass.
// returns vec3(height, dh/dx, dh/dz)
vec3 extraWave(vec2 p, float t) {
  vec2 dm = p - uMouse.xy;
  float d = max(length(dm), 1e-4);
  float env = exp(-d * d * 0.05);
  float ph = d * 2.2 - t * 6.0;
  float sh = 0.55 * sin(ph) + 0.25;
  float h = uMouse.z * env * sh;
  float dhd = uMouse.z * env * (-0.1 * d * sh + 1.21 * cos(ph));
  vec2 g = dhd * dm / d;
  for (int i = 0; i < ${MAX_SPLASHES}; i++) {
    vec4 sp = uSplash[i];
    float age = t - sp.z;
    float on = step(0.001, sp.w) * step(0.0, age) * step(age, 6.0);
    vec2 ds2 = p - sp.xy;
    float ds = max(length(ds2), 1e-4);
    float r = age * 3.2;
    float x = ds - r;
    float e = exp(-x * x * 0.9);
    float ring = e * sin(x * 3.4);
    float dring = e * (-1.8 * x * sin(x * 3.4) + 3.4 * cos(x * 3.4));
    float crater = exp(-ds * ds * 1.4) * exp(-age * 4.0) * -1.2;
    float k = on * sp.w * exp(-age * 0.9) / (1.0 + r * 0.25);
    h += k * (0.55 * ring + crater);
    g += k * (0.55 * dring + crater * -2.8 * ds) * ds2 / ds;
  }
  return vec3(h, g);
}
`;

// ---------------------------------------------------------------- CPU side
function envelope(w, i, x, z, t) {
  if (!w.group) return 1;
  const a = w.group * 0.45;
  return 1 - a + a *
    Math.sin((w.dir[0] * x + w.dir[1] * z) * w.k * 0.11 - t * w.omega * 0.055 + i * 1.7) *
    Math.sin((w.dir[1] * x - w.dir[0] * z) * 0.013 + i * 2.3 + t * 0.01);
}

const _d = [0, 0, 0];
/** Gerstner displacement at undisplaced grid point (x, z). */
export function displacement(x, z, t, ampScale = 1, out = _d) {
  let dx = 0, dy = 0, dz = 0;
  for (let i = 0; i < WAVES.length; i++) {
    const w = WAVES[i];
    const A = w.amp * ampScale * envelope(w, i, x, z, t);
    const th = (w.dir[0] * x + w.dir[1] * z) * w.k - t * w.omega + w.phase;
    const c = Math.cos(th);
    dx += w.chop * A * w.dir[0] * c;
    dy += A * Math.sin(th);
    dz += w.chop * A * w.dir[1] * c;
  }
  out[0] = dx; out[1] = dy; out[2] = dz;
  return out;
}

export function extraHeight(x, z, t, mouse, splashes) {
  let h = 0;
  if (mouse) {
    const d = Math.hypot(x - mouse.x, z - mouse.y);
    h += mouse.z * Math.exp(-d * d * 0.05) * (0.55 * Math.sin(d * 2.2 - t * 6.0) + 0.25);
  }
  if (splashes) {
    for (const sp of splashes) {
      const age = t - sp.t0;
      if (!sp.strength || age < 0 || age > 6) continue;
      const ds = Math.hypot(x - sp.x, z - sp.z);
      const r = age * 3.2;
      const ring = Math.exp(-((ds - r) ** 2) * 0.9) * Math.sin((ds - r) * 3.4);
      const crater = Math.exp(-ds * ds * 1.4) * Math.exp(-age * 4.0) * -1.2;
      h += (sp.strength * Math.exp(-age * 0.9) * (ring * 0.55 + crater)) / (1 + r * 0.25);
    }
  }
  return h;
}

/**
 * Height of the displaced surface above world point (x, z).
 * Gerstner moves vertices horizontally, so we invert with two fixed-point steps.
 */
export function surfaceHeight(x, z, t, mouse, ampScale = 1, splashes) {
  let px = x, pz = z;
  for (let i = 0; i < 2; i++) {
    displacement(px, pz, t, ampScale);
    px = x - _d[0];
    pz = z - _d[2];
  }
  displacement(px, pz, t, ampScale);
  return _d[1] + extraHeight(x, z, t, mouse, splashes);
}

/** Surface normal via central differences of the true surface height. */
export function surfaceNormal(x, z, t, mouse, ampScale = 1, out = [0, 1, 0], splashes) {
  const e = 0.35;
  const hL = surfaceHeight(x - e, z, t, mouse, ampScale, splashes);
  const hR = surfaceHeight(x + e, z, t, mouse, ampScale, splashes);
  const hD = surfaceHeight(x, z - e, t, mouse, ampScale, splashes);
  const hU = surfaceHeight(x, z + e, t, mouse, ampScale, splashes);
  const nx = hL - hR, ny = 2 * e, nz = hD - hU;
  const l = Math.hypot(nx, ny, nz);
  out[0] = nx / l; out[1] = ny / l; out[2] = nz / l;
  return out;
}
