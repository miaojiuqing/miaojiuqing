#!/usr/bin/env node
/**
 * 横幅下缘与水面的融合层（对已合并的 assets/hero.svg 生效，可重复执行）。
 *
 * 版式：横幅本体 300 —— 292..346 是波浪带（浪线落在 300 附近，正好压住横幅下缘），
 * 画布 880x346。
 *
 * 规则（就是用户要的那句「浪线以上保持透明看原图，色调只在浪线以下」）：
 *   1. 横幅区域不上任何色调，只保留原本的左侧压暗和顶部暗角；
 *   2. 画面从 196 开始缓慢退场、305 归零，亮度是连续下降的，不会在浪线处出现一条亮边；
 *   3. 水面色 wvbase 从浪线开始才出现，往下逐渐变浓并收到底色 #0d1117。
 */
const fs = require('fs');

const HERO = 'assets/hero.svg';
const VER = '5';
const MARK = `data-blend="${VER}"`;
const BASE = 300;        // 横幅本体
const WV_Y = 292;        // 波浪组起点（比横幅下缘高 8px，让浪线盖住裁切）
const H = 346;           // 画布高度 = 292 + 54

// 水面色：浪线以上全为 0，往下逐渐变浓
const BASE_STOPS = [
  [0, '#0e2131', 0], [297, '#0e2131', 0], [303, '#0f1f2e', 0.12], [311, '#0e1c2a', 0.34],
  [320, '#0e1c2a', 0.55], [330, '#0d1a26', 0.73], [340, '#0d1620', 0.89], [346, '#0d1117', 1],
];
// 画面退场：196 之前完全是原图，305 之后完全透明
const MASK_STOPS = [
  [0, 1], [196, 1], [212, 0.985], [226, 0.96], [238, 0.925], [248, 0.875], [257, 0.815],
  [265, 0.745], [272, 0.665], [278, 0.575], [284, 0.475], [289, 0.37], [293, 0.265],
  [297, 0.15], [301, 0.05], [305, 0], [346, 0],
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

// 0. 画布收高到 346，波浪组上移到 292
if (!hero.includes(`viewBox="0 0 880 ${H}"`)) {
  hero = hero
    .replace('width="880" height="354" viewBox="0 0 880 354"', `width="880" height="${H}" viewBox="0 0 880 ${H}"`)
    .replace('<g transform="translate(0,300)">', `<g transform="translate(0,${WV_Y})">`);
}

// 1. 横幅区域只留顶部暗角（去掉任何压在画上的底部色调）
hero = hero.replace(
  /<linearGradient id="fadev"[\s\S]*?<\/linearGradient>/,
  '<linearGradient id="fadev" x1="0" y1="0" x2="0" y2="1">' +
    '<stop offset="0" stop-color="#080d15" stop-opacity="0.42"/>' +
    '<stop offset="0.30" stop-color="#080d15" stop-opacity="0"/></linearGradient>'
);

// 2. 水面色（浪线以下才上色）
const baseGrad =
  `<linearGradient id="wvbase" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="${H}">` +
  BASE_STOPS.map(([y, c, a]) => `<stop offset="${(y / H).toFixed(4)}" stop-color="${c}" stop-opacity="${a}"/>`).join('') +
  '</linearGradient>';
hero = hero.replace(/<linearGradient id="wvbase"[\s\S]*?<\/linearGradient>/, baseGrad);

// 3. 画面退场遮罩
const maskGrad =
  `<linearGradient id="mfade" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="${H}">` +
  MASK_STOPS.map(([y, a]) => `<stop offset="${(y / H).toFixed(4)}" stop-color="${hexA(a)}"/>`).join('') +
  '</linearGradient>';
if (hero.includes('id="mfade"')) {
  hero = hero.replace(/<linearGradient id="mfade"[\s\S]*?<\/linearGradient>/, maskGrad);
  if (!hero.includes('id="artmask"')) {
    hero = hero.replace(maskGrad, maskGrad + `<mask id="artmask"><rect width="880" height="${H}" fill="url(#mfade)"/></mask>`);
  }
} else {
  hero = hero.replace(
    /<linearGradient id="wvcap"[\s\S]*?<\/linearGradient>/,
    maskGrad + `<mask id="artmask"><rect width="880" height="${H}" fill="url(#mfade)"/></mask>`
  );
  hero = hero.replace(/<rect x="0" y="270" width="880" height="30" fill="url\(#wvcap\)"\/>/, '');
  hero = hero.replace('<g clip-path="url(#frame)">', '<g clip-path="url(#frame)" mask="url(#artmask)">');
}
hero = hero.replace(`<mask id="artmask"><rect width="880" height="354"`, `<mask id="artmask"><rect width="880" height="${H}"`);

// 4. 清掉旧版的暗角层（就是浪线上方那层色调）
hero = hero.replace(/<rect width="880" height="354" fill="url\(#wvshade\)"\/>/, '');
hero = hero.replace(/<linearGradient id="wvshade"[\s\S]*?<\/linearGradient>/, '');

// 5. 浪尖上方的水雾带压到几乎看不见
hero = hero.replace(
  /(<linearGradient id="band"[^>]*><stop offset="0" stop-color="#0e1a26" stop-opacity=")[\d.]+("[^>]*\/><stop offset="0.55" stop-color="#0e1a26" stop-opacity=")[\d.]+("[^>]*\/><stop offset="1" stop-color="#0e1a26" stop-opacity=")[\d.]+/,
  (m, a, b, c) => a + '0' + b + '0.05' + c + '0.08'
);

// 6. 打标记
if (hero.includes('data-blend')) hero = hero.replace(/data-blend="\d+"/, MARK);
else hero = hero.replace('data-wv="2"', `data-wv="2" ${MARK}`);
fs.writeFileSync(HERO, hero);
console.log(`已应用底部融合 v${VER}，hero.svg -> ${hero.length} bytes`);
