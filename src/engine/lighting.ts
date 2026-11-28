/**
 * The prototype ran on three.js r128 with legacy (non-physical) lights and no colour
 * management. To look the same on current three.js we:
 *  - turn colour management off and output linear values (r128's default),
 *  - multiply light intensities by PI (legacy shaders did this internally),
 *  - give point-lit materials r128's linear distance falloff.
 */
import * as THREE from 'three';

export const LEGACY = Math.PI;

const FALLOFF = /float getDistanceAttenuation\([\s\S]*?\n\}/;
const LEGACY_FALLOFF = `float getDistanceAttenuation( const in float lightDistance, const in float cutoffDistance, const in float decayExponent ) {
	if ( cutoffDistance > 0.0 && decayExponent > 0.0 ) return pow( saturate( - lightDistance / cutoffDistance + 1.0 ), decayExponent );
	return 1.0;
}`;

export function legacyFalloff<T extends THREE.Material>(m: T): T {
  m.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <lights_pars_begin>', THREE.ShaderChunk.lights_pars_begin.replace(FALLOFF, LEGACY_FALLOFF));
  };
  m.customProgramCacheKey = () => 'legacy-falloff';
  return m;
}
