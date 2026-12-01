// probe.mjs steps (swaps.mjs probe): seat height, the model's blacked screen and, for FIT='look,inset,size;...', where the
// live cluster lands and what hides it (score-s400d.js)
import fs from 'node:fs';
export default async ({ ev }) => {
  await ev(`window.__FIT = ${JSON.stringify((process.env.FIT || '0.1,0.02,0.3').split(';').map(s => s.split(',').map(Number)))}`);
  return ev(fs.readFileSync(new URL('./score-s400d.js', import.meta.url), 'utf8'));
};
