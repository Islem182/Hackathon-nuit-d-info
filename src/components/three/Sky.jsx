import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { skyVertex, skyFragment } from './oceanShaders';
import { makeSkyUniforms } from './sceneConfig';
import { PALETTE } from '../../config/palette';

export default function Sky() {
  const mat = useRef();
  const uniforms = useMemo(() => ({ uTime: { value: 0 }, uCloud: { value: new THREE.Color(PALETTE.sea) }, ...makeSkyUniforms() }), []);
  useFrame(({ clock }) => { if (mat.current) mat.current.uniforms.uTime.value = clock.elapsedTime; });
  return (
    <mesh scale={500} frustumCulled={false} renderOrder={-1}>
      <sphereGeometry args={[1, 48, 24]} />
      <shaderMaterial ref={mat} side={THREE.BackSide} depthWrite={false} vertexShader={skyVertex} fragmentShader={skyFragment} uniforms={uniforms} />
    </mesh>
  );
}
