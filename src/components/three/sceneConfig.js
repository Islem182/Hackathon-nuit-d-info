import * as THREE from 'three';
import { PALETTE } from '../../config/palette';

const c = (hex) => new THREE.Color(hex);

/** Low, late-afternoon sun behind the waves: backlights crests, long glitter path. */
export const SUN_DIR = new THREE.Vector3(-0.28, 0.16, -1).normalize();


/** Shared sky uniforms (ocean reflections + dome use the same model). */
export function makeSkyUniforms() {
  return {
    uSkyTop: { value: c(PALETTE.abyss) },
    uSkyMid: { value: c(PALETTE.navy).lerp(c(PALETTE.steel), 0.35) },
    uSkyHorizon: { value: c(PALETTE.steel).lerp(c(PALETTE.sea), 0.55) },
    uSkyHaze: { value: c(PALETTE.mist) },
    uSunColor: { value: c(PALETTE.mist).multiplyScalar(1.25) },
    uSunDir: { value: SUN_DIR.clone() },
  };
}

