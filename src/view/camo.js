// Camo patterns, drawn on the gun by its shader from where each point is on the gun. Barrels, grips and rails keep their dark metal.
import { CAMO } from '../goals.js';
import { U } from './env.js';
const GLSL = /* glsl */ `
uniform int uCamo; uniform float uClock; varying vec3 vGun; float camoGlow = 0.0;
float ch(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float cn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(ch(i), ch(i + vec3(1,0,0)), f.x), mix(ch(i + vec3(0,1,0)), ch(i + vec3(1,1,0)), f.x), f.y), mix(mix(ch(i + vec3(0,0,1)), ch(i + vec3(1,0,1)), f.x), mix(ch(i + vec3(0,1,1)), ch(i + vec3(1,1,1)), f.x), f.y), f.z); }
vec3 camo(vec3 base){
  float lum = dot(base, vec3(0.3, 0.59, 0.11)), mask = smoothstep(0.029, 0.04, lum); if (uCamo == 0 || mask <= 0.0 || base.r > 0.9) return base;
  vec3 p = vGun, c; float a, b;
  if (uCamo == 1) { a = cn(p * vec3(34.0, 34.0, 20.0)); b = cn(p * vec3(40.0, 40.0, 25.0) + 9.0); c = vec3(0.095, 0.14, 0.045); c = mix(c, vec3(0.19, 0.115, 0.05), step(0.56, a)); c = mix(c, vec3(0.022, 0.03, 0.014), step(0.64, b)); c = mix(c, vec3(0.3, 0.29, 0.13), step(0.74, cn(p * vec3(50.0, 50.0, 32.0) + 21.0))); }
  else if (uCamo == 2) { a = sin(p.y * 95.0 + p.z * 26.0 + cn(p * 26.0) * 7.0); c = mix(vec3(0.62, 0.42, 0.2), vec3(0.4, 0.235, 0.09), step(0.35, a)); c = mix(c, vec3(0.8, 0.62, 0.36), step(a, -0.72)); }
  else if (uCamo == 3) { vec3 q = p * vec3(30.0, 30.0, 17.0); q.y += q.z * 0.6; a = ch(floor(q) + step(fract(q.y), fract(q.z)) * 17.0); c = a < 0.45 ? vec3(0.8, 0.87, 0.94) : a < 0.75 ? vec3(0.42, 0.53, 0.66) : vec3(0.13, 0.2, 0.3); }
  else if (uCamo == 4) { vec3 q = floor(p * 110.0) / 110.0; a = cn(q * vec3(30.0, 38.0, 24.0)) * 0.75 + ch(q * 110.0) * 0.25; c = a < 0.36 ? vec3(0.02, 0.026, 0.045) : a < 0.5 ? vec3(0.085, 0.11, 0.17) : a < 0.64 ? vec3(0.24, 0.3, 0.4) : vec3(0.55, 0.62, 0.72); }
  else if (uCamo == 5) { a = sin(p.z * 74.0 + abs(p.y) * 46.0 + cn(p * vec3(20.0, 30.0, 26.0)) * 8.0); c = mix(vec3(0.95, 0.3, 0.025), vec3(1.0, 0.5, 0.1), cn(p * 18.0)); c = mix(c, vec3(0.012, 0.009, 0.008), smoothstep(0.3, 0.42, a)); }
  else if (uCamo == 6) { a = cn(p * vec3(70.0, 70.0, 8.0)); c = mix(vec3(0.42, 0.17, 0.012), vec3(0.95, 0.52, 0.07), smoothstep(0.25, 0.75, a)); c = mix(c, vec3(1.0, 0.85, 0.42), smoothstep(0.74, 0.82, a)); camoGlow = 0.35; }
  else if (uCamo == 7) { a = clamp((0.2 - p.z) / 0.75 + (cn(p * 40.0) - 0.5) * 0.12, 0.0, 1.0); c = mix(vec3(1.0, 0.5, 0.07), vec3(1.0, 0.1, 0.09), smoothstep(0.0, 0.5, a)); c = mix(c, vec3(0.2, 0.045, 0.4), smoothstep(0.45, 1.0, a)); }
  else if (uCamo == 8) { vec2 q = vec2(p.z * 30.0, p.y * 30.0); q.x += mod(floor(q.y * 1.4), 2.0) * 0.5; q.y *= 1.4; vec2 f = fract(q) - vec2(0.5, 0.0); a = length(f); c = mix(vec3(0.01, 0.2, 0.24), vec3(0.02, 0.38, 0.38), cn(p * 14.0)); c = mix(c, vec3(0.5, 0.92, 0.82), smoothstep(0.05, 0.02, abs(a - 0.52)) * 0.85); c = mix(c, vec3(1.0, 0.28, 0.17), smoothstep(0.17, 0.13, length(f - vec2(0.0, 0.22)))); }
  else { a = cn(vec3(p.z * 9.0 - uClock * 0.35, p.y * 22.0, uClock * 0.22)); b = cn(vec3(p.z * 13.0 + uClock * 0.2, p.y * 16.0 + 7.0, uClock * 0.3)); c = mix(vec3(0.01, 0.025, 0.1), vec3(0.03, 0.8, 0.4), smoothstep(0.35, 0.75, a)); c = mix(c, vec3(0.35, 0.08, 0.9), smoothstep(0.45, 0.85, b)); camoGlow = 0.35; }
  return mix(base, c * mix(0.72, 1.12, smoothstep(0.03, 0.22, lum)), mask);
}`;
// Teaches a gun material to draw camos. Returns the material for each one; '' is the plain gun. They all share one shader, so changing camo never stalls a match.
export function skins(base) {
  const before = base.onBeforeCompile, key = `gun-${base.type}`, ready = {};
  const dress = (m, n) => {
    m.onBeforeCompile = (s, r) => { before.call(base, s, r); s.uniforms.uCamo = { value: n }; s.uniforms.uClock = U.uTime;
      s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vGun;\nvoid main() {\n vGun = position;');
      s.fragmentShader = s.fragmentShader.replace('void main() {', `${GLSL}\nvoid main() {`).replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb = camo(diffuseColor.rgb);').replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * camoGlow * (0.35 + 0.65 * pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 2.0));\n#include <opaque_fragment>'); };
    m.customProgramCacheKey = () => key; return m;
  };
  ready[''] = dress(base, 0); return (id) => ready[id] ||= CAMO[id] ? dress(base.clone(), CAMO[id].n) : ready[''];
}
