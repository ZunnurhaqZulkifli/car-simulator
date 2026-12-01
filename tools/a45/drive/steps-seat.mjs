// probe.mjs steps (swaps.mjs probe): the seat height and where the model's own (blacked) cluster screen sits from the eye
// (score-a45.js without the per-look scan)
import fs from 'node:fs';
export default async ({ ev }) => ev(fs.readFileSync(new URL('./score-a45.js', import.meta.url), 'utf8'));
