// node splice-cluster.mjs <car page> - puts tools/actros/cluster/cluster.html (built by its gen.mjs) into the Actros car
// page between its <!-- cluster --> and <!-- /cluster --> markers, and the font link the fragment asks for between
// <!-- cluster-head --> and <!-- /cluster-head -->. Run it after gen.mjs; the page is written in place
import fs from 'node:fs';
const [page] = process.argv.slice(2);
const frag = fs.readFileSync(new URL('./cluster/cluster.html', import.meta.url), 'utf8');
const link = frag.match(/<link rel="preconnect"[^\n]*>/)?.[0];
if (!link) throw new Error('no font link in the fragment');
let s = fs.readFileSync(page, 'utf8');
const put = (a, b, body) => { const i = s.indexOf(a), j = s.indexOf(b); if (i < 0 || j < i) throw new Error('markers ' + a); s = s.slice(0, i + a.length) + '\n' + body + '\n' + s.slice(j); };
put('<!-- cluster-head -->', '<!-- /cluster-head -->', link);
put('<!-- cluster -->', '<!-- /cluster -->', frag.replace(/^<!--[\s\S]*?-->\n/, '')); // (its header comment: the link is in the head now)
fs.writeFileSync(page, s);
console.log('spliced', page, frag.length, 'chars');
