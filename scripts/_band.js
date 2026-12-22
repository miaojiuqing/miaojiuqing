// 一次性：把技术栈图标带从 8 枚扩到 12 枚（+Docker / X-AnyLabeling / 微信开发者工具 / Keil），
// 同时重写 assets/skills.svg 的 base64、<image width>、位移与时长，并同步 README 的 ?v 和 skills-motion.js 的 OFFSET
const fs = require('fs');
const sharp = require('sharp');
const T = 96, P = 148, R = 22;                       // @2x：图标 96、间距 148（净距 52）、圆角 22
const dark = (s) => Buffer.from(`<svg width="${s}" height="${s}" xmlns="http://www.w3.org/2000/svg"><rect width="${s}" height="${s}" rx="${R}" fill="#242938"/></svg>`);

(async () => {
  const svgPath = 'assets/skills.svg';
  let svg = fs.readFileSync(svgPath, 'utf8');

  // 1) 从现有条带里切出 8 枚旧图标（保住原来的样子）
  const oldB64 = svg.match(/data:image\/png;base64,([A-Za-z0-9+/=]+)/)[1];
  const old = Buffer.from(oldB64, 'base64');
  const tiles = [];
  for (let i = 0; i < 8; i++) tiles[i] = await sharp(old).extract({ left: i * P, top: 0, width: T, height: T }).png().toBuffer();

  // 2) 四枚新图标
  const docker = await sharp('/tmp/docker.svg', { density: 900 }).resize(86, 86, { fit: 'contain' }).png().toBuffer();
  const tDocker = await sharp(dark(T)).composite([{ input: docker, gravity: 'center' }]).png().toBuffer();

  const xa = await sharp('/tmp/xa.png').resize(74, 74, { fit: 'contain' }).png().toBuffer();
  const tXa = await sharp(dark(T)).composite([{ input: xa, gravity: 'center' }]).png().toBuffer();

  // 微信开发者工具：白底按亮度抠成透明，只留气泡本体
  const { data, info } = await sharp('/tmp/wx.png').ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) {
    const y = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
    data[i + 3] = Math.round(data[i + 3] * Math.max(0, Math.min(1, (253 - y) / 6)));
  }
  const wx = await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } })
    .trim({ threshold: 1 }).resize(84, 84, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  const tWx = await sharp(dark(T)).composite([{ input: wx, gravity: 'center' }]).png().toBuffer();

  // Keil：本身是圆角绿方块，裁掉白边后整块铺满，再按 22 圆角切一下
  const keil = await sharp('/tmp/keil.png').extract({ left: 14, top: 16, width: 240, height: 236 }).resize(T, T, { fit: 'fill' }).png().toBuffer();
  const mask = await sharp(Buffer.from(`<svg width="${T}" height="${T}" xmlns="http://www.w3.org/2000/svg"><rect width="${T}" height="${T}" rx="${R}" fill="#fff"/></svg>`)).png().toBuffer();
  const tKeil = await sharp(keil).composite([{ input: mask, blend: 'dest-in' }]).png().toBuffer();

  // 3) 拼条带：顺序固定，整段复制一遍保证无缝（12 枚共 888@1x，比 880 的可视宽度还长一点，看不出重复）
  const order = [tiles[0], tiles[1], tiles[2], tDocker, tiles[3], tiles[4], tXa, tWx, tiles[5], tiles[6], tKeil, tiles[7]];
  const N = order.length, half = N * P, comp = [];
  for (let k = 0; k < 2; k++) order.forEach((buf, i) => comp.push({ input: buf, left: (k * N + i) * P, top: 0 }));
  const strip = await sharp({ create: { width: half * 2, height: T, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite(comp).png({ compressionLevel: 9 }).toBuffer();

  // 4) 改写 svg：base64 / data-band / 显示宽度 / 位移 / 时长（速度守恒：592px 用 26s → 888px 用 39s）
  const disp = half, off = half / 2;   // 显示宽 1776（两半各 888@1x），位移一轮 = 半张 888
  svg = svg.replace(/data:image\/png;base64,[A-Za-z0-9+/=]+/, 'data:image/png;base64,' + strip.toString('base64'));
  svg = svg.replace(/data-band="\d+"/, `data-band="${N}"`);
  svg = svg.replace(/<image y="15" width="\d+" height="\d+"/, `<image y="15" width="${disp}" height="48"`);
  svg = svg.replace(/<animate attributeName="x"[^>]*\/>/, `<animate attributeName="x" values="0; -${off}" dur="39s" repeatCount="indefinite"/>`);
  fs.writeFileSync(svgPath, svg);

  // 5) README 版本号 + 滚动脚本的 OFFSET
  const readme = fs.readFileSync('README.md', 'utf8');
  fs.writeFileSync('README.md', readme.replace(/skills\.svg\?v=\d+/, 'skills.svg?v=4'));
  const motion = fs.readFileSync('scripts/skills-motion.js', 'utf8');
  fs.writeFileSync('scripts/skills-motion.js', motion
    .replace(/const OFFSET = \d+;.*/, 'const OFFSET = 888;                                        // 一轮位移 = 半张条宽（12 枚 x 74），正好无缝衔接，不要改')
    .replace(/半张 = 8 枚图标（[^）]*）/, '半张 = 12 枚图标（Python / Git / C++ / Docker / Linux / OpenCV / X-AnyLabeling / 微信开发者工具 / AE / PS / Keil / MaaFramework）')
    .replace(/1184x48，实际是 2368x96 的 2 倍图/, '1776x48，实际是 3552x96 的 2 倍图')
    .replace(/OFFSET = 半张条宽（1184 \/ 2 = 592）/, 'OFFSET = 半张条宽（1776 / 2 = 888）')
    .replace(/再没有就默认 26 秒/, '再没有就默认 39 秒')
    .replace(/process.env.SCROLL_DUR \|\| 26/, 'process.env.SCROLL_DUR || 39'));
  console.log('ok', disp, 'x 48, offset', off, ';', strip.length, 'bytes png;', svg.length, 'bytes svg');
})().catch((e) => { console.error(e); process.exit(1); });
