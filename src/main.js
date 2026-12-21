import '@fontsource/gochi-hand/latin-400.css';
import './estilo.css';
import * as THREE from 'three';
import * as D from './dibujo.js';
import * as S from './sonido.js';

const $ = id => document.getElementById(id);
const { sin, cos, abs, min, max, exp, random, floor, hypot, sign } = Math;
const entre = (v, a, b) => max(a, min(b, v));
const mezcla = (a, b, t) => a + (b - a) * t;
const CLAVE = 'vuelo-de-papel-record';
const ANCHO = 7, BAJO = .9, ALTO = 7, PAGINA = 500;

// ---------- Escena ----------
const lienzo = $('escena');
const renderer = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true });
renderer.shadowMap.enabled = true;
const escena = new THREE.Scene();
escena.background = new THREE.Color();
escena.fog = new THREE.Fog('#fff', 48, 118);
const camara = new THREE.PerspectiveCamera(55, 1, .1, 200);
const sol = new THREE.DirectionalLight('#fff', Math.PI); // con esta intensidad, luz = coseno del ángulo
sol.position.set(-9, 22, 2);
sol.target.position.set(2, 0, -18);
sol.castShadow = true;
sol.shadow.mapSize.set(2048, 2048);
Object.assign(sol.shadow.camera, { left: -32, right: 32, top: 34, bottom: -34, near: 1, far: 70 });
sol.shadow.normalBias = .06;
const mundo = new THREE.Group(); // avanza hacia la cámara; sus hijos están en z = -distancia
const avion = D.avion, bola = D.bolaPapel();
bola.scale.setScalar(.5);
escena.add(sol, sol.target, D.suelo, mundo, avion, bola, ...D.garabatos);

// Estela punteada, como en los dibujos de aviones
const N = 46, estelaPos = new Float32Array(N * 6), estela = new THREE.LineSegments(new THREE.BufferGeometry(), D.matLinea);
estela.geometry.setAttribute('position', new THREE.BufferAttribute(estelaPos, 3));
estela.frustumCulled = false;
mundo.add(estela);

// ---------- Páginas del cuaderno ----------
const PAGINAS = [
  { nombre: 'rayada', cielo: '#ff7a5c', papel: '#fffdf5', linea: '#7fb2ea', tinta: '#1f2f8f', trazos: [1, 0, 0] },
  { nombre: 'cuadriculada', cielo: '#ffc83a', papel: '#ffffff', linea: '#9ed3c6', tinta: '#5a2386', trazos: [0, 1, 0] },
  { nombre: 'de puntos', cielo: '#4cc2a0', papel: '#fdf0d2', linea: '#d8833f', tinta: '#123f4a', trazos: [0, 0, 1] },
  { nombre: 'negra', cielo: '#171c3a', papel: '#2a3468', linea: '#7f93e6', tinta: '#f6f2e4', trazos: [0, 1, 0] },
  { nombre: 'rosada', cielo: '#6fb4ff', papel: '#ffe3ea', linea: '#f08aa6', tinta: '#8a1f4b', trazos: [1, 0, 0] },
].map(p => ({ ...p, cielo: new THREE.Color(p.cielo), papel: new THREE.Color(p.papel), linea: new THREE.Color(p.linea), tinta: new THREE.Color(p.tinta), trazos: new THREE.Vector3(...p.trazos) }));
let pagina = 0;
function colorear(t) {
  const p = PAGINAS[pagina % PAGINAS.length];
  escena.background.lerp(p.cielo, t);
  escena.fog.color.copy(escena.background);
  for (const k of ['tinta', 'papel', 'linea', 'trazos']) D.U[k].value.lerp(p[k], t);
  D.matLinea.color.copy(D.U.tinta.value);
}
function tintaCss() {
  const p = PAGINAS[pagina % PAGINAS.length], e = document.documentElement.style;
  e.setProperty('--tinta', '#' + p.tinta.getHexString());
  e.setProperty('--halo', '#' + p.papel.getHexString());
}

// ---------- Estado ----------
let estado = 'inicio', dist, vel, estrellas, extra, racha, tiempo = 0, ultimaEstrella, caidaT, camX, camY, zarandeo = 0;
let filas, cosas, proxima;
const pos = new THREE.Vector3(), meta = { x: 0, y: 3 }, v = { x: 0, y: 0 }, teclas = new Set();
let record = 0;
try { record = +localStorage.getItem(CLAVE) || 0; } catch { /* sin almacenamiento */ }
const puntos = () => floor(dist) + estrellas * 5 + extra;
function poner(e) { estado = e; document.body.dataset.estado = e; }

function reiniciar() {
  for (const c of cosas ?? []) mundo.remove(c.o);
  cosas = [];
  filas = [{ d: 0, x: 0, y: 3 }];
  proxima = 45;
  dist = estrellas = extra = racha = pagina = 0;
  ultimaEstrella = -9;
  vel = 17;
  pos.set(0, 3, 0);
  meta.x = 0; meta.y = 3;
  v.x = v.y = camX = 0;
  camY = 3;
  avion.visible = true;
  bola.visible = false;
  for (let i = 0; i < N; i++) estelaPos.set([0, 3, 1.2 + i * 1.1, 0, 3, 1.75 + i * 1.1], i * 6);
  colorear(1);
  tintaCss();
  while (proxima < 130) nuevaFila();
}

// ---------- Generar el recorrido ----------
// Cada fila tiene un punto libre garantizado; las estrellas unen esos puntos.
function meter(o, d, x, y, extraDatos) {
  o.position.set(x, y, -d);
  mundo.add(o);
  const c = { o, d, x, y, ...extraDatos };
  cosas.push(c);
  return c;
}
const golpe = (hx, hy, hz, cy = 0) => ({ choca: true, hx, hy, hz, cy });
function nuevaFila() {
  const d = proxima, antes = filas.at(-1);
  let x = entre(antes.x + (random() - .5) * 10, -5.5, 5.5), y = 1.6 + random() * 4.6;
  const ponerLapices = (hueco, densidad) => {
    for (let i = 0; i < 8; i++) {
      const lx = -8.4 + i * 2.4 + (random() - .5);
      if (abs(lx - x) > hueco && random() < densidad) meter(D.lapiz(), d + (random() - .5) * 2, lx, 0, golpe(.5, 4.6, .5, 4.6));
    }
  };
  const nivel = d / PAGINA, dado = random();
  if (dado < .3) ponerLapices(2.1, min(.85, .5 + nivel * .1));
  else if (dado < .48) {
    const arriba = random() < .5, alto = arriba ? 3 : 4.4;
    y = arriba ? 5.9 : 1.8;
    meter(D.regla(), d, 0, alto, golpe(9.5, .55, .2));
    for (const s of [-1, 1]) meter(D.lapiz(), d - .8, s * 8.8, 0, golpe(.5, 4.6, .5, 4.6));
  } else if (dado < .66) {
    for (const bx of [-6.4, -1.9, 2.6, 7]) if (abs(bx - x) > 3.3) {
      const n = 3 + floor(random() * 5);
      meter(D.libros(n), d, bx, 0, golpe(2.1, n * .45, 1.4, n * .45));
    }
  } else if (dado < .8) {
    y = 5 + random();
    const fase = random() * 6;
    for (let i = 0; i < (nivel > 1 ? 3 : 2); i++)
      meter(D.goma(), d + i * 2.6, 0, 0, { ...golpe(1.2, 1.7, .75, 1.7), mueve: (c, t) => { c.x = sin(t * 1.3 + fase + i * 2.1) * 6.2; } });
  } else if (dado < .9 || nivel < .8) {
    y = entre(y, 2.9, 5.2);
    meter(D.cinta(), d, x, y, { anillo: true });
    ponerLapices(3.4, .7);
  } else {
    for (let i = 0; i < 3; i++) {
      let bx = -7 + random() * 14;
      if (abs(bx - x) < 2.6) bx = x + (bx >= x ? 2.6 : -2.6);
      const f = random() * 3, o = D.bolaPapel();
      o.scale.setScalar(1.15);
      meter(o, d + i * 1.5, bx, 0, { ...golpe(1, 1, 1), mueve: (c, t) => { c.y = 1 + abs(sin(t * 2.2 + f)) * 4.5; c.o.rotation.x = t * 3; c.o.rotation.z = t; } });
    }
  }
  if (random() < .85) for (let i = 1; i <= 5; i++) {
    const sd = mezcla(antes.d, d, .28 + i * .115), p = ruta(sd, antes, { d, x, y });
    meter(D.estrella3d(), sd, p.x, p.y, { estrella: true });
  }
  // Adorno fuera de la pista
  for (const s of [-1, 1]) if (random() < .6) {
    const ax = s * (14 + random() * 16), az = d + random() * 14, o = random() < .5 ? D.lapiz() : D.libros(2 + floor(random() * 5));
    o.rotation.set((random() - .5) * .3, random() * 6, (random() - .5) * .4);
    meter(o, az, ax, D.altura(ax, -az) - .5, {});
  }
  filas.push({ d, x, y });
  proxima += max(20, min(34, 17 + d / 160) * 1.25);
}
function ruta(d, a, b) {
  const t = THREE.MathUtils.smoothstep(d, a.d + 2, b.d - 3);
  return { x: mezcla(a.x, b.x, t), y: mezcla(a.y, b.y, t) };
}
function piloto() {
  const i = max(1, filas.findIndex(f => f.d + 4 > dist));
  Object.assign(meta, ruta(dist + 2, filas[i - 1], filas[i]));
}

// ---------- Simulación ----------
function gritar(t) {
  const g = $('grito');
  g.textContent = t;
  g.classList.remove('ver');
  void g.offsetWidth;
  g.classList.add('ver');
}
function chocar() {
  poner('caida');
  caidaT = 0;
  zarandeo = 1;
  avion.visible = false;
  bola.visible = true;
  bola.position.copy(pos);
  v.y = 5;
  S.arrugar();
  S.soplar(0);
}
function terminar() {
  const p = puntos(), nuevo = p > record && !juego.auto;
  if (nuevo) { record = p; try { localStorage.setItem(CLAVE, p); } catch { /* sin almacenamiento */ } }
  const nota = min(20, floor(21 * (1 - exp(-p / 900)))); // sobre 20, como en el cole
  $('nota').textContent = String(nota).padStart(2, '0');
  $('comentario').textContent = nota < 6 ? 'Falta practicar en casa' : nota < 11 ? 'Vas mejorando, sigue' : nota < 15 ? 'Aprobado, bien hecho' : nota < 18 ? '¡Muy buen vuelo!' : nota < 20 ? '¡Excelente trabajo!' : '¡Primer puesto!';
  $('f-puntos').textContent = p;
  $('f-metros').textContent = floor(dist) + ' m';
  $('f-estrellas').textContent = estrellas;
  $('f-record').textContent = nuevo ? `${p}, ¡nuevo!` : record;
  poner('fin');
  $('otra').focus({ preventScroll: true });
}

function volar(dt, auto) {
  vel = estado === 'inicio' ? 14 : min(34, 17 + dist / 160);
  dist += vel * dt;
  if (auto) piloto();
  else {
    const k = 13 * dt, t = c => teclas.has(c);
    meta.x += ((t('ArrowRight') || t('KeyD')) - (t('ArrowLeft') || t('KeyA'))) * k;
    meta.y += ((t('ArrowUp') || t('KeyW')) - (t('ArrowDown') || t('KeyS'))) * k * .8;
  }
  meta.x = entre(meta.x, -ANCHO, ANCHO);
  meta.y = entre(meta.y, BAJO, ALTO);
  const f = 1 - exp(-dt * 9), ax = pos.x, ay = pos.y;
  pos.x += entre((meta.x - pos.x) * f, -24 * dt, 24 * dt);
  pos.y += entre((meta.y - pos.y) * f, -18 * dt, 18 * dt);
  const g = 1 - exp(-dt * 10);
  v.x = mezcla(v.x, (pos.x - ax) / dt, g);
  v.y = mezcla(v.y, (pos.y - ay) / dt, g);
  avion.position.set(pos.x, pos.y + sin(tiempo * 3) * .05, 0);
  avion.rotation.set(entre(v.y * .055, -.7, .7) + .06, entre(-v.x * .03, -.5, .5), entre(-v.x * .075, -1.15, 1.15) + sin(tiempo * 2.1) * .04, 'YXZ');

  while (proxima < dist + 130) nuevaFila();
  while (filas.length > 2 && filas[1].d < dist - 10) filas.shift();

  if (estado !== 'jugando') return;
  for (const c of cosas) {
    const dz = dist - c.d, dx = pos.x - c.x, dy = pos.y - c.y;
    if (abs(dz) > 3 || c.hecho) continue;
    if (c.estrella) {
      if (abs(dz) < 1.1 && hypot(dx, dy) < 1.25) {
        c.hecho = true;
        c.o.visible = false;
        racha = tiempo - ultimaEstrella < 1.2 ? racha + 1 : 0;
        ultimaEstrella = tiempo;
        estrellas++;
        S.estrella(racha);
      }
    } else if (c.anillo) {
      if (dz >= 0) {
        c.hecho = true;
        if (hypot(dx, dy) < 1.9) { extra += 25; gritar('¡Por el medio! +25'); [523, 659, 784].forEach((h, i) => S.tono(h, .3, .12, i * .07)); }
      }
    } else if (c.choca) {
      const lx = abs(dx) - c.hx, ly = abs(dy - c.cy) - c.hy;
      if (abs(dz) < c.hz + .45 && lx < .42 && ly < .14) return chocar();
      if (dz > c.hz + .5) {
        c.hecho = true;
        const roce = max(lx, ly);
        if (roce < .95) { extra += 10; gritar('¡Por un pelo! +10'); S.tono(880, .12, .08); }
      }
    }
  }
  const n = floor(dist / PAGINA);
  if (n !== pagina) { pagina = n; tintaCss(); gritar(`Hoja ${PAGINAS[n % PAGINAS.length].nombre}`); [392, 523, 659, 784].forEach((h, i) => S.tono(h, .35, .1, i * .09)); }
  S.soplar(.04 + vel * .003);
}

function caer(dt) {
  caidaT += dt;
  v.y -= 22 * dt;
  bola.position.x += v.x * .2 * dt;
  bola.position.y += v.y * dt;
  bola.position.z = min(3, bola.position.z + dt * 2);
  bola.rotation.x += dt * 6;
  bola.rotation.z += dt * 3;
  if (bola.position.y < .5) { bola.position.y = .5; v.y = abs(v.y) * .45; }
  if (caidaT > 1.1) terminar();
}

function paso(dt) {
  tiempo += dt;
  if (estado === 'inicio') volar(dt, true);
  else if (estado === 'jugando') volar(dt, juego.auto);
  else if (estado === 'caida') caer(dt);
  for (const c of cosas) {
    if (c.mueve) { c.mueve(c, tiempo); c.o.position.x = c.x; c.o.position.y = c.y; }
    if (c.estrella) c.o.rotation.y = tiempo * 2.5 + c.d;
    if (c.anillo) c.o.rotation.z = tiempo * .6;
    // Lo que ya quedó atrás se pliega para no tapar la vista.
    const atras = dist - c.d - (c.hz ?? .3);
    if (atras > .5 && (c.choca || c.anillo || c.estrella)) {
      const k = 1 - (atras - .5) / 2.2;
      if (k <= .02) c.o.visible = false; else c.o.scale.y = k * (c.o.scale.x || 1);
    }
  }
  if (cosas.length && cosas[0].d < dist - 12) cosas = cosas.filter(c => c.d > dist - 12 || (mundo.remove(c.o), false));
  colorear(1 - exp(-dt * 2.2));
  mundo.position.z = dist;
  D.suelo.position.z = dist % D.CELDA;
  D.U.avance.value = floor(dist / D.CELDA) * D.CELDA;
  estelar();
}

// Los guiones se fijan en el mundo: cada 1,1 m se estrena uno en la cola del avión.
let ultimoGuion = 0;
const cola = { x: 0, y: 3 };
function estelar() {
  if (estado === 'caida' || estado === 'fin') return;
  if (dist < ultimoGuion) { // vuelo nuevo
    ultimoGuion = 0;
    cola.x = 0; cola.y = 3;
  }
  if (dist - ultimoGuion < 1.1) return;
  const zi = -(ultimoGuion - 1), zf = -(dist - 1);
  estelaPos.copyWithin(6, 0, (N - 1) * 6);
  estelaPos.set([mezcla(cola.x, pos.x, .45), mezcla(cola.y, pos.y, .45), mezcla(zi, zf, .45), pos.x, pos.y, zf]);
  cola.x = pos.x; cola.y = pos.y;
  ultimoGuion = dist;
  estela.geometry.attributes.position.needsUpdate = true;
}

function dibujar(dt) {
  const f = 1 - exp(-dt * 6), vertical = camara.aspect < .8;
  camX = mezcla(camX, pos.x * (vertical ? .92 : .72), f);
  camY = mezcla(camY, pos.y, f);
  zarandeo *= exp(-dt * 5);
  const q = zarandeo * .5;
  camara.position.set(camX + (random() - .5) * q, camY * .62 + 2.7 + (random() - .5) * q, vertical ? 10.5 : 8);
  camara.lookAt(camX * .9 + pos.x * .1, camY * .7 + (estado === 'inicio' ? 2.2 : 1), -12);
  camara.rotation.z -= v.x * .0035 * (estado === 'jugando');
  const fov = (vertical ? 72 : 55) + (vel - 17) * .6;
  if (abs(fov - camara.fov) > .05) { camara.fov = fov; camara.updateProjectionMatrix(); }
  D.garabatos.forEach((g, i) => { g.position.x -= dt * (.4 + i * .06); if (g.position.x < -95) g.position.x = 95; });
  $('puntos').textContent = puntos();
  $('estrellas').textContent = estrellas;
  renderer.render(escena, camara);
}

// ---------- Controles ----------
function jugar() {
  S.despertar();
  reiniciar();
  poner('jugando');
  document.activeElement?.blur();
}
function pausar() { if (estado === 'jugando') { poner('pausa'); S.soplar(0); teclas.clear(); } }
function seguir() { if (estado === 'pausa') { poner('jugando'); document.activeElement?.blur(); } }
$('despegar').onclick = $('otra').onclick = jugar;
$('pausa').onclick = () => estado === 'pausa' ? seguir() : pausar();
$('seguir').onclick = seguir;
$('sonido').onclick = e => {
  const si = e.currentTarget.getAttribute('aria-pressed') !== 'true';
  e.currentTarget.setAttribute('aria-pressed', si);
  S.silenciar(!si);
  e.currentTarget.blur();
};
addEventListener('blur', pausar);
document.addEventListener('visibilitychange', () => { if (document.hidden) pausar(); });

let toque = null;
lienzo.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') toque = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
addEventListener('pointermove', e => {
  if (estado !== 'jugando') return;
  if (e.pointerType === 'mouse') {
    meta.x = entre((e.clientX / innerWidth * 2 - 1) * 1.35, -1, 1) * ANCHO;
    meta.y = mezcla(ALTO, BAJO, entre((e.clientY / innerHeight - .15) / .65, 0, 1));
  } else if (toque?.id === e.pointerId) { // con el dedo, el avión se mueve lo mismo que el dedo
    const k = 15 / min(innerWidth, 560);
    meta.x += (e.clientX - toque.x) * k;
    meta.y -= (e.clientY - toque.y) * k;
    toque.x = e.clientX;
    toque.y = e.clientY;
  }
});
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => { if (toque?.id === e.pointerId) toque = null; });
addEventListener('keydown', e => {
  if (e.code === 'Escape' || e.code === 'KeyP') return estado === 'pausa' ? seguir() : pausar();
  if ((e.code === 'Space' || e.code === 'Enter') && e.target.tagName !== 'BUTTON' && !e.repeat) {
    if (estado === 'inicio' || estado === 'fin') jugar(); else seguir();
  }
  if (e.code.startsWith('Arrow')) e.preventDefault();
  teclas.add(e.code);
});
addEventListener('keyup', e => teclas.delete(e.code));

function encuadrar() {
  renderer.setPixelRatio(min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight, false);
  camara.aspect = innerWidth / innerHeight;
  camara.updateProjectionMatrix();
}
addEventListener('resize', encuadrar);

// ---------- Inicio ----------
const juego = { auto: false };
if (import.meta.env.DEV) window.juego = Object.assign(juego, {
  jugar, meta,
  simular(seg) { for (let i = 0; i < seg * 60 && (estado === 'jugando' || estado === 'caida'); i++) paso(1 / 60); return this.ver(); },
  ver: () => ({ estado, dist: floor(dist), estrellas, extra, puntos: puntos(), pagina, cosas: cosas.length, vel }),
});
encuadrar();
reiniciar();
let antes = performance.now();
renderer.setAnimationLoop(ahora => {
  const dt = min(.05, max(.001, (ahora - antes) / 1000));
  antes = ahora;
  if (estado !== 'pausa') paso(dt);
  dibujar(dt);
});
