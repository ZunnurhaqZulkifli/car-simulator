// Summarise s_shift.mjs runs: node tools/shift/table.mjs <dir> - reads <dir>/<tag>-<slug>.log (tag base / stage or any
// two tags) and prints one row per car and tag: 40->80 (gear before -> lowest within 2.5 s @ first downshift s), slow / fast
// ramp to 70 % (lowest gear @ first downshift s), shifts in the two 20 s noisy cruises, floored (from -> lowest, peak rpm), 0-100.
import { readdirSync, readFileSync } from 'node:fs';
const dir = process.argv[2];
const rows = {};
for (const f of readdirSync(dir).filter(f => f.endsWith('.log'))) {
  const [, tag, slug] = /^([a-z0-9]+)-(.+)\.log$/.exec(f) || [];
  const line = readFileSync(`${dir}/${f}`, 'utf8').split('\n').find(l => l.startsWith('RESULT '));
  (rows[slug] ??= {})[tag] = line ? JSON.parse(line.slice(7)) : null;
}
const low = (from, sh) => Math.min(from, ...sh.map(s => s[2]));
const fmt = r => {
  if (!r) return 'no result';
  const t = r.tipin, k = r.kick;
  const ramp = x => `${x.from.gear}->${x.lowest}${x.firstDown != null ? '@' + x.firstDown : ''}`;
  const at40 = t.at40.length ? `40%: ${t.at40.map(s => `${s[1]}->${s[2]}`).join(',')}; ` : '';
  return [`${at40}80%: ${t.before.gear}->${low(t.before.gear, t.shifts)}${t.firstDown != null ? '@' + t.firstDown + 's' : ''} (${t.before.kmh} km/h, ${t.before.rpm} -> ${t.after05.rpm} rpm at 0.5 s${t.rpmTrace ? ' [' + t.rpmTrace.join(' ') + ']' : ''})`,
    `slow ${ramp(r.ramp.slow)} fast ${ramp(r.ramp.fast)}`, `hunt ${r.hunt[40].n}/${r.hunt[70].n}`,
    `kick ${k.from.gear}->${k.lowest} ${k.peakRpm} rpm`, `0-100 ${r.t100}`].join(' | ');
};
for (const slug of Object.keys(rows).sort()) for (const tag of Object.keys(rows[slug]).sort()) console.log(`${slug.padEnd(20)} ${tag.padEnd(6)} ${fmt(rows[slug][tag])}`);
