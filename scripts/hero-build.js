/* ── 可调参数一览 ──
   ─ 时间 ─
   T / TY               一轮总时长 / 单句解码时长，来自 hero.yml 的 env：HERO_TOTAL=28、HERO_TYPING=1.25
                        这里只是兜底默认值，平时改 workflow 里的 env 就行

   ─ 标语 ─
   L                    7 句文本 + 颜色；加句就加在这里，不用手动分配时长（见下）
   SLOT 分配            每句占用的时间 ∝ 这句的视觉宽度（CJK 21px / 拉丁 11.76px / emoji 26.88px 累加），
                        总时长恒为 T：短句更干脆、长句留得久。打字速度保持恒定（TY 是"平均句"的打字时长）
   MINHOLD              每句打完后至少停留多久（秒），0.45；不够就先压缩逐字回删的时间
   SLOT 下限            每句 slot 不小于 打字 + MINHOLD + PAUSE + 0.08（最短回删），不够就从长句身上匀
   LEAD                 每句开头“整行碎字”占打字时长的比例，0.25 = 前 25% 纯乱码，之后从左往右锁字
   CHURN                碎字轮转间隔（秒），越小闪得越快；每格最多叠 J = 5 个变体
   DEL_STEP / DEL_MAX   整句停留后逐字回删：每字间隔 0.055s，一句最多删 0.95s（字多按比例压）
   PAUSE                删空后停多久再切下一句，0.85s；这段行首光标常亮不动，是明确的“一拍”换气
   BLINK                光标闪烁半周期，0.34s（亮 0.34 / 灭 0.34）；回删期间强制常亮，不会被熄灭帧糊住
   FS / X0 / Y0         标语字号 / 左边距 / 基线，现在 21 / 62 / 198
   POOL                 碎字取字池，想换乱码风格就改这一串
   真字是逐字 <tspan> 各自 opacity，走原生排版：不会串位，也不会露出下一个字的半个笔画
   碎字是每格独立的随机字形覆盖层，到点熄灭，形成解码效果

   ─ 画面 ─
   CROP                 从原图裁哪块，现在取满高 2300x957，桌面不被切断
   ART_W/ART_H/ART_Q    内嵌 webp 尺寸与质量，1100x458 / 72 约 26KB；加大会更清也更肥

   ─ 名牌区（都写在下面 SVG 模板里，坐标单位 = viewBox）─
   名字      <text x="62" y="128" font-size="46" letter-spacing="5">   字号 46、字距 5；改大字号后 ✦ 与金色短线要一起右移
   nameGrad  #6fa0f9 -> #8e63f5   名字的横向渐变（左“淼”右“清”）；x1=0 x2=1 = 从左到右
   小字      <text x="64" y="148" font-size="13" letter-spacing="1.6" opacity="0.92">miaojiuqing
   tagGrad   #7fe4ff -> #79c4ff -> #6f8dff   小字的三段横向渐变（青 -> 泰蓝），中间那站删掉就是双色
   四角星    <text x="228" y="118" font-size="16">✦   金色 ✦，名字变宽时要跟着右移
   金色短线  <rect x="63" y="161" width="54" height="2">   动画是 width 20;58;20 / dur 6s（呼吸节奏）
   goldLine  #e8b25a 起，向右渐隐

   ─ 光晕 / 粒子 ─
   glowTeal (700,86) / glowGold (150,250)   两团呼吸光斑：改 cx/cy 换位置，改 opacity 动画换强弱
   P 循环里的 14 颗小粒子                   位置 / 大小 / 颜色由循环里的算式生成，加数量改 i < 14 */
const fs = require('fs');
const sharp = require('sharp');
const FONT = 'PingFang SC, Microsoft YaHei, Hiragino Sans GB, Noto Sans SC, sans-serif';
const MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
const SRC = process.env.HERO_SRC;
const T = +(process.env.HERO_TOTAL || 28);
const TY = +(process.env.HERO_TYPING || 1.25);
const LEAD = 0.25, CHURN = 0.15;
const DEL_STEP = 0.055;  // 逐字删除间隔（秒）：每删掉一个字隔这么久，越小删得越快
const DEL_MAX = 0.95;    // 一句整体删完的时间上限，字多的句子按比例压缩
const PAUSE = 0.85;      // 全删完到下一句之间的空档：固定的一拍换气，光标常亮不动
const BLINK = 0.34;      // 光标闪烁半周期（亮 0.34s / 灭 0.34s）
const MINHOLD = 0.45;    // 每句打完后至少停留多久；时间不够时先压缩逐字回删
const FS = 21, X0 = 62, Y0 = 198;
const CROP = { left: 0, top: 0, width: 2300, height: 957 };
const ART_W = 1100, ART_H = 458, ART_Q = 72;
const L = [
  ["Hello, I'm miaojiuqing \u{1F44B}", '#e8b25a'],
  ['\u4f60\u597d \u6211\u662f\u6dfc\u6e05 \u2728', '#8fc0b5'],
  ['\u6b63\u5728\u52aa\u529b\u63d0\u5347\u7f16\u7801\u80fd\u529b \u{1F4DA}', '#e8eef4'],
  ['\u597d\u60f3\u6210\u4e3a\u7b97\u6cd5\u7cd5\u624b \u{1F370}', '#7fe4ff'],
  ['\u5927\u997c\u5236\u9020\u4e2d\u{1F36A}', '#e0715c'],
  ['\u7edd\u8d5e\u91cd\u6784\u4e2d\u2728', '#c9a6ff'],
  ['\u4e00\u5207\u82e6\u96be\u6e90\u81ea\u5f53\u4e8b\u8005\u80fd\u529b\u4e0d\u8db3', '#b7c7d6'],
];
const adv = c => /[\u4e00-\u9fa5]/.test(c) ? FS : /\s/.test(c) ? FS * 0.4 : /[\u{1F300}-\u{1FAFF}\u2600-\u27BF\uFE0F]/u.test(c) ? FS * 1.28 : FS * 0.56;
const edges = t => { const e = [0]; let w = 0; for (const c of t) { w += adv(c) + 1.2; e.push(w); } return e; };
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const POOL = '=L#8;r@_70nN?%$*+~^|/[]{}!xXzZqQ';
function rnd(seed) { let a = seed >>> 0; return () => { a += 0x6D2B79F5; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
(async () => {
  const buf = fs.readFileSync('src.png');
  const art = await sharp(buf).extract(CROP).resize(ART_W, ART_H).webp({ quality: ART_Q }).toBuffer();
  const b64 = art.toString('base64');
  // 按视觉宽度分配每句时长：总时长 T 不变，长句自然占得多，短句更干脆
  const WID = L.map(([t]) => Math.max(1, edges(t).slice(-1)[0]));
  const WSUM = WID.reduce((a, b) => a + b, 0), WAVG = WSUM / L.length;
  // 每句的时间：先按宽度分，再保证不短于"打字 + 最短停留 + 空档 + 最短回删"
  // 短句被撑起来多占的时间，从还富余的长句身上按富余量匀出去，总时长 T 不变
  const SLOT = WID.map((w) => T * w / WSUM);
  const floor = WID.map((w) => TY * w / WAVG + MINHOLD + PAUSE + 0.08);
  for (let it = 0; it < 50; it++) {
    let need = 0, spare = 0;
    for (let i = 0; i < SLOT.length; i++) {
      if (SLOT[i] < floor[i] - 1e-6) need += floor[i] - SLOT[i];
      else spare += SLOT[i] - floor[i];
    }
    if (need < 1e-6 || spare < 1e-6) break;
    const take = Math.min(1, need / spare);
    for (let i = 0; i < SLOT.length; i++) {
      const sl = SLOT[i] - floor[i];
      if (sl > 0) SLOT[i] -= sl * take;
    }
  }
  const STARTS = [];
  for (let k = 0, acc = 0; k < L.length; k++) { STARTS.push(acc); acc += SLOT[k]; }
  const B = [];
  L.forEach(([txt, col], i) => {
    const chars = [...txt], e = edges(txt), n = chars.length;
    const slot = SLOT[i];                                 // 本句分到的时间（已带下限保护）
    const TYi = TY * WID[i] / WAVG;                       // 打字时长按宽度缩放：每秒打的字一样多
    const t0 = STARTS[i];                                  // 本句开始（秒）
    // 本句可见区间正好铺满 [t0, t0+slot)：下一句下一拍紧接着接管，空档期光标不会提前消失
    const k0 = +(t0 / T).toFixed(5), kh = +Math.min(0.999, (t0 + slot) / T).toFixed(5);
    const gate = `<animate attributeName="opacity" calcMode="discrete" values="0;1;0;0" keyTimes="0;${k0};${kh};1" dur="${T}s" repeatCount="indefinite"/>`;
    // 逐字回删：从最后一个字开始往回删，删空后停 PAUSE 秒再进下一句
    // 回删时间 = 剩余预算（扣掉打字、停留、空档），并保证至少停留 MINHOLD 秒
    const delBudget = Math.max(0.08, slot - TYi - PAUSE - MINHOLD);
    const tNext = t0 + slot;                              // 下一句的起点，本句所有动画都得在这之前收干净
    let step = Math.max(0.008, Math.min(DEL_STEP, DEL_MAX / Math.max(1, n - 1), delBudget / Math.max(1, n - 1)));
    let tDel = tNext - PAUSE - step * (n - 1);            // 第一个（最后那个字）消失的时刻
    if (tDel < t0 + TYi * 1.06) {                           // 句子太长 / 打字太慢时兜底压缩
      tDel = t0 + TYi * 1.06;
      step = Math.max(0.008, (tNext - PAUSE - tDel) / Math.max(1, n - 1));
    }
    let junkL = '', tsp = '', xv = [X0, X0], kt = [0, k0];
    for (let j = 1; j <= n; j++) {
      // 前 25% 时间整行都是碎字，之后从左到右逐个锁真字
      const sec = t0 + TYi * (LEAD + (1 - LEAD) * j / n);
      // 真字：tspan 走原生排版，不会串位、也不会露半个字
      const hsec = tDel + step * (n - j);                 // 这个字被删掉的时刻（最后一个字最先走）
      tsp += `<tspan opacity="0">${esc(chars[j - 1])}<animate attributeName="opacity" calcMode="discrete" values="0;1;0" keyTimes="0;${+(sec / T).toFixed(5)};${+(hsec / T).toFixed(5)}" dur="${T}s" repeatCount="indefinite"/></tspan>`;
      // 碎字覆盖层：每格按 ~0.15s 一个随机字形轮转，到点熄灭
      const winSec = sec - t0;
      const J = Math.max(2, Math.min(5, Math.round(winSec / CHURN)));
      const x = +(X0 + e[j - 1]).toFixed(2), r = rnd(i * 977 + j * 37 + 13);
      for (let v = 0; v < J; v++) {
        const st = +((t0 + winSec * v / J) / T).toFixed(5), en = +((t0 + winSec * (v + 1) / J) / T).toFixed(5);
        const ch = POOL[Math.floor(r() * POOL.length)];
        junkL += `<text x="${x}" y="${Y0}" font-size="${(FS * 0.9).toFixed(1)}" fill="#cfd8e3" font-family="${MONO}" opacity="0">${esc(ch)}<animate attributeName="opacity" calcMode="discrete" values="0;0.55;0" keyTimes="0;${st};${en}" dur="${T}s" repeatCount="indefinite"/></text>`;
      }
      kt.push(+(sec / T).toFixed(5)); xv.push(+(X0 + e[j]).toFixed(2));
    }
    // 光标跟着删除往回退：每删掉一个字，就退回那个字的左边
    for (let j = n; j >= 1; j--) { kt.push(+((tDel + step * (n - j)) / T).toFixed(5)); xv.push(+(X0 + e[j - 1]).toFixed(2)); }
    kt.push(kh, 1); xv.push(X0, X0);
    // 光标闪烁轨道：整轮 T 内按 BLINK 排好亮/灭，但**回删窗口内强制常亮**——
    // 以前闪烁周期 0.68s 独立于删除，删到一半光标正好灭，看起来像"光标没跟上"
    // 常亮窗口：从回删开始一直到本句隐藏（空档结束），这样"删空 -> 停一拍 -> 下一句"看得见
    const tDelE = Math.min(T - 0.001, tDel + step * Math.max(0, n - 1) + PAUSE);
    const blinkAt = (t) => (Math.floor((t + 1e-6) / BLINK) % 2 === 0 ? 1 : 0);
    const ev = [];
    for (let t = 0; t <= T + 1e-9; t += BLINK) ev.push([+t.toFixed(5), blinkAt(t)]);
    const track = ev.filter(([t]) => t < tDel - 1e-6 || t > tDelE + 1e-6);
    track.push([+tDel.toFixed(5), 1], [+tDelE.toFixed(5), blinkAt(tDelE)]);
    track.sort((a, b) => a[0] - b[0]);
    const kv = track.filter((x, idx) => idx === 0 || x[0] > track[idx - 1][0] + 1e-6);
    if (kv[kv.length - 1][0] < T) kv.push([T, kv[kv.length - 1][1]]);
    const opVal = kv.map((x) => x[1]).join(';'), opKt = kv.map((x) => +(x[0] / T).toFixed(5)).join(';');
    const g = rnd(i * 31 + 7); let ghost = '';
    for (let v = 0; v < 10; v++) ghost += POOL[Math.floor(g() * POOL.length)];
    const ghostEl = `<text x="${X0 + 4}" y="${Y0 + 2}" font-size="${(FS * 0.85).toFixed(1)}" fill="#cfd8e3" font-family="${MONO}" letter-spacing="4" opacity="0">${esc(ghost)}<animate attributeName="opacity" values="0;0.22;0" keyTimes="0;${+(k0 + 0.02).toFixed(5)};${+(k0 + 0.3).toFixed(5)}" dur="${T}s" repeatCount="indefinite"/></text>`;
    B.push(`    <g opacity="0">${gate}${ghostEl}${junkL}<text x="${X0}" y="${Y0}" font-size="${FS}" fill="${col}" font-family="${FONT}" letter-spacing="1.2">${tsp}</text></g>
      <g opacity="0">${gate}<rect x="${X0}" y="${Y0 - 19}" width="2" height="22" rx="1" fill="${col}"><animate attributeName="x" calcMode="discrete" values="${xv.join(';')}" keyTimes="${kt.join(';')}" dur="${T}s" repeatCount="indefinite"/><animate attributeName="opacity" calcMode="discrete" values="${opVal}" keyTimes="${opKt}" dur="${T}s" repeatCount="indefinite"/></rect></g>`);
  });
  let P = '';
  for (let i = 0; i < 14; i++) {
    const x = 40 + (i * 137) % 470, y = 60 + (i * 89) % 200;
    const r = (0.8 + (i % 4) * 0.45).toFixed(2), c = ['#e8b25a', '#7fe4ff', '#8fc0b5'][i % 3];
    const du = 9 + (i % 5) * 2, b = (i * 0.7).toFixed(1);
    P += `    <circle cx="${x}" cy="${y}" r="${r}" fill="${c}" opacity="0"><animate attributeName="cy" values="${y};${y - 34};${y}" dur="${du}s" begin="${b}s" repeatCount="indefinite"/><animate attributeName="opacity" values="0;0.85;0" dur="${du}s" begin="${b}s" repeatCount="indefinite"/></circle>\n`;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="880" height="366" viewBox="0 0 880 366" role="img" aria-label="miaojiuqing">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="0.2" y2="1"><stop offset="0" stop-color="#0c131d"/><stop offset="1" stop-color="#070b12"/></linearGradient>
      <linearGradient id="fade" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0b1622" stop-opacity="0.97"/><stop offset="0.40" stop-color="#0b1622" stop-opacity="0.93"/><stop offset="0.60" stop-color="#0b1622" stop-opacity="0.62"/><stop offset="0.76" stop-color="#0b1622" stop-opacity="0.22"/><stop offset="1" stop-color="#0b1622" stop-opacity="0"/></linearGradient>
      <linearGradient id="fadev" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#080d15" stop-opacity="0.42"/><stop offset="0.24" stop-color="#080d15" stop-opacity="0"/><stop offset="0.60" stop-color="#0d1117" stop-opacity="0"/><stop offset="0.82" stop-color="#0d1117" stop-opacity="0.55"/><stop offset="1" stop-color="#0d1117" stop-opacity="0.9"/></linearGradient>
      <radialGradient id="glowTeal" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#2ee6d6" stop-opacity="0.24"/><stop offset="1" stop-color="#2ee6d6" stop-opacity="0"/></radialGradient>
      <radialGradient id="glowGold" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#e8b25a" stop-opacity="0.16"/><stop offset="1" stop-color="#e8b25a" stop-opacity="0"/></radialGradient>
      <linearGradient id="goldLine" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#e8b25a" stop-opacity="0.95"/><stop offset="1" stop-color="#e8b25a" stop-opacity="0"/></linearGradient>
      <linearGradient id="nameGrad" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6fa0f9"/><stop offset="1" stop-color="#8e63f5"/></linearGradient>
      <linearGradient id="tagGrad" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7fe4ff"/><stop offset="0.55" stop-color="#79c4ff"/><stop offset="1" stop-color="#6f8dff"/></linearGradient>
      <clipPath id="frame"><rect x="0" y="0" width="880" height="366"/></clipPath>
    </defs>
    <g clip-path="url(#frame)">
      <rect width="880" height="366" fill="url(#bg)"/>
      <image x="0" y="0" width="880" height="366" preserveAspectRatio="xMidYMid slice" xlink:href="data:image/webp;base64,${b64}"/>
      <rect width="880" height="366" fill="#080d15" opacity="0.16"/>
      <rect width="880" height="366" fill="url(#fade)"/>
      <rect width="880" height="366" fill="url(#fadev)"/>
      <ellipse cx="700" cy="86" rx="240" ry="140" fill="url(#glowTeal)"><animate attributeName="opacity" values="0.45;1;0.45" dur="7.5s" repeatCount="indefinite"/></ellipse>
      <ellipse cx="150" cy="250" rx="240" ry="130" fill="url(#glowGold)"><animate attributeName="opacity" values="0.35;0.95;0.35" dur="9.5s" repeatCount="indefinite"/></ellipse>
${P}      <text x="62" y="128" font-size="46" font-weight="700" fill="url(#nameGrad)" letter-spacing="5" font-family="${FONT}">\u6dfc\u4e5d\u6e05</text>
      <text x="64" y="148" font-size="13" fill="url(#tagGrad)" letter-spacing="1.6" font-family="${FONT}" opacity="0.92">miaojiuqing</text>
      <text x="228" y="118" font-size="16" fill="#e8b25a" font-family="${FONT}">\u2726</text>
      <rect x="63" y="161" width="54" height="2" rx="1" fill="url(#goldLine)"><animate attributeName="width" values="20;58;20" dur="6s" repeatCount="indefinite"/></rect>
${B.join('\n')}
    </g>
  </svg>
  `;
  fs.writeFileSync('assets/hero.svg', svg);
  console.log('hero.svg', Buffer.byteLength(svg), 'bytes; art', art.length);
})().catch(e => { console.error(e); process.exit(1); });
