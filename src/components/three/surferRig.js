import * as THREE from 'three';

/**
 * Procedural surfing animation for a Mixamo-rigged human.
 *
 * Starts from the rig's T-pose and applies anatomically limited rotations
 * about axes of the character's own frame (+Y up, facing +Z, left = +X):
 * a regular-foot stance (left foot toward the nose at +X), knees and hips
 * flexed, torso leaning, arms balancing and the head looking down the line.
 * Feet are re-planted on the deck every frame.
 */
const BONES = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'LeftShoulder', 'RightShoulder', 'LeftArm', 'RightArm', 'LeftForeArm', 'RightForeArm', 'LeftHand', 'RightHand', 'LeftUpLeg', 'RightUpLeg', 'LeftLeg', 'RightLeg', 'LeftFoot', 'RightFoot', 'LeftToeBase', 'RightToeBase'];

const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);

const qA = new THREE.Quaternion();
const qP = new THREE.Quaternion();
const qPi = new THREE.Quaternion();
const qRootInv = new THREE.Quaternion();
const v1 = new THREE.Vector3();
const v2 = new THREE.Vector3();
const v3 = new THREE.Vector3();

export function createSurferRig(root, animations = []) {
  const bones = {};
  root.traverse((o) => {
    if (!o.isBone) return;
    // GLTFLoader sanitises "mixamorig:Hips" to "mixamorigHips"
    const key = o.name.replace(/^mixamorig[:_]?/, '');
    if (BONES.includes(key) && !bones[key]) bones[key] = o;
  });
  const missing = BONES.filter((b) => !bones[b]);
  if (missing.length) throw new Error(`Surfer rig is missing bones: ${missing.join(', ')}`);

  // Put the skeleton in T-pose using the bundled clip (if present), then remember it.
  const tpose = animations.find((a) => /t-?pose/i.test(a.name));
  if (tpose) {
    const mixer = new THREE.AnimationMixer(root);
    mixer.clipAction(tpose).play();
    mixer.update(0);
    mixer.stopAllAction();
    mixer.uncacheRoot(root);
  }
  const base = {};
  BONES.forEach((b) => { base[b] = bones[b].quaternion.clone(); });
  const hipsBase = bones.Hips.position.clone();

  /** Rotate a bone about an axis given in the character root frame. */
  function rot(name, axis, angle) {
    if (!angle) return;
    const bone = bones[name];
    bone.parent.updateWorldMatrix(true, false);
    root.getWorldQuaternion(qRootInv).invert();
    bone.parent.getWorldQuaternion(qP);
    qP.premultiply(qRootInv);
    qPi.copy(qP).invert();
    qA.setFromAxisAngle(axis, angle);
    bone.quaternion.premultiply(qP).premultiply(qA).premultiply(qPi);
  }

  function rootLocal(bone, out) {
    bone.getWorldPosition(out);
    return root.worldToLocal(out);
  }

  /**
   * @param {object} p
   *  crouch 0..1, lean -1..1 (carve, + toward toes), reach 0..1 arm extension,
   *  look -1..1 head turn, twist -1..1 upper-body rotation, t time for micro-motion
   */
  function pose({ crouch = 0.5, lean = 0, reach = 0.5, look = 0, twist = 0, t = 0 } = {}) {
    BONES.forEach((b) => bones[b].quaternion.copy(base[b]));
    bones.Hips.position.copy(hipsBase);

    const c = THREE.MathUtils.clamp(crouch, 0, 1);
    const breathe = Math.sin(t * 1.3) * 0.02;

    // pelvis: opens slightly toward the nose, tips forward as the rider sinks
    rot('Hips', Y, 0.32 + twist * 0.12);
    rot('Hips', X, 0.12 + c * 0.18);
    rot('Hips', Z, -lean * 0.06);

    // legs: wide stance along the board, flexed knees, flat feet
    rot('LeftUpLeg', Z, 0.5);
    rot('RightUpLeg', Z, -0.5);
    rot('LeftUpLeg', X, -(0.55 + 0.75 * c) - lean * 0.12);
    rot('RightUpLeg', X, -(0.5 + 0.7 * c) - lean * 0.12);
    rot('LeftLeg', X, 0.95 + 1.15 * c);
    rot('RightLeg', X, 0.9 + 1.1 * c);
    rot('LeftFoot', X, -(0.45 + 0.4 * c));
    rot('RightFoot', X, -(0.42 + 0.38 * c));
    rot('LeftFoot', Z, -0.35);
    rot('RightFoot', Z, 0.35);

    // torso: chest over the front knee, rotating with the carve
    rot('Spine', X, 0.18 + c * 0.22 + breathe);
    rot('Spine1', Y, 0.18 + twist * 0.25);
    rot('Spine1', Z, -lean * 0.12);
    rot('Spine2', X, 0.08 + c * 0.08);

    // arms: lead arm points down the line, trailing arm balances behind
    const sway = Math.sin(t * 1.9) * 0.08;
    rot('LeftArm', Z, -(1.05 - reach * 0.55) + sway);
    rot('LeftArm', Y, -0.35 - reach * 0.2);
    rot('LeftForeArm', Y, -(0.45 - reach * 0.3));
    rot('RightArm', Z, 1.15 - reach * 0.45 - sway);
    rot('RightArm', Y, 0.55 + lean * 0.2);
    rot('RightForeArm', Y, 0.55);
    rot('LeftHand', Z, -0.2);
    rot('RightHand', Z, 0.25);

    // head: eyes on the wave ahead
    rot('Neck', Y, 0.55 + look * 0.25);
    rot('Head', Y, 0.35 + look * 0.2);
    rot('Head', X, 0.18 + c * 0.1);

    // re-plant both feet on the deck (y = 0) centred over the board
    root.updateWorldMatrix(true, true);
    const lf = rootLocal(bones.LeftToeBase, v1);
    const rf = rootLocal(bones.RightToeBase, v2);
    const lh = rootLocal(bones.LeftFoot, new THREE.Vector3());
    const rh = rootLocal(bones.RightFoot, new THREE.Vector3());
    const minY = Math.min(lf.y, rf.y, lh.y - 0.06, rh.y - 0.06);
    const cx = (lh.x + rh.x) / 2;
    const cz = (lh.z + rh.z + lf.z + rf.z) / 4;
    const hipsWorld = bones.Hips.getWorldPosition(v3);
    const offset = root.localToWorld(new THREE.Vector3(-cx, -minY + 0.012, -cz)).sub(root.localToWorld(new THREE.Vector3()));
    bones.Hips.position.copy(bones.Hips.parent.worldToLocal(hipsWorld.add(offset)));
  }

  return { pose, bones };
}
