#!/usr/bin/env node
/**
 * 把 assets/wave.svg 的波浪（水面包 + 金/玉青两条浪脊）内联进 assets/hero.svg。
 * 画布高度 = 横幅高度 + 8；波浪组起点 = 横幅高度 - 46，浪脊正好压在画面底部、
 * 画面不再被 300 的裁切线切断，而是自己画到底再让水色盖住。
 */
const fs = require('fs');

const HERO = 'assets/hero.svg';
const WAVE = 'assets/wave.svg';
const MARK = 'data-wv="2"';
const PAGE = '#0d1117';
const DEEP = process.env.WV_DEEP || '#0a1622';
const BAND_A1 = process.env.WV_BAND_A1 || '0.14';
const BAND_A2 = process.env.WV_BAND_A2 || '0.18';

let hero = fs.readFileSync(HERO, 'utf8');
if (hero.includes(MARK)) {
  console.log('hero.svg 已是合并态，跳过');
  process.exit(0);
}

// 横幅本体高度从 viewBox 里读，上下游改高度时不会错位
const vb = hero.match(/viewBox="0 0 880 (\d+)"/);
const BASE = vb ? +vb[1] : 366;
const WV_Y = BASE - 46;
const H = BASE + 8;

const WAVE_BASE_GRAD =
  `<linearGradient id="wvbase" gradientUnits="userSpaceOnUse" x1="0" y1="${WV_Y}" x2="0" y2="${H}">` +
  `<stop offset="0" stop-color="${DEEP}"/><stop offset="1" stop-color="${PAGE}"/></linearGradient>`;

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

wave = wave.replace(
  /<linearGradient id="crest"[\s\S]*?<\/linearGradient>/,
  `<linearGradient id="crest" x1="0" y1="0" x2="1" y2="0">` +
    `<stop offset="0" stop-color="#e8b25a" stop-opacity="0"/>` +
    `<stop offset="0.2" stop-color="#ffd08a" stop-opacity="0.62"/>` +
    `<stop offset="0.5" stop-color="#a8e6dc" stop-opacity="0.70"/>` +
    `<stop offset="0.8" stop-color="#8ceaff" stop-opacity="0.56"/>` +
    `<stop offset="1" stop-color="#7fe4ff" stop-opacity="0"/></linearGradient>`
);

// 浪脊加一层柔光：把两条浪脊复制一份做轻微模糊，垫在原线下面
const crests = wave.match(/<path[^>]*stroke="url\(#crest\)"[^>]*\/>/g) || [];
if (crests.length) {
  const glow = `<g filter="url(#wvglow)" opacity="0.8">${crests.join('')}</g>`;
  wave = wave.replace(crests[0], glow + crests[0]);
}

// fadev 只留顶部暗角，底部交给 hero-blend.js 的水色层
hero = hero.replace(
  /<linearGradient id="fadev"[\s\S]*?<\/linearGradient>/,
  `<linearGradient id="fadev" x1="0" y1="0" x2="0" y2="1">` +
    `<stop offset="0" stop-color="#080d15" stop-opacity="0.42"/>` +
    `<stop offset="0.30" stop-color="#080d15" stop-opacity="0"/></linearGradient>`
);

const before = hero.length;

// 1. 画布拉高到 374，并打上标记供下次判重
hero = hero.replace(/width="880" height="\d+" viewBox="0 0 880 \d+"/,
  `width="880" height="${H}" viewBox="0 0 880 ${H}" ${MARK}`);

// 2. 水色渐变 + 柔光滤镜
hero = hero.replace(
  '</defs>',
  WAVE_BASE_GRAD +
    '<filter id="wvglow" x="-4%" y="-300%" width="108%" height="700%">' +
    '<feGaussianBlur stdDeviation="1.5"/></filter></defs>'
);

// 3. 波浪组挂到 clip 组之后，避免被横幅的 frame 裁掉
const end = hero.lastIndexOf('</svg>');
if (end < 0) throw new Error('hero.svg 结构异常：找不到 </svg>');
hero = hero.slice(0, end) + `<g transform="translate(0,${WV_Y})">${wave}</g>\n` + hero.slice(end);

fs.writeFileSync(HERO, hero);
console.log(`hero.svg ${before} -> ${hero.length} bytes（画布 880x${H}）`);
