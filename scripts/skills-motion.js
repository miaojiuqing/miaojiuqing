// 重设技术栈图标带的滚动节奏：node scripts/skills-motion.js [秒数]
// 默认 26s 一圈连续滚动；改完由 .github/workflows/skills-motion.yml 提交
const fs = require('fs');

const FILE = 'assets/skills.svg';
const dur = String(process.argv[2] || process.env.SCROLL_DUR || 26);

const src = fs.readFileSync(FILE, 'utf8');
const re = /<animate\b[^>]*attributeName="x"[^>]*\/>/;
const hit = src.match(re);
if (!hit) {
  console.error('no <animate attributeName="x"> found');
  process.exit(1);
}
const next = `<animate attributeName="x" values="0; -518" dur="${dur}s" repeatCount="indefinite"/>`;
fs.writeFileSync(FILE, src.replace(re, next));
console.log(hit[0]);
console.log('-> ', next);
