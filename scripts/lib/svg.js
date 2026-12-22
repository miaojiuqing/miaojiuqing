/**
 * 所有横幅 / 图标脚本共用的 SVG 文本小工具。
 * 只做字符串层面的「取块 / 换块 / 读尺寸」，不解析 DOM —— 产物必须与原文件字节一致。
 */
const fs = require('fs');

const read = p => fs.readFileSync(p, 'utf8');
const write = (p, s) => fs.writeFileSync(p, s);

/** 取 <tag id="id">…</tag> 整块；没有就返回 null */
function block(svg, tag, id) {
  const re = new RegExp(`<${tag} id="${id}"[\\s\\S]*?</${tag}>`);
  const hit = svg.match(re);
  return hit ? hit[0] : null;
}

/** 用新块替换同 id 的块；原文件里没有就插到 </defs> 前 */
function putBlock(svg, tag, id, text) {
  if (block(svg, tag, id)) return svg.replace(new RegExp(`<${tag} id="${id}"[\\s\\S]*?</${tag}>`), text);
  return svg.replace('</defs>', text + '</defs>');
}

/** 删掉某个块（不存在就原样返回） */
function dropBlock(svg, tag, id) {
  return svg.replace(new RegExp(`\\s*<${tag} id="${id}"[\\s\\S]*?</${tag}>`), '');
}

/** <linearGradient id=…>：attrs 是属性串，stops 是 [offset, color, opacity]；opacity 传 null 就不写这个属性 */
function gradient(id, attrs, stops) {
  const body = stops
    .map(([offset, color, opacity]) => opacity === null
      ? `<stop offset="${offset}" stop-color="${color}"/>`
      : `<stop offset="${offset}" stop-color="${color}" stop-opacity="${opacity}"/>`)
    .join('');
  return `<linearGradient id="${id}" ${attrs}>${body}</linearGradient>`;
}

/** viewBox="0 0 880 H" 的高度；读不到用 dflt */
function viewBoxHeight(svg, dflt) {
  const m = svg.match(/viewBox="0 0 880 (\d+)"/);
  return m ? +m[1] : dflt;
}

/** 画布宽高一起改，顺带打标记 */
function setCanvas(svg, w, h, marker = '') {
  return svg.replace(/width="880" height="\d+" viewBox="0 0 880 \d+"/,
    `width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"${marker ? ' ' + marker : ''}`);
}

/** 定点小数（keyTimes / offset 这类数字串用） */
const num = (v, d = 5) => +v.toFixed(d);

module.exports = { read, write, block, putBlock, dropBlock, gradient, viewBoxHeight, setCanvas, num };
