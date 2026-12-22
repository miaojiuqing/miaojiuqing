#!/usr/bin/env node
/* ── README「参与开发」里的数字自动刷新 ──
   数据源是 GitHub 搜索 API（GITHUB_TOKEN 认证，auth 后 30 次/分钟，这里每次只用 4 次）：
     1. 他人仓库的提交数（排除历史被继承的 fork，见 excludeRepos）
     2. 每个仓库里 author=你 且已合并的 PR 数
   任何一步拿不到数就整体不动 README，避免把 0 或旧数据写进去。
   手动跑：GH_TOKEN=xxx node scripts/contrib-stats.js */
const fs = require('fs');

const CFG = {
  api: 'https://api.github.com',
  user: 'miaojiuqing',
  readme: 'README.md',
  token: process.env.GH_TOKEN || process.env.GITHUB_TOKEN,
  // 这些仓库的历史是从 MaaYYs 继承过去的，提交不是为它们做的，算进来会虚高
  excludeRepos: ['b1n4he/MaaYYs-win32'],
  // 只改「参与开发」里列到的仓库：加新仓库在这里补一行
  repos: ['TanyaShue/MaaYYs', 'overflow65537/MAA_Punish', 'AUTO-MAS-Project/AUTO-MAS'],
  minCommits: 20,   // 提交数低于这个值基本是接口抽风，宁可这次不写
};

const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

async function gh(path) {
  const res = await fetch(CFG.api + path, {
    headers: {
      Authorization: `Bearer ${CFG.token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'miaojiuqing-readme-stats',
    },
  });
  if (!res.ok) throw new Error(`${path} -> ${res.status} ${(await res.text()).slice(0, 180)}`);
  return res.json();
}

/** 搜索接口只要 total_count，per_page=1 省流量 */
async function count(kind, query) {
  const data = await gh(`/search/${kind}?per_page=1&q=${encodeURIComponent(query)}`);
  return data.total_count;
}

/** 拉一次数：他人仓库提交数 + 每个仓库的已合并 PR 数 */
async function fetchStats() {
  const commits = await count('commits',
    [`author:${CFG.user}`, `-user:${CFG.user}`, ...CFG.excludeRepos.map(r => `-repo:${r}`)].join(' '));
  if (!(commits > CFG.minCommits)) throw new Error('提交数异常：' + commits);
  const prs = [];
  for (const repo of CFG.repos) {
    prs.push({ repo, n: await count('issues', `is:pr author:${CFG.user} repo:${repo} is:merged`) });
  }
  return { commits, prs };
}

/** 把数字写进 README 文本；结构对不上就抛错，绝不瞎改 */
function applyStats(readme, { commits, prs }) {
  let s = readme;
  for (const { repo, n } of prs) {
    const re = new RegExp(`(\\]\\(https://github\\.com/${esc(repo)}\\) <sub>[^<]*?·\\s*)\\d+(?= PR)`);
    if (!re.test(s)) throw new Error('README 里没找到 ' + repo + ' 的 <sub>… · N PR</sub> 结构，先别自动改');
    s = s.replace(re, `$1${n}`);
  }
  const reCommits = /累计约\s*\d+\s*次提交/;
  if (!reCommits.test(s)) throw new Error('README 里没找到「累计约 N 次提交」');
  return s.replace(reCommits, `累计约 ${commits} 次提交`);
}

module.exports = { CFG, fetchStats, applyStats };

if (require.main === module) {
  (async () => {
    const stats = await fetchStats();
    const before = fs.readFileSync(CFG.readme, 'utf8');
    const after = applyStats(before, stats);
    if (after !== before) fs.writeFileSync(CFG.readme, after);
    console.log('commits', stats.commits, stats.prs.map(x => `${x.repo}=${x.n}`).join(' '));
  })().catch(e => { console.error(e.message); process.exit(1); });
}
