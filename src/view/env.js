// Shared look: painted sky, fog in the sky's own colour, and the patch every lit material goes through.
import * as THREE from 'three';
export const U = {
  uSunny: { value: new THREE.Color() }, uAway: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uTop: { value: new THREE.Color() }, uTint: { value: new THREE.Color() },
  uSun: { value: new THREE.Vector3(0, 1, 0) }, uCloud: { value: 0.5 }, uAurora: { value: 0 }, uTime: { value: 0 }, uFog: { value: 0.01 }, uWet: { value: 0 },
};
export const SKY = /* glsl */ `
uniform vec3 uSunny, uAway, uMid, uTop, uTint, uSun; uniform float uCloud, uAurora, uTime, uFog, uWet;
vec3 skyBase(vec3 d){
  float h = clamp(d.y, 0.0, 1.0), az = dot(normalize(d.xz + 1e-5), normalize(uSun.xz)) * 0.5 + 0.5;
  vec3 c = mix(uAway, uSunny, az * az);
  c = mix(c, mix(uMid, uSunny, 0.22 * az), smoothstep(0.02, 0.3, h));
  return mix(c, uTop, smoothstep(0.22, 0.85, h));
}`;
const FOG_V = 'varying vec3 vWp;', FOG_F = `varying vec3 vWp; ${SKY}`;

// Thin two-sided cloth: push the shadow lookup towards the sun whichever way the face points.
const SHADOW_V = THREE.ShaderChunk.shadowmap_vertex.replace(/shadowWorldNormal \* directionalLightShadows/g, 'shadowWorldNormal * (dot(shadowWorldNormal, uSun) < 0.0 ? -1.0 : 1.0) * directionalLightShadows');
// kind 'world' reads baked light and draws surface patterns; 'body' adds a rim light.
export function patch(mat, kind = 'plain') {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, mat.userData.u || {});
    s.vertexShader = s.vertexShader.replace('#include <shadowmap_vertex>', SHADOW_V).replace('#include <common>', `#include <common>\nuniform vec3 uSun;\n${FOG_V}\n${kind === 'world' ? 'attribute vec3 aBake; attribute float aMat; attribute vec2 aUv; varying vec3 vBake; varying float vMat; varying vec2 vT;' : ''}`)
      .replace('#include <fog_vertex>', `vec4 wpq = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wpq = instanceMatrix * wpq;
        #endif
        vWp = (modelMatrix * wpq).xyz;\n${kind === 'world' ? 'vBake = aBake * aBake * 2.0; vMat = aMat; vT = aUv;' : ''}`);
    let f = s.fragmentShader.replace('#include <common>', `#include <common>\n${FOG_F}\n${kind === 'world' ? WORLD_F : ''}\n${kind === 'body' ? 'uniform vec3 uRim; uniform float uShade, uFlash;' : ''}`);
    if (kind === 'world') f = f.replace('#include <color_fragment>', '#include <color_fragment>\n surface(diffuseColor.rgb);').replace('#include <lights_fragment_begin>', '#include <lights_fragment_begin>\n irradiance = vBake * PI;')
      .replace('#include <opaque_fragment>', 'gloss(outgoingLight); if (vMat > 17.5) outgoingLight = diffuseColor.rgb * 1.7;\n#include <opaque_fragment>');
    if (kind === 'body') f = f.replace('#include <opaque_fragment>', `float rim = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 2.6);
      outgoingLight = outgoingLight * uShade + uRim * rim * 0.75 + vec3(1.0, 0.25, 0.15) * uFlash;\n#include <opaque_fragment>`);
    s.fragmentShader = f.replace('#include <fog_fragment>', '').replace('#include <tonemapping_fragment>', `{ vec3 fv = vWp - cameraPosition; float fd = length(fv), fk = 1.0 - exp(-pow(fd * uFog, 1.6)); fv /= max(fd, 0.001);
      gl_FragColor.rgb = mix(gl_FragColor.rgb, skyBase(vec3(fv.x, max(fv.y, 0.0), fv.z)), ${mat.userData.nofog ? '0.0' : 'fk'}); }\n#include <tonemapping_fragment>`);
  };
  mat.customProgramCacheKey = () => kind + (mat.userData.nofog ? 'n' : '');
  return mat;
}
const WORLD_F = /* glsl */ `
varying vec3 vBake; varying float vMat; varying vec2 vT; float gWet = 0.0;
float h2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
float seam(float x, float w){ float f = fwidth(x) + 1e-4, d = abs(fract(x - 0.5) - 0.5); return (1.0 - smoothstep(w, w + f * 1.2, d)) * clamp(w * 3.0 / f, 0.0, 1.0); }
void surface(inout vec3 c){
  int m = int(vMat + 0.5); vec2 t = vT;
  if (m == 0) { float n = n2(vWp.xz * 0.35); c *= 0.9 + 0.2 * step(0.5, n2(vWp.xz * 0.9)); gWet = uWet * smoothstep(0.42, 0.62, n); c *= 1.0 - 0.45 * gWet - 0.18 * uWet; }
  else if (m == 1) { c *= 1.0 - 0.22 * max(seam(t.x * 0.5, 0.012), seam(t.y * 0.8, 0.014)); c *= 0.95 + 0.1 * n2(t * 3.0); gWet = uWet * 0.25; }
  else if (m == 2) { vec2 b = t * vec2(3.2, 7.0); b.x += 0.5 * mod(floor(b.y), 2.0); float id = h2(floor(b)); c *= 0.82 + 0.36 * id; c = mix(c, vec3(0.5, 0.42, 0.42), 0.55 * max(seam(b.x, 0.05), seam(b.y, 0.09))); }
  else if (m == 3) { float n = n2(t * 0.9 + 3.0); c *= 0.94 + 0.1 * step(0.55, n); c = mix(c, vec3(0.34, 0.16, 0.1), 0.75 * smoothstep(0.86, 0.88, n2(t * 0.55 + 9.0)) ); }
  else if (m == 4) { float p = t.x * 3.4; if (abs(dFdx(t.y)) + abs(dFdy(t.y)) < 1e-5) p = t.y * 3.4; c *= 0.84 + 0.3 * h2(vec2(floor(p), 3.0)); c *= 1.0 - 0.45 * seam(p, 0.035); }
  else if (m == 5) { float w = sin(t.x * 31.4), k = 1.0 - smoothstep(0.35, 1.3, fwidth(t.x * 5.0)); c *= 1.0 + k * (0.2 * smoothstep(-0.2, 0.3, w) - 0.16); }
  else if (m == 7) { c *= 1.0 - 0.32 * max(seam(t.x * 0.9, 0.012), seam(t.y * 0.62, 0.01)); }
  else if (m == 8) { c *= 0.92 + 0.14 * h2(floor(t * 2.0)); c *= 1.0 - 0.3 * max(seam(t.x * 2.0, 0.02), seam(t.y * 2.0, 0.02)); }
  else if (m == 9) { c += 0.5 * step(0.9965, h2(floor(vWp.xz * 34.0))) * step(0.5, fract(h2(floor(vWp.zx * 34.0)) + dot(normalize(vWp - cameraPosition), vec3(3.0)))); }
  else if (m == 10) { c *= 0.95 + 0.08 * step(0.5, n2(vWp.xz * vec2(0.6, 1.6))); }
  else if (m == 13 || m == 14) gWet = 0.5;
  else if (m == 18) return;
  else if (m == 17) { c += 0.25 * step(0.72, n2(vWp.xz * 3.0 + uTime * 0.6)); gWet = 0.7; }
}
void gloss(inout vec3 o){
  if (gWet < 0.01) return; vec3 v = normalize(vWp - cameraPosition), n = normalize(cross(dFdx(vWp), dFdy(vWp)));
  if (vMat < 0.5) { float r = sin(uTime * 9.0 + h2(floor(vWp.xz * 3.0)) * 40.0); n = normalize(vec3(r * 0.012, 1.0, r * 0.01)); }
  vec3 r = reflect(v, n); float f = 0.1 + 0.9 * pow(1.0 - clamp(-dot(v, n), 0.0, 1.0), 4.0);
  vec3 s = skyBase(vec3(r.x, abs(r.y), r.z)); s += uSunny * 3.0 * pow(max(dot(r, uSun), 0.0), 90.0);
  o = mix(o, s * clamp(dot(vBake, vec3(0.6)), 0.05, 1.0), gWet * f * 0.85);
}`;

export function makeSky() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: U,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: `varying vec3 vD; ${SKY}
      float h2(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
      float ns(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x), mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x), f.y); }
      float fbm(vec2 p){ return ns(p)*0.55 + ns(p*2.1+7.0)*0.28 + ns(p*4.3+3.0)*0.17; }
      void main(){ vec3 d = normalize(vD), c = skyBase(d); float sd = dot(d, uSun), ang = acos(clamp(sd, -1.0, 1.0));
        vec2 uv = d.xz / (max(d.y, 0.0) + 0.18); float cl = fbm(uv * vec2(1.1, 2.4) + vec2(uTime * 0.006, 0.0));
        float band = smoothstep(0.66 - uCloud * 0.28, 0.86 - uCloud * 0.2, cl) * smoothstep(0.01, 0.12, d.y);
        vec3 lit = mix(mix(uMid, uTint, 0.35), uTint * 1.15, smoothstep(-0.5, 0.9, sd));
        lit = mix(lit, lit * 0.62, smoothstep(0.62, 0.8, fbm(uv * vec2(1.1, 2.4) + vec2(uTime * 0.006, 0.09))));
        c = mix(c, lit, band * 0.78);
        vec2 su = d.xz / (d.y + 0.35) * 60.0; float st = step(0.985, h2(floor(su))) * (1.0 - smoothstep(0.05, 0.3, length(fract(su)-0.5))); c += st * smoothstep(0.4, 0.85, d.y) * (1.0 - band) * (1.0 - smoothstep(0.05, 0.3, uTop.g)) * 0.8;
        if (uAurora > 0.0) { float a = ns(vec2(uv.x * 1.6 + uTime * 0.05, 1.0)) * 1.4 + uv.x * 0.4, y = d.z * -1.0 / (d.y + 0.25) - 0.7 - sin(a * 3.0) * 0.25; float r = exp(-y * y * (y > 0.0 ? 3.0 : 26.0)) * (0.55 + 0.45 * ns(vec2(uv.x * 14.0, uTime * 0.25))); c += vec3(0.06, 0.5, 0.36) * r * smoothstep(0.12, 0.4, d.y) * (1.0 - band * 0.7); }
        c += uSunny * exp(-ang * 5.5) * 0.45 + uSunny * exp(-ang * 18.0) * 0.8; c = mix(c, vec3(1.6, 1.4, 1.1), 1.0 - smoothstep(0.045, 0.05, ang));
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 4), mat); m.frustumCulled = false; m.renderOrder = -10; return m;
}

export function applyEnv(map) {
  const s = map.sky; U.uSunny.value.set(s.sunny); U.uAway.value.set(s.away); U.uMid.value.set(s.mid); U.uTop.value.set(s.top); U.uTint.value.set(s.tint);
  U.uSun.value.set(...map.sun.dir).normalize(); U.uCloud.value = s.cloud; U.uAurora.value = s.aurora ? 1 : 0; U.uFog.value = map.fog.density; U.uWet.value = map.wet ? 1 : 0;
}
