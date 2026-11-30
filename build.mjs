// 构建：把 src/ 合成单个自包含的 index.html，字体按用到的字从 Google Fonts 取子集并内嵌（国内打开无外部依赖）
// 用法：node build.mjs
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { extractGlyphs } from './tools/glyphs.mjs';

const ROOT = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const rd = p => fs.readFile(path.join(ROOT, p), 'utf8');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';

const html = await rd('src/index.html');
const css = await rd('src/style.css');
const jsFiles = (await fs.readdir(path.join(ROOT, 'src/js'))).filter(f => f.endsWith('.js')).sort();
const js = (await Promise.all(jsFiles.map(f => rd('src/js/' + f)))).join('\n');

const uniq = s => [...new Set([...s])].sort().join('');
const nonAscii = s => [...s].filter(c => c.codePointAt(0) > 0x7f).join('');
const ASCII = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('');

// 书法字：含 brush 的 HTML/JS 行里的汉字 + 少量额外
const brushLines = [...html.split('\n'), ...js.split('\n')].filter(l => /brush/.test(l)).join('');
const BRUSH = uniq(nonAscii(brushLines) + '乔迁大吉汪府家宴乔迁之喜印之').replace(/[\s·　]/g, '');
const SIGN = uniq('汪俞伯');
const SERIF = uniq(nonAscii(html + js + css) + ASCII + '·—–…“”');
const LATIN = uniq(ASCII + '·–—');

const FONTS = [
  { family: 'WYB Brush', api: 'Ma+Shan+Zheng', text: BRUSH },
  { family: 'WYB Sign', api: 'Zhi+Mang+Xing', text: SIGN },
  { family: 'WYB Serif', api: 'Noto+Serif+SC:wght@500', text: SERIF },
  { family: 'WYB Latin', api: 'Cormorant+Garamond:wght@500;600', text: LATIN },
];

await fs.mkdir(path.join(ROOT, '.fontcache'), { recursive: true });
async function cached(url, kind, ua = UA) {
  const f = path.join(ROOT, '.fontcache', crypto.createHash('sha1').update(url + ua).digest('hex') + (kind === 'css' ? '.css' : '.font'));
  try { const b = await fs.readFile(f); return kind === 'css' ? b.toString('utf8') : b; } catch { }
  const r = await fetch(url, { headers: { 'User-Agent': ua }, signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error(`${r.status} ${url.slice(0, 120)}`);
  const body = kind === 'css' ? await r.text() : Buffer.from(await r.arrayBuffer());
  await fs.writeFile(f, body);
  return body;
}

const chunks = (s, n) => { const a = [...s], out = []; for (let i = 0; i < a.length; i += n) out.push(a.slice(i, i + n).join('')); return out; };
let faces = '', total = 0;
for (const F of FONTS) {
  let bytes = 0;
  for (const part of chunks(F.text, 160)) {
    const url = `https://fonts.googleapis.com/css2?family=${F.api}&text=${encodeURIComponent(part)}&display=swap`;
    const sheet = await cached(url, 'css');
    for (const m of sheet.matchAll(/@font-face\s*{([^}]*)}/g)) {
      const body = m[1];
      const weight = (body.match(/font-weight:\s*(\d+)/) || [])[1] || '400';
      const style = (body.match(/font-style:\s*(\w+)/) || [])[1] || 'normal';
      const src = (body.match(/url\(([^)]+)\)/) || [])[1];
      const range = (body.match(/unicode-range:\s*([^;]+);/) || [])[1];
      if (!src) continue;
      const buf = await cached(src, 'font');
      bytes += buf.length;
      faces += `@font-face{font-family:"${F.family}";font-style:${style};font-weight:${weight};font-display:swap;src:url(data:font/woff2;base64,${buf.toString('base64')}) format("woff2");${range ? `unicode-range:${range.trim()};` : ''}}\n`;
    }
  }
  total += bytes;
  console.log(`${F.family.padEnd(10)} ${String([...F.text].length).padStart(4)} 字  ${(bytes / 1024).toFixed(1)} KB`);
}

// 逐笔书写：标了 data-write 的元素里的字，取 TrueType 轮廓拆成笔画
const WRITE = uniq([...html.matchAll(/data-write[^>]*>([^<]+)</g)].map(m => m[1]).join('').replace(/\s/g, ''));
let glyphJS = 'const GLYPHS = null;';
if (WRITE) {
  const sheet = await cached(`https://fonts.googleapis.com/css2?family=Ma+Shan+Zheng&text=${encodeURIComponent(WRITE)}`, 'css', 'Mozilla/5.0');
  const src = (sheet.match(/url\(([^)]+)\)\s*format\('truetype'\)/) || [])[1];
  if (src) {
    const ttf = await cached(src, 'font', 'Mozilla/5.0');
    const data = extractGlyphs(ttf, [...WRITE], 'skeleton');
    const json = JSON.stringify(data);
    glyphJS = `const GLYPHS = ${json};`;
    const counts = Object.entries(data.g).map(([c, v]) => c + v.k.length).join(' ');
    console.log(`逐笔字形 ${Object.keys(data.g).length}/${[...WRITE].length} 字  ${(json.length / 1024).toFixed(1)} KB  笔画数 ${counts}`);
  }
}

const fill = (s, key, val) => s.split(key).join(val);
let out = html;
out = fill(out, '/*__FONTS__*/', faces);
out = fill(out, '/*__CSS__*/', css);
out = fill(out, '/*__JS__*/', `(function(){'use strict';\n${glyphJS}\n${js}\n})();`);
await fs.writeFile(path.join(ROOT, 'index.html'), out);
console.log(`字体合计 ${(total / 1024).toFixed(1)} KB，index.html ${(Buffer.byteLength(out) / 1024).toFixed(1)} KB`);
