import * as THREE from 'three';
import { MOUTH, archOutline } from './trainGateRock.js';

const VERTEX = `
varying vec2 vAt;
#include <fog_pars_vertex>
void main() {
  vAt = position.xy;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

const FRAGMENT = `
uniform float time;
uniform vec3 deep;
uniform vec3 tint;
uniform vec3 core;
varying vec2 vAt;
#include <common>
#include <fog_pars_fragment>
float speck(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
float mist(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(speck(i), speck(i + vec2(1.0, 0.0)), f.x), mix(speck(i + vec2(0.0, 1.0)), speck(i + vec2(1.0, 1.0)), f.x), f.y);
}
void main() {
  vec2 p = vec2(vAt.x, vAt.y * 0.94);
  float r = length(p);
  float a = atan(p.y, p.x);
  float twist = a + 2.6 * log(r + 0.16) + time * 0.55;
  vec2 spun = vec2(cos(twist), sin(twist));
  float cloud = mist(spun * 1.9 + r * 2.4 - time * 0.22) * 0.62 + mist(spun * 4.6 + r * 5.0 + time * 0.3) * 0.38;
  float arms = pow(0.5 + 0.5 * sin(twist * 3.0 + cloud * 3.4), 2.4);
  float body = smoothstep(1.75, 0.15, r);
  float heart = exp(-r * r * 5.5);
  vec3 color = mix(deep, tint, clamp(body * (0.16 + 0.72 * arms * cloud + 0.3 * cloud), 0.0, 1.0));
  color += tint * arms * arms * cloud * body * 0.5;
  color = mix(color, core, clamp(heart * (0.8 + 0.2 * sin(time * 1.9)), 0.0, 1.0));
  color *= mix(0.35, 1.0, smoothstep(2.0, 0.9, r));
  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

export function createPortal({ deep, tint, core }) {
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { time: { value: 0 }, deep: { value: new THREE.Color(deep) }, tint: { value: new THREE.Color(tint) }, core: { value: new THREE.Color(core) } }]);
  const mesh = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(archOutline(0.12)), 1).translate(0, -MOUTH.height / 2, 0), new THREE.ShaderMaterial({ uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, fog: true }));
  mesh.position.set(0, MOUTH.height / 2, MOUTH.portal);
  return { mesh, update: (t) => (uniforms.time.value = t) };
}
