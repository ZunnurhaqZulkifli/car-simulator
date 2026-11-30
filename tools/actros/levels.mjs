// node levels.mjs <a.wav>[@t0-t1] ... - each clip's level over its stretch (s; the whole clip if none): A-weighted and flat
// (dBFS, power summed over 4096-point frames every 50 ms, 20 Hz up), its A-weighted spectral centroid, and the frame peak.
// For comparing the truck's clips with another car's recorded the same way (tools/lamps/harness.mjs rec)
import { readWav, powerSpec, aWeight, dB } from '../f80/sound/lib.mjs';
for (const arg of process.argv.slice(2)) {
  const [file, span] = arg.split('@'), { sr, mono } = readWav(file), WIN = 4096, df = sr / WIN;
  const [t0, t1] = span ? span.split('-').map(Number) : [0, mono.length / sr];
  let A = 0, F = 0, c = 0, n = 0, peak = 0;
  for (let at = Math.floor(t0 * sr); at + WIN < Math.min(mono.length, t1 * sr); at += Math.round(0.05 * sr)) {
    const P = powerSpec(mono, at, WIN);
    let a = 0, f = 0;
    for (let i = Math.ceil(20 / df); i < P.length; i++) { const w = aWeight(i * df); a += P[i] * w; f += P[i]; c += P[i] * w * i * df; }
    A += a; F += f; n++;
    for (let i = at; i < at + WIN; i++) peak = Math.max(peak, Math.abs(mono[i]));
  }
  console.log(`${file.split('/').pop()}${span ? ' @' + span : ''}: ${dB(A / n).toFixed(1)} dB(A), ${dB(F / n).toFixed(1)} dB flat, centroid ${Math.round(c / A)} Hz, peak ${dB(peak * peak).toFixed(1)} dBFS`);
}
