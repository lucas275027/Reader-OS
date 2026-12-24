import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve, join, isAbsolute, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';

const kit = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const baseline = JSON.parse(readFileSync(join(kit, 'BASELINE.json'), 'utf8'));
const target = resolve(process.argv[2] || join(kit, 'workspace'));
function inside(root, name) {
  const dest = resolve(root, name);
  const rel = relative(root, dest);
  if (isAbsolute(rel) || rel === '..' || rel.startsWith('../') || rel.startsWith('..\\')) throw new Error('Unsafe path');
  return dest;
}
function git(args, cwd = kit) {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8', windowsHide: true });
  if (r.error || r.status !== 0) throw new Error(r.error?.message || r.stderr || r.stdout);
  return r.stdout.trim();
}
if (existsSync(target)) throw new Error(`Target already exists; nothing changed: ${target}`);
git(['--version']);
for (const repo of baseline.repositories) {
  inside(target, repo.path);
  const file = inside(kit, repo.bundle);
  if (createHash('sha256').update(readFileSync(file)).digest('hex') !== repo.bundleSha256) throw new Error(`Bundle checksum mismatch: ${repo.bundle}`);
}
for (const repo of baseline.repositories) {
  const dest = inside(target, repo.path);
  mkdirSync(dest, { recursive: true });
  git(['init', '--quiet'], dest);
  git(['config', 'core.autocrlf', 'false'], dest);
  git(['config', 'core.eol', 'lf'], dest);
  git(['bundle', 'verify', inside(kit, repo.bundle)], dest);
  git(['fetch', '--quiet', inside(kit, repo.bundle), 'HEAD'], dest);
  git(['checkout', '--quiet', '-b', 'mac-development', repo.head], dest);
  if (git(['rev-parse', 'HEAD'], dest) !== repo.head || git(['status', '--porcelain'], dest)) throw new Error(`Incorrect restoration: ${repo.name}`);
  console.log(`${repo.name}: ${repo.head}`);
}
console.log(`Restored clean repositories at ${target}. Open this directory in Codex.`);
