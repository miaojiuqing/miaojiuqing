#!/usr/bin/env node
/* ── 可调参数一览（都集中在下面的 CFG 里）──
   ─ 输入输出 ─
   src         assets/hero-src.jpg —— 2560x957 原图（JPEG q96 / 4:4:4，约 500KB）；
               换横幅只换这个文件（推上来自动重建）。
               assets/hero-src.png 是同图无损版，留在仓库当留档；要用就 HERO_SRC=assets/hero-src.png
   out         assets/hero.svg
   linesFile   ./lines.js —— 八句标语与颜色，改文案只动那个文件

   ─ 时间（四段式，逐句累加出总时长，没有手填的 T）──
   typing      平均宽度句从碎字解码到整句的耗时（env HERO_TYPING，默认 1.25s）
               单句 = typing × 该句宽度 / 平均宽度（字多打得久、字少打得快）
   hold        平均宽度句打完后的停留（env HERO_HOLD，默认 2.5s），长句按宽度等比放大
   holdMin     停留保底（env HERO_HOLD_MIN，默认 2.5s），再短的句子也不低于它
   pause       删空后到下一句之间的固定空档（0.8s），这段行首光标常亮不动
   lead        每句开头「整行碎字」占打字时长的比例，0.25 = 前 25% 纯乱码，之后从左往右锁字
   churn       碎字轮转间隔（秒），越小闪得越快；每格最多叠 5 个变体
   delStep     逐字回删的每字间隔（0.055s），字多删得久、字少删得短
   blink       光标闪烁半周期（0.34s）；回删与空档期间强制常亮
   pool        碎字取字池，想换乱码风格就改这一串

   ─ 画面与名牌 ─
   crop / art  从原图裁哪块（2300x957 满高，桌面不被切断）、内嵌 webp 尺寸与质量（1100x458 / q72 约 26KB）
   font / mono 标语字体、碎字的等宽字体
   fontSize / x0 / baseline   标语字号 / 左边距 / 基线（21 / 62 / 198）
   particles   浮尘粒子数量（14 颗，位置大小颜色由算式生成）

   名牌区坐标都写在下面 renderSvg() 的模板里（viewBox 单位）：名字 62,128 / 字号 46；
   小字 64,148 / 字号 13；✦ 228,118；金色短线 63,161 —— 改名字字号要连带右移 ✦ 与短线。
   真字是逐字 <tspan> 各自 opacity，走原生排版，不会串位也不会露出半个笔画；
   碎字是每格独立的随机字形覆盖层，到点熄灭，形成解码效果。 */
const fs = require('fs');
const sharp = require('sharp');
const { write } = require('./lib/svg');

const CFG = {
  src: process.env.HERO_SRC || 'assets/hero-src.jpg',
  out: 'assets/hero.svg',
  linesFile: './lines.js',

  typing: +(process.env.HERO_TYPING || 1.25),
  hold: +(process.env.HERO_HOLD || 2.5),
  holdMin: +(process.env.HERO_HOLD_MIN || 2.5),
  pause: 0.8,
  lead: 0.25,
  churn: 0.15,
  delStep: 0.055,
  blink: 0.34,
  pool: '=L#8;r@_70nN?%$*+~^|/[]{}!xXzZqQ',

  crop: { left: 0, top: 0, width: 2300, height: 957 },
  art: { w: 1100, h: 458, q: 72 },

  font: 'PingFang SC, Microsoft YaHei, Hiragino Sans GB, Noto Sans SC, sans-serif',
  mono: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
  fontSize: 21,
  x0: 62,
  baseline: 198,
  particles: 14,
};

/* ── 文本宽度估算：中文整字宽、空格 0.4、emoji 1.28、其余 0.56；字距固定 1.2 ── */
const adv = c => /[\u4e00-\u9fa5]/.test(c) ? CFG.fontSize
  : /\s/.test(c) ? CFG.fontSize * 0.4
  : /[\u{1F300}-\u{1FAFF}\u2600-\u27BF}\uFE0F]/u.test(c) ? CFG.fontSize * 1.28
  : CFG.fontSize * 0.56;
const edges = t => { const e = [0]; let w = 0; for (const c of t) { w += adv(c) + 1.2; e.push(w); } return e; };
const textWidth = t => Math.max(1, edges(t).slice(-1)[0]);
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** 可复现的伪随机（同一句同一格每次构建都得到同样的碎字，产物才能稳定） */
function rnd(seed) {
  let a = seed >>> 0;
  return () => { a += 0x6D2B79F5; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const pick = (r, s) => s[Math.floor(r() * s.length)];

/* ── 时间表：每句 = 打字(∝宽) + 停留(∝宽,有保底) + 逐字回删(∝字数) + 空档 ── */
function buildSchedule(lines) {
  const widths = lines.map(([t]) => textWidth(t));
  const avg = widths.reduce((a, b) => a + b, 0) / lines.length;
  let t0 = 0;
  const items = lines.map(([txt, col], i) => {
    const n = [...txt].length;
    const typing = CFG.typing * widths[i] / avg;
    const del = CFG.delStep * (n - 1);
    const hold = Math.max(CFG.holdMin, CFG.hold * widths[i] / avg);
    const item = { i, txt, col, n, t0, typing, hold, del, slot: typing + hold + del + CFG.pause };
    t0 += item.slot;
    return item;
  });
  return { items, total: t0 };
}

/* ── 单句：真字（逐字锁字、逐字回删）+ 碎字覆盖层 + 跟随光标 ── */
function renderLine({ i, txt, col, n, t0, typing, hold, del, slot }, total) {
  const { fontSize: FS, x0: X0, baseline: Y0, pool: POOL, mono: MONO, font: FONT, lead: LEAD, churn: CHURN, pause: PAUSE, blink: BLINK } = CFG;
  const chars = [...txt], e = edges(txt);
  const k = t => +(t / total).toFixed(5);
  // 本句可见区间正好铺满 [t0, t0+slot)，空档期光标不会提前消失
  const k0 = k(t0), kh = +Math.min(0.999, (t0 + slot) / total).toFixed(5);
  const gate = `<animate attributeName="opacity" calcMode="discrete" values="0;1;0;0" keyTimes="0;${k0};${kh};1" dur="${total}s" repeatCount="indefinite"/>`;
  const step = n > 1 ? del / (n - 1) : 0;
  const tDel = t0 + typing + hold;      // 打完 + 停留之后开始回删

  let junk = '', spans = '', xs = [X0, X0], ks = [0, k0];
  for (let j = 1; j <= n; j++) {
    const at = t0 + typing * (LEAD + (1 - LEAD) * j / n);   // 这个字锁定的时刻
    const gone = tDel + step * (n - j);                     // 这个字被删掉的时刻（最后一个字最先走）
    spans += `<tspan opacity="0">${esc(chars[j - 1])}<animate attributeName="opacity" calcMode="discrete" values="0;1;0" keyTimes="0;${k(at)};${k(gone)}" dur="${total}s" repeatCount="indefinite"/></tspan>`;

    const win = at - t0, J = Math.max(2, Math.min(5, Math.round(win / CHURN)));
    const x = +(X0 + e[j - 1]).toFixed(2), r = rnd(i * 977 + j * 37 + 13);
    for (let v = 0; v < J; v++) {
      const st = k(t0 + win * v / J), en = k(t0 + win * (v + 1) / J);
      junk += `<text x="${x}" y="${Y0}" font-size="${(FS * 0.9).toFixed(1)}" fill="#cfd8e3" font-family="${MONO}" opacity="0">${esc(pick(r, POOL))}<animate attributeName="opacity" calcMode="discrete" values="0;0.55;0" keyTimes="0;${st};${en}" dur="${total}s" repeatCount="indefinite"/></text>`;
    }
    ks.push(k(at)); xs.push(+(X0 + e[j]).toFixed(2));
  }
  // 光标跟着回删往回退：删掉一个字就退回那个字的左边
  for (let j = n; j >= 1; j--) { ks.push(k(tDel + step * (n - j))); xs.push(+(X0 + e[j - 1]).toFixed(2)); }
  ks.push(kh, 1); xs.push(X0, X0);

  // 光标闪烁轨道：整轮按 BLINK 排亮灭，但回删 + 空档期间强制常亮（否则删到一半正好熄灭，像没跟上）
  const tDelEnd = Math.min(total - 0.001, tDel + del + PAUSE);
  const blinkAt = t => (Math.floor((t + 1e-6) / BLINK) % 2 === 0 ? 1 : 0);
  const track = [];
  for (let t = 0; t <= total + 1e-9; t += BLINK) if (t < tDel - 1e-6 || t > tDelEnd + 1e-6) track.push([+t.toFixed(5), blinkAt(t)]);
  track.push([+tDel.toFixed(5), 1], [+tDelEnd.toFixed(5), blinkAt(tDelEnd)]);
  track.sort((a, b) => a[0] - b[0]);
  const keys = track.filter((p, idx) => idx === 0 || p[0] > track[idx - 1][0] + 1e-6);
  if (keys[keys.length - 1][0] < total) keys.push([total, keys[keys.length - 1][1]]);
  const opVals = keys.map(p => p[1]).join(';'), opKeys = keys.map(p => k(p[0])).join(';');

  const g = rnd(i * 31 + 7);
  let ghost = '';
  for (let v = 0; v < 10; v++) ghost += pick(g, POOL);
  const ghostEl = `<text x="${X0 + 4}" y="${Y0 + 2}" font-size="${(FS * 0.85).toFixed(1)}" fill="#cfd8e3" font-family="${MONO}" letter-spacing="4" opacity="0">${esc(ghost)}<animate attributeName="opacity" values="0;0.22;0" keyTimes="0;${+(k0 + 0.02).toFixed(5)};${+(k0 + 0.3).toFixed(5)}" dur="${total}s" repeatCount="indefinite"/></text>`;

  return `    <g opacity="0">${gate}${ghostEl}${junk}<text x="${X0}" y="${Y0}" font-size="${FS}" fill="${col}" font-family="${FONT}" letter-spacing="1.2">${spans}</text></g>
      <g opacity="0">${gate}<rect x="${X0}" y="${Y0 - 19}" width="2" height="22" rx="1" fill="${col}"><animate attributeName="x" calcMode="discrete" values="${xs.join(';')}" keyTimes="${ks.join(';')}" dur="${total}s" repeatCount="indefinite"/><animate attributeName="opacity" calcMode="discrete" values="${opVals}" keyTimes="${opKeys}" dur="${total}s" repeatCount="indefinite"/></rect></g>`;
}

/* ── 浮尘粒子 ── */
function renderParticles() {
  let out = '';
  for (let i = 0; i < CFG.particles; i++) {
    const x = 40 + (i * 137) % 470, y = 60 + (i * 89) % 200;
    const r = (0.8 + (i % 4) * 0.45).toFixed(2), c = ['#e8b25a', '#7fe4ff', '#8fc0b5'][i % 3];
    const du = 9 + (i % 5) * 2, b = (i * 0.7).toFixed(1);
    out += `    <circle cx="${x}" cy="${y}" r="${r}" fill="${c}" opacity="0"><animate attributeName="cy" values="${y};${y - 34};${y}" dur="${du}s" begin="${b}s" repeatCount="indefinite"/><animate attributeName="opacity" values="0;0.85;0" dur="${du}s" begin="${b}s" repeatCount="indefinite"/></circle>\n`;
  }
  return out;
}

/* ── 整张 SVG：底图 + 蒙版 + 光斑 + 名牌 + 标语 ── */
function renderSvg({ art, schedule, total }) {
  const { font: FONT } = CFG;
  const bodies = schedule.map(item => renderLine(item, total)).join('\n');
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="880" height="366" viewBox="0 0 880 366" role="img" aria-label="miaojiuqing">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="0.2" y2="1"><stop offset="0" stop-color="#0c131d"/><stop offset="1" stop-color="#070b12"/></linearGradient>
      <linearGradient id="fade" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0b1622" stop-opacity="0.97"/><stop offset="0.40" stop-color="#0b1622" stop-opacity="0.93"/><stop offset="0.60" stop-color="#0b1622" stop-opacity="0.62"/><stop offset="0.76" stop-color="#0b1622" stop-opacity="0.22"/><stop offset="1" stop-color="#0b1622" stop-opacity="0"/></linearGradient>
      <linearGradient id="fadev" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#080d15" stop-opacity="0.42"/><stop offset="0.24" stop-color="#080d15" stop-opacity="0"/><stop offset="0.60" stop-color="#0d1117" stop-opacity="0"/><stop offset="0.82" stop-color="#0d1117" stop-opacity="0.55"/><stop offset="1" stop-color="#0d1117" stop-opacity="0.9"/></linearGradient>
      <radialGradient id="glowTeal" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#2ee6d6" stop-opacity="0.24"/><stop offset="1" stop-color="#2ee6d6" stop-opacity="0"/></radialGradient>
      <radialGradient id="glowGold" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#e8b050" stop-opacity="0.16"/><stop offset="1" stop-color="#e8b050" stop-opacity="0"/></radialGradient>
      <linearGradient id="goldLine" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#e8b25a" stop-opacity="0.95"/><stop offset="1" stop-color="#e8b25a" stop-opacity="0"/></linearGradient>
      <linearGradient id="nameGrad" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6fa0f9"/><stop offset="1" stop-color="#8e63f5"/></linearGradient>
      <linearGradient id="tagGrad" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7fe4ff"/><stop offset="0.55" stop-color="#79c4ff"/><stop offset="1" stop-color="#6f8dff"/></linearGradient>
      <clipPath id="frame"><rect x="0" y="0" width="880" height="366"/></clipPath>
    </defs>
    <g clip-path="url(#frame)">
      <rect width="880" height="366" fill="url(#bg)"/>
      <image x="0" y="0" width="880" height="366" preserveAspectRatio="xMidYMid slice" xlink:href="data:image/webp;base64,${art}"/>
      <rect width="880" height="366" fill="#080d15" opacity="0.16"/>
      <rect width="880" height="366" fill="url(#fade)"/>
      <rect width="880" height="366" fill="url(#fadev)"/>
      <ellipse cx="700" cy="86" rx="240" ry="140" fill="url(#glowTeal)"><animate attributeName="opacity" values="0.45;1;0.45" dur="7.5s" repeatCount="indefinite"/></ellipse>
      <ellipse cx="150" cy="250" rx="240" ry="130" fill="url(#glowGold)"><animate attributeName="opacity" values="0.35;0.95;0.35" dur="9.5s" repeatCount="indefinite"/></ellipse>
${renderParticles()}      <text x="62" y="128" font-size="46" font-weight="700" fill="url(#nameGrad)" letter-spacing="5" font-family="${FONT}">\u6dfc\u4e5d\u6e05</text>
      <text x="64" y="148" font-size="13" fill="url(#tagGrad)" letter-spacing="1.6" font-family="${FONT}" opacity="0.92">miaojiuqing</text>
      <text x="228" y="118" font-size="16" fill="#e8b25a" font-family="${FONT}">\u2726</text>
      <rect x="63" y="161" width="54" height="2" rx="1" fill="url(#goldLine)"><animate attributeName="width" values="20;58;20" dur="6s" repeatCount="indefinite"/></rect>
${bodies}
    </g>
  </svg>
  `;
}

(async () => {
  const lines = require(CFG.linesFile);
  const png = await sharp(fs.readFileSync(CFG.src))   // 原图是二进制，不能按文本读
    .extract(CFG.crop).resize(CFG.art.w, CFG.art.h).webp({ quality: CFG.art.q }).toBuffer();
  const { items, total } = buildSchedule(lines);
  const svg = renderSvg({ art: png.toString('base64'), schedule: items, total });
  write(CFG.out, svg);
  console.log(`hero.svg ${Buffer.byteLength(svg)} bytes; art ${png.length} total ${total.toFixed(2)}s`);
})().catch(e => { console.error(e); process.exit(1); });
