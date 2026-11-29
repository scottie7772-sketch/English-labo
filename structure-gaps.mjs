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
assert.ok(Math.abs(padRange([5, 6], 4.8, 7).start - 4.91) < .01);
// 隣り合う発話の余白は重ならない（重なると、照合の「ほかの行の音声と重なる」減点で、確定が0件になる）
for (const gap of [.15, .3, .5, .7, .9, 1.2, 2]) {
  const a = padRange([1, 1.8], 0, 1.8 + gap), b = padRange([1.8 + gap, 3], 1.8, 5);
  assert.ok(a.end <= b.start + 1e-9, `余白が重ならない 隙間${gap}秒: ${a.end} > ${b.start}`);
}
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
// 割り当て結果の区間どうしが重ならない（重なると単語帳づくりで全部「未確定」になる）
const segs = res.pairs.flatMap(p => p.segments).sort((a, b) => a.start - b.start);
for (let i = 1; i < segs.length; i++) assert.ok(segs[i].start >= segs[i - 1].end - 1e-9, `区間が重ならない ${segs[i - 1].end} > ${segs[i].start}`);
console.log('structure-gaps OK');
