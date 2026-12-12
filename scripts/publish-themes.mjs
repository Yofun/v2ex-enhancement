import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const ref = 'refs/heads/theme-configs';
function git(args, input, allowed = [0]) {
  const result = spawnSync('git', args, { cwd: root, input, encoding: 'utf8' });
  if (!allowed.includes(result.status))
    throw new Error(result.stderr || result.error?.message || `git ${args[0]} 失败`);
  return result;
}

// 主题独立成树，只发布配置目录；不操作当前分支、索引和工作区。
const origin = git(['remote', 'get-url', 'origin']).stdout.trim();
if (!/github\.com[:/]Yofun\/v2ex-enhancement(?:\.git)?$/.test(origin))
  throw new Error('origin 不是主题目录指定的 Yofun/v2ex-enhancement 仓库。');
const files = readdirSync(new URL('../themes/', import.meta.url))
  .filter((name) => /^[a-z][a-z0-9-]*\.json$/.test(name) || name === 'README.md')
  .sort();
if (
  !files.includes('butter-hatch.json') ||
  !files.includes('github.json') ||
  !files.includes('nord.json') ||
  !files.includes('zyunt-paper.json')
)
  throw new Error('缺少官方主题配置。');
const entries = files.map((name) => {
  const data = readFileSync(new URL(`../themes/${name}`, import.meta.url));
  if (name.endsWith('.json')) JSON.parse(data.toString('utf8'));
  const hash = git(['hash-object', '-w', '--stdin'], data).stdout.trim();
  return `100644 blob ${hash}\t${name}\n`;
});
const tree = git(['mktree'], entries.join('')).stdout.trim();
const remote = git(['ls-remote', '--exit-code', '--heads', 'origin', ref], undefined, [0, 2]);
const parent = remote.stdout.trim().split(/\s+/)[0];
if (parent) {
  git(['fetch', 'origin', ref]);
  if (git(['rev-parse', `${parent}^{tree}`]).stdout.trim() === tree) {
    console.log('GitHub 上的主题配置已经是最新版本。');
    process.exit(0);
  }
}
const commit = git(
  [
    'commit-tree',
    tree,
    ...(parent ? ['-p', parent] : []),
    '-m',
    'feat: publish theme configurations',
  ],
  undefined,
).stdout.trim();
console.log(git(['push', 'origin', `${commit}:${ref}`]).stderr.trim());
console.log(`主题配置已发布：${commit}`);
console.log('https://github.com/Yofun/v2ex-enhancement/tree/theme-configs');
