// probe.mjs steps (swaps.mjs probe): seat height, the model's screen, and for FIT='look,inset,size;...' what hides each
// part of the cluster (score-a45.js), with and without the steering wheel
import fs from 'node:fs';
export default async ({ ev }) => {
  await ev(`window.__FIT = ${JSON.stringify((process.env.FIT || '0.1,0.02,0.32').split(';').map(s => s.split(',').map(Number)))}`);
  return ev(fs.readFileSync(new URL('./score-a45.js', import.meta.url), 'utf8'));
};
