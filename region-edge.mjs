// 発話区間の端（語頭の子音・語尾の減衰）が切れないこと、隣の発話に食い込まないこと
import assert from 'node:assert/strict';
import { speechRegions } from '../studio-structure.js';
const sr = 16000; let seed = 7; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296 - .5;
// 発話 = 弱い立ち上がり(60ms, 小さい子音) → 母音(本体) → ゆっくり減衰(150ms)。雑音床つき
function make(utts, total) {
  const a = new Float32Array(total * sr);
  for (let i = 0; i < a.length; i++) a[i] = .002 * rnd();
  for (const [s, e, amp] of utts) {
    const n0 = Math.floor(s * sr), n1 = Math.floor(e * sr), on = Math.floor(.12 * sr), off = Math.floor(.3 * sr);
    for (let i = n0; i < n1; i++) {
      const t = i - n0; let g = 1;
      if (t < on) g = .03 + .05 * t / on;           // 子音: 本体の3〜8%（実音声の p/t/k/s）
      if (n1 - i < off) g = Math.min(g, ((n1 - i) / off) ** 2 * .9 + .03);
      a[i] += amp * g * Math.sin(2 * Math.PI * (200 + (i % 7) * 40) * i / sr);
    }
  }
  return a;
}
const truth = [[1, 1.7, .3], [3, 4.9, .3], [6.2, 8.1, .12], [9.5, 10.2, .3]];
const audio = make(truth, 12);
const plain = speechRegions(audio, sr), soft = speechRegions(audio, sr, { edge: true });
const err = (r) => truth.map(([s, e], i) => r[i] ? [Math.abs(r[i].start - s), Math.abs(r[i].end - e)] : [9, 9]);
const sum = (r) => err(r).flat().reduce((x, y) => x + y, 0);
console.log('plain', plain.map(r => [r.start, r.end].join('-')).join(' '), 'err', sum(plain).toFixed(2));
console.log('soft ', soft.map(r => [r.start, r.end].join('-')).join(' '), 'err', sum(soft).toFixed(2));
assert.equal(soft.length, truth.length, '発話の数は変わらない');
assert.ok(sum(soft) < sum(plain), '端の誤差が減る');
soft.forEach((r, i) => { assert.ok(r.start <= truth[i][0] + .06, `語頭が切れていない ${i}`); assert.ok(r.end >= truth[i][1] - .08, `語尾が切れていない ${i}`); assert.ok(r.start >= truth[i][0] - .4 && r.end <= truth[i][1] + .5, `伸びすぎない ${i}`); });
for (let i = 1; i < soft.length; i++) assert.ok(soft[i].start >= soft[i - 1].end, '隣と重ならない');
// 無音だけの音声には何も作らない
assert.equal(speechRegions(make([], 5), sr, { edge: true }).length, 0);
// edge を指定しない呼び出し（MA・既存処理）は従来と同じ
assert.deepEqual(speechRegions(audio, sr), plain);
console.log('region-edge OK');
