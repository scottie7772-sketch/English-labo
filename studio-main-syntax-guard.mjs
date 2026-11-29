// 1.19.52: 行末コメントの中に宣言が紛れ込んで、変数が未定義になった事故（1.19.51 の recogniseExampleUnits）の再発防止
import assert from 'node:assert/strict';
import fs from 'node:fs';
const src = fs.readFileSync(new URL('../studio-main.js', import.meta.url), 'utf8');
const body = src.slice(src.indexOf('async function recogniseExampleUnits'), src.indexOf('async function assignByKinfureStructure'));
assert.ok(/^\s*const targets = [^\n]*, hints = done\.map/m.test(body), 'hints は宣言されている（コメントの中ではない）');
assert.ok(!/\/\/[^\n]*hints = done\.map/.test(body), 'hints の宣言がコメントに入っていない');
// 関数本体を実際に評価して、未定義の変数がないことを確かめる（音声・文字起こしはダミー）
const fn = new Function('openTranscriber', 'recognisePiece', `${body.replace(/^async function/, 'return async function')}`);
const calls = [];
const run = fn(() => ({ close() {} }), async () => Object.assign([], { raw: 'hello world' }));
const reader = { read: async () => ({ audio: new Float32Array(16000 * 30), offset: 0 }) };
const hints = await run(reader, 'x', [{ reads: [[1, 2], [3, 4]], span: [1, 4] }, { reads: [[6, 7]], span: [6, 7] }, { reads: [[9, 10], [11, 12]], span: [9, 12] }], { say() {}, cancelled: () => false, done: [{ text: 'a', start: 1.1, end: 4.2 }], skip: new Set([9]) });
assert.equal(hints.length, 1, '済み(近い位置)と skip を除き、何も残らないので前回分だけ');
const hints2 = await run(reader, 'x', [{ reads: [[1, 2], [3, 4]], span: [1, 4] }, { reads: [[9, 10], [11, 12]], span: [9, 12] }], { say() {}, cancelled: () => false, done: [] });
assert.equal(hints2.length, 2, '未処理の例文だけ文字起こしする');
console.log('studio-main-syntax-guard OK');
