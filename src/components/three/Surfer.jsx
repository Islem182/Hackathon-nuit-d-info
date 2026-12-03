import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { surfaceHeight, surfaceNormal } from './waveMath';
import { createSurferRig } from './surferRig';
import { createSurfboardGeometry, createFinGeometry } from './surfboardGeometry';

export const SURFER_MODEL_URL = '/models/surfer.glb';
const RIDER_HEIGHT = 1.72; // metres

// Board geometry is shared between all surfers.
let boardCache = null;
function getBoard() {
  if (!boardCache) {
    const board = createSurfboardGeometry();
    const fin = createFinGeometry();
    boardCache = { ...board, fin };
  }
  return boardCache;
}

const UP = new THREE.Vector3(0, 1, 0);
const vN = new THREE.Vector3();
const qTilt = new THREE.Quaternion();
const qYaw = new THREE.Quaternion();
const qTarget = new THREE.Quaternion();
const nArr = [0, 1, 0];

/**
 * A rigged human surfer on a modelled shortboard, riding the shared wave field.
 * Travels down the line (x) while carving bottom turns / cutbacks (z).
 */
export default function Surfer({ stateRef, index, laneZ = 0, speed = 4.2, offset = 0, span = 30, carve = 1.6, flip = false, tint }) {
  const { scene, animations } = useGLTF(SURFER_MODEL_URL);
  const board = getBoard();
  const root = useRef();
  const bank = useRef();
  const prev = useRef(null);

  const { model, rig, scale } = useMemo(() => {
    const m = cloneSkinned(scene);
    m.traverse((o) => {
      if (o.isMesh) {
        o.frustumCulled = false;
        o.castShadow = true;
        o.material = o.material.clone();
        o.material.metalness = 0; // source asset ships metalness 0.5, unrealistic for skin/cloth
        o.material.roughness = 0.75;
        o.material.envMapIntensity = 0.9;
        if (tint) o.material.color = new THREE.Color(tint);
      }
    });
    const r = createSurferRig(m, animations);
    // Skinned-mesh bounding boxes are unreliable with scaled armatures:
    // measure stature from the skeleton (T-pose) in the model's own frame.
    m.updateWorldMatrix(true, true);
    const top = m.worldToLocal(r.bones.Head.getWorldPosition(new THREE.Vector3()));
    const foot = m.worldToLocal(r.bones.LeftToeBase.getWorldPosition(new THREE.Vector3()));
    const h = Math.abs(top.y - foot.y) * 1.12 || 1; // head bone sits ~88% of stature
    return { model: m, rig: r, scale: RIDER_HEIGHT / h };
  }, [scene, animations, tint]);

  useEffect(() => () => model.traverse((o) => o.isMesh && o.material.dispose()), [model]);

  const deckY = board.rocker(0.5) + board.foil(0.5) * 0.62;
  const boardMat = useMemo(
    () => new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.18, sheen: 0.2 }),
    []
  );
  const finMat = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#0A4174', roughness: 0.2, transmission: 0.4, thickness: 0.01, clearcoat: 1 }), []);

  useFrame(({ clock }) => {
    const g = root.current;
    if (!g) return;
    const t = clock.elapsedTime;
    const s = stateRef.current;
    const dirSign = flip ? -1 : 1;
    const phase = t * 0.55 + offset;
    const travel = (((t * speed + offset * 7) % span) + span) % span - span / 2;
    const x = travel * dirSign;
    const z = laneZ + Math.sin(phase) * carve + Math.sin(phase * 2.3) * carve * 0.15;
    const y = surfaceHeight(x, z, t, s.mouse, 1, s.splashes) - 0.02;

    const wrapped = prev.current && Math.abs(x - prev.current.x) > 2;
    const dx = wrapped || !prev.current ? speed * dirSign * 0.016 : x - prev.current.x;
    const dz = wrapped || !prev.current ? 0 : z - prev.current.z;
    prev.current = { x, z };

    g.position.set(x, y, z);
    surfaceNormal(x, z, t, s.mouse, 1, nArr, s.splashes);
    vN.set(nArr[0], nArr[1], nArr[2]);
    qTilt.setFromUnitVectors(UP, vN);
    qYaw.setFromAxisAngle(UP, Math.atan2(-dz, dx));
    qTarget.copy(qTilt).multiply(qYaw);
    if (wrapped) g.quaternion.copy(qTarget);
    else g.quaternion.slerp(qTarget, 0.18);

    // carve: lateral velocity -> bank into the turn
    const lateral = Math.cos(phase) * carve * 0.55; // dz/dt of the path
    const lean = THREE.MathUtils.clamp(lateral / 1.6, -1, 1) * dirSign;
    if (bank.current) bank.current.rotation.x = THREE.MathUtils.lerp(bank.current.rotation.x, -lean * 0.42, 0.12);

    rig.pose({
      crouch: 0.42 + 0.22 * Math.sin(phase * 2.0 + 0.6) + Math.abs(lean) * 0.18,
      lean,
      reach: 0.55 + 0.25 * Math.sin(phase + 1.2),
      look: Math.sin(phase * 0.7) * 0.5,
      twist: lean * 0.6,
      t: t + index * 3,
    });

    // publish for spray + foam trail
    const len = Math.hypot(dx, dz) || 1;
    s.riders[index] = { x, y, z, dx: dx / len, dz: dz / len, carve: Math.abs(lean), visible: Math.abs(travel) < span / 2 - 1 };
  });

  return (
    <group ref={root}>
      <group ref={bank}>
        <mesh geometry={board.geometry} material={boardMat} castShadow />
        {[[-0.83, 0.13, 0.08], [-0.83, -0.13, -0.08], [-0.9, 0, 0]].map(([fx, fz, yaw], i) => (
          <mesh key={i} geometry={board.fin} material={finMat} position={[fx, board.rocker(0.07) - 0.02, fz]} rotation={[Math.PI, yaw, 0]} />
        ))}
        <group position={[0, deckY, 0]} scale={scale}>
          <primitive object={model} />
        </group>
      </group>
    </group>
  );
}

/** Start fetching the model as soon as the 3D scene chunk loads. */
useGLTF.preload(SURFER_MODEL_URL);
