// 1.19.51: アクセント付きの語（résumé）、手がかりの薄い連続した行の補完、語頭の余白
import assert from 'node:assert/strict';
const { words } = await import('../studio-align.js');
const { alignByStructure } = await import('../kinfure-structure-align.js');
const { padRange } = await import('../vocab-audio-core.js');
assert.deepEqual(words('résumé').map(w => w.w), ['resume']);
assert.deepEqual(words('Resume production').map(w => w.w), ['resume', 'production']);
assert.deepEqual(words("Don't café-au-lait").map(w => w.w), ["don't", 'cafeaulait']);
// 語頭: 隣まで1秒あれば0.3秒まで（以前は0.12秒）。近ければ6割まで
assert.equal(padRange([5, 6], 4, 7).start, 4.7);
assert.ok(Math.abs(padRange([5, 6], 4.8, 7).start - 4.88) < .01);
// 手がかりの薄い行が3つ続いても、前後が確実で構造が合えば補う
const script = [], regions = [], hints = []; let t = 1;
const add = (text, kind, reads, said = true) => {
  const d = kind === 'head' ? .5 + .07 * text.length : 1.1 + .06 * text.length, start = t;   // 長さは語ごとに違う（同じ長さが続くと繰り返しとみなされる）
  for (let i = 0; i < reads; i++) { regions.push([t, t + d]); t += d + .9; }
  script.push({ text, kind });
  if (said) hints.push({ text: reads > 1 ? text + ' ' + text : text, start, end: t - .9 });
  t += .5;
};
['alpha', 'bravo', 'charlie', 'delta'].forEach((w, i) => { add(w + 'kor', 'head', 1); add(`Please ${w}kor the ${w}rep report`, 'example', 2); });
add('résumé', 'head', 1, false); add('Resume production', 'example', 2, false); add('eatery', 'head', 1, false);
['echo', 'fox'].forEach(w => { add(w + 'kor', 'head', 1); add(`Please ${w}kor the ${w}rep report`, 'example', 2); });
const res = alignByStructure(script, regions, hints);
assert.ok(res.ok, res.why);
const unitOf = r => res.pairs.find(p => p.row === r)?.unit;
for (const r of [8, 9, 10]) assert.ok(unitOf(r) != null, `行${r}が補われる`);
assert.deepEqual([8, 9, 10].map(unitOf), [8, 9, 10], '発話は読み回数をまとめて1つ');
assert.ok(res.pairs.filter(p => [8, 9, 10].includes(p.row)).every(p => p.kind === 'inferred'), '要確認として補う');
// 数が合わないときは補わない
const bad = alignByStructure(script.filter((_, i) => i !== 9), regions, hints);
assert.ok(bad.ok);
assert.ok(![8, 9].every(r => bad.pairs.some(p => p.row === r && p.kind === 'inferred')), '数が合わなければ補わない');
console.log('structure-gaps OK');
