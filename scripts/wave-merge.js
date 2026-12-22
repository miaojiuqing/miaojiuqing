#!/usr/bin/env node
/**
 * 把 assets/wave.svg 的三层波浪（水面包渐变 + 金/玉青两条浪脊）合进 assets/hero.svg。
 *
 * 为什么要有这一步：横幅（Build hero banner）只画 880x300 的本体，波浪单独维护在
 * assets/wave.svg 里好调参；这里把它整体下移 300px 内联进同一个 SVG，画布顺势拉高
 * 到 880x354 —— 页面上只剩一个文件，不存在两张图之间的缝。
 *
 * 四处必须守住的边界（改错就会露出拼接线）：
 *   1. 横幅本体仍然被 clipPath#frame 裁在 300px 内 —— 否则左下角那团暖光会漏进
 *      波浪区，在 y=300 处形成一块发亮的矩形；
 *   2. 垫底矩形放在 clip 组之外，铺满 880x354，填 wvbase：横幅末端 #05080b（近纯黑）
 *      → 画布底部 #0d1117（正好等于页面底色，所以图片底边看不出来）；
 *   3. 横幅最后 60px 加一层收口渐变到 #05080b，把亮到边上的暖光压下去，
 *      否则接缝处会有一条发亮的横带；
 *   4. wave.svg 的 band 渐变原本顶部 0.35 陡起，这里改成 0 → 0.14 极淡地升起。
 */
const fs = require('fs');

const HERO = 'assets/hero.svg';
const WAVE = 'assets/wave.svg';
const MARK = 'data-wv="2"';
const BASE = 300;         // 横幅本体高度
const WV_H = 54;          // 波浪区高度，与 wave.svg 画布一致
const PAGE = '#0d1117';   // GitHub 深色页面底色
const CAP_H = 60;         // 横幅底部收口渐变高度
// 水面色：横幅末端收到的近纯黑。波浪区从这里起步，单调回升到页面底色，
// 两段用同一个颜色对接 —— 接缝处色差约 1 级
const DEEP = process.env.WV_DEEP || '#05080b';
// 浪脊上方那层水面包的浓度：太大就会在黑色水面里显出一条灰雾带
const BAND_A1 = process.env.WV_BAND_A1 || '0.10';
const BAND_A2 = process.env.WV_BAND_A2 || '0.14';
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

const wave = fs.readFileSync(WAVE, 'utf8')
  .replace(/^[\s\S]*?<svg[^>]*>/, '')
  .replace(/<\/svg>\s*$/, '')
  .replace(
    /<linearGradient id="band"[\s\S]*?<\/linearGradient>/,
    `<linearGradient id="band" x1="0" y1="0" x2="0" y2="1">` +
      `<stop offset="0" stop-color="#0e1a26" stop-opacity="0"/>` +
      `<stop offset="0.55" stop-color="#0e1a26" stop-opacity="${BAND_A1}"/>` +
      `<stop offset="1" stop-color="#0e1a26" stop-opacity="${BAND_A2}"/></linearGradient>`
  );

const before = hero.length;

// 1. 画布拉高到 354，并打上标记供下次判重
hero = hero.replace(
  'width="880" height="300" viewBox="0 0 880 300"',
  `width="880" height="${H}" viewBox="0 0 880 ${H}" ${MARK}`
);

// 2. 水面色垫底 + 波浪区色调；放在 clip 组之前，所以不会被 300px 的裁切影响
hero = hero.replace('</defs>', WAVE_BASE_GRAD + '</defs>');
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
    `<stop offset="0.45" stop-color="${DEEP}" stop-opacity="0.72"/>` +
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
