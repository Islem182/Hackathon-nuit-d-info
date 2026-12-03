import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PALETTE } from '../../config/palette';

const vert = /* glsl */ `
attribute float aLife;
attribute float aSize;
uniform float uPixelScale;
varying float vLife;
varying float vSize;
void main() {
  vLife = aLife;
  vSize = aSize;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = max(aSize * uPixelScale / -mv.z * (0.45 + 0.55 * aLife), 1.5);
  gl_Position = projectionMatrix * mv;
}
`;
const frag = /* glsl */ `
uniform vec3 uColor;
varying float vLife;
varying float vSize;
void main() {
  if (vLife <= 0.0) discard;
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c);
  float a = smoothstep(0.5, 0.0, d);
  a *= a * smoothstep(0.0, 0.25, vLife) * 0.85;
  a *= clamp(0.22 / vSize, 0.12, 1.0); // large puffs = thin mist
  gl_FragColor = vec4(uColor * (0.85 + 0.3 * (1.0 - d)), a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/**
 * Sea spray: rail spray thrown by each surfer's carve and click splash bursts.
 * Reads `stateRef.current.riders` and consumes `stateRef.current.bursts`.
 */
export function SprayParticles({ stateRef, max = 2400 }) {
  const ref = useRef();
  const sim = useMemo(() => ({
    pos: new Float32Array(max * 3),
    vel: new Float32Array(max * 3),
    life: new Float32Array(max),
    decay: new Float32Array(max),
    size: new Float32Array(max),
    cursor: 0,
    acc: [],
  }), [max]);

  const material = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: vert, fragmentShader: frag, transparent: true, depthWrite: false,
    uniforms: { uColor: { value: new THREE.Color(PALETTE.mist) }, uPixelScale: { value: 800 } },
  }), []);
  useEffect(() => () => material.dispose(), [material]);

  const spawn = (x, y, z, vx, vy, vz, size, decay) => {
    const i = sim.cursor;
    sim.cursor = (sim.cursor + 1) % max;
    sim.pos.set([x, y, z], i * 3);
    sim.vel.set([vx, vy, vz], i * 3);
    sim.life[i] = 1;
    sim.decay[i] = decay;
    sim.size[i] = size;
  };

  useFrame(({ size, camera, gl }, dt) => {
    // world-size droplets -> pixels for the current viewport and field of view
    material.uniforms.uPixelScale.value = (size.height * gl.getPixelRatio() * 0.5) / Math.tan((camera.fov * Math.PI) / 360);
    dt = Math.min(dt, 1 / 30);
    const s = stateRef.current;

    // rail spray: fan of droplets off the tail/outside rail, stronger in hard carves
    s.riders.forEach((r, ri) => {
      if (!r || !r.visible) return;
      sim.acc[ri] = (sim.acc[ri] || 0) + dt * (70 + r.carve * 260);
      const px = -r.dz, pz = r.dx; // perpendicular
      const side = Math.sign(r.carve) || 1;
      while (sim.acc[ri] >= 1) {
        sim.acc[ri] -= 1;
        const along = -0.6 - Math.random() * 0.5;
        const out = 0.22 * side + (Math.random() - 0.5) * 0.15;
        const power = 1.2 + r.carve * 3.2;
        spawn(
          r.x + r.dx * along + px * out, r.y + 0.05, r.z + r.dz * along + pz * out,
          -r.dx * (0.8 + Math.random()) + px * side * power * (0.6 + Math.random()),
          power * (0.9 + Math.random() * 0.9),
          -r.dz * (0.8 + Math.random()) + pz * side * power * (0.6 + Math.random()),
          Math.random() < 0.18 ? 0.5 + Math.random() * 0.6 : 0.05 + Math.random() * 0.09, 0.9 + Math.random() * 0.6
        );
      }
    });

    // click splash: crown of droplets + central jet
    while (s.bursts.length) {
      const b = s.bursts.shift();
      for (let k = 0; k < 340; k++) {
        const a = Math.random() * Math.PI * 2;
        const jet = k < 70;
        const sp = jet ? Math.random() * 0.8 : 1.5 + Math.random() * 3.2;
        spawn(b.x + Math.cos(a) * 0.3, 0.1, b.z + Math.sin(a) * 0.3,
          Math.cos(a) * sp, jet ? 5 + Math.random() * 4 : 2.5 + Math.random() * 4.5, Math.sin(a) * sp,
          jet ? 0.12 + Math.random() * 0.14 : 0.07 + Math.random() * 0.12, 0.55 + Math.random() * 0.5);
      }
      for (let k = 0; k < 50; k++) { // lingering mist cloud
        const a = Math.random() * Math.PI * 2, sp = Math.random() * 1.4;
        spawn(b.x, 0.3, b.z, Math.cos(a) * sp, 1.5 + Math.random() * 2.5, Math.sin(a) * sp, 0.7 + Math.random() * 0.9, 0.45 + Math.random() * 0.3);
      }
    }

    for (let i = 0; i < max; i++) {
      if (sim.life[i] <= 0) continue;
      sim.life[i] -= dt * sim.decay[i];
      const o = i * 3;
      sim.vel[o + 1] -= 9.81 * dt;
      const drag = 1 - dt * 0.6;
      sim.vel[o] *= drag; sim.vel[o + 2] *= drag;
      sim.pos[o] += sim.vel[o] * dt;
      sim.pos[o + 1] += sim.vel[o + 1] * dt;
      sim.pos[o + 2] += sim.vel[o + 2] * dt;
      if (sim.pos[o + 1] < -1.5) sim.life[i] = 0;
    }
    const geo = ref.current.geometry;
    geo.attributes.position.needsUpdate = true;
    geo.attributes.aLife.needsUpdate = true;
    geo.attributes.aSize.needsUpdate = true;
  });

  return (
    <points ref={ref} frustumCulled={false} material={material} renderOrder={2}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[sim.pos, 3]} />
        <bufferAttribute attach="attributes-aLife" args={[sim.life, 1]} />
        <bufferAttribute attach="attributes-aSize" args={[sim.size, 1]} />
      </bufferGeometry>
    </points>
  );
}
