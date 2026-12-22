#!/usr/bin/env node
/**
 * 横幅与水面的融合层（对已合并的 assets/hero.svg 生效，可重复执行）。
 *
 * 做法（对应「边缘太明显」的根治）：
 *   1. 画面不再做 alpha 退场、不在中途裁切，原图一直画到自己的底边；
 *   2. 水面色 wvbase 是盖在画面之上的一层：横幅下缘之前全透明（原图原样可见），
 *      往下逐渐变浓，到画面底部已是实心页面底色 —— 图片底边自然沉进水里，看不到边；
 *   3. 横幅高度 / 画布高度从 viewBox 读取，上下游改高度时不会错位。
 */
const { read, write, putBlock, dropBlock, gradient, viewBoxHeight } = require('./lib/svg');

const VER = '7';
const CFG = {
  hero: 'assets/hero.svg',
  mark: `data-blend="${VER}"`,
  wvMarker: 'data-wv="2"',
  wvOffset: 46,     // 与 wave-merge.js 保持一致：波浪组起点 = 横幅底 - 46
  canvasPad: 8,
  // 水色从哪开始变浓（相对横幅底 B 的偏移，越靠上过渡越长）
  fade: [
    [66, '#0e2131', '0'],
    [54, '#0f1f2e', '0.14'],
    [42, '#0e1c2a', '0.34'],
    [30, '#0e1c2a', '0.56'],
    [18, '#0d1a26', '0.78'],
    [8, '#0d1620', '0.92'],
    [0, '#0d1117', '1'],
  ],
  page: '#0d1117',
};

let hero = read(CFG.hero);
if (hero.includes(CFG.mark)) {
  console.log(`hero.svg 已是最新融合版（v${VER}），跳过`);
  process.exit(0);
}
if (!hero.includes('data-wv')) {
  console.error('hero.svg 还没合并波浪，先跑 wave-merge.js');
  process.exit(1);
}

const H = viewBoxHeight(hero, 374);
const B = H - CFG.canvasPad;
const WV_Y = B - CFG.wvOffset;

// 水色：横幅下缘往上 66px 起逐渐变浓，到画面底部收成实心页底色
const stops = [[0, CFG.fade[0][1], CFG.fade[0][2]]]
  .concat(CFG.fade.map(([dy, color, a]) => [Math.max(0, B - dy), color, a]))
  .concat([[H, CFG.page, '1']])
  .map(([y, color, a]) => [(y / H).toFixed(4), color, a]);
const baseGrad = gradient('wvbase', `gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="${H}"`, stops);

// 打上版本标记（老版本标记就地替换；没有就挂在 data-wv 后面）
hero = hero.includes('data-blend') ? hero.replace(/data-blend="\d+"/, CFG.mark)
  : hero.replace(CFG.wvMarker, `${CFG.wvMarker} ${CFG.mark}`);

// 1. 不要遮罩：画面直接画到自己的底边
hero = hero.replace('<g clip-path="url(#frame)" mask="url(#artmask)">', '<g clip-path="url(#frame)">');
hero = hero.replace(/<mask id="artmask">[\s\S]*?<\/mask>/, '');

// 2. 横幅区域只留顶部暗角
hero = putBlock(hero, 'linearGradient', 'fadev', gradient('fadev', 'x1="0" y1="0" x2="0" y2="1"', [
  ['0', '#080d15', '0.42'],
  ['0.30', '#080d15', '0'],
]));

// 3. 水色渐变（有就换、没有就插到 </defs> 前）
hero = putBlock(hero, 'linearGradient', 'wvbase', baseGrad);

// 4. 水色那一层挪到画面之上、波浪之下
hero = hero.replace(/\s*<rect width="880" height="\d+" fill="url\(#wvbase\)"\/>/g, '');
hero = hero.replace(`<g transform="translate(0,${WV_Y})">`,
  `<rect width="880" height="${H}" fill="url(#wvbase)"/><g transform="translate(0,${WV_Y})">`);

// 5. 清掉旧版的底部收口渐变 / 暗角层（都会在画面里留下色块）
hero = hero.replace(/<rect x="0" y="\d+" width="880" height="\d+" fill="url\(#wvcap\)"\/>/, '');
hero = dropBlock(hero, 'linearGradient', 'wvcap');
hero = hero.replace(/<rect width="880" height="\d+" fill="url\(#wvshade\)"\/>/, '');
hero = dropBlock(hero, 'linearGradient', 'wvshade');

// 6. 浪尖上方的水雾带压到几乎看不见
hero = hero.replace(
  /(<linearGradient id="band"[^>]*><stop offset="0" stop-color="#0e1a26" stop-opacity=")[\d.]+("[^>]*\/><stop offset="0.55" stop-color="#0e1a26" stop-opacity=")[\d.]+("[^>]*\/><stop offset="1" stop-color="#0e1a26" stop-opacity=")[\d.]+/,
  (m, a, b, c) => a + '0' + b + '0.05' + c + '0.08');

write(CFG.hero, hero);
console.log(`已应用底部融合 v${VER}，hero.svg -> ${hero.length} bytes（画布 880x${H}，横幅 ${B}）`);
