import { WAVE_GLSL } from './waveMath';

/* Shared sky model — used by the sky dome AND for ocean reflections. */
const SKY_GLSL = /* glsl */ `
uniform vec3 uSkyTop;
uniform vec3 uSkyMid;
uniform vec3 uSkyHorizon;
uniform vec3 uSkyHaze;
uniform vec3 uSunColor;
uniform vec3 uSunDir;

vec3 skyColor(vec3 dir) {
  float y = dir.y;
  float up = clamp(y, 0.0, 1.0);
  vec3 col = mix(uSkyHorizon, uSkyMid, smoothstep(0.0, 0.22, up));
  col = mix(col, uSkyTop, smoothstep(0.2, 0.85, up));
  // warm-white haze band hugging the horizon, stronger toward the sun
  float sunAmt = max(dot(normalize(dir), uSunDir), 0.0);
  float haze = exp(-abs(y) * 9.0);
  col = mix(col, uSkyHaze, haze * (0.22 + 0.5 * pow(sunAmt, 4.0)));
  // below the horizon (seen in reflections at grazing angles)
  col = mix(col, uSkyHorizon * 0.85, smoothstep(0.0, -0.15, y));
  return col;
}

vec3 sunGlow(vec3 dir, float diskPower) {
  float s = max(dot(normalize(dir), uSunDir), 0.0);
  return uSunColor * (pow(s, diskPower) * 3.0 + pow(s, 32.0) * 0.35 + pow(s, 6.0) * 0.12);
}
`;

const NOISE_GLSL = /* glsl */ `
float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
// value noise with analytic derivatives (iq)
vec3 noised(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  vec2 du = 30.0 * f * f * (f * (f - 2.0) + 1.0);
  float a = hash12(i), b = hash12(i + vec2(1, 0)), c = hash12(i + vec2(0, 1)), d = hash12(i + vec2(1, 1));
  float k1 = b - a, k2 = c - a, k4 = a - b - c + d;
  return vec3(a + k1 * u.x + k2 * u.y + k4 * u.x * u.y, du * vec2(k1 + k4 * u.y, k2 + k4 * u.x));
}
float noise(vec2 p) { return noised(p).x; }
float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 3; i++) { v += a * noise(p); p = p * 2.03 + 11.7; a *= 0.5; } return v; }
// cellular pattern for foam bubbles
float cells(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); float m = 1.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(float(x), float(y));
    vec2 o = vec2(hash12(i + g), hash12(i + g + 17.1));
    m = min(m, length(g + o - f));
  }
  return m;
}
`;

export const oceanVertex = /* glsl */ `
${WAVE_GLSL}
varying vec3 vWorld;
varying vec3 vNormal;
varying float vJacobian;
varying float vHeight;
varying float vExtra;

void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vec2 p = world.xz;
  WaveOut w = gerstner(p, uTime);
  vec3 pos = world.xyz + w.disp;

  // pointer ripple + splash rings (analytic gradient -> normal)
  vec3 ex = extraWave(pos.xz, uTime);
  pos.y += ex.x;
  vec3 n = w.normal;
  n = normalize(vec3(n.x - ex.y * n.y, n.y, n.z - ex.z * n.y));
  float h0 = ex.x;

  vWorld = pos;
  vNormal = n;
  vJacobian = w.jacobian;
  vHeight = w.disp.y;
  vExtra = h0;
  gl_Position = projectionMatrix * viewMatrix * vec4(pos, 1.0);
}
`;

export const oceanFragment = /* glsl */ `
uniform float uTime;
uniform vec3 uDeep;
uniform vec3 uWater;
uniform vec3 uShallow;
uniform vec3 uScatter;
uniform vec3 uFoam;
uniform float uFoamAmount;
uniform vec4 uRiders[3];   // x, z, dirX, dirZ
uniform float uRiderOn[3];
${SKY_GLSL}
${NOISE_GLSL}
varying vec3 vWorld;
varying vec3 vNormal;
varying float vJacobian;
varying float vHeight;
varying float vExtra;

// Two layers of scrolling capillary ripples as a detail normal.
vec3 detailNormal(vec2 p, float fade) {
  vec3 a = noised(p * 0.9 + vec2(uTime * 0.32, uTime * 0.21));
  vec3 b = noised(p * 2.3 - vec2(uTime * 0.41, -uTime * 0.27));
  vec2 g = a.yz * 0.6 + b.yz * 0.4;
  return vec3(-g.x, 1.0 / max(fade, 0.001) * 3.2, -g.y);
}

void main() {
  vec3 viewVec = cameraPosition - vWorld;
  float dist = length(viewVec);
  vec3 V = viewVec / dist;
  float detailFade = 1.0 - smoothstep(18.0, 140.0, dist);

  vec3 N = normalize(vNormal);
  vec3 dn = normalize(detailNormal(vWorld.xz, 0.35 + detailFade));
  N = normalize(N + vec3(dn.x, 0.0, dn.z) * (0.18 + 0.32 * detailFade));
  if (dot(N, V) < 0.02) N = normalize(N + V * (0.02 - dot(N, V)));

  float NdotV = clamp(dot(N, V), 0.0, 1.0);
  float NdotL = clamp(dot(N, uSunDir), 0.0, 1.0);
  // Schlick Fresnel, F0 of water ≈ 0.02
  float F = 0.02 + 0.98 * pow(1.0 - NdotV, 5.0);

  // --- reflection: sky dome + sun
  vec3 R = reflect(-V, N);
  R.y = abs(R.y);
  vec3 refl = skyColor(R) * 0.92 + sunGlow(R, 1400.0) * 0.0;

  // --- water body: absorption gets darker looking straight down (deeper path),
  //     lighter teal at grazing angles; crests thin enough to let light through.
  float crest = clamp((vHeight + 0.6) / 2.2, 0.0, 1.0);
  vec3 body = mix(uDeep, uWater, 0.15 + 0.6 * pow(1.0 - NdotV, 2.0));
  body = mix(body, uShallow, smoothstep(0.45, 1.0, crest) * 0.55);
  // subsurface scattering through the backlit wave tops
  float sss = pow(clamp(dot(V, -uSunDir) * 0.5 + 0.5, 0.0, 1.0), 3.0);
  float thin = smoothstep(0.35, 1.0, crest) * (0.4 + 0.6 * pow(1.0 - NdotV, 2.0));
  body += uScatter * (sss * thin * 0.9 + thin * 0.12);
  // ambient sky light falling into the water
  body *= 0.8 + 0.3 * NdotL;

  vec3 col = mix(body, refl, F);

  // --- sun specular (GGX-ish lobe + tight glitter)
  vec3 H = normalize(uSunDir + V);
  float NdotH = clamp(dot(N, H), 0.0, 1.0);
  float rough = 0.06 + 0.12 * (1.0 - detailFade);
  float a2 = rough * rough;
  float denom = NdotH * NdotH * (a2 - 1.0) + 1.0;
  float ggx = a2 / (3.14159 * denom * denom);
  float glitter = pow(NdotH, 900.0) * step(0.62, noise(vWorld.xz * 6.0 + uTime * 2.0)) * 6.0;
  col += uSunColor * (ggx * F * 2.2 + glitter * detailFade) * NdotL;

  // --- foam: where the surface folds (Jacobian < 1) plus pointer/splash churn
  float churn = smoothstep(0.08, 0.45, abs(vExtra));
  float fold = smoothstep(0.72, 0.2, vJacobian) * uFoamAmount;
  vec2 fp = vWorld.xz;
  // whitewater trail left behind each surfer's board
  float wake = 0.0;
  for (int i = 0; i < 3; i++) {
    if (uRiderOn[i] < 0.5) continue;
    vec2 rel = vWorld.xz - uRiders[i].xy;
    vec2 dir = uRiders[i].zw;
    float along = dot(rel, -dir);
    float lat = dot(rel, vec2(-dir.y, dir.x));
    float width = 0.28 + max(along, 0.0) * 0.11;
    float w = exp(-lat * lat / (width * width)) * smoothstep(-0.9, 0.2, along) * exp(-max(along, 0.0) * 0.22);
    wake = max(wake, w);
  }
  float foamPotential = fold + churn + wake;
  float foam = 0.0;
  if (foamPotential > 0.01) {
    float bubbles = 1.0 - cells(fp * 2.4 + vec2(uTime * 0.12, uTime * 0.05));
    float streaks = fbm(vec2(fp.x * 0.35, fp.y * 1.4) + vec2(0.0, uTime * 0.18));
    float foamTex = smoothstep(0.35, 0.85, bubbles * 0.65 + streaks * 0.75);
    foam = clamp(fold * (0.55 + 0.9 * foamTex) + churn * foamTex * 1.2 + wake * (0.35 + 0.9 * foamTex), 0.0, 1.0);
  }
  foam *= 1.0 - smoothstep(60.0, 160.0, dist) * 0.6;
  vec3 foamLit = uFoam * (0.62 + 0.38 * NdotL) + uSunColor * 0.06 * sss;
  col = mix(col, foamLit, foam * 0.92);

  // --- aerial perspective: haze toward the horizon matches the sky dome
  vec3 fogCol = skyColor(normalize(vec3(-V.x, 0.015, -V.z)));
  float fog = 1.0 - exp(-pow(max(dist - 40.0, 0.0) * 0.0046, 1.5));
  col = mix(col, fogCol, clamp(fog, 0.0, 1.0));

  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export const skyVertex = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww; // always at the far plane
}
`;

export const skyFragment = /* glsl */ `
uniform float uTime;
uniform vec3 uCloud;
${SKY_GLSL}
${NOISE_GLSL}
varying vec3 vDir;
void main() {
  vec3 dir = normalize(vDir);
  vec3 col = skyColor(dir) + sunGlow(dir, 900.0);
  // soft, slowly drifting high clouds projected on a dome
  if (dir.y > 0.0) {
    vec2 uv = dir.xz / (dir.y + 0.12) * 1.4 + vec2(uTime * 0.006, uTime * 0.002);
    float c = fbm(uv * 1.3);
    c = smoothstep(0.52, 0.85, c) * smoothstep(0.0, 0.25, dir.y) * (1.0 - smoothstep(0.55, 0.95, dir.y));
    float lit = pow(max(dot(dir, uSunDir), 0.0), 4.0);
    col = mix(col, mix(uCloud, uSkyHaze, 0.4 + 0.6 * lit), c * 0.55);
  }
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;
