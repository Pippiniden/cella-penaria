// 成分表の Excel → public/foods.json。docs/spec.md > 成分表データ変換仕様
//   node tools/build-foods/build.mjs                       input/ の Excel から、全食品
//   node tools/build-foods/build.mjs --catalog             catalog-foods.txt から、カタログの食材に使う分だけ
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inflateRawSync } from 'node:zlib';
import { parseFoods } from './parse.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, '../../public/foods.json');
const KEYS = ['code', 'name', 'kcal', 'protein', 'fat', 'carb', 'fiber', 'salt', 'gramsPer100ml'];

/** ZIP（xlsx）の中のファイルを取り出す */
function unzip(buf) {
  let end = buf.length - 22;
  while (end >= 0 && buf.readUInt32LE(end) !== 0x06054b50) end--;
  if (end < 0) throw new Error('Excel（.xlsx）として読めません');
  const files = new Map();
  let p = buf.readUInt32LE(end + 16);
  for (let i = buf.readUInt16LE(end + 10); i > 0; i--) {
    const [method, size] = [buf.readUInt16LE(p + 10), buf.readUInt32LE(p + 20)];
    const [n, x, c] = [buf.readUInt16LE(p + 28), buf.readUInt16LE(p + 30), buf.readUInt16LE(p + 32)];
    const at = buf.readUInt32LE(p + 42);
    const start = at + 30 + buf.readUInt16LE(at + 26) + buf.readUInt16LE(at + 28);
    files.set(buf.toString('utf8', p + 46, p + 46 + n), () => {
      const data = buf.subarray(start, start + size);
      return (method === 0 ? data : inflateRawSync(data)).toString('utf8');
    });
    p += 46 + n + x + c;
  }
  return (name) => files.get(name)?.() ?? '';
}

const unescape = (s) =>
  s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
/** ふりがな（rPh）を除いた文字 */
const textOf = (xml) =>
  [...xml.replace(/<rPh\b[\s\S]*?<\/rPh>/g, '').matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)]
    .map((m) => unescape(m[1]))
    .join('');

/** 先頭のシート（表全体）を、1行ずつ { 列名: 文字列 } にする */
function readRows(path) {
  const file = unzip(readFileSync(path));
  const strings = [...file('xl/sharedStrings.xml').matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => textOf(m[1]));
  return [...file('xl/worksheets/sheet1.xml').matchAll(/<row\b[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g)].map((row) => {
    const cells = {};
    for (const m of (row[1] ?? '').matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const col = /\br="([A-Z]+)\d+"/.exec(m[1])?.[1];
      const type = /\bt="(\w+)"/.exec(m[1])?.[1];
      const v = /<v>([\s\S]*?)<\/v>/.exec(m[2] ?? '')?.[1];
      if (!col) continue;
      if (type === 'inlineStr') cells[col] = textOf(m[2] ?? '');
      else if (v !== undefined) cells[col] = type === 's' ? (strings[Number(v)] ?? '') : unescape(v);
    }
    return cells;
  });
}

function fromExcel() {
  const dir = join(here, 'input');
  const files = readdirSync(dir).filter((f) => f.endsWith('.xlsx') && !f.startsWith('~'));
  if (files.length !== 1) throw new Error(`input/ に「第2章（データ）」の Excel を1つだけ置いてください（今は${files.length}個）`);
  return { scope: 'all', ...parseFoods(readRows(join(dir, files[0]))) };
}

function fromText() {
  const foods = readFileSync(join(here, 'catalog-foods.txt'), 'utf8')
    .trim()
    .split('\n')
    .map((line) => {
      const v = line.split('|');
      return Object.fromEntries(KEYS.map((k, i) => [k, i < 2 ? v[i] : v[i] === '' ? null : Number(v[i])]));
    });
  return { scope: 'catalog', updated: '2026-03-27', foods };
}

const data = process.argv.includes('--catalog') ? fromText() : fromExcel();
if (data.foods.length < 100) throw new Error(`食品が${data.foods.length}件しかありません`);
const rows = data.foods.map((f) => `  ${JSON.stringify(f, KEYS)}`).join(',\n');
writeFileSync(
  out,
  `{"version":"八訂増補2023","updated":${JSON.stringify(data.updated)},"scope":"${data.scope}","foods":[\n${rows}\n]}\n`,
);
console.log(`${data.foods.length}食品（${data.updated}）を public/foods.json に書きました`);
