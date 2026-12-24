import {createRequire} from 'node:module';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const workspace=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const root=resolve(workspace,'vendor/kookit');
const require=createRequire(resolve(root,'package.json'));
const {rollup}=require('rollup');
const loadConfigFile=require(resolve(dirname(require.resolve('rollup')),'loadConfigFile.js'));
process.env.KOODO_READER_PATH=resolve(workspace,'vendor/koodo-reader');
process.chdir(root);
const {options,warnings}=await loadConfigFile(resolve(root,'rollup.config.js'),{});
warnings.flush();
// Reader Center ships the desktop/web runtime; the two mobile UMD builds are separate products.
const {output,...input}=options[0];
assert.equal(input.input,'src/index.ts');assert.equal(output.length,1);assert.equal(output[0].format,'es');
assert.equal(output[0].file,resolve(process.env.KOODO_READER_PATH,'src/assets/lib/kookit.min.js'));
const report=input.onwarn;
input.onwarn=(warning,handler)=>{if(warning.plugin==='typescript'&&/TS2304|TS2552/.test(warning.message))throw new Error(warning.message);if(report)report(warning,handler);else handler(warning);};
const bundle=await rollup(input);
try{await bundle.write(output[0]);}finally{await bundle.close();warnings.flush();}
console.log('Built the desktop runtime from the existing pinned engine configuration.');
