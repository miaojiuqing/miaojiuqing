#!/usr/bin/env node
/**
 * 横幅下缘与水面的融合层（对已合并的 assets/hero.svg 生效，可重复执行）。
 *
 * 目标：横幅不要在水面处被「裁一刀」，而是让画面自己化进水里。
 * 做法：给横幅组挂一张竖向 alpha 遮罩 mfade（y 278 之前全不透明，302 之后全透明），
 * 画面逐渐透明后透出的是铺满整张画布的竖向渐变 wvbase，再叠一层很轻的暗角 wvshade。
 * 这样 y=300 那条裁切线在视觉上完全消失。
 *
 * 三条不能破的边界：
 *   1. 遮罩必须在 y=302 归零，否则画面硬边会留在水面上；
 *   2. wvbase 在 y≈280 的颜色要贴近横幅收暗后的色（#13283a），否则淡出处会出现色差带；
 *   3. 图片底边（y=354）必须是 #0d1117，与 GitHub 深色页面底色一致，底边才看不出来。
 */
const fs = require('fs');

const HERO = 'assets/hero.svg';
const MARK = 'data-blend="1"';
const H = 354;

const BASE_STOPS = [
  [0, '#0e2131'], [240, '#112436'], [280, '#13283a'], [302, '#13283a'],
  [320, '#102232'], [340, '#0e1c2a'], [354, '#0d1117'],
];
const MASK_STOPS = [[0, '#fff'], [278, '#fff'], [302, '#000'], [354, '#000']];
const SHADE_STOPS = [
  [0, '#0a1622', '0'], [264, '#0a1622', '0'], [284, '#0a1622', '0.10'], [298, '#0a1622', '0.24'],
  [308, '#0a1622', '0.20'], [322, '#0a1622', '0.10'], [336, '#0a1622', '0.04'], [354, '#0d1117', '0'],
];

let hero = fs.readFileSync(HERO, 'utf8');
if (hero.includes(MARK)) {
  console.log('hero.svg 已融合过，跳过');
  process.exit(0);
}
if (!hero.includes('data-wv')) {
  console.error('hero.svg 还没合并波浪，先跑 wave-merge.js');
  process.exit(1);
}

// 1. 顶部暗角保留，去掉原来把画面压黑的底部分量（改由遮罩负责）
hero = hero.replace(
  /<linearGradient id="fadev"[\s\S]*?<\/linearGradient>/,
  '<linearGradient id="fadev" x1="0" y1="0" x2="0" y2="1">' +
    '<stop offset="0" stop-color="#080d15" stop-opacity="0.42"/>' +
    '<stop offset="0.30" stop-color="#080d15" stop-opacity="0"/></linearGradient>'
);

// 2. 垫底渐变铺满整张画布
hero = hero.replace(
  /<linearGradient id="wvbase"[\s\S]*?<\/linearGradient>/,
  `<linearGradient id="wvbase" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="${H}">` +
    BASE_STOPS.map(([y, c]) => `<stop offset="${(y / H).toFixed(4)}" stop-color="${c}"/>`).join('') +
    '</linearGradient>'
);

// 3. 画面下缘的 alpha 遮罩 + 很轻的一层暗角
const maskDef =
  `<linearGradient id="mfade" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="${H}">` +
  MASK_STOPS.map(([y, c]) => `<stop offset="${(y / H).toFixed(4)}" stop-color="${c}"/>`).join('') +
  `</linearGradient><mask id="artmask"><rect width="880" height="${H}" fill="url(#mfade)"/></mask>`;
const shadeDef =
  `<linearGradient id="wvshade" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="${H}">` +
  SHADE_STOPS.map(([y, c, a]) => `<stop offset="${(y / H).toFixed(4)}" stop-color="${c}" stop-opacity="${a}"/>`).join('') +
  '</linearGradient>';
hero = hero.replace(/<linearGradient id="wvcap"[\s\S]*?<\/linearGradient>/, maskDef + shadeDef);
hero = hero.replace(/<rect x="0" y="270" width="880" height="30" fill="url\(#wvcap\)"\/>/, '');
hero = hero.replace('<g clip-path="url(#frame)">', '<g clip-path="url(#frame)" mask="url(#artmask)">');
hero = hero.replace(
  '<g transform="translate(0,300)">',
  `<rect width="880" height="${H}" fill="url(#wvshade)"/>\n  <g transform="translate(0,300)">`
);

// 4. 打标记
hero = hero.replace('data-wv="2"', `data-wv="2" ${MARK}`);
fs.writeFileSync(HERO, hero);
console.log(`已应用底部融合，hero.svg -> ${hero.length} bytes`);
