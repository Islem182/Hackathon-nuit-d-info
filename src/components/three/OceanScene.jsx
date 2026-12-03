import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer, PerformanceMonitor } from '@react-three/drei';
import * as THREE from 'three';
import Ocean, { PointerTracker } from './Ocean';
import { SUN_DIR } from './sceneConfig';
import Sky from './Sky';
import Surfer from './Surfer';
import { SprayParticles } from './Particles';
import { surfaceHeight } from './waveMath';
import ErrorBoundary from '../ui/ErrorBoundary';
import { PALETTE } from '../../config/palette';

const ease = (x) => 1 - Math.pow(1 - x, 3);

/** Cinematic camera: intro dolly from high above, then rides the swell with pointer parallax. */
function CameraRig({ stateRef }) {
  const target = useMemo(() => new THREE.Vector3(0, 1.1, -6), []);
  const look = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera, pointer, clock }, dt) => {
    const t = clock.elapsedTime;
    const intro = ease(Math.min(t / 4.2, 1));
    const k = 1 - Math.pow(0.03, dt);
    const swell = surfaceHeight(camera.position.x, camera.position.z - 4, t, null) * 0.35;
    const tx = pointer.x * 2.4 + Math.sin(t * 0.11) * 1.2;
    const ty = THREE.MathUtils.lerp(11, 3.3, intro) + pointer.y * 0.9 + swell;
    const tz = THREE.MathUtils.lerp(34, 17, intro);
    camera.position.x += (tx - camera.position.x) * k;
    camera.position.y += (ty - camera.position.y) * k;
    camera.position.z += (tz - camera.position.z) * k;
    look.copy(target).setX(pointer.x * 1.2).setY(target.y + pointer.y * 0.4 + swell * 0.5);
    camera.lookAt(look);
    camera.rotation.z += Math.sin(t * 0.4) * 0.006; // gentle roll, as if floating
    stateRef.current.camera = camera.position;
  });
  return null;
}

/** Image-based lighting built locally (no HDR download): sky dome + low sun. */
function Lighting() {
  return (
    <>
      <Environment resolution={128} frames={1}>
        <Lightformer form="rect" intensity={1.2} color={PALETTE.navy} scale={[40, 40, 1]} position={[0, 18, 0]} rotation-x={Math.PI / 2} />
        <Lightformer form="rect" intensity={1.6} color={PALETTE.sea} scale={[60, 6, 1]} position={[0, 2, -25]} />
        <Lightformer form="circle" intensity={6} color={PALETTE.mist} scale={6} position={SUN_DIR.clone().multiplyScalar(30).toArray()} />
        <Lightformer form="rect" intensity={0.6} color={PALETTE.teal} scale={[60, 6, 1]} position={[0, -4, 10]} rotation-x={-Math.PI / 2} />
      </Environment>
      <hemisphereLight args={[PALETTE.mist, PALETTE.abyss, 0.55]} />
      <directionalLight position={SUN_DIR.clone().multiplyScalar(50).toArray()} intensity={2.4} color={PALETTE.mist} />
      {/* fill from the bright ocean surface */}
      <directionalLight position={[4, -2, 12]} intensity={0.35} color={PALETTE.sea} />
    </>
  );
}

// Same speed/span for the two near riders, half a span apart: they never overlap.
const RIDERS = [
  { laneZ: 7, speed: 5, offset: 0, carve: 1.7, span: 40 },
  { laneZ: -3, speed: 5, offset: 20 / 7, carve: 2.0, span: 40 },
  { laneZ: -18, speed: 6, offset: 1.3, carve: 2.6, span: 64, flip: true },
];

function Scene({ quality }) {
  const stateRef = useRef({ mouse: { x: 0, y: -10, z: 0 }, splashes: [], bursts: [], riders: [], camera: null });
  const riders = quality === 'low' ? RIDERS.slice(0, 2) : RIDERS;

  return (
    <>
      <Sky />
      <Lighting />
      <Ocean stateRef={stateRef} quality={quality} />
      <PointerTracker stateRef={stateRef} />
      {/* Surfer model streams in after the ocean is visible; failure never breaks the ocean. */}
      <ErrorBoundary fallback={null}>
        <Suspense fallback={null}>
          {riders.map((r, i) => <Surfer key={i} index={i} stateRef={stateRef} {...r} />)}
        </Suspense>
      </ErrorBoundary>
      <SprayParticles stateRef={stateRef} max={quality === 'low' ? 1200 : 2400} />
      <CameraRig stateRef={stateRef} />
    </>
  );
}

/**
 * Quality tiers: 'high' (discrete GPU), 'medium' (integrated laptop GPU),
 * 'low' (phones / small screens / few cores). Software renderers get 'low'.
 */
function detectQuality() {
  const small = window.matchMedia('(max-width: 768px)').matches;
  const cores = navigator.hardwareConcurrency || 8;
  const mem = navigator.deviceMemory || 8;
  let renderer = '';
  try {
    const gl = document.createElement('canvas').getContext('webgl2') || document.createElement('canvas').getContext('webgl');
    const ext = gl && gl.getExtension('WEBGL_debug_renderer_info');
    renderer = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
  } catch { /* ignore */ }
  if (small || cores <= 4 || mem <= 4 || /swiftshader|llvmpipe|software|mali|adreno|powervr/i.test(renderer)) return 'low';
  if (/intel|apple gpu|uhd|iris/i.test(renderer)) return 'medium';
  return 'high';
}

/** Compiles all shaders off the main thread (KHR_parallel_shader_compile), then signals readiness after a real frame. */
function ReadySignal({ onReady }) {
  const { gl, scene, camera } = useThree();
  const cb = useRef(onReady);
  cb.current = onReady;
  useEffect(() => {
    let cancelled = false;
    const done = () => requestAnimationFrame(() => requestAnimationFrame(() => !cancelled && cb.current?.()));
    (gl.compileAsync ? gl.compileAsync(scene, camera) : Promise.resolve()).then(done, done);
    return () => { cancelled = true; };
  }, [gl, scene, camera]);
  return null;
}

/** Full 3D ocean canvas. Pauses rendering when scrolled out of view or tab hidden. */
export default function OceanScene({ onReady }) {
  const wrap = useRef();
  const [visible, setVisible] = useState(true);
  const [quality] = useState(detectQuality);
  const [dpr, setDpr] = useState(quality === 'high' ? 1.5 : 1);

  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.01 });
    if (wrap.current) io.observe(wrap.current);
    const onVis = () => setVisible(!document.hidden);
    document.addEventListener('visibilitychange', onVis);
    return () => { io.disconnect(); document.removeEventListener('visibilitychange', onVis); };
  }, []);

  return (
    <div ref={wrap} className="ocean-canvas" aria-hidden="true">
      <Canvas
        frameloop={visible ? 'always' : 'never'}
        dpr={dpr}
        camera={{ position: [0, 11, 34], fov: 42, near: 0.1, far: 1200 }}
        gl={{ antialias: true, powerPreference: 'high-performance', stencil: false }}
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 0.95;
        }}
      >
        {/* adaptive resolution: drop pixel ratio on slow GPUs, raise it on fast ones */}
        <PerformanceMonitor
          bounds={() => [45, 58]}
          onDecline={() => setDpr((d) => Math.max(0.75, d - 0.25))}
          onIncline={() => setDpr((d) => Math.min(quality === 'high' ? 1.75 : 1.25, d + 0.25))}
          flipflops={3}
          onFallback={() => setDpr(0.75)}
        />
        <Scene quality={quality} />
        <ReadySignal onReady={onReady} />
      </Canvas>
    </div>
  );
}
