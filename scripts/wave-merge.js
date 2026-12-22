#!/usr/bin/env node
/**
 * 把 assets/wave.svg 的波浪（水面包 + 金/玉青两条浪脊）内联进 assets/hero.svg。
 * 画布高度 = 横幅高度 + 8；波浪组起点 = 横幅高度 - 46，浪脊正好压在画面底部，
 * 画面不再被裁切线切断，而是自己画到底再让水色盖住。
 * 可重复执行：hero.svg 已带 data-wv 标记时直接跳过。
 */
const { read, write, putBlock, gradient, viewBoxHeight, setCanvas } = require('./lib/svg');

const CFG = {
  hero: 'assets/hero.svg',
  wave: 'assets/wave.svg',
  mark: 'data-wv="2"',
  page: '#0d1117',                                    // 页面底色：水色最终收成它
  deep: process.env.WV_DEEP || '#0a1622',             // 水面最深处的颜色
  bandTop: process.env.WV_BAND_A1 || '0.14',          // 浪尖上方那层水雾的中间浓度
  bandBottom: process.env.WV_BAND_A2 || '0.18',       // …到底部的浓度
  wvOffset: 46,                                       // 波浪组起点 = 横幅底 - 46
  canvasPad: 8,                                       // 画布比横幅多出来的高度（留给浪脊）
};

let hero = read(CFG.hero);
if (hero.includes(CFG.mark)) {
  console.log('hero.svg 已是合并态，跳过');
  process.exit(0);
}

const BASE = viewBoxHeight(hero, 366);
const WV_Y = BASE - CFG.wvOffset;
const H = BASE + CFG.canvasPad;

// ── 波浪文件：剥掉自己的 <svg> 外壳，重写两条渐变，浪脊加一层柔光 ──
let wave = read(CFG.wave)
  .replace(/^[\s\S]*?<svg[^>]*>/, '')
  .replace(/<\/svg>\s*$/, '');

wave = putBlock(wave, 'linearGradient', 'band', gradient('band', 'x1="0" y1="0" x2="0" y2="1"', [
  ['0', '#0e1a26', '0'],
  ['0.55', '#0e1a26', CFG.bandTop],
  ['1', '#0e1a26', CFG.bandBottom],
]));

wave = putBlock(wave, 'linearGradient', 'crest', gradient('crest', 'x1="0" y1="0" x2="1" y2="0"', [
  ['0', '#e8b25a', '0'],
  ['0.2', '#ffd08a', '0.62'],
  ['0.5', '#a8e6dc', '0.70'],
  ['0.8', '#8ceaff', '0.56'],
  ['1', '#7fe4ff', '0'],
]));

const crests = wave.match(/<path[^>]*stroke="url\(#crest\)"[^>]*\/>/g) || [];
if (crests.length) {
  const glow = `<g filter="url(#wvglow)" opacity="0.8">${crests.join('')}</g>`;
  wave = wave.replace(crests[0], glow + crests[0]);
}

// ── 横幅：底部收缩交给 hero-blend.js 的水色层，这里只留顶部暗角 ──
hero = putBlock(hero, 'linearGradient', 'fadev', gradient('fadev', 'x1="0" y1="0" x2="0" y2="1"', [
  ['0', '#080d15', '0.42'],
  ['0.30', '#080d15', '0'],
]));

const before = hero.length;

// 1. 画布拉高并打标记（供判重）
hero = setCanvas(hero, 880, H, CFG.mark);

// 2. 水色渐变 + 柔光滤镜
hero = hero.replace('</defs>',
  gradient('wvbase', `gradientUnits="userSpaceOnUse" x1="0" y1="${WV_Y}" x2="0" y2="${H}"`, [
    ['0', CFG.deep, null],
    ['1', CFG.page, null],
  ]) +
  '<filter id="wvglow" x="-4%" y="-300%" width="108%" height="700%">' +
  '<feGaussianBlur stdDeviation="1.5"/></filter></defs>');

// 3. 波浪组挂到 clip 组之后，避免被横幅的 frame 裁掉
const end = hero.lastIndexOf('</svg>');
if (end < 0) throw new Error('hero.svg 结构异常：找不到 </svg>');
hero = hero.slice(0, end) + `<g transform="translate(0,${WV_Y})">${wave}</g>\n` + hero.slice(end);

write(CFG.hero, hero);
console.log(`hero.svg ${before} -> ${hero.length} bytes（画布 880x${H}）`);
