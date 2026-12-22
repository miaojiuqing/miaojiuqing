#!/usr/bin/env node
/**
 * 横幅下缘与水面的融合层（对已合并的 assets/hero.svg 生效，可重复执行）。
 *
 * 目标：横幅不要在水面处被「裁一刀」，而是让画面自己化进水里。
 * 做法：给横幅组挂一张竖向 alpha 遮罩 mfade —— 画面从 y≈230 开始逐渐透明，
 * 到 y=300 归零；底下透出的是铺满整张画布的竖向渐变 wvbase（带透明度，越往下越透，
 * 页面底色透出来，水面不再是实心蓝块），再叠一层很轻的暗角 wvshade。
 *
 * 三条不能破的边界：
 *   1. 遮罩必须在 y=300 归零、且末段要「慢」（拐点压到最后），否则画面硬边会浮出来；
 *   2. wvbase 在 y≈280 的颜色要贴近横幅收暗后的色（#13283a），否则淡出处会出现色差带；
 *   3. 图片底边（y=354）必须是 #0d1117、且透明度接近 0，与页面底色完全一致。
 */
const fs = require('fs');

const HERO = 'assets/hero.svg';
const VER = '3';
const MARK = `data-blend="${VER}"`;
const H = 354;

// 水面色带透明度：越往下越透，页面底色透出来，水面不再是实心蓝块
const BASE_STOPS = [
  [0, '#0e2131', 1], [240, '#112436', 1], [280, '#13283a', 1], [302, '#13283a', 0.80],
  [312, '#13283a', 0.55], [326, '#0e1c2a', 0.32], [340, '#0d1a26', 0.15], [354, '#0d1117', 0.03],
];
// 缓入缓出：前 2/3 几乎不变，中段加速，末段（289→300）慢慢归零
const MASK_STOPS = [
  [0, 1], [230, 1], [248, 0.96], [260, 0.88], [270, 0.76], [278, 0.60], [284, 0.45],
  [289, 0.30], [293, 0.17], [296, 0.07], [298, 0.02], [300, 0], [354, 0],
];
const SHADE_STOPS = [
  [0, '#0a1622', '0'], [264, '#0a1622', '0'], [284, '#0a1622', '0.08'], [298, '#0a1622', '0.16'],
  [308, '#0a1622', '0.14'], [322, '#0a1622', '0.08'], [336, '#0a1622', '0.03'], [354, '#0d1117', '0'],
];

const hexA = (a) => {
  const v = Math.round(255 * a);
  return '#' + v.toString(16).padStart(2, '0').repeat(3);
};

let hero = fs.readFileSync(HERO, 'utf8');
if (hero.includes(MARK)) {
  console.log(`hero.svg 已是最新融合版（v${VER}），跳过`);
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

// 2. 垫底渐变铺满整张画布（带透明度）
const baseGrad =
  `<linearGradient id="wvbase" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="${H}">` +
  BASE_STOPS.map(([y, c, a]) => `<stop offset="${(y / H).toFixed(4)}" stop-color="${c}" stop-opacity="${a}"/>`).join('') +
  '</linearGradient>';
hero = hero.replace(/<linearGradient id="wvbase"[\s\S]*?<\/linearGradient>/, baseGrad);

// 3. 遮罩（mfade）+ 暗角（wvshade）
const maskGrad =
  `<linearGradient id="mfade" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="${H}">` +
  MASK_STOPS.map(([y, a]) => `<stop offset="${(y / H).toFixed(4)}" stop-color="${hexA(a)}"/>`).join('') +
  '</linearGradient>';
const shadeGrad =
  `<linearGradient id="wvshade" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="${H}">` +
  SHADE_STOPS.map(([y, c, a]) => `<stop offset="${(y / H).toFixed(4)}" stop-color="${c}" stop-opacity="${a}"/>`).join('') +
  '</linearGradient>';

if (hero.includes('id="mfade"')) {
  // 已挂过遮罩：只更新曲线
  hero = hero.replace(/<linearGradient id="mfade"[\s\S]*?<\/linearGradient>/, maskGrad);
  if (!hero.includes('id="artmask"')) {
    hero = hero.replace(maskGrad, maskGrad + `<mask id="artmask"><rect width="880" height="${H}" fill="url(#mfade)"/></mask>`);
  }
} else {
  // 首次：把旧的收口渐变 wvcap 换成 遮罩 + 暗角，并给横幅组挂上遮罩
  hero = hero.replace(
    /<linearGradient id="wvcap"[\s\S]*?<\/linearGradient>/,
    maskGrad + `<mask id="artmask"><rect width="880" height="${H}" fill="url(#mfade)"/></mask>` + shadeGrad
  );
  hero = hero.replace(/<rect x="0" y="270" width="880" height="30" fill="url\(#wvcap\)"\/>/, '');
  hero = hero.replace('<g clip-path="url(#frame)">', '<g clip-path="url(#frame)" mask="url(#artmask)">');
  hero = hero.replace(
    '<g transform="translate(0,300)">',
    `<rect width="880" height="${H}" fill="url(#wvshade)"/>\n  <g transform="translate(0,300)">`
  );
}
hero = hero.replace(/<linearGradient id="wvshade"[\s\S]*?<\/linearGradient>/, shadeGrad);

// 4. 打标记（覆盖旧版本号，避免重复属性）
if (hero.includes('data-blend')) hero = hero.replace(/data-blend="\d+"/, MARK);
else hero = hero.replace('data-wv="2"', `data-wv="2" ${MARK}`);
fs.writeFileSync(HERO, hero);
console.log(`已应用底部融合 v${VER}，hero.svg -> ${hero.length} bytes`);
