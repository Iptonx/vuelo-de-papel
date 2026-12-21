import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const { PI } = Math;

// ---------- Tinta: las sombras no oscurecen, se rayan con lapicero ----------
export const U = {
  tinta: { value: new THREE.Color() }, papel: { value: new THREE.Color() }, linea: { value: new THREE.Color() },
  trazos: { value: new THREE.Vector3(1, 0, 0) }, // renglones, cuadrícula, puntos
  avance: { value: 0 },
};
const FRAG = `varying vec3 vP; uniform vec3 tinta, papel, linea, trazos;
float raya(float v, float cada, float grosor){
  float w = fwidth(v), d = (.5 - abs(fract(v / cada) - .5)) * cada;
  return (1. - smoothstep(grosor, grosor + w * 1.5, d)) * (1. - smoothstep(cada * .25, cada * .7, w));
}
`;
const TRAMA = `
  float luz = dot(reflectedLight.directDiffuse, vec3(1.)) / max(dot(diffuseColor.rgb, vec3(1.)), .001);
  float sombra = 1. - smoothstep(.12, .34, luz);
  float s = (vP.x + vP.y + vP.z) * 5.;
  float w = fwidth(s);
  float pluma = mix(smoothstep(.25 - w, .25 + w, abs(fract(s) - .5)) , .5, smoothstep(.3, .8, w));
  outgoingLight = diffuseColor.rgb * mix(.88, 1., smoothstep(.1, .6, luz));
  outgoingLight = mix(outgoingLight, tinta, sombra * pluma * .5);
  #include <opaque_fragment>`;
function entintar(mat, suelo) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = 'varying vec3 vP; uniform float avance;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (suelo ? `
      float zz = transformed.z - avance, b = max(0., abs(transformed.x) - 10.);
      transformed.y = b * .3 * max(0., 1. + .9 * sin(zz * .23 + transformed.x * .37) + .5 * sin(zz * .61 - transformed.x * .2));
      vP = vec3(transformed.x, transformed.y, zz);` : 'vP = transformed;'));
    s.fragmentShader = FRAG + s.fragmentShader.replace('#include <opaque_fragment>', TRAMA);
    if (suelo) s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `
      float rz = raya(vP.z, 2., .04), rx = raya(vP.x, 2., .04);
      float pt = raya(vP.z, 2., .13) * raya(vP.x, 2., .13);
      diffuseColor.rgb = mix(papel, linea, clamp(rz * trazos.x + max(rx, rz) * trazos.y + pt * trazos.z, 0., 1.));
      float margen = 1. - smoothstep(.06, .06 + fwidth(vP.x) * 1.5, abs(vP.x + 9.));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.8, .06, .1), margen * trazos.x);`);
  };
  mat.customProgramCacheKey = () => suelo ? 'suelo' : 'objeto';
  return mat;
}
export const altura = (x, z) => Math.max(0, Math.abs(x) - 10) * .3 * Math.max(0, 1 + .9 * Math.sin(z * .23 + x * .37) + .5 * Math.sin(z * .61 - x * .2));

const mat = entintar(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }));
export const matLinea = new THREE.LineBasicMaterial();
export const CELDA = 3;
export const suelo = new THREE.Mesh(new THREE.PlaneGeometry(132, 156, 44, 52).rotateX(-PI / 2).translate(0, 0, -66), entintar(new THREE.MeshLambertMaterial({ flatShading: true }), true));
suelo.receiveShadow = true;
suelo.frustumCulled = false;

// ---------- Piezas ----------
function pieza(geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.deleteAttribute('uv');
  g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z));
  const c = new THREE.Color(color), a = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < a.length; i += 3) c.toArray(a, i);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  if (!g.attributes.normal) g.computeVertexNormals();
  return g;
}
// Cada arista se traza dos veces con un pequeño temblor, como a mano alzada.
function contorno(g, temblor = .035) {
  const e = new THREE.EdgesGeometry(g, 28).attributes.position.array, n = e.length, p = new Float32Array(n * 2);
  for (let i = 0; i < n * 2; i++) p[i] = e[i % n] + (Math.random() - .5) * temblor * (i < n ? .4 : 2);
  return new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(p, 3));
}
const modelo = (l, t) => { const g = mergeGeometries(l); return { g, c: contorno(g, t) }; };
function armar({ g, c }) {
  const m = new THREE.Mesh(g, mat);
  m.castShadow = m.receiveShadow = true;
  m.add(new THREE.LineSegments(c, matLinea));
  return m;
}
const caja = (x, y, z) => new THREE.BoxGeometry(x, y, z);
const tubo = (a, b, h, n = 6) => new THREE.CylinderGeometry(a, b, h, n);

const LAPIZ = ['#ffc21a', '#e8384f', '#2f9e6e', '#3f7de8'].map(c => modelo([
  pieza(tubo(.55, .55, 7.6), c, 0, 3.8), pieza(tubo(.2, .55, 1.3), '#f3cf9b', 0, 8.25), pieza(tubo(.01, .2, .5), '#39355c', 0, 9.15)]));
const REGLA = modelo([
  pieza(caja(19, 1.1, .25), '#ffd98a'),
  ...Array.from({ length: 37 }, (_, i) => pieza(caja(.05, i % 2 ? .25 : .45, .04), '#6b4420', -9 + i * .5, .55 - (i % 2 ? .125 : .225), .14))]);
const GOMA = modelo([pieza(caja(2.4, 1.7, 1.5), '#ff9db0', 0, .85), pieza(caja(2.5, 1.7, 1.6), '#3f7de8', 0, 2.5), pieza(caja(2.52, .35, 1.62), '#ffffff', 0, 2.5)]);
const LIBRO = ['#2f9e6e', '#e8384f', '#7a5bd0', '#ffa62b'].map(c => modelo([
  pieza(caja(4.2, .12, 3), c, 0, .06), pieza(caja(4.2, .12, 3), c, 0, .84), pieza(caja(.12, .9, 3), c, -2.1, .45), pieza(caja(4, .68, 2.7), '#fffdf5', 0, .45)]));
const perfil = [[1.75, -.45], [2.25, -.45], [2.25, .45], [1.75, .45], [1.75, -.45]].map(p => new THREE.Vector2(...p));
const CINTA = modelo([pieza(new THREE.LatheGeometry(perfil, 28), '#46d0c0', 0, 0, 0, PI / 2)]);
const forma = new THREE.Shape(Array.from({ length: 10 }, (_, i) => {
  const r = i % 2 ? .22 : .5, a = i * PI / 5 + PI / 2;
  return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r);
}));
const ESTRELLA = modelo([pieza(new THREE.ExtrudeGeometry(forma, { depth: .14, bevelEnabled: false }), '#ffd000', 0, 0, -.07)], .02);
const bola = (() => {
  const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    v.multiplyScalar(.82 + .26 * Math.abs(Math.sin(v.x * 7 + v.y * 3) * Math.cos(v.z * 6 - v.y * 5)));
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return modelo([pieza(g, '#fffdf5')], .02);
})();

const elegir = l => l[Math.floor(Math.random() * l.length)];
export const lapiz = () => armar(elegir(LAPIZ));
export const regla = () => armar(REGLA);
export const goma = () => armar(GOMA);
export const cinta = () => armar(CINTA);
export const estrella3d = () => armar(ESTRELLA);
export const bolaPapel = () => armar(bola);
export function libros(n) {
  const g = new THREE.Group();
  for (let i = 0; i < n; i++) {
    const l = armar(elegir(LIBRO));
    l.position.y = i * .9;
    l.rotation.y = (Math.random() - .5) * .25;
    g.add(l);
  }
  return g;
}

export const avion = (() => {
  const N = [0, 0, -1.15], K = [0, -.36, .8], F = s => [s * .07, .1, .85], T = s => [s * .95, .2, .85];
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(
    [N, T(-1), F(-1), N, F(-1), K, N, K, F(1), N, F(1), T(1)].flat(), 3));
  return armar(modelo([pieza(g, '#fffdf5')], .012));
})();

// ---------- Garabatos del cielo, en tiza ----------
const DIBUJOS = [
  c => { c.arc(70, 150, 34, PI * .6, PI * 1.6); c.arc(118, 108, 46, PI * 1.05, PI * 1.8); c.arc(180, 126, 38, PI * 1.3, PI * .4); c.closePath(); },
  c => { for (let a = 0; a < 16; a += .15) c.lineTo(128 + Math.cos(a) * a * 3.2, 128 + Math.sin(a) * a * 3.2); for (let i = 0; i < 11; i++) { const a = i / 11 * PI * 2; c.moveTo(128 + Math.cos(a) * 66, 128 + Math.sin(a) * 66); c.lineTo(128 + Math.cos(a) * 98, 128 + Math.sin(a) * 98); } },
  c => { c.moveTo(150, 20); c.lineTo(205, 85); c.lineTo(140, 150); c.lineTo(95, 70); c.closePath(); c.lineTo(140, 150); c.moveTo(95, 70); c.lineTo(205, 85); c.moveTo(140, 150); c.bezierCurveTo(60, 160, 170, 210, 60, 240); },
  c => { for (const [x, y, r] of [[90, 90, 1], [170, 150, .7]]) { c.moveTo(x - 50 * r, y - 14 * r); c.quadraticCurveTo(x - 22 * r, y - 38 * r, x, y); c.quadraticCurveTo(x + 22 * r, y - 38 * r, x + 50 * r, y - 14 * r); } },
];
export const garabatos = [[0, -52, 26, 24], [1, 44, 38, 30], [0, 22, 42, 20], [2, -22, 40, 22], [3, 62, 20, 20], [0, 74, 30, 28], [3, -70, 40, 22]].map(([d, x, y, t]) => {
  const l = document.createElement('canvas');
  l.width = l.height = 256;
  const c = l.getContext('2d');
  c.strokeStyle = '#fff';
  c.lineWidth = 5;
  c.lineCap = c.lineJoin = 'round';
  for (const o of [0, 4]) { c.save(); c.translate(o, -o * .6); c.beginPath(); DIBUJOS[d](c); c.stroke(); c.restore(); }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(l), fog: false, transparent: true, opacity: .85, depthWrite: false }));
  s.position.set(x, y, -125);
  s.scale.setScalar(t);
  return s;
});
