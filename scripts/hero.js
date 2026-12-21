// 由 .github/workflows/hero.yml 调用：从源图生成 assets/hero.svg
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const SRC = process.env.HERO_SRC || 'https://aka.doubaocdn.com/s/nvxMt5f6dV';
const T = +(process.env.HERO_TOTAL || 24);      // 一轮总时长（秒）
const TY = +(process.env.HERO_TYPING || 1.35);  // 每句打字时长（秒）
const FONT = 'PingFang SC, Microsoft YaHei, Hiragino Sans GB, Noto Sans SC, sans-serif';
const FS = 21;            // 标语字号
const X0 = 62, Y0 = 198;  // 标语起点 / 基线
const OUT = path.resolve(__dirname, '..', 'assets', 'hero.svg');

const L = [
  ["Hello, I'm miaojiuqing", '#e8b25a'],
  ['你好 我是淼清', '#8fc0b5'],
  ['正在努力提升编码能力', '#e8eef4'],
  ['大饼制造中🍪', '#e0715c'],
  ['绝赞重构中✨', '#c9a6ff'],
  ['一切苦难源自当事者能力不足', '#b7c7d6'],
];

// 拉丁字符宽度（Helvetica 比例，1/1000 em），避免估算偏差把字切掉
const AW = {
  a: 556, b: 556, c: 500, d: 556, e: 556, f: 278, g: 556, h: 556, i: 222, j: 222, k: 500, l: 222, m: 833,
  n: 556, o: 556, p: 556, q: 556, r: 333, s: 500, t: 278, u: 556, v: 500, w: 722, x: 500, y: 500, z: 500,
  A: 667, B: 667, C: 722, D: 722, E: 667, F: 611, G: 778, H: 722, I: 278, J: 500, K: 667, L: 556, M: 833,
  N: 722, O: 778, P: 667, Q: 778, R: 722, S: 667, T: 611, U: 722, V: 667, W: 944, X: 667, Y: 667, Z: 611,
  0: 556, 1: 556, 2: 556, 3: 556, 4: 556, 5: 556, 6: 556, 7: 556, 8: 556, 9: 556,
  ' ': 278, '.': 278, ',': 278, "'": 191, '"': 355, '!': 278, '?': 556, ':': 278, ';': 278,
  '-': 333, '_': 556, '/': 278, '(': 333, ')': 333, '#': 556, '@': 1015, '&': 667, '+': 584, '*': 389, '%': 889,
};
const EMOJI = /[\u{1F000}-\u{1FAFF}\u2600-\u27BF\uFE0F\u2B00-\u2BFF]/u;

function adv(ch) {
  if (/[\u4e00-\u9fa5\u3000-\u303f\uff00-\uff60]/.test(ch)) return FS;         // 中日韩全角
  if (EMOJI.test(ch)) return FS * 1.248;                                       // 彩色 emoji 实测 1.248em
  if (AW[ch] !== undefined) return (AW[ch] / 1000) * FS;
  return FS * 0.5;
}
function charEdges(txt) {
  const e = [0]; let w = 0;
  for (const ch of txt) { w += adv(ch) + 1.2; e.push(w); }
  return e;
}

(async () => {
  const res = await fetch(SRC);
  if (!res.ok) throw new Error('source fetch failed: ' + res.status);
  const src = Buffer.from(await res.arrayBuffer());
  const art = await sharp(src)
    .extract({ left: 0, top: 0, width: 2300, height: 784 })
    .resize(1100, 375)
    .webp({ quality: 72 })
    .toBuffer();
  const b64 = art.toString('base64');

  const slot = T / L.length, D = [], B = [];
  L.forEach(([txt, col], i) => {
    const e = charEdges(txt), n = e.length - 1;
    const k0 = +(i * slot / T).toFixed(5);
    const kh = +Math.min(0.999, (i * slot + slot - 0.12) / T).toFixed(5);
    const kt = [0, k0], wv = [0, 0], xv = [X0, X0];
    for (let j = 1; j <= n; j++) {
      kt.push(+(k0 + (TY / T) * (j / n)).toFixed(5));
      const pad = j === n ? 4 : 0;      // 末尾留 4px，跨平台字体差异也不会切字
      wv.push(+(e[j] + pad).toFixed(2));
      xv.push(+(X0 + e[j]).toFixed(2));
    }
    kt.push(kh, 1); wv.push(0, 0); xv.push(X0 + e[n], X0 + e[n]);
    D.push(`    <clipPath id="c${i}"><rect x="${X0 - 3}" y="${Y0 - 30}" width="0" height="44"><animate attributeName="width" calcMode="discrete" values="${wv.join(';')}" keyTimes="${kt.join(';')}" dur="${T}s" repeatCount="indefinite"/></rect></clipPath>`);
    B.push(`    <g clip-path="url(#c${i})"><text x="${X0}" y="${Y0}" font-size="${FS}" fill="${col}" font-family="${FONT}" letter-spacing="1.2">${txt.replace(/&/g, '&amp;')}</text></g>
    <g opacity="0"><animate attributeName="opacity" calcMode="discrete" values="0;1;0;0" keyTimes="0;${k0};${kh};1" dur="${T}s" repeatCount="indefinite"/><rect x="${X0}" y="${Y0 - 19}" width="2" height="22" rx="1" fill="${col}"><animate attributeName="x" calcMode="discrete" values="${xv.join(';')}" keyTimes="${kt.join(';')}" dur="${T}s" repeatCount="indefinite"/><animate attributeName="opacity" calcMode="discrete" values="1;0" keyTimes="0;0.5" dur="0.68s" repeatCount="indefinite"/></rect></g>`);
  });

  let P = '';
  for (let i = 0; i < 14; i++) {
    const x = 40 + (i * 137) % 470, y = 60 + (i * 89) % 200;
    const r = (0.8 + (i % 4) * 0.45).toFixed(2), c = ['#e8b25a', '#7fe4ff', '#8fc0b5'][i % 3];
    const du = 9 + (i % 5) * 2, b = (i * 0.7).toFixed(1);
    P += `    <circle cx="${x}" cy="${y}" r="${r}" fill="${c}" opacity="0"><animate attributeName="cy" values="${y};${y - 34};${y}" dur="${du}s" begin="${b}s" repeatCount="indefinite"/><animate attributeName="opacity" values="0;0.85;0" dur="${du}s" begin="${b}s" repeatCount="indefinite"/></circle>\n`;
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="880" height="300" viewBox="0 0 880 300" role="img" aria-label="miaojiuqing">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0.2" y2="1"><stop offset="0" stop-color="#0c131d"/><stop offset="1" stop-color="#070b12"/></linearGradient>
    <linearGradient id="fade" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0b1622" stop-opacity="0.97"/><stop offset="0.40" stop-color="#0b1622" stop-opacity="0.93"/><stop offset="0.60" stop-color="#0b1622" stop-opacity="0.62"/><stop offset="0.76" stop-color="#0b1622" stop-opacity="0.22"/><stop offset="1" stop-color="#0b1622" stop-opacity="0"/></linearGradient>
    <linearGradient id="fadev" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#080d15" stop-opacity="0.42"/><stop offset="0.24" stop-color="#080d15" stop-opacity="0"/><stop offset="0.78" stop-color="#080d15" stop-opacity="0"/><stop offset="1" stop-color="#080d15" stop-opacity="0.9"/></linearGradient>
    <radialGradient id="glowTeal" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#2ee6d6" stop-opacity="0.24"/><stop offset="1" stop-color="#2ee6d6" stop-opacity="0"/></radialGradient>
    <radialGradient id="glowGold" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#e8b25a" stop-opacity="0.16"/><stop offset="1" stop-color="#e8b25a" stop-opacity="0"/></radialGradient>
    <linearGradient id="goldLine" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#e8b25a" stop-opacity="0.95"/><stop offset="1" stop-color="#e8b25a" stop-opacity="0"/></linearGradient>
    <clipPath id="frame"><rect x="0" y="0" width="880" height="300"/></clipPath>
${D.join('\n')}
  </defs>
  <g clip-path="url(#frame)">
    <rect width="880" height="300" fill="url(#bg)"/>
    <image x="0" y="0" width="880" height="300" preserveAspectRatio="xMidYMid slice" xlink:href="data:image/webp;base64,${b64}"/>
    <rect width="880" height="300" fill="#080d15" opacity="0.16"/>
    <rect width="880" height="300" fill="url(#fade)"/>
    <rect width="880" height="300" fill="url(#fadev)"/>
    <ellipse cx="700" cy="86" rx="240" ry="140" fill="url(#glowTeal)"><animate attributeName="opacity" values="0.45;1;0.45" dur="7.5s" repeatCount="indefinite"/></ellipse>
    <ellipse cx="150" cy="250" rx="240" ry="130" fill="url(#glowGold)"><animate attributeName="opacity" values="0.35;0.95;0.35" dur="9.5s" repeatCount="indefinite"/></ellipse>
${P}    <text x="62" y="128" font-size="46" font-weight="700" fill="#eef4f8" letter-spacing="5" font-family="${FONT}">淼九清</text>
    <text x="228" y="118" font-size="16" fill="#e8b25a" font-family="${FONT}">✦</text>
    <rect x="63" y="146" width="54" height="2" rx="1" fill="url(#goldLine)"><animate attributeName="width" values="20;58;20" dur="6s" repeatCount="indefinite"/></rect>
${B.join('\n')}
  </g>
</svg>
`;
  fs.writeFileSync(OUT, svg, 'utf8');
  console.log('wrote', OUT, Buffer.byteLength(svg), 'bytes; art', art.length, 'bytes');
})().catch(e => { console.error(e); process.exit(1); });
