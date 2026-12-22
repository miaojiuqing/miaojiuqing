#!/usr/bin/env node
/**
 * 横幅下缘与水面的融合层（对已合并的 assets/hero.svg 生效，可重复执行）。
 * 画布 880x346，横幅本体 300，波浪带 292..346。
 * 规则：浪线以上不压色，画面从 196 开始缓慢退场并在 296 就归零（必须早于 300 裁切线），
 * 水面色只在浪线以下出现。
 */
const fs = require('fs');

const HERO = 'assets/hero.svg';
const VER = '6';
const MARK = `data-blend="${VER}"`;
const BASE = 300;
const WV_Y = 292;
const H = 346;

const BASE_STOPS = [
  [0, '#0e2131', 0], [296, '#0e2131', 0], [302, '#0f1f2e', 0.12], [310, '#0e1c2a', 0.32],
  [320, '#0e1c2a', 0.55], [330, '#0d1a26', 0.73], [340, '#0d1620', 0.89], [346, '#0d1117', 1],
];
const MASK_STOPS = [
  [0, 1], [196, 1], [212, 0.985], [226, 0.96], [238, 0.925], [248, 0.875], [256, 0.815],
  [264, 0.74], [270, 0.66], [276, 0.56], [281, 0.46], [285, 0.36], [289, 0.25], [292, 0.14],
  [294, 0.06], [296, 0], [346, 0],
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

if (!hero.includes(`viewBox="0 0 880 ${H}"`)) {
  hero = hero
    .replace('width="880" height="354" viewBox="0 0 880 354"', `width="880" height="${H}" viewBox="0 0 880 ${H}"`)
    .replace('<g transform="translate(0,300)">', `<g transform="translate(0,${WV_Y})">`);
}

hero = hero.replace(
  /<linearGradient id="fadev"[\s\S]*?<\/linearGradient>/,
  '<linearGradient id="fadev" x1="0" y1="0" x2="0" y2="1">' +
    '<stop offset="0" stop-color="#080d15" stop-opacity="0.42"/>' +
    '<stop offset="0.30" stop-color="#080d15" stop-opacity="0"/></linearGradient>'
);

const baseGrad =
  `<linearGradient id="wvbase" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="${H}">` +
  BASE_STOPS.map(([y, c, a]) => `<stop offset="${(y / H).toFixed(4)}" stop-color="${c}" stop-opacity="${a}"/>`).join('') +
  '</linearGradient>';
hero = hero.replace(/<linearGradient id="wvbase"[\s\S]*?<\/linearGradient>/, baseGrad);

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

hero = hero.replace(/<rect width="880" height="354" fill="url\(#wvshade\)"\/>/, '');
hero = hero.replace(/<linearGradient id="wvshade"[\s\S]*?<\/linearGradient>/, '');

hero = hero.replace(
  /(<linearGradient id="band"[^>]*><stop offset="0" stop-color="#0e1a26" stop-opacity=")[\d.]+("[^>]*\/><stop offset="0.55" stop-color="#0e1a26" stop-opacity=")[\d.]+("[^>]*\/><stop offset="1" stop-color="#0e1a26" stop-opacity=")[\d.]+/,
  (m, a, b, c) => a + '0' + b + '0.05' + c + '0.08'
);

if (hero.includes('data-blend')) hero = hero.replace(/data-blend="\d+"/, MARK);
else hero = hero.replace('data-wv="2"', `data-wv="2" ${MARK}`);
fs.writeFileSync(HERO, hero);
console.log(`已应用底部融合 v${VER}，hero.svg -> ${hero.length} bytes`);
