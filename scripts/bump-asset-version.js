#!/usr/bin/env node
/* README 里 `xxx.svg?v=N` 的 N 是给 GitHub 图片代理破缓存的：资源内容一变就得 +1，否则页面还拿旧图。
   用法：node scripts/bump-asset-version.js hero.svg [skills.svg …]
   只动 README 里这些 `文件名?v=N`；找不到就报错退出，免得静默失效。 */
const fs = require('fs');

const README = 'README.md';
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const names = process.argv.slice(2);

if (!names.length) {
  console.error('用法：node scripts/bump-asset-version.js <资源文件名> …');
  process.exit(1);
}

let text = fs.readFileSync(README, 'utf8');
for (const name of names) {
  if (!new RegExp(`${esc(name)}\\?v=(\\d+)`).test(text)) {
    console.error(`README 里没找到 ${name}?v=N，先确认引用写法`);
    process.exit(1);
  }
  text = text.replace(new RegExp(`${esc(name)}\\?v=(\\d+)`, 'g'), (m, n) => `${name}?v=${+n + 1}`);
}
fs.writeFileSync(README, text);
console.log('bumped:', names.join(' '));
