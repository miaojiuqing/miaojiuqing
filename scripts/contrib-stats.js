/* ── README「参与开发」里的数字自动刷新 ──
   数据源是 GitHub 搜索 API（GITHUB_TOKEN 认证，auth 后限制 30 次/分钟，这里每次只用 4 次）
   1. 他人仓库的提交数（排除历史被继承的 fork，见 EXCLUDE）
   2. 每个仓库里 author=你 且 is:merged 的 PR 数
   任何一步拿不到数就整体不动 README，避免写进 0 或旧数据 */
const fs = require('fs');
const API = 'https://api.github.com';
const USER = 'miaojiuqing';
const TOKEN = process.env.GH_TOKEN || process.env.GITHUB_TOKEN;
// 这些仓库的历史是从 MaaYYs 继承过去的，提交不是为它们做的，算进来会虚高
const EXCLUDE = ['b1n4he/MaaYYs-win32'];
// 只改「项目 → 参与开发」里列到的仓库，加新仓库在这里补一行即可
const REPOS = [
  'TanyaShue/MaaYYs',
  'overflow65537/MAA_Punish',
  'AUTO-MAS-Project/AUTO-MAS',
];
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
async function gh(path) {
  const r = await fetch(API + path, {
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'miaojiuqing-readme-stats',
    },
  });
  if (!r.ok) throw new Error(`${path} -> ${r.status} ${(await r.text()).slice(0, 180)}`);
  return r.json();
}
const count = async q => (await gh('/search/commits?per_page=1&q=' + encodeURIComponent(q))).total_count;
const countIssues = async q => (await gh('/search/issues?per_page=1&q=' + encodeURIComponent(q))).total_count;
(async () => {
  const q = [`author:${USER}`, `-user:${USER}`, ...EXCLUDE.map(x => `-repo:${x}`)].join(' ');
  const commits = await count(q);
  if (!(commits > 20)) throw new Error('提交数异常：' + commits);
  const prs = [];
  for (const repo of REPOS) {
    const n = await countIssues(`is:pr author:${USER} repo:${repo} is:merged`);
    prs.push({ repo, n });
  }
  const p = 'README.md';
  let s = fs.readFileSync(p, 'utf8');
  for (const { repo, n } of prs) {
    const re = new RegExp(`(\\]\\(https://github\\.com/${esc(repo)}\\) <sub>[^<]*?·\\s*)\\d+(?= PR)`);
    if (!re.test(s)) throw new Error('README 里没找到 ' + repo + ' 的 <sub>… · N PR</sub> 结构，先别自动改');
    s = s.replace(re, `$1${n}`);
  }
  const reC = /累计约\s*\d+\s*次提交/;
  if (!reC.test(s)) throw new Error('README 里没找到「累计约 N 次提交」');
  s = s.replace(reC, `累计约 ${commits} 次提交`);
  fs.writeFileSync(p, s);
  console.log('commits', commits, prs.map(x => `${x.repo}=${x.n}`).join(' '));
})().catch(e => { console.error(e.message); process.exit(1); });
