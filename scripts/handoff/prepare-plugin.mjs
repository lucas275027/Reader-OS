import { existsSync, mkdirSync, readFileSync, cpSync } from 'node:fs';
import { resolve, join } from 'node:path';

if (!process.argv[2] || !process.argv[3]) throw new Error('Usage: node prepare-plugin.mjs WORKSPACE NEW_OUTPUT_DIRECTORY');
const workspace = resolve(process.argv[2]);
const output = resolve(process.argv[3]);
if (existsSync(output)) throw new Error(`Output exists; nothing changed: ${output}`);
const runtime = join(workspace, 'vendor/koodo-reader/build');
for (const name of ['main.js', 'manifest.json', 'styles.css']) {
  if (!existsSync(join(workspace, name))) throw new Error(`Build output missing: ${name}`);
}
if (!existsSync(join(runtime, 'index.html'))) throw new Error('Run npm run build:reader-runtime first.');
const manifest = JSON.parse(readFileSync(join(workspace, 'manifest.json'), 'utf8'));
if (manifest.id !== 'reader-center' || manifest.name !== 'Lucas Reader OS') throw new Error('Unexpected plugin identity');
const plugin = join(output, 'reader-center');
mkdirSync(plugin, { recursive: true });
for (const name of ['main.js', 'manifest.json', 'styles.css']) cpSync(join(workspace, name), join(plugin, name));
cpSync(runtime, join(plugin, 'koodo-build'), { recursive: true });
mkdirSync(join(plugin, 'licenses'));
for (const name of ['koodo-reader', 'kookit']) cpSync(join(workspace, 'vendor', name, 'LICENSE'), join(plugin, 'licenses', `${name}-LICENSE.txt`));
console.log(`Prepared ${plugin}. No vault was changed; follow START-HERE-MAC.md to install.`);
