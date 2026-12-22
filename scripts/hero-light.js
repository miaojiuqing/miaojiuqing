#!/usr/bin/env node
/**
 * 由已合并的深色版 assets/hero.svg 生成浅色版 assets/hero-light.svg。
 *
 * 做法：只做颜色替换，不改任何结构 / 坐标 / 动画 —— 深色版的布局与节奏原样保留，
 * 换掉的只有：页面底色、压在画面上的渐变、文字与光标颜色、水面与水雾。
 * README 里用 <picture> + prefers-color-scheme 在浅色主题下切到这张。
 *
 * 【当前未启用】浅色主题直接复用深色同款横幅（立绘原色调，不压白），
 * 这个脚本与脚本生成的 assets/hero-light.svg 已从工作流与 README 里移除，
 * 留着仅作为以后想重新做浅色主题时的参考；恢复方法是把它加回 merge-wave.yml 并套回 <picture>。
 */
const fs = require('fs');

const IN = 'assets/hero.svg';
const OUT = 'assets/hero-light.svg';

// 深色 -> 浅色 的成对映射（顺序有意义：先长串后短串，避免前缀互吃）
const MAP = [
  // 页面底色 / 边框
  ['#0c131d', '#f7f9fc'],
  ['#070b12', '#eef1f6'],
  ['#0d1117', '#ffffff'],
  // 压画面用的两片渐变
  ['#0b1622', '#f7f9fc'],
  ['#080d15', '#ffffff'],
  // 水面
  ['#0e2131', '#eaf0f7'],
  ['#0f1f2e', '#edf2f8'],
  ['#0e1c2a', '#eff4f9'],
  ['#0d1a26', '#f1f5fa'],
  ['#0d1620', '#f3f7fb'],
  ['#0e1a26', '#f7f9fc'],
  // 名牌 / 金色装饰
  ['#6fa0f9', '#3f6fd8'],
  ['#8e63f5', '#6a3fd4'],
  ['#79c4ff', '#1f6fbf'],
  ['#6f8dff', '#3f57c8'],
  ['#7fe4ff', '#0b7f99'],
  ['#e8b25a', '#a8711c'],
  // 标语八句
  ['#8fc0b5', '#2f7a68'],
  ['#e8eef4', '#2b3440'],
  ['#e0715c', '#b23a26'],
  ['#c9a6ff', '#6b3fd4'],
  ['#9ed9a8', '#2f7a44'],
  ['#b7c7d6', '#48566a'],
  // 碎字 / 残影
  ['#cfd8e3', '#7a8798'],
];

let s = fs.readFileSync(IN, 'utf8');

// 文字压在画面上，浅色版蒙版要更实一点，否则深色文字会糊在深色立绘上
s = s.replace(
  /<linearGradient id="fade"[\s\S]*?<\/linearGradient>/,
  '<linearGradient id="fade" x1="0" y1="0" x2="1" y2="0">' +
    '<stop offset="0" stop-color="#f7f9fc" stop-opacity="0.90"/>' +
    '<stop offset="0.40" stop-color="#f7f9fc" stop-opacity="0.86"/>' +
    '<stop offset="0.60" stop-color="#f7f9fc" stop-opacity="0.55"/>' +
    '<stop offset="0.76" stop-color="#f7f9fc" stop-opacity="0.16"/>' +
    '<stop offset="1" stop-color="#f7f9fc" stop-opacity="0"/></linearGradient>'
);

for (const [from, to] of MAP) s = s.split(from).join(to);

// 深色页面上的弱光斑，浅色下压淡
s = s.replace(/stop-color="#2ee6d6" stop-opacity="0\.24"/g, 'stop-color="#2ee6d6" stop-opacity="0.16"');
s = s.replace(/stop-color="#a8711c" stop-opacity="0\.16"/g, 'stop-color="#a8711c" stop-opacity="0.12"');

// 打上标记，方便判重与人工核对
s = s.replace('<svg ', '<svg data-theme="light" ');

fs.writeFileSync(OUT, s);
console.log(`hero-light.svg ${s.length} bytes`);
