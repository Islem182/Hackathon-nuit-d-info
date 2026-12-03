import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { oceanVertex, oceanFragment } from './oceanShaders';
import { MAX_SPLASHES } from './waveMath';
import { PALETTE } from '../../config/palette';
import { makeSkyUniforms } from './sceneConfig';

const c = (hex) => new THREE.Color(hex);

/**
 * Perspective-adapted grid: dense rows near the camera, sparse toward the
 * horizon, widening with distance to fill the view frustum.
 */
function makeOceanGeometry(rows, cols) {
  const near = 26, far = -320;
  const pos = new Float32Array((rows + 1) * (cols + 1) * 3);
  let o = 0;
  for (let j = 0; j <= rows; j++) {
    const v = Math.pow(j / rows, 2.15);
    const z = near + (far - near) * v;
    const half = 22 + (near - z) * 1.05;
    for (let i = 0; i <= cols; i++) {
      const u = i / cols - 0.5;
      pos[o++] = u * 2 * half * (1 + Math.abs(u) * 0.6);
      pos[o++] = 0;
      pos[o++] = z;
    }
  }
  const idx = [];
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const a = j * (cols + 1) + i, b = a + 1, d = a + cols + 1, e = d + 1;
      idx.push(a, b, d, b, e, d); // counter-clockwise seen from above
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

/**
 * Animated ocean surface. `stateRef.current` holds the pointer ripple
 * ({ x, y, z }) and click splashes, shared with surfers and spray.
 */
export default function Ocean({ stateRef, quality = 'high' }) {
  const mat = useRef();
  const geometry = useMemo(() => {
    const [rows, cols] = { low: [140, 140], medium: [220, 190], high: [300, 260] }[quality] || [220, 190];
    return makeOceanGeometry(rows, cols);
  }, [quality]);
  useEffect(() => () => geometry.dispose(), [geometry]);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uAmp: { value: 1 },
      uMouse: { value: new THREE.Vector4() },
      uSplash: { value: Array.from({ length: MAX_SPLASHES }, () => new THREE.Vector4(0, 0, -100, 0)) },
      uDeep: { value: c(PALETTE.abyss) },
      uWater: { value: c(PALETTE.navy) },
      uShallow: { value: c(PALETTE.teal) },
      uScatter: { value: c(PALETTE.sea).lerp(c(PALETTE.sky), 0.5) },
      uFoam: { value: c(PALETTE.mist) },
      uFoamAmount: { value: 1 },
      uRiders: { value: [0, 1, 2].map(() => new THREE.Vector4()) },
      uRiderOn: { value: [0, 0, 0] },
      ...makeSkyUniforms(),
    }),
    []
  );

  useFrame(({ clock }) => {
    if (!mat.current) return;
    const u = mat.current.uniforms;
    const s = stateRef.current;
    u.uTime.value = clock.elapsedTime;
    u.uMouse.value.set(s.mouse.x, s.mouse.y, s.mouse.z, 0);
    for (let i = 0; i < 3; i++) {
      const r = s.riders[i];
      u.uRiderOn.value[i] = r && r.visible ? 1 : 0;
      if (r) u.uRiders.value[i].set(r.x, r.z, r.dx, r.dz);
    }
    for (let i = 0; i < MAX_SPLASHES; i++) {
      const sp = s.splashes[i];
      if (sp) u.uSplash.value[i].set(sp.x, sp.z, sp.t0, sp.strength);
      else u.uSplash.value[i].set(0, 0, -100, 0);
    }
  });

  return (
    <mesh geometry={geometry} frustumCulled={false}>
      <shaderMaterial ref={mat} vertexShader={oceanVertex} fragmentShader={oceanFragment} uniforms={uniforms} />
    </mesh>
  );
}

/**
 * Tracks the pointer on the water plane, turns movement into ripple energy,
 * and turns clicks on the canvas into splash rings + spray bursts.
 */
export function PointerTracker({ stateRef }) {
  const { camera, raycaster, pointer, gl, clock } = useThree();
  const plane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), []);
  const hit = useMemo(() => new THREE.Vector3(), []);
  const last = useRef(new THREE.Vector2(0, 0));
  const energy = useRef(0);
  const hasHit = useRef(false);

  useEffect(() => {
    const el = gl.domElement;
    const onDown = (e) => {
      const r = el.getBoundingClientRect();
      const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      const p = new THREE.Vector3();
      if (!raycaster.ray.intersectPlane(plane, p)) return;
      const s = stateRef.current;
      const splash = { x: p.x, z: p.z, t0: clock.elapsedTime, strength: 1 };
      s.splashes = [splash, ...s.splashes].slice(0, 4);
      s.bursts.push(splash);
    };
    el.addEventListener('pointerdown', onDown);
    return () => el.removeEventListener('pointerdown', onDown);
  }, [gl, camera, raycaster, plane, stateRef, clock]);

  useFrame((_, dt) => {
    raycaster.setFromCamera(pointer, camera);
    const m = stateRef.current.mouse;
    if (raycaster.ray.intersectPlane(plane, hit) && hit.z > -60) {
      const speed = last.current.distanceTo(pointer) / Math.max(dt, 1e-3);
      last.current.copy(pointer);
      energy.current = Math.min(0.9, energy.current + speed * 0.012);
      if (!hasHit.current) { m.x = hit.x; m.y = hit.z; hasHit.current = true; }
      m.x += (hit.x - m.x) * 0.15;
      m.y += (hit.z - m.y) * 0.15;
    }
    energy.current *= Math.pow(0.3, dt);
    m.z = energy.current;
  });
  return null;
}
