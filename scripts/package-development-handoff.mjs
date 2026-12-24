// Export current work without committing, resetting, or staging the original repositories.
// Usage: node scripts/package-development-handoff.mjs NEW_ZIP INSTALLED_PLUGIN_DIRECTORY
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync, cpSync, readdirSync, lstatSync } from 'node:fs';
import { resolve, dirname, join, relative, basename, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
if (!process.argv[2] || !process.argv[3]) throw new Error('Provide NEW_ZIP and INSTALLED_PLUGIN_DIRECTORY.');
const output = resolve(process.argv[2]);
const installed = resolve(process.argv[3]);
const checksum = `${output}.sha256`;
if (!output.endsWith('.zip') || existsSync(output) || existsSync(checksum)) throw new Error('Output must be a new .zip path.');
const name = basename(output, '.zip');
const AdmZip = createRequire(join(root, 'vendor/koodo-reader/package.json'))('adm-zip');
mkdirSync(join(root, '.tools'), { recursive: true });
const stage = mkdtempSync(join(root, '.tools/latest-handoff-'));
const kit = join(stage, name);
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const hash = file => digest(readFileSync(file));
const posix = value => value.replaceAll('\\', '/');
function run(command, args, cwd = root, input) {
  const r = spawnSync(command, args, { cwd, input, encoding: 'utf8', windowsHide: true, maxBuffer: 128 * 1024 * 1024 });
  if (r.error || r.status !== 0) throw new Error(`${command} ${args.join(' ')}: ${r.error?.message || r.stderr || r.stdout}`);
  return r.stdout.trim();
}
function git(dir, args, input) { return run('git', ['--no-optional-locks', '-C', dir, ...args], root, input); }
function inside(dir, part) {
  const full = resolve(dir, part);
  const rel = posix(relative(dir, full));
  if (isAbsolute(rel) || rel === '..' || rel.startsWith('../')) throw new Error(`Unsafe path: ${part}`);
  return full;
}
function files(dir) {
  return readdirSync(dir).sort().flatMap(name => {
    const full = join(dir, name);
    const stat = lstatSync(full);
    if (stat.isSymbolicLink()) throw new Error(`Unexpected symlink in export: ${full}`);
    return stat.isDirectory() ? files(full) : [full];
  });
}
const forbidden = /(^|\/)(node_modules|test-vault|\.obsidian|\.tools|\.git)(\/|$)|(^|\/)data\.json$|(^|\/)(Books|Annotations|Sync)\//;
function checkPath(path) {
  if (forbidden.test(posix(path)) || /\.(epub|pdf|node|dylib|dll|exe)$/i.test(path)) throw new Error(`Private/generated path in export: ${path}`);
}
const sourceHead = git(root, ['rev-parse', 'HEAD']);
const originalStatus = git(root, ['status', '--porcelain', '--untracked-files=all']);
const indexPath = resolve(root, git(root, ['rev-parse', '--git-path', 'index']));
const originalIndexHash = hash(indexPath);
const tracked = git(root, ['ls-files', '-z']).split('\0').filter(Boolean);
const untracked = git(root, ['ls-files', '--others', '--exclude-standard', '-z']).split('\0').filter(Boolean);
// Explicitly reviewed additions from the latest inventory refresh repair.
const reviewedSourceAdditions = new Set([
  'src/import/VaultInventorySync.ts',
  'src/runtime/VaultSyncChannel.ts',
  'tests/VaultInventorySync.test.ts',
  'tests/VaultSyncChannel.test.ts',
]);
for (const path of untracked) {
  if (!/^(docs|patches|scripts)\//.test(path) && !reviewedSourceAdditions.has(path)) throw new Error(`Review untracked source ${path} before exporting.`);
}
const selected = [...new Set([...tracked, ...untracked])].sort();
for (const path of selected) {
  checkPath(path);
  if (!lstatSync(inside(root, path)).isFile()) throw new Error(`Expected a source file: ${path}`);
}

// Carry the full reachable Host history plus current working-tree changes in a TEMP checkpoint.
const checkpoint = join(stage, 'host-checkpoint');
const originalBundle = join(stage, 'host-original.bundle');
git(root, ['bundle', 'create', originalBundle, 'HEAD']);
mkdirSync(checkpoint);
git(checkpoint, ['init', '--quiet']);
git(checkpoint, ['config', 'core.autocrlf', 'false']);
git(checkpoint, ['config', 'core.eol', 'lf']);
git(checkpoint, ['fetch', '--quiet', originalBundle, 'HEAD']);
git(checkpoint, ['checkout', '--quiet', '-b', 'handoff-checkpoint', sourceHead]);
for (const path of selected) {
  const target = inside(checkpoint, path);
  mkdirSync(dirname(target), { recursive: true });
  cpSync(inside(root, path), target);
}
git(checkpoint, ['-c', 'core.autocrlf=input', 'add', '-A']);
git(checkpoint, ['-c', 'user.name=Lucas Reader OS Handoff', '-c', 'user.email=handoff@local.invalid', '-c', 'commit.gpgsign=false', 'commit', '--quiet', '--allow-empty', '-m', 'handoff: capture current source, vault refresh and EPUB stylesheet fixes for Mac']);
const head = git(checkpoint, ['rev-parse', 'HEAD']);
// Compare normalized Git blobs; the Windows working tree may use CRLF.
for (const path of selected) {
  const expected = git(root, ['-c', 'core.autocrlf=input', 'hash-object', `--path=${path}`, inside(root, path)]);
  if (git(checkpoint, ['rev-parse', `${head}:${path}`]) !== expected) throw new Error(`Host checkpoint mismatch: ${path}`);
}
console.log(`Host checkpoint: ${head}; ${selected.length} current source files captured. Original HEAD unchanged.`);

const upstreamLock = JSON.parse(readFileSync(join(root, 'upstream-lock.json'), 'utf8'));
const currentUpstream = (name, key) => ({
  name, path: upstreamLock[key].path, base: upstreamLock[key].sha,
  head: git(resolve(root, upstreamLock[key].path), ['rev-parse', 'HEAD']),
  patches: readdirSync(join(root, 'patches', name)).filter(file => /^\d{4}-.+\.patch$/.test(file)).length,
});
const repos = [
  { name: 'host', path: '.', head, sourceHead, checkpoint: true, patches: 0 },
  currentUpstream('koodo-reader', 'koodoReader'),
  currentUpstream('kookit', 'kookit'),
];
mkdirSync(join(kit, 'repositories'), { recursive: true });
mkdirSync(join(kit, 'source'));
mkdirSync(join(kit, 'tools'));
for (const repo of repos) {
  const dir = repo.name === 'host' ? checkpoint : resolve(root, repo.path);
  if (git(dir, ['rev-parse', 'HEAD']) !== repo.head) throw new Error(`Unexpected HEAD: ${repo.name}`);
  if (repo.name !== 'host' && git(dir, ['status', '--porcelain'])) throw new Error(`Dirty upstream: ${repo.name}`);
  const archivePath = join(stage, `${repo.name}-source.zip`);
  git(dir, ['-c', 'core.autocrlf=false', '-c', 'core.eol=lf', 'archive', '--format=zip', `--output=${archivePath}`, repo.head]);
  const archive = new AdmZip(archivePath);
  for (const entry of archive.getEntries()) {
    if (entry.entryName.startsWith('/') || entry.entryName.split('/').includes('..')) throw new Error('Unsafe source archive.');
    checkPath(entry.entryName);
  }
  archive.extractAllTo(resolve(kit, 'source', repo.path), false);
  repo.bundle = `repositories/${repo.name}.bundle`;
  git(dir, ['bundle', 'create', join(kit, repo.bundle), 'HEAD']);
  git(dir, ['bundle', 'verify', join(kit, repo.bundle)]);
  repo.bundleSha256 = hash(join(kit, repo.bundle));
  console.log(`${repo.name}: snapshot and Git history exported.`);
}
cpSync(join(root, 'docs/START-HERE-MAC.md'), join(kit, 'START-HERE-MAC.md'));
cpSync(join(root, 'docs/HANDOFF-CURRENT.md'), join(kit, 'HANDOFF.md'));
for (const file of ['restore-workspace.mjs', 'prepare-plugin.mjs']) cpSync(join(root, 'scripts/handoff', file), join(kit, 'tools', file));

// Reuse the already-deployed build byte-for-byte; do not include any user's data.json.
console.log(run(process.execPath, [join(kit, 'tools/prepare-plugin.mjs'), root, join(kit, 'baseline-plugin')]));
const plugin = join(kit, 'baseline-plugin/reader-center');
const program = files(plugin);
for (const file of program) {
  const rel = relative(plugin, file);
  if (!existsSync(join(installed, rel)) || hash(file) !== hash(join(installed, rel))) throw new Error(`Installed/build mismatch: ${rel}`);
}
const hostBuild = readFileSync(join(plugin, 'main.js'), 'utf8');
for (const marker of ['readerCenterImportSource', 'reader-center:vault-sync', "style-src 'self' 'unsafe-inline' blob:"]) {
  if (!hostBuild.includes(marker)) throw new Error(`Missing latest Host fix: ${marker}`);
}
const manifest = JSON.parse(readFileSync(join(plugin, 'manifest.json'), 'utf8'));
const baseline = {
  date: new Date().toISOString(), name: manifest.name, pluginId: manifest.id, version: manifest.version,
  node: process.version, npmVerified: '11.12.1', upstreamDependencyInstaller: 'yarn 1.22.22 --frozen-lockfile --ignore-scripts',
  repositories: repos, programFilesIncludingLicenses: program.length,
  mainJsSha256: hash(join(plugin, 'main.js')), windowsDeployedBytesMatch: true, macExecuted: false,
  buildPolicy: 'Existing deployed build reused; no runtime rebuild during packaging.',
};
writeFileSync(join(kit, 'BASELINE.json'), JSON.stringify(baseline, null, 2) + '\n');
console.log(`${program.length} plugin files match the installed version (including licenses). Rehearsing offline restore...`);

const restored = join(stage, 'restore rehearsal with spaces');
console.log(run(process.execPath, [join(kit, 'tools/restore-workspace.mjs'), restored]));
let snapshotFiles = 0;
for (const repo of repos) {
  const dir = resolve(restored, repo.path);
  for (const file of git(dir, ['ls-files', '-z']).split('\0').filter(Boolean)) {
    if (hash(join(dir, file)) !== hash(resolve(kit, 'source', repo.path, file))) throw new Error(`Restored snapshot mismatch: ${repo.name}/${file}`);
    snapshotFiles++;
  }
  if (!repo.base) continue;
  const patches = readdirSync(join(restored, 'patches', repo.name)).filter(file => /^\d{4}-.+\.patch$/.test(file)).sort();
  const commits = git(dir, ['rev-list', '--reverse', `${repo.base}..HEAD`]).split(/\r?\n/);
  if (patches.length !== repo.patches || commits.length !== repo.patches) throw new Error(`Patch count mismatch: ${repo.name}`);
  for (let i = 0; i < patches.length; i++) {
    const expected = git(dir, ['patch-id', '--stable'], readFileSync(join(restored, 'patches', repo.name, patches[i]), 'utf8')).split(/\s/)[0];
    const diff = git(dir, ['show', '--format=', '--binary', '--no-ext-diff', commits[i]]);
    const actual = git(dir, ['patch-id', '--stable'], diff).split(/\s/)[0];
    if (!expected || expected !== actual) throw new Error(`Patch mismatch: ${patches[i]}`);
  }
}
console.log(run(process.execPath, [join(restored, 'scripts/verify-upstream-pins.mjs')], restored));
console.log(run(process.execPath, [join(restored, 'scripts/audit-reader-runtime.mjs')], restored));
const repeated = spawnSync(process.execPath, [join(kit, 'tools/restore-workspace.mjs'), restored], { encoding: 'utf8', windowsHide: true });
if (repeated.status === 0 || !repeated.stderr.includes('Target already exists')) throw new Error('Restore overwrite protection failed.');
if (git(root, ['rev-parse', 'HEAD']) !== sourceHead || git(root, ['status', '--porcelain', '--untracked-files=all']) !== originalStatus || hash(indexPath) !== originalIndexHash) throw new Error('Original source state changed during export.');
for (const file of files(kit)) checkPath(relative(kit, file));

writeFileSync(join(kit, 'VERIFICATION.md'), `# 最新开发包验证\n\n` +
  `- 生成时间：${baseline.date}。Host 原 HEAD：${sourceHead}；包含工作树修改的临时快照 HEAD：${head}。\n` +
  '- 原工程 HEAD、Git 索引与工作状态保持不变；最新源码/补丁/文档已纳入快照。\n' +
  '- 单元测试和类型检查结果见 source/docs/verification-2026-08-28-refresh-footnotes.md；本导出脚本自身只执行下列源码、补丁、产物和恢复校验，不将历史测试结果冒充为脚本本次执行。\n' +
  '- 构建产物沿用上一轮已构建并部署的版本，本次只打包，没有重新编译运行时。\n' +
  `- ${program.length} 个插件文件（含许可证）逐一 SHA256 与正式安装版本一致；未读取/打包用户 data.json。\n` +
  `- 三个 Git bundle 校验通过，在含空格路径离线恢复到指定 HEAD，${snapshotFiles} 个跟踪文件与快照逐一 SHA256 一致。\n` +
  `- 恢复后 upstream pins、runtime audit 通过；Koodo ${repos[1].patches} 个与 Kookit ${repos[2].patches} 个有序补丁的 stable patch-id 与提交逐一相同。\n` +
  '- 恢复脚本拒绝覆盖已有目标；源文件清单排除私人完整电子书、笔记库、data.json、node_modules 和本机原生模块。\n' +
  '- 包含历史设计参考截图及可达 Git 历史，不是匿名化公开发布包。\n' +
  '- 导出程序在生成 ZIP 后检查 CRC、逐文件 SHA256、路径安全及 macOS 大小写/Unicode 文件名冲突，通过后才输出交付路径。\n\n' +
  '## 尚未验证\n\n' +
  '- 真正的 Mac 依赖安装、生产构建、Obsidian 加载、完整重启、字体和 EPUB/PDF 阅读。\n' +
  '- Mac 前后台休眠恢复；跨设备缓存及阅读位置不随程序包自动迁移。\n' +
  '- 私人图书笔记需另行同步 Vault 的 Reader Center 目录；密钥和自定义字体不包含在包中。\n');
const inventory = files(kit).map(file => `${hash(file)}  ${posix(relative(kit, file))}`);
writeFileSync(join(kit, 'SHA256SUMS.txt'), inventory.join('\n') + '\n');
console.log(`Offline restoration verified (${snapshotFiles} source files). Compressing...`);
const archive = new AdmZip();
archive.addLocalFolder(kit, name);
archive.writeZip(output);
const zip = new AdmZip(output);
if (!zip.test()) throw new Error('ZIP CRC check failed.');
const entries = zip.getEntries().filter(entry => !entry.isDirectory);
const seen = new Set();
for (const entry of entries) {
  if (!entry.entryName.startsWith(`${name}/`) || entry.entryName.split('/').includes('..')) throw new Error('Unsafe ZIP entry.');
  const folded = entry.entryName.normalize('NFC').toLowerCase();
  if (seen.has(folded)) throw new Error(`macOS filename collision: ${entry.entryName}`);
  seen.add(folded);
}
const lines = zip.readAsText(`${name}/SHA256SUMS.txt`).trim().split('\n');
if (lines.length + 1 !== entries.length) throw new Error('ZIP file inventory mismatch.');
for (const line of lines) {
  const bytes = zip.readFile(`${name}/${line.slice(66)}`);
  if (!bytes || digest(bytes) !== line.slice(0, 64)) throw new Error(`ZIP file mismatch: ${line.slice(66)}`);
}
writeFileSync(checksum, `${hash(output)}  ${basename(output)}\n`);
console.log(JSON.stringify({ output, checksum, stage, hostCheckpoint: head, sourceHead, snapshotFiles, pluginFiles: program.length, archiveFiles: entries.length, bytes: lstatSync(output).size, verified: true }, null, 2));
