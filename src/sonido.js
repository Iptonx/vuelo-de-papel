let ctx, salida, viento, ruido, activo = true;

export function despertar() {
  try {
    if (!ctx) {
      ctx = new AudioContext();
      salida = ctx.createGain();
      salida.connect(ctx.destination);
      salida.gain.value = activo ? 1 : 0;
      ruido = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = ruido.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const f = ctx.createBufferSource(), paso = ctx.createBiquadFilter();
      viento = ctx.createGain();
      viento.gain.value = 0;
      f.buffer = ruido;
      f.loop = true;
      paso.type = 'bandpass';
      paso.frequency.value = 420;
      f.connect(paso).connect(viento).connect(salida);
      f.start();
    }
    ctx.resume();
  } catch { ctx = null; }
}
export function silenciar(v) {
  activo = !v;
  if (ctx) salida.gain.value = activo ? 1 : 0;
}
export function soplar(v) { if (ctx) viento.gain.setTargetAtTime(v, ctx.currentTime, .2); }

export function tono(frec, dur = .25, vol = .12, espera = 0) {
  if (!ctx) return;
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + espera;
  o.type = 'triangle';
  o.frequency.value = frec;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + .008);
  g.gain.exponentialRampToValueAtTime(.001, t + dur);
  o.connect(g).connect(salida);
  o.start(t);
  o.stop(t + dur);
}
// Cada estrella seguida sube un escalón de la escala.
export const estrella = racha => tono(523.25 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24][Math.min(racha, 10)] / 12));

export function arrugar() {
  if (!ctx) return;
  for (let i = 0; i < 12; i++) {
    const f = ctx.createBufferSource(), p = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime + i * .035 + Math.random() * .03;
    f.buffer = ruido;
    p.type = 'highpass';
    p.frequency.value = 1500 + Math.random() * 3000;
    g.gain.setValueAtTime(.28 * (1 - i / 14), t);
    g.gain.exponentialRampToValueAtTime(.001, t + .05);
    f.connect(p).connect(g).connect(salida);
    f.start(t, Math.random());
    f.stop(t + .06);
  }
}
