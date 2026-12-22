// 重设技术栈图标带的滚动节奏
// 用法：node scripts/skills-motion.js [秒数]
//   不传参数时读环境变量 SCROLL_DUR，再没有就默认 39 秒
//   改完由 .github/workflows/skills-motion.yml 自动提交 assets/skills.svg
// 注：这是 <img> 渲染的外部 SVG，hover 事件传不进内部，所以只能调“滚动速度”，做不了悬停暂停
//
// 条带结构：assets/skills.svg 里内嵌一张 base64 PNG（1776x48，实际是 3552x96 的 2 倍图）
//   半张 = 12 枚图标（Python / Git / C++ / Docker / Linux / OpenCV / X-AnyLabeling / 微信开发者工具 / AE / PS / Keil / MaaFramework），另一半是复制
//   加图标：半张条宽 +74（PITCH）、每枚 48x48、间隔 26 → 同时改 <image width> 与 animate 的负值
//   下面 OFFSET = 半张条宽（1776 / 2 = 888），正好无缝衔接，不要手改
const fs = require('fs');

const FILE = 'assets/skills.svg';                                    // 图标带文件：base64 长条 + 一条 x 位移动画
const OFFSET = 888;                                        // 一轮位移 = 半张条宽（12 枚 x 74），正好无缝衔接，不要改
const dur = Number(process.argv[2] || process.env.SCROLL_DUR || 39); // 滚一圈秒数，越小越快

if (!Number.isFinite(dur) || dur <= 0) {
  console.error('duration must be a positive number');
  process.exit(1);
}

const src = fs.readFileSync(FILE, 'utf8');
const re = /<animate\b[^>]*attributeName="x"[^>]*\/>/;
const hit = src.match(re);
if (!hit) {
  console.error('no <animate attributeName="x"> found');
  process.exit(1);
}
const next = `<animate attributeName="x" values="0; -${OFFSET}" dur="${dur}s" repeatCount="indefinite"/>`;
fs.writeFileSync(FILE, src.replace(re, next));
console.log(hit[0]);
console.log('-> ', next);
