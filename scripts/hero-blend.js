#!/usr/bin/env node
/**
 * 横幅与水面的融合层（对已合并的 assets/hero.svg 生效，可重复执行）。
 *
 * 做法（对应「边缘太明显」的根治）：
 *   1. 画面不再做 alpha 退场、不在 300 处裁切，原图一直画到自己的底边；
 *   2. 水面色 wvbase 改成盖在画面之上的一层：横幅下缘之前全透明（原图原样可见），
 *      往下逐渐变浓，到画面底部已是实心页面底色 —— 图片底边自然沉进水里，看不到边；
 *   3. 横幅高度 / 画布高度从 viewBox 读取，上下游改高度时不会错位。
 */
const fs = require('fs');

const HERO = 'assets/hero.svg';
const VER = '7';
const MARK = `data-blend="${VER}"`;

let hero = fs.readFileSync(HERO, 'utf8');
if (hero.includes(MARK)) {
  console.log(`hero.svg 已是最新融合版（v${VER}），跳过`);
  process.exit(0);
}
if (!hero.includes('data-wv')) {
  console.error('hero.svg 还没合并波浪，先跑 wave-merge.js');
  process.exit(1);
}

const vb = hero.match(/viewBox="0 0 880 (\d+)"/);
const H = vb ? +vb[1] : 374;
const B = H - 8;
const WV_Y = B - 46;

// 水色：横幅下缘 - 70 之前全透明，画面底部收成实心页底色
const stops = [
  [0, '#0e2131', 0],
  [B - 66, '#0e2131', 0],
  [B - 54, '#0f1f2e', 0.14],
  [B - 42, '#0e1c2a', 0.34],
  [B - 30, '#0e1c2a', 0.56],
  [B - 18, '#0d1a26', 0.78],
  [B - 8, '#0d1620', 0.92],
  [B, '#0d1117', 1],
  [H, '#0d1117', 1],
];
const baseGrad =
  `<linearGradient id="wvbase" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="${H}">` +
  stops.map(([y, c, a]) => `<stop offset="${(Math.max(0, y) / H).toFixed(4)}" stop-color="${c}" stop-opacity="${a}"/>`).join('') +
  '</linearGradient>';

hero = hero.replace(/data-blend="\d+"/, MARK);
if (!hero.includes('data-blend')) hero = hero.replace('data-wv="2"', `data-wv="2" ${MARK}`);

// 1. 不要遮罩：画面直接画到自己的底边
hero = hero.replace('<g clip-path="url(#frame)" mask="url(#artmask)">', '<g clip-path="url(#frame)">');
hero = hero.replace(/<mask id="artmask">[\s\S]*?<\/mask>/, '');

// 2. 横幅区域只留顶部暗角
hero = hero.replace(
  /<linearGradient id="fadev"[\s\S]*?<\/linearGradient>/,
  '<linearGradient id="fadev" x1="0" y1="0" x2="0" y2="1">' +
    '<stop offset="0" stop-color="#080d15" stop-opacity="0.42"/>' +
    '<stop offset="0.30" stop-color="#080d15" stop-opacity="0"/></linearGradient>'
);

// 3. 水色渐变
if (hero.includes('id="wvbase"')) hero = hero.replace(/<linearGradient id="wvbase"[\s\S]*?<\/linearGradient>/, baseGrad);
else hero = hero.replace('</defs>', baseGrad + '</defs>');

// 4. 水色那一层挪到画面之上、波浪之下
hero = hero.replace(/\s*<rect width="880" height="\d+" fill="url\(#wvbase\)"\/>/g, '');
hero = hero.replace(
  `<g transform="translate(0,${WV_Y})">`,
  `<rect width="880" height="${H}" fill="url(#wvbase)"/><g transform="translate(0,${WV_Y})">`
);

// 5. 清掉旧版的底部收口渐变 / 暗角层（都会在画面里留下色块）
hero = hero.replace(/<rect x="0" y="\d+" width="880" height="\d+" fill="url\(#wvcap\)"\/>/, '');
hero = hero.replace(/<linearGradient id="wvcap"[\s\S]*?<\/linearGradient>/, '');
hero = hero.replace(/<rect width="880" height="\d+" fill="url\(#wvshade\)"\/>/, '');
hero = hero.replace(/<linearGradient id="wvshade"[\s\S]*?<\/linearGradient>/, '');

// 6. 浪尖上方的水雾带压到几乎看不见
hero = hero.replace(
  /(<linearGradient id="band"[^>]*><stop offset="0" stop-color="#0e1a26" stop-opacity=")[\d.]+("[^>]*\/><stop offset="0.55" stop-color="#0e1a26" stop-opacity=")[\d.]+("[^>]*\/><stop offset="1" stop-color="#0e1a26" stop-opacity=")[\d.]+/,
  (m, a, b, c) => a + '0' + b + '0.05' + c + '0.08'
);

fs.writeFileSync(HERO, hero);
console.log(`已应用底部融合 v${VER}，hero.svg -> ${hero.length} bytes（画布 880x${H}，横幅 ${B}）`);
