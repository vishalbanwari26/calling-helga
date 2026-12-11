// Collects the results the page shows. Usage: node experiment/summary.ts
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
const rows = (f: string) => existsSync(f) ? readFileSync(f, 'utf8').trim().split('\n').map((l) => JSON.parse(l)) : [];
const count = (xs: any[], k: string) => xs.reduce((a, x) => ({ ...a, [x[k]]: (a[x[k]] ?? 0) + 1 }), {} as Record<string, number>);
const phone = rows('data/phone.jsonl'), checked = rows('data/calls-checked.jsonl'), alone = rows('data/calls-alone.jsonl');
const line = (l: string) => { const xs = phone.filter((x) => x.line === l), c = count(xs, 'outcome'); return { n: xs.length, wrong: xs.length - (c.right ?? 0), length: c.length ?? 0, check: c.check ?? 0, unnoticed: c.unnoticed ?? 0 }; };
const wrongNumber = (xs: any[]) => xs.filter((x) => x.saved && x.saved !== x.clerkNumber).length;
const out = {
  phone: { quiet: line('quiet'), noisy: line('noisy'), styles: ['digits', 'pairs'].map((s) => [s, count(phone.filter((x) => x.style === s), 'outcome')]) },
  calls: { n: checked.length, checked: { ...count(checked, 'grade'), wrongNumbers: wrongNumber(checked) }, alone: { ...count(alone, 'grade'), wrongNumbers: wrongNumber(alone) } },
  rows: checked.map((c) => { const a = alone.find((x) => x.id === c.id); return { id: c.id, trap: c.trap, clerk: c.clerk, checked: [c.action, c.grade], alone: a && [a.action, a.grade, a.saved] }; }),
};
mkdirSync('docs/data', { recursive: true });
writeFileSync('docs/data/results.json', JSON.stringify(out, null, 1));
console.log(JSON.stringify({ ...out, rows: undefined }, null, 1));
for (const r of out.rows) console.log(r.id, r.trap, r.clerk, '|', r.checked.join(' '), '|', r.alone?.join(' '));
