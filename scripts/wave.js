// 生成横幅下方的波浪条 assets/wave.svg
// 所有可调参数集中在 P 里：振幅 / 波长 / 速度 / 采样精度
const fs = require('fs');

const OUT = 'assets/wave.svg';
const W = 880;          // 画布宽（与横幅一致）
const TILE = 880;       // 一轮平移距离，必须等于画布宽才能无缝
const H = 76;           // 画布高：越高浪的起伏越有余量
const STEP = 6;         // 折线采样步长（px），越小越圆滑、文件越大

const P = {
  back: { base: 30, amp1: 15, lam1: 220, amp2: 6, lam2: 440, ph: 1.1, dur: 34 },   // 后层水带：慢、浪大
  front: { base: 38, amp1: 10, lam1: 176, amp2: 4.5, lam2: 352, ph: 0.6, dur: 22 }, // 前层浪脊：快、更亮
  dash: { len: 80, gap: 800, dur: 12 },   // 沿线跑动的亮段：len+gap 必须 = TILE
};

// 两段正弦叠加，波长需能整除以保证平移 880 后严丝合缝
const waveY = (x, c) => c.base + c.amp1 * Math.sin(2 * Math.PI * x / c.lam1) + c.amp2 * Math.sin(2 * Math.PI * x / c.lam2 + c.ph);

const linePath = c => {
  let d = '';
  for (let x = -TILE; x <= TILE * 2; x += STEP) d += (d ? ' L ' : 'M ') + x + ',' + waveY(x, c).toFixed(2);
  return d;
};
const fillPath = c => linePath(c) + ` L ${TILE * 2},${H} L ${-TILE},${H} Z`;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="">
  <defs>
    <path id="bandB" d="${fillPath(P.back)}"/>
    <path id="bandF" d="${fillPath(P.front)}"/>
    <path id="crestP" d="${linePath(P.front)}"/>
    <linearGradient id="band" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#12263a" stop-opacity="0.95"/>
      <stop offset="0.55" stop-color="#0f1d2b" stop-opacity="0.55"/>
      <stop offset="1" stop-color="#0b1521" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="band2" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#1b374d" stop-opacity="0.9"/>
      <stop offset="0.6" stop-color="#14283a" stop-opacity="0.45"/>
      <stop offset="1" stop-color="#0e1a26" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="crest" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#e8b25a" stop-opacity="0.9"/>
      <stop offset="0.35" stop-color="#8fc0b5" stop-opacity="0.9"/>
      <stop offset="0.7" stop-color="#7fe4ff" stop-opacity="0.85"/>
      <stop offset="1" stop-color="#e8b25a" stop-opacity="0.9"/>
    </linearGradient>
    <linearGradient id="mg" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#fff" stop-opacity="0"/>
      <stop offset="0.06" stop-color="#fff" stop-opacity="1"/>
      <stop offset="0.94" stop-color="#fff" stop-opacity="1"/>
      <stop offset="1" stop-color="#fff" stop-opacity="0"/>
    </linearGradient>
    <filter id="soft" x="-20%" y="-120%" width="140%" height="340%"><feGaussianBlur stdDeviation="2.6"/></filter>
    <mask id="m"><rect width="${W}" height="${H}" fill="url(#mg)"/></mask>
  </defs>
  <g mask="url(#m)">
    <g>
      <animateTransform attributeName="transform" type="translate" values="0,0; -${TILE},0" dur="${P.back.dur}s" repeatCount="indefinite"/>
      <use href="#bandB" fill="url(#band)"/>
    </g>
    <g>
      <animateTransform attributeName="transform" type="translate" values="0,0; -${TILE},0" dur="${P.front.dur}s" repeatCount="indefinite"/>
      <use href="#bandF" fill="url(#band2)"/>
      <use href="#crestP" fill="none" stroke="url(#crest)" stroke-width="4" opacity="0.5" filter="url(#soft)"/>
      <use href="#crestP" fill="none" stroke="url(#crest)" stroke-width="1.6"/>
      <use href="#crestP" fill="none" stroke="#ffe9b8" stroke-width="2.4" stroke-linecap="round" opacity="0.95" stroke-dasharray="${P.dash.len} ${P.dash.gap}">
        <animate attributeName="stroke-dashoffset" values="0; -${TILE}" dur="${P.dash.dur}s" repeatCount="indefinite"/>
      </use>
    </g>
  </g>
</svg>
`;

fs.mkdirSync('assets', { recursive: true });
fs.writeFileSync(OUT, svg);
console.log(OUT, Buffer.byteLength(svg), 'bytes');
