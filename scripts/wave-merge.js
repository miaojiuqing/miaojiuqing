#!/usr/bin/env node
/**
 * 把 assets/wave.svg 的波浪（水面包 + 金/玉青两条浪脊）合进 assets/hero.svg。
 *
 * 为什么要有这一步：横幅（Build hero banner）只画 880x300 的本体，波浪单独维护在
 * assets/wave.svg 里好调参；这里把它整体下移 300px 内联进同一个 SVG，画布顺势拉高
 * 到 880x354 —— 页面上只剩一个文件，不存在两张图之间的缝。
 *
 * 几处必须守住的边界（改错就会露出拼接线）：
 *   1. 横幅本体仍然被 clipPath#frame 裁在 300px 内 —— 否则左下角那团暖光会漏进
 *      波浪区，在 y=300 处形成一块发亮的矩形；
 *   2. 垫底矩形放在 clip 组之外，铺满 880x354，填 wvbase：从 DEEP（横幅收暗后的深蓝）
 *      单调回升到 #0d1117（正好等于页面底色，所以图片底边看不出来）；
 *   3. 横幅最后 30px 加一层收口渐变到 DEEP，把亮到边上的暖光压下去，同时不把画压黑；
 *   4. 横幅下缘的 fadev 暗部要压在末尾 —— 画要能一直看到浪边，只留一段短渐变。
 */
const fs = require('fs');

const HERO = 'assets/hero.svg';
const WAVE = 'assets/wave.svg';
const MARK = 'data-wv="2"';
const BASE = 300;         // 横幅本体高度
const WV_H = 54;          // 波浪区高度，与 wave.svg 画布一致
const PAGE = '#0d1117';   // GitHub 深色页面底色
const CAP_H = 30;         // 横幅底部收口渐变高度（只压最末尾，别把画压黑）
// 水面色：横幅收暗后停在的深蓝，也是波浪区的起始色。
// 想更暗就往下调（#081019），想更蓝就加大蓝通道（#0c1a28）
const DEEP = process.env.WV_DEEP || '#0a1622';
// 浪脊上方那层水面包的浓度：太大就会在深色水面里显出一条灰雾带
const BAND_A1 = process.env.WV_BAND_A1 || '0.14';
const BAND_A2 = process.env.WV_BAND_A2 || '0.18';
const WAVE_BASE_GRAD =
  `<linearGradient id="wvbase" gradientUnits="userSpaceOnUse" x1="0" y1="${BASE}" x2="0" y2="${BASE + WV_H}">` +
  `<stop offset="0" stop-color="${DEEP}"/>` +
  `<stop offset="1" stop-color="${PAGE}"/></linearGradient>`;

let hero = fs.readFileSync(HERO, 'utf8');
if (hero.includes('data-wv')) {
  console.log('hero.svg 已是合并态，跳过');
  process.exit(0);
}

const H = BASE + WV_H;

let wave = fs.readFileSync(WAVE, 'utf8')
  .replace(/^[\s\S]*?<svg[^>]*>/, '')
  .replace(/<\/svg>\s*$/, '')
  .replace(
    /<linearGradient id="band"[\s\S]*?<\/linearGradient>/,
    `<linearGradient id="band" x1="0" y1="0" x2="0" y2="1">` +
      `<stop offset="0" stop-color="#0e1a26" stop-opacity="0"/>` +
      `<stop offset="0.55" stop-color="#0e1a26" stop-opacity="${BAND_A1}"/>` +
      `<stop offset="1" stop-color="#0e1a26" stop-opacity="${BAND_A2}"/></linearGradient>`
  );

// 浪脊提亮：原设计峰值只有 0.4，在深色水面上太淡
wave = wave.replace(
  /<linearGradient id="crest"[\s\S]*?<\/linearGradient>/,
  `<linearGradient id="crest" x1="0" y1="0" x2="1" y2="0">` +
    `<stop offset="0" stop-color="#e8b25a" stop-opacity="0"/>` +
    `<stop offset="0.2" stop-color="#ffd08a" stop-opacity="0.62"/>` +
    `<stop offset="0.5" stop-color="#a8e6dc" stop-opacity="0.70"/>` +
    `<stop offset="0.8" stop-color="#8ceaff" stop-opacity="0.56"/>` +
    `<stop offset="1" stop-color="#7fe4ff" stop-opacity="0"/></linearGradient>`
);

// 浪脊加一层柔光：把两条浪脊复制一份做轻微模糊，垫在原线下面（仍在同一个动画面里）
const crests = wave.match(/<path[^>]*stroke="url\(#crest\)"[^>]*\/>/g) || [];
if (crests.length) {
  const glow = `<g filter="url(#wvglow)" opacity="0.8">${crests.join('')}</g>`;
  wave = wave.replace(crests[0], glow + crests[0]);
}

// 横幅下缘压暗过分了：把 fadev 的暗部推到末尾，让画能一直看到浪边
hero = hero.replace(
  /<linearGradient id="fadev"[\s\S]*?<\/linearGradient>/,
  `<linearGradient id="fadev" x1="0" y1="0" x2="0" y2="1">` +
    `<stop offset="0" stop-color="#080d15" stop-opacity="0.42"/>` +
    `<stop offset="0.30" stop-color="#080d15" stop-opacity="0"/>` +
    `<stop offset="0.72" stop-color="#0d1117" stop-opacity="0"/>` +
    `<stop offset="0.92" stop-color="#0d1117" stop-opacity="0.35"/>` +
    `<stop offset="1" stop-color="#0d1117" stop-opacity="0.85"/></linearGradient>`
);

const before = hero.length;

// 1. 画布拉高到 354，并打上标记供下次判重
hero = hero.replace(
  'width="880" height="300" viewBox="0 0 880 300"',
  `width="880" height="${H}" viewBox="0 0 880 ${H}" ${MARK}`
);

// 2. 水面色垫底 + 波浪区色调 + 柔光滤镜；放在 clip 组之前，所以不会被 300px 的裁切影响
hero = hero.replace(
  '</defs>',
  WAVE_BASE_GRAD +
    '<filter id="wvglow" x="-4%" y="-300%" width="108%" height="700%">' +
    '<feGaussianBlur stdDeviation="1.5"/></filter></defs>'
);
hero = hero.replace(
  '<g clip-path="url(#frame)">',
  `<rect width="880" height="${H}" fill="url(#wvbase)"/>\n  <g clip-path="url(#frame)">`
);

// 3. 横幅底部补一层「收口」渐变：左下角那团暖光会一直亮到 y=300，
//    不压掉的话它会在接缝处留下一条发亮的横带
hero = hero.replace(
  '</defs>',
  `<linearGradient id="wvcap" x1="0" y1="0" x2="0" y2="1">` +
    `<stop offset="0" stop-color="${DEEP}" stop-opacity="0"/>` +
    `<stop offset="0.55" stop-color="${DEEP}" stop-opacity="0.55"/>` +
    `<stop offset="1" stop-color="${DEEP}" stop-opacity="1"/></linearGradient></defs>`
);
const capEnd = hero.lastIndexOf('</g>');
hero =
  hero.slice(0, capEnd) +
  `<rect x="0" y="${BASE - CAP_H}" width="880" height="${CAP_H}" fill="url(#wvcap)"/>` +
  hero.slice(capEnd);

// 4. 波浪组挂到横幅之后，位于 clip 组之外，避免被 300px 裁掉
const end = hero.lastIndexOf('</svg>');
if (end < 0) throw new Error('hero.svg 结构异常：找不到 </svg>');
hero = hero.slice(0, end) + `<g transform="translate(0,${BASE})">${wave}</g>\n` + hero.slice(end);

fs.writeFileSync(HERO, hero);
console.log(`hero.svg ${before} -> ${hero.length} bytes（画布 880x${H}）`);
