#!/usr/bin/env node
/**
 * 把 assets/wave.svg 的三层设计（水面包渐变 + 两条浪脊）合进 assets/hero.svg。
 *
 * 为什么要有这一步：横幅（Build hero banner）只画 880x300 的横幅本体，
 * 波浪单独维护在 assets/wave.svg 里好调参；这里把它整体下移 300px 内联进
 * 同一个 SVG，画布顺势拉高到 880x354 —— 于是页面上只有一个文件，不存在
 * 两个图片之间的缝。
 *
 * 两个关键点：
 *   1. 画布底部先铺一层 #0d1117（页面底色），波浪渐变淡完就自然接到页面上；
 *   2. wave.svg 的 band 渐变原本顶部 0.35 陡起，这里改成 0 → 0.34，
 *      横幅底边和波浪之间就没有任何台阶。
 */
const fs = require('fs');

const HERO = 'assets/hero.svg';
const WAVE = 'assets/wave.svg';
const MARK = 'data-wv="1"';
const WV_H = 54;          // 波浪区高度，与 wave.svg 画布一致
const BASE = 300;         // 横幅本体高度
const PAGE = '#0d1117';   // GitHub 深色页面底色

let hero = fs.readFileSync(HERO, 'utf8');
if (hero.includes(MARK)) {
  console.log('hero.svg 已合并过波浪，跳过');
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
      `<stop offset="0.55" stop-color="#0e1a26" stop-opacity="0.30"/>` +
      `<stop offset="1" stop-color="#0e1a26" stop-opacity="0.34"/></linearGradient>`
  );

const before = hero.length;
hero = hero
  // 画布拉高到 354，并打上标记供下次判重
  .replace(
    'width="880" height="300" viewBox="0 0 880 300"',
    `width="880" height="${H}" viewBox="0 0 880 ${H}" ${MARK}`
  )
  // 裁切框跟着变高，否则 300px 以下的波浪会被裁掉
  .replace(
    '<clipPath id="frame"><rect x="0" y="0" width="880" height="300"/></clipPath>',
    `<clipPath id="frame"><rect x="0" y="0" width="880" height="${H}"/></clipPath>`
  )
  // 整块画布先铺页面底色：波浪淡到 0 之后露出的就是这个色，接页面无缝
  .replace(
    '<rect width="880" height="300" fill="url(#bg)"/>',
    `<rect width="880" height="${H}" fill="${PAGE}"/>` +
      `<rect width="880" height="300" fill="url(#bg)"/>`
  );

// 波浪组插到裁切组闭合之前
const close = hero.lastIndexOf('</g>');
if (close < 0) throw new Error('hero.svg 结构异常：找不到 </g>');
hero = hero.slice(0, close) + `<g transform="translate(0,${BASE})">${wave}</g>` + hero.slice(close);

fs.writeFileSync(HERO, hero);
console.log(`hero.svg ${before} -> ${hero.length} bytes（画布 880x${H}）`);
