#!/usr/bin/env node
/**
 * 重设技术栈图标带的滚动节奏（可重复执行，只改那条 <animate attributeName="x">）。
 * 用法：node scripts/skills-motion.js [秒数]
 *   不传参数时读 env SCROLL_DUR，再没有就默认 39 秒；改完由 skills-motion.yml 自动提交。
 *
 * 条带结构：assets/skills.svg 内嵌一张 base64 PNG（1776x48，实为 3552x96 的 2 倍图）
 *   左半 = 12 枚图标，右半是左半的复制；位移一整圈 = 半张条宽，正好无缝衔接。
 *   半张条宽不写死：直接从 <image width="…"> 读，加图标时它跟着变，这里不用改。
 * 注：这是 <img> 引用的外部 SVG，hover 传不进去，所以只能调滚动速度，做不了悬停暂停。
 */
const fs = require('fs');

const FILE = 'assets/skills.svg';

function stripWidth(svg) {
  const m = svg.match(/<image\b[^>]*\bwidth="(\d+(?:\.\d+)?)"/);
  if (!m) throw new Error('skills.svg 里没找到 <image width="…">');
  return +m[1];
}

function setScroll(svg, seconds) {
  const offset = stripWidth(svg) / 2;               // 半张 = 一轮位移
  const next = `<animate attributeName="x" values="0; -${offset}" dur="${seconds}s" repeatCount="indefinite"/>`;
  const re = /<animate\b[^>]*attributeName="x"[^>]*\/>/;
  if (!re.test(svg)) throw new Error('skills.svg 里没找到 <animate attributeName="x">');
  return { svg: svg.replace(re, next), next };
}

const seconds = Number(process.argv[2] || process.env.SCROLL_DUR || 39);
if (!Number.isFinite(seconds) || seconds <= 0) {
  console.error('duration must be a positive number');
  process.exit(1);
}

try {
  const { svg, next } = setScroll(fs.readFileSync(FILE, 'utf8'), seconds);
  fs.writeFileSync(FILE, svg);
  console.log('-> ', next);
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
